// inline_format.js — the formatting engine: raw text → how it looks.
// Used for lines you are NOT typing on (the line you are on shows raw, like Obsidian).
// Every visible piece of text is a <span data-r="N"> where N is where that text starts in the
// raw line, so a click on a formatted line puts the cursor at the right raw place.
//
// Inside a line (also what the old app wrote):
//   **bold**  <b> <strong> \textbf{}       *italic*  _italic_  <i> <em>
//   <u>underline</u>  \underline{}         ==highlight==  <mark>
//   ~~strike~~  <s> <del>                  `code`  <code>
//   \textcolor{red}{text}                  [text](https://…)   bare https://… links
//   [[Wiki link]] / [[Note^block]] / [[Note|shown text]] → a link to that note (Interconnected_Notes/; grey if no such note)
//   $maths$ and $$maths$$ on one line are drawn by the maths engine (Math/math_engine.js)
//   \* \_ \~ \= \` \$ \[ \< \\ = the character itself
// Whole lines (also the old app's):
//   bullets: "- " "* " "+ " (drawn •) and the marks • ○ ■ ▸ – ➔ ✦ ◆ (drawn as typed)
//   numbered: "1. " "a. " "A. " "i. " "I. " (or with ")") · tasks: "- [ ] " "- [x] " (also "[ ] " without the dash)
//   "---" (or *** ___) = a divider line · "# …" headings written inside old text blocks
//   tabs or 2 spaces in front = one level deeper.
// inlineSpanAt(line, pos): the innermost **…** / $…$ / `…` … the cursor is in (for Enter = jump out,
// and to stop formatting inside maths and code).

import { renderMath } from './Math/math_engine.js';
import { splitWikiInner, resolveWikiTarget } from '../../Interconnected_Notes/link_parser.js';

function fmtAttr(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export const FORMAT_CSS = `
  .fmt-strong { font-weight: 700; }
  .fmt-em { font-style: italic; }
  .fmt-u { text-decoration: underline; text-underline-offset: 2px; }
  .fmt-s { text-decoration: line-through; opacity: 0.75; }
  .fmt-mark { background: rgba(250, 204, 21, 0.35); border-radius: 3px; padding: 0 1px; }
  [data-theme="light"] .fmt-mark { background: rgba(250, 204, 21, 0.45); }
  .fmt-code { font-family: var(--font-code); font-size: 0.86em; padding: 1px 5px; border-radius: 5px;
    background: var(--bg-secondary); border: 1px solid var(--border); }
  .fmt-link { color: var(--accent); text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
  .fmt-wiki { color: #a78bfa; text-decoration: none; } /* a link: just coloured, no line under it (owner) */
  [data-theme="light"] .fmt-wiki { color: #7c3aed; }
  a.fmt-wiki { cursor: pointer; }
  a.fmt-wiki:hover { color: #c4b5fd; }
  .fmt-wiki.is-missing { color: var(--text-dim); background: none; font-style: italic; }
  .fmt-math { cursor: text; }
  .fmt-math-display { display: block; text-align: center; }
  .blk-line.is-fmt.fmt-li { padding-left: calc(var(--lvl, 0) * 1.5em + 1.5em); }
  .fmt-marker { position: absolute; left: calc(var(--lvl, 0) * 1.5em); width: 1.3em; text-align: right;
    padding-right: 0.25em; color: var(--text-secondary); user-select: none; }
  .fmt-bullet::before { content: '•'; font-weight: 700; }
  .fmt-mark-char.is-triangle { font-size: 1.3em; line-height: 1; } /* ▸ is small in most fonts (owner) */
  .fmt-color { color: var(--c-dark); }
  [data-theme="light"] .fmt-color { color: var(--c-light); }
  .fmt-mark-char { font-size: 0.9em; }
  .blk-line.fmt-hr { display: flex; align-items: center; }
  .blk-line.fmt-codeline { font-family: var(--font-code); font-size: 0.85em; background: var(--bg-secondary); padding: 0 8px; }
  .fmt-rule { display: block; width: 100%; height: 1px; background: var(--border); }
  .fmt-task { margin: 0; width: 1em; height: 1em; vertical-align: -0.12em; accent-color: var(--accent); cursor: pointer; }
  .fmt-done { text-decoration: line-through; opacity: 0.6; }
  .blk-line.is-fmt.fmt-h { font-family: var(--font-ui); font-weight: 800; }
  .blk-line.fmt-h1 { font-size: 1.6em; } .blk-line.fmt-h2 { font-size: 1.35em; } .blk-line.fmt-h3 { font-size: 1.18em; }
  .blk-line.fmt-h4 { font-size: 1.05em; } .blk-line.fmt-h5, .blk-line.fmt-h6 { font-size: 0.95em; }
`;

function fmtEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// A run of visible text that starts at raw position r
function fmtText(text, r) {
  return text ? `<span data-r="${r}">${fmtEscape(text)}</span>` : '';
}

// Find the closing brace of a {…} group starting at `open` (the "{"), or -1
function fmtBrace(raw, open) {
  let depth = 0;
  for (let i = open; i < raw.length; i++) {
    if (raw[i] === '\\') { i++; continue; }
    if (raw[i] === '{') depth++;
    else if (raw[i] === '}' && --depth === 0) return i;
  }
  return -1;
}

const FMT_WRAPS = [
  // [opening, closing, class]  (longest first where they share a start)
  ['**', '**', 'fmt-strong'], ['~~', '~~', 'fmt-s'], ['==', '==', 'fmt-mark'],
  ['<u>', '</u>', 'fmt-u'], ['<b>', '</b>', 'fmt-strong'], ['<strong>', '</strong>', 'fmt-strong'],
  ['<i>', '</i>', 'fmt-em'], ['<em>', '</em>', 'fmt-em'], ['<mark>', '</mark>', 'fmt-mark'],
  ['<s>', '</s>', 'fmt-s'], ['<del>', '</del>', 'fmt-s'],
];
const FMT_COMMANDS = { '\\textbf': 'fmt-strong', '\\underline': 'fmt-u', '\\textit': 'fmt-em', '\\emph': 'fmt-em' };

// Format part of a line: raw text `s` that starts at raw position `base`
export function formatInline(s, base = 0) {
  let out = '';
  let run = '';
  let runStart = base;
  const flush = (next) => { out += fmtText(run, runStart); run = ''; runStart = next; };
  let i = 0;
  while (i < s.length) {
    const rest = s.slice(i);
    const at = base + i;
    let m;

    // \x = the character itself
    if (s[i] === '\\' && /[*_~=`$[\]<>\\{}#]/.test(s[i + 1] || '')) {
      flush(at + 1); run = s[i + 1]; runStart = at + 1; flush(at + 2); i += 2; continue;
    }
    // $$maths$$ (centred) and $maths$, drawn by the maths engine; the whole thing is one piece
    if (((m = /^\$\$([^$\n]+?)\$\$/.exec(rest)) || (m = /^\$(?!\s)([^$\n]+?)(?<!\s)\$/.exec(rest))) && s[i - 1] !== '\\') {
      const display = m[0].startsWith('$$');
      flush(at);
      out += `<span class="fmt-math${display ? ' fmt-math-display' : ''}" data-r="${at}" contenteditable="false">${renderMath(m[1], { display })}</span>`;
      i += m[0].length; runStart = base + i; continue;
    }
    // `code` and <code>…</code> — no formatting inside
    if ((m = /^`([^`\n]+)`/.exec(rest)) || (m = /^<code>([\s\S]*?)<\/code>/.exec(rest))) {
      const open = rest.startsWith('`') ? 1 : 6;
      flush(at); out += `<code class="fmt-code">${fmtText(m[1], at + open)}</code>`; i += m[0].length; runStart = base + i; continue;
    }
    // [[Wiki link]]
    if ((m = /^\[\[([^\]\n]+)\]\]/.exec(rest))) {
      // a link to another note (Interconnected_Notes/): click (reading) or Ctrl+click (editing) → reader panel
      const { title: wikiTitle, blockRef, alias } = splitWikiInner(m[1]);
      const target = resolveWikiTarget(wikiTitle);
      // [[Note|shown text]]: only the shown text appears (its raw position kept for the cursor)
      const barAt = m[1].indexOf('|');
      const shownRaw = barAt === -1 ? m[1] : m[1].slice(barAt + 1);
      const shownAt = barAt === -1 ? at + 2 : at + 2 + barAt + 1;
      const shown = alias ? fmtText(shownRaw, shownAt) : fmtText(m[1], at + 2);
      flush(at);
      out += target
        ? `<a class="fmt-wiki notes-wikilink" href="#Notes?id=${encodeURIComponent(target.id)}${blockRef ? `&goto=${encodeURIComponent(blockRef)}` : ''}" data-note-id="${fmtAttr(target.id)}" data-block-ref="${fmtAttr(blockRef)}" title="Open “${fmtAttr(target.title || 'Untitled')}” (editing: Ctrl+click)">${shown}</a>`
        : `<span class="fmt-wiki is-missing" title="No note “${fmtAttr(wikiTitle)}” yet">${shown}</span>`;
      i += m[0].length; runStart = base + i; continue;
    }
    // [text](url)
    if ((m = /^\[([^\]\n]+)\]\(([^)\s]+)\)/.exec(rest))) {
      flush(at); out += `<a class="fmt-link" href="${fmtEscape(m[2])}" target="_blank" rel="noopener">${formatInline(m[1], at + 1)}</a>`;
      i += m[0].length; runStart = base + i; continue;
    }
    // bare links
    if ((m = /^https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]]/.exec(rest)) && !/[\w/]$/.test(s.slice(0, i))) {
      flush(at); out += `<a class="fmt-link" href="${fmtEscape(m[0])}" target="_blank" rel="noopener">${fmtText(m[0], at)}</a>`;
      i += m[0].length; runStart = base + i; continue;
    }
    // \textcolor{colour}{text}
    if ((m = /^\\textcolor\{([#a-zA-Z0-9|]+)\}\{/.exec(rest))) {
      const close = fmtBrace(s, i + m[0].length - 1);
      if (close > 0) {
        const [light, dark] = m[1].split('|'); // "light|dark": each theme its own shade (like the maths)
        flush(at);
        out += `<span class="fmt-color" style="--c-light:${fmtEscape(light)};--c-dark:${fmtEscape(dark || light)}">${formatInline(s.slice(i + m[0].length, close), at + m[0].length)}</span>`;
        i = close + 1; runStart = base + i; continue;
      }
    }
    // \textbf{} \underline{} \textit{} \emph{}
    if ((m = /^(\\[a-z]+)\{/.exec(rest)) && FMT_COMMANDS[m[1]]) {
      const close = fmtBrace(s, i + m[0].length - 1);
      if (close > 0) {
        flush(at);
        out += `<span class="${FMT_COMMANDS[m[1]]}">${formatInline(s.slice(i + m[0].length, close), at + m[0].length)}</span>`;
        i = close + 1; runStart = base + i; continue;
      }
    }
    // **bold** ~~strike~~ ==highlight== and the HTML-like tags
    const wrap = FMT_WRAPS.find(([open]) => rest.startsWith(open));
    if (wrap) {
      const [open, close, cls] = wrap;
      const end = s.indexOf(close, i + open.length);
      if (end > i + open.length && !/\s/.test(s[i + open.length]) || (end > i + open.length && open.startsWith('<'))) {
        flush(at);
        out += `<span class="${cls}">${formatInline(s.slice(i + open.length, end), at + open.length)}</span>`;
        i = end + close.length; runStart = base + i; continue;
      }
    }
    // *italic* (not part of **) and _italic_ (only at word edges, so snake_case stays)
    if ((m = /^\*(?![\s*])([^*\n]+?)(?<!\s)\*(?!\*)/.exec(rest)) || ((m = /^_(?![\s_])([^_\n]+?)(?<!\s)_(?![\w])/.exec(rest)) && !/\w$/.test(s.slice(0, i)))) {
      flush(at); out += `<span class="fmt-em">${formatInline(m[1], at + 1)}</span>`; i += m[0].length; runStart = base + i; continue;
    }

    run += s[i];
    i++;
  }
  flush(base + s.length);
  return out;
}

export const BULLET_MARKS = ['•', '○', '■', '▸', '–', '➔', '✦', '◆'];
export const NUMBER_STYLES = ['1', 'a', 'A', 'i', 'I']; // 1. 2. 3. · a. b. c. · A. B. C. · i. ii. iii. · I. II. III.

function romanFrom(n) {
  const r = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
  let out = '';
  for (const [v, s] of r) while (n >= v) { out += s; n -= v; }
  return out;
}
function romanTo(s) {
  const v = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };
  let n = 0;
  const t = s.toLowerCase();
  for (let i = 0; i < t.length; i++) n += (v[t[i + 1]] || 0) > v[t[i]] ? -v[t[i]] : v[t[i]];
  return n;
}

// The label of item number n (1-based) in a numbering style
export function numberLabel(style, n) {
  if (style === 'a') return String.fromCharCode(96 + ((n - 1) % 26) + 1);
  if (style === 'A') return String.fromCharCode(64 + ((n - 1) % 26) + 1);
  if (style === 'i') return romanFrom(n);
  if (style === 'I') return romanFrom(n).toUpperCase();
  return String(n);
}

// Style + position of a numbered mark ("iv" → i, 4 · "c" → a, 3 · "12" → 1, 12)
function numberRead(label) {
  if (/^\d+$/.test(label)) return { style: '1', n: Number(label) };
  if (/^[ivxlcdm]+$/.test(label) && (label.length > 1 || label === 'i')) return { style: 'i', n: romanTo(label) };
  if (/^[IVXLCDM]+$/.test(label) && (label.length > 1 || label === 'I')) return { style: 'I', n: romanTo(label) };
  if (/^[a-z]$/.test(label)) return { style: 'a', n: label.charCodeAt(0) - 96 };
  return { style: 'A', n: label.charCodeAt(0) - 64 };
}

// What kind of line this is, for Enter (continue the list) and Tab (indent).
// Returns { indent, marker, rest, kind: 'bullet'|'number'|'task'|'rule'|'', bullet, style, number, sep, done }
export function lineShape(line) {
  let m;
  if ((m = /^(\s*)(?:([-*+]) )?\[( |x|X)\] (.*)$/.exec(line))) {
    return { indent: m[1], marker: `${m[2] ? `${m[2]} ` : ''}[${m[3]}] `, rest: m[4], kind: 'task', done: m[3] !== ' ', boxAt: m[1].length + (m[2] ? 3 : 1) };
  }
  if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) return { indent: '', marker: line, rest: '', kind: 'rule' };
  if ((m = /^(\s*)([-*+•○■▸–➔✦◆]) (.*)$/.exec(line))) return { indent: m[1], marker: `${m[2]} `, rest: m[3], kind: 'bullet', bullet: m[2] };
  if ((m = /^(\s*)(\d+|[a-zA-Z]|[ivxlcdm]+|[IVXLCDM]+)([.)]) (.*)$/.exec(line))) {
    const r = numberRead(m[2]);
    return { indent: m[1], marker: `${m[2]}${m[3]} `, rest: m[4], kind: 'number', style: r.style, number: r.n, label: m[2], sep: m[3] };
  }
  return { indent: '', marker: '', rest: line, kind: '' };
}

// The innermost formatting the raw position `pos` of a line is inside, or null:
// { kind, innerStart, innerEnd, end } (end = just after the closing mark)
const SPAN_PATTERNS = [
  ['maths', /(?<!\\)\$([^$\n]*)\$/g, 1], ['code', /`([^`\n]*)`/g, 1], ['bold', /\*\*(.*?)\*\*/g, 2],
  ['strike', /~~(.*?)~~/g, 2], ['highlight', /==(.*?)==/g, 2], ['underline', /<u>(.*?)<\/u>/g, 3],
  ['italic', /(?<!\*)\*(?!\*)([^*\n]*?)\*(?!\*)/g, 1],
];
export function inlineSpanAt(line, pos) {
  let best = null;
  SPAN_PATTERNS.forEach(([kind, re, open]) => {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(line)) !== null) {
      const innerStart = m.index + open;
      const innerEnd = innerStart + m[1].length;
      if (pos >= innerStart && pos <= innerEnd && (!best || innerEnd - innerStart < best.innerEnd - best.innerStart)) {
        best = { kind, innerStart, innerEnd, end: m.index + m[0].length };
      }
      if (m[0].length === 0) re.lastIndex++;
    }
  });
  return best;
}

// How deep a list line is: each tab or 2 spaces = one level
function fmtLevel(indent) {
  let spaces = 0;
  for (const c of indent) spaces += c === '\t' ? 2 : 1;
  return Math.floor(spaces / 2);
}

// A line inside ``` fences (code kept in a text block until the code block exists): shown as typed
export function formatCodeLine(line) {
  return { html: fmtText(line, 0), classes: ['fmt-codeline'], level: 0 };
}

// Format a whole line. Returns { html, classes, level }
export function formatLine(line) {
  const shape = lineShape(line);
  if (shape.kind) {
    const start = shape.indent.length + shape.marker.length;
    const level = fmtLevel(shape.indent);
    let marker = '';
    if (shape.kind === 'rule') return { html: '<span class="fmt-rule" contenteditable="false"></span>', classes: ['fmt-hr'], level: 0 };
    if (shape.kind === 'bullet') {
      marker = /[-*+]/.test(shape.bullet) ? '<span class="fmt-marker fmt-bullet" contenteditable="false"></span>'
        : `<span class="fmt-marker fmt-mark-char${shape.bullet === '▸' ? ' is-triangle' : ''}" contenteditable="false">${fmtEscape(shape.bullet)}</span>`;
    }
    if (shape.kind === 'number') marker = `<span class="fmt-marker" contenteditable="false">${fmtEscape(shape.label)}${fmtEscape(shape.sep)}</span>`;
    if (shape.kind === 'task') {
      const box = shape.boxAt; // where " " / "x" sits in the raw line
      marker = `<span class="fmt-marker" contenteditable="false"><input type="checkbox" class="fmt-task" data-box="${box}"${shape.done ? ' checked' : ''} tabindex="-1" aria-label="Done"></span>`;
    }
    const body = formatInline(shape.rest, start);
    return { html: marker + (shape.done ? `<span class="fmt-done">${body}</span>` : body), classes: ['fmt-li'], level };
  }
  const h = /^(#{1,6}) (.*)$/.exec(line);
  if (h) return { html: formatInline(h[2], h[1].length + 1), classes: ['fmt-h', `fmt-h${h[1].length}`], level: 0 };
  return { html: formatInline(line, 0), classes: [], level: 0 };
}
