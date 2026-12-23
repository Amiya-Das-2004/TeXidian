/**
 * texutils.ts — what BibTeX's .blg and makeindex's .ilg say, as diagnostics.
 * The programs themselves are bibtex.wasm and makeindex.wasm, run by core.ts
 * through texengine.ts's runTex like any TeX engine.
 */
import type { Diagnostic } from './types.js';
/**
 * BibTeX's transcript. A warning is `Warning--...`, sometimes followed by
 * `--line N of file F`; an error names its place after three dashes, on its own
 * line or the next one (`I couldn't open database file x.bib` / `---line 6 of file doc.aux`,
 * `Repeated entry---line 1 of file refs.bib`, `I found no style file---while reading file doc.aux`).
 */
export declare function parseBibtexLog(blg: string): Diagnostic[];
/**
 * makeindex's transcript: `!! Input index error (file = doc.idx, line = 40):` or
 * `## Warning (input = doc.idx, line = 39; output = doc.ind, line = 54):`, each
 * followed by `   -- message`; `!! Input style error` likewise for the .ist.
 */
export declare function parseMakeindexLog(ilg: string): Diagnostic[];
