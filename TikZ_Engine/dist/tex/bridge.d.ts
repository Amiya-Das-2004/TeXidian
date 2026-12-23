/**
 * bridge.ts — the TeX Bridge (docs/05): lift TeX out of the MetaPost run.
 *
 *   scan → keys → cache → batch TeX (tex.wasm) → dvitomp (mplib.wasm) → split
 *
 * The bridge never runs inside make_text; it fills the snippet cache before
 * a MetaPost run and again between fixpoint iterations.
 */
import type { TexBlock } from './scanner.js';
import { type TexFactory, type TexModule } from '../texengine.js';
import { type MplibModule } from '../mplib.js';
import type { Diagnostic, TexEngine } from '../types.js';
export interface Snippet {
    key: string;
    chain: string[];
    body: string;
    line?: number;
    file?: string;
}
export interface SnippetCache {
    get(key: string): string | undefined;
    set(key: string, chunk: string): void;
    clear(): void;
    readonly size: number;
}
export declare class MemorySnippetCache implements SnippetCache {
    private m;
    get(k: string): string | undefined;
    set(k: string, v: string): void;
    clear(): void;
    get size(): number;
}
/** Canonical form of a snippet body for cache keys: whitespace runs collapsed,
 *  trimmed. mplib hands make_text a trimmed, newline-to-space converted body
 *  (texscriptmode=1) while the pre-scan sees the raw text; both map here. */
export declare function canonicalBody(s: string): string;
export type ResolvedEngine = 'plain' | 'etex' | 'latex';
export interface EngineInfo {
    engine: ResolvedEngine;
    format: string;
    progname: string;
    formatId: string;
    engineId: string;
}
export declare function resolveEngine(engine: TexEngine, blocks: TexBlock[], source: string): ResolvedEngine | 'none';
export interface BridgeOptions {
    texFactory: TexFactory;
    mplib: MplibModule;
    /** prepare a fresh tex.wasm FS: mount/install /texmf, create /work */
    setupTexFS: (M: TexModule) => void;
    cache: SnippetCache;
    texPreamble?: string;
    workDir?: string;
    onLine?: (line: string) => void;
    engineId: string;
    formatIds: Record<ResolvedEngine, string>;
}
export interface TypesetResult {
    texLog: string;
    exitCode: number;
    ms: number;
    pages: number;
    diagnostics: Diagnostic[];
    resolved: number;
}
export declare class TexBridge {
    private o;
    constructor(o: BridgeOptions);
    key(engine: ResolvedEngine, chain: string[], body: string): string;
    /**
     * Given the ordered blocks of a document, return the snippets whose chunk is
     * not cached (with their verbatimtex chain), in source order.
     */
    misses(engine: ResolvedEngine, blocks: TexBlock[]): {
        hits: number;
        misses: Snippet[];
        chainFor: Map<number, string[]>;
    };
    /**
     * Typeset a list of snippets in ONE TeX run and store the resulting chunks.
     * Snippets must be in source order; chains are emitted incrementally.
     */
    typeset(engine: ResolvedEngine, snippets: Snippet[]): Promise<TypesetResult>;
}
/**
 * The message of the `! ...` error on lines[i] (logLines). A package's or class's error goes on over
 * lines prefixed `(name)`; fontspec's first line is empty and the whole message is on them.
 */
export declare function texErrorMessage(lines: string[], i: number): string;
/**
 * A TeX log's lines as bytes, the way TeX counts them when it breaks a line: one UTF-16 unit per byte,
 * ASCII as itself and a byte from 0x80 up as U+F700 + byte (a private-use character, which no trim or
 * \s touches). pdfTeX breaks inside a letter (its 79th byte the first of two), and a decoded string
 * has lost the letter; here the lines join back into its bytes. logText decodes what is read from them.
 */
export declare function logLines(log: string | Uint8Array): string[];
/** Text from logLines' lines, decoded as UTF-8 (bytes that are not UTF-8 as U+FFFD, as texLog has them). */
export declare function logText(s: string): string;
/**
 * lines[i] (logLines) with the lines TeX broke it into, and the index of the last of them. TeX ends a
 * log line after max_print_line (79) bytes and goes on in the next; LuaTeX, in what it prints from C
 * or Lua (a font's error, luaotfload's messages), after 80. pdfTeX breaks inside a letter; LuaTeX
 * moves a letter of k bytes that would end on byte 79 or later to the next line, so its line has
 * 79 - k to 78. A line can also end at that length by itself, so an empty next line, or one that
 * opens an error's context (`l.N`, `<to be read again>`), is not joined.
 */
export declare function texLogLine(lines: string[], i: number): {
    text: string;
    last: number;
};
/**
 * The help TeX prints after an error's context: lines (logLines), lines[i] the error, lines[k] the first line after its
 * context. It follows the context at once and ends at an empty line; but a LaTeX3 message's (fontspec's:
 * "For immediate help type H <return>.") opens with an empty line and goes on over paragraphs, each ended
 * by one, to two empty lines. A paragraph break is an empty string.
 */
export declare function texErrorHelp(lines: string[], i: number, k: number, end: number): string[];
/**
 * Map TeX errors back to btex blocks: the generated .tex has one
 * `\mpxshipout% line N file` wrapper line per block; a TeX `l.<n>` line number
 * inside [wrapper, \stopmpxshipout] belongs to that block.
 */
export declare function parseTexLog(log: string | Uint8Array, tex: string, blocks: {
    block: TexBlock;
    snippet: Snippet;
}[]): Diagnostic[];
