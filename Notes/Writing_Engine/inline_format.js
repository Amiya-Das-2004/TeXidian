// inline_format.js — the formatting engine: raw text → how it looks.
// Lines are drawn; on the line being typed on (the LIVE line) only the piece the cursor touches shows its
// code — "$\omega$|" is code until a space is typed, then ω (owner, 2026-12-24; was: the whole line raw).
// Every visible piece of text is a <span data-r="N"> where N is where that text starts in the
// raw line, so a click on a formatted line puts the cursor at the right raw place.
//
// Inside a line (also what the old app wrote):
//   **bold**  <b> <strong> \textbf{}       *italic*  _italic_  <i> <em>
//   <u>underline</u>  \underline{}         ==highlight==  <mark>
//   sizes (owner, 2027-01-01, LaTeX's names and steps): \tiny \scriptsize \footnotesize \small \normalsize \large
//   \Large \LARGE \huge \Huge — as \Large{text} or {\Large text}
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
  .fmt-size { line-height: 1.25; }
  .fmt-size-tiny { font-size: 0.5em; } .fmt-size-scriptsize { font-size: 0.7em; } .fmt-size-footnotesize { font-size: 0.8em; }
  .fmt-size-small { font-size: 0.9em; } .fmt-size-normalsize { font-size: 1em; } .fmt-size-large { font-size: 1.2em; }
  .fmt-size-Large { font-size: 1.44em; } .fmt-size-LARGE { font-size: 1.728em; } .fmt-size-huge { font-size: 2.074em; } .fmt-size-Huge { font-size: 2.488em; }
  .fmt-s { text-decoration: line-through; opacity: 0.75; }
  .fmt-mark { background: rgba(250, 204, 21, 0.35); border-radius: 3px; padding: 0 1px; }
  [data-theme="light"] .fmt-mark { background: rgba(250, 204, 21, 0.45); }
  .fmt-code { font-family: var(--font-code); font-size: 0.86em; padding: 1px 5px; border-radius: 5px;
    background: var(--bg-secondary); border: 1px solid var(--border); }
  .fmt-link { color: var(--accent); text-decoration: none; cursor: pointer; } /* owner, 2026-12-24: a link is just coloured, no line under it */
  .fmt-link:hover { filter: brightness(1.15); }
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
export const FMT_SIZES = ['tiny', 'scriptsize', 'footnotesize', 'small', 'normalsize', 'large', 'Large', 'LARGE', 'huge', 'Huge'];
FMT_SIZES.forEach((n) => { FMT_COMMANDS[`\\${n}`] = `fmt-size fmt-size-${n}`; }); // \Large{text}
const FMT_SIZE_GROUP = new RegExp(`^\\{\\\\(${FMT_SIZES.join('|')})\\s+`); // {\Large text}

// Format part of a line: raw text `s` that starts at raw position `base`.
// opt (the LIVE line — the one being typed on; owner, 2026-12-24):
//   live: true  → every drawn piece carries its own code in data-src (caret.js reads the line back from it)
//   rawAt: N    → the piece the cursor touches (N inside it or at either edge) is shown as its code;
//                 opt.rawTok = [start, end] of that piece
export function formatInline(s, base = 0, opt = null) {
  let out = '';
  let run = '';
  let runStart = base;
  const flush = (next) => { out += fmtText(run, runStart); run = ''; runStart = next; };
  const live = Boolean(opt && opt.live);
  const src = text => (live ? ` data-src="${fmtAttr(text)}"` : '');
  // the cursor touches s[i, i+len): show that code as typed
  // (opt.rawFrom / rawTo: a finished selection — every piece it touches shows its code; owner, 2026-12-24)
  const from = opt ? (opt.rawFrom != null ? opt.rawFrom : opt.rawAt) : null;
  const to = opt ? (opt.rawTo != null ? opt.rawTo : opt.rawAt) : null;
  const asCode = (i, len) => {
    if (from == null) return false;
    const a = base + i;
    if (to < a || from > a + len) return false;
    flush(a);
    out += `<span data-r="${a}" class="fmt-rawtok">${fmtEscape(s.slice(i, i + len))}</span>`;
    opt.rawTok = [a, a + len];
    opt.rawToks = (opt.rawToks || []).concat([[a, a + len]]);
    return true;
  };
  let i = 0;
  while (i < s.length) {
    const rest = s.slice(i);
    const at = base + i;
    let m;

    // \x = the character itself
    if (s[i] === '\\' && /[*_~=`$[\]<>\\{}#]/.test(s[i + 1] || '')) {
      if (asCode(i, 2)) { i += 2; runStart = base + i; continue; }
      if (live) { flush(at); out += `<span data-r="${at + 1}"${src(s.slice(i, i + 2))}>${fmtEscape(s[i + 1])}</span>`; i += 2; runStart = base + i; continue; }
      flush(at + 1); run = s[i + 1]; runStart = at + 1; flush(at + 2); i += 2; continue;
    }
    // $$maths$$ (centred) and $maths$, drawn by the maths engine; the whole thing is one piece
    if (((m = /^\$\$([^$\n]+?)\$\$/.exec(rest)) || (m = /^\$(?!\s)([^$\n]+?)(?<!\s)\$/.exec(rest))) && s[i - 1] !== '\\') {
      const display = m[0].startsWith('$$');
      if (asCode(i, m[0].length)) { i += m[0].length; runStart = base + i; continue; }
      flush(at);
      out += `<span class="fmt-math${display ? ' fmt-math-display' : ''}" data-r="${at}" data-len="${m[0].length}"${src(m[0])} contenteditable="false">${renderMath(m[1], { display })}</span>`;
      i += m[0].length; runStart = base + i; continue;
    }
    // `code` and <code>…</code> — no formatting inside
    if ((m = /^`([^`\n]+)`/.exec(rest)) || (m = /^<code>([\s\S]*?)<\/code>/.exec(rest))) {
      const open = rest.startsWith('`') ? 1 : 6;
      if (asCode(i, m[0].length)) { i += m[0].length; runStart = base + i; continue; }
      flush(at); out += `<code class="fmt-code"${src(m[0])}>${fmtText(m[1], at + open)}</code>`; i += m[0].length; runStart = base + i; continue;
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
      if (asCode(i, m[0].length)) { i += m[0].length; runStart = base + i; continue; }
      flush(at);
      out += target
        ? `<a class="fmt-wiki notes-wikilink"${src(m[0])} href="#Notes?id=${encodeURIComponent(target.id)}${blockRef ? `&goto=${encodeURIComponent(blockRef)}` : ''}" data-note-id="${fmtAttr(target.id)}" data-block-ref="${fmtAttr(blockRef)}" title="Open “${fmtAttr(target.title || 'Untitled')}” (editing: Ctrl+click)">${shown}</a>`
        : `<span class="fmt-wiki is-missing"${src(m[0])} title="No note “${fmtAttr(wikiTitle)}” yet">${shown}</span>`;
      i += m[0].length; runStart = base + i; continue;
    }
    // [text](url) — [long text|shown words](url) shows only the words after the last "|" (owner, 2026-12-24; like [[Note|name]])
    if ((m = /^\[([^\]\n]+)\]\(([^)\s]+)\)/.exec(rest))) {
      if (asCode(i, m[0].length)) { i += m[0].length; runStart = base + i; continue; }
      const bar = m[1].lastIndexOf('|');
      const shownText = bar === -1 ? m[1] : m[1].slice(bar + 1);
      const shownAt = bar === -1 ? at + 1 : at + 1 + bar + 1;
      flush(at); out += `<a class="fmt-link"${src(m[0])} href="${fmtEscape(m[2])}" target="_blank" rel="noopener"${bar === -1 ? '' : ` title="${fmtAttr(m[1].slice(0, bar))}"`}>${formatInline(shownText, shownAt)}</a>`;
      i += m[0].length; runStart = base + i; continue;
    }
    // bare links
    if ((m = /^https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]]/.exec(rest)) && !/[\w/]$/.test(s.slice(0, i))) {
      if (asCode(i, m[0].length)) { i += m[0].length; runStart = base + i; continue; }
      flush(at); out += `<a class="fmt-link"${src(m[0])} href="${fmtEscape(m[0])}" target="_blank" rel="noopener">${fmtText(m[0], at)}</a>`;
      i += m[0].length; runStart = base + i; continue;
    }
    // \textcolor{colour}{text}
    if ((m = /^\\textcolor\{([#a-zA-Z0-9|]+)\}\{/.exec(rest))) {
      const close = fmtBrace(s, i + m[0].length - 1);
      if (close > 0) {
        const [light, dark] = m[1].split('|'); // "light|dark": each theme its own shade (like the maths)
        if (asCode(i, close + 1 - i)) { i = close + 1; runStart = base + i; continue; }
        flush(at);
        out += `<span class="fmt-color"${src(s.slice(i, close + 1))} style="--c-light:${fmtEscape(light)};--c-dark:${fmtEscape(dark || light)}">${formatInline(s.slice(i + m[0].length, close), at + m[0].length)}</span>`;
        i = close + 1; runStart = base + i; continue;
      }
    }
    // {\Large text}: a size for what is inside the braces
    if ((m = FMT_SIZE_GROUP.exec(rest))) {
      const close = fmtBrace(s, i);
      if (close > 0) {
        if (asCode(i, close + 1 - i)) { i = close + 1; runStart = base + i; continue; }
        flush(at);
        out += `<span class="fmt-size fmt-size-${m[1]}"${src(s.slice(i, close + 1))}>${formatInline(s.slice(i + m[0].length, close), at + m[0].length)}</span>`;
        i = close + 1; runStart = base + i; continue;
      }
    }
    // \textbf{} \underline{} \textit{} \emph{} and the sizes \Large{} …
    if ((m = /^(\\[A-Za-z]+)\{/.exec(rest)) && FMT_COMMANDS[m[1]]) {
      const close = fmtBrace(s, i + m[0].length - 1);
      if (close > 0) {
        if (asCode(i, close + 1 - i)) { i = close + 1; runStart = base + i; continue; }
        flush(at);
        out += `<span class="${FMT_COMMANDS[m[1]]}"${src(s.slice(i, close + 1))}>${formatInline(s.slice(i + m[0].length, close), at + m[0].length)}</span>`;
        i = close + 1; runStart = base + i; continue;
      }
    }
    // **bold** ~~strike~~ ==highlight== and the HTML-like tags
    const wrap = FMT_WRAPS.find(([open]) => rest.startsWith(open));
    if (wrap) {
      const [open, close, cls] = wrap;
      const end = s.indexOf(close, i + open.length);
      if (end > i + open.length && !/\s/.test(s[i + open.length]) || (end > i + open.length && open.startsWith('<'))) {
        if (asCode(i, end + close.length - i)) { i = end + close.length; runStart = base + i; continue; }
        flush(at);
        out += `<span class="${cls}"${src(s.slice(i, end + close.length))}>${formatInline(s.slice(i + open.length, end), at + open.length)}</span>`;
        i = end + close.length; runStart = base + i; continue;
      }
    }
    // *italic* (not part of **) and _italic_ (only at word edges, so snake_case stays)
    if ((m = /^\*(?![\s*])([^*\n]+?)(?<!\s)\*(?!\*)/.exec(rest)) || ((m = /^_(?![\s_])([^_\n]+?)(?<!\s)_(?![\w])/.exec(rest)) && !/\w$/.test(s.slice(0, i)))) {
      if (asCode(i, m[0].length)) { i += m[0].length; runStart = base + i; continue; }
      flush(at); out += `<span class="fmt-em"${src(m[0])}>${formatInline(m[1], at + 1)}</span>`; i += m[0].length; runStart = base + i; continue;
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

// Every formatted piece of a line: [{ start, innerStart, innerEnd, end }] — a selection that covers a
// piece's whole visible part takes its marks too when copied (owner, 2026-12-24)
const TOKEN_PATTERNS = [
  [/(?<!\\)\$\$([^$\n]+?)\$\$/g, 2, 2], [/(?<!\\)\$([^$\n]+?)\$/g, 1, 1], [/`([^`\n]+)`/g, 1, 1],
  [/\*\*(.+?)\*\*/g, 2, 2], [/~~(.+?)~~/g, 2, 2], [/==(.+?)==/g, 2, 2], [/<u>(.+?)<\/u>/g, 3, 4],
  [/(?<!\*)\*(?![\s*])([^*\n]+?)\*(?!\*)/g, 1, 1], [/\\textcolor\{[^}]*\}\{([^}\n]*)\}/g, null, 1],
  [/\\(?:textbf|underline|textit|emph|tiny|scriptsize|footnotesize|small|normalsize|large|Large|LARGE|huge|Huge)\{([^}\n]*)\}/g, null, 1],
  [/\{\\(?:tiny|scriptsize|footnotesize|small|normalsize|large|Large|LARGE|huge|Huge)\s+([^}\n]*)\}/g, null, 1], [/\[\[([^\]\n]+)\]\]/g, 2, 2], [/\[([^\]\n]+)\]\([^)\s]+\)/g, 1, null],
];
export function inlineTokens(line) {
  const out = [];
  TOKEN_PATTERNS.forEach(([re, open, close]) => {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(line)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      const innerStart = open == null ? end - (close || 0) - m[1].length : start + open;
      const innerEnd = innerStart + m[1].length;
      out.push({ start, innerStart, innerEnd, end });
    }
  });
  return out;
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

// Format a whole line. Returns { html, classes, level }.
// opt { live, rawAt } — the line being typed on (see formatInline); returns also rawTok ([start, end] of the
// piece shown as code) or fullRaw: true (the cursor is on a list mark, a "# " heading, a "---" rule:
// that line is shown fully raw, as before).
export function formatLine(line, opt = null) {
  const live = Boolean(opt && opt.live);
  const at = opt ? (opt.rawFrom != null ? opt.rawFrom : (opt.rawAt != null ? opt.rawAt : null)) : null;
  const atTo = opt ? (opt.rawTo != null ? opt.rawTo : at) : null;
  const shape = lineShape(line);
  if (shape.kind) {
    const start = shape.indent.length + shape.marker.length;
    const level = fmtLevel(shape.indent);
    if (live && at != null && (shape.kind === 'rule' || at <= start)) return { fullRaw: true }; // the cursor on (or right after) the mark
    const pre = live ? ` data-src="${fmtAttr(line.slice(0, start))}"` : '';
    let marker = '';
    if (shape.kind === 'rule') return { html: `<span class="fmt-rule"${live ? ` data-src="${fmtAttr(line)}"` : ''} contenteditable="false"></span>`, classes: ['fmt-hr'], level: 0 };
    if (shape.kind === 'bullet') {
      marker = /[-*+]/.test(shape.bullet) ? `<span class="fmt-marker fmt-bullet"${pre} contenteditable="false"></span>`
        : `<span class="fmt-marker fmt-mark-char${shape.bullet === '▸' ? ' is-triangle' : ''}"${pre} contenteditable="false">${fmtEscape(shape.bullet)}</span>`;
    }
    if (shape.kind === 'number') marker = `<span class="fmt-marker"${pre} contenteditable="false">${fmtEscape(shape.label)}${fmtEscape(shape.sep)}</span>`;
    if (shape.kind === 'task') {
      const box = shape.boxAt; // where " " / "x" sits in the raw line
      marker = `<span class="fmt-marker"${pre} contenteditable="false"><input type="checkbox" class="fmt-task" data-box="${box}"${shape.done ? ' checked' : ''} tabindex="-1" aria-label="Done"></span>`;
    }
    const o = live ? { live: true, rawFrom: at, rawTo: atTo } : null;
    const body = formatInline(shape.rest, start, o);
    return { html: marker + (shape.done ? `<span class="fmt-done">${body}</span>` : body), classes: ['fmt-li'], level, rawTok: o && o.rawTok, rawToks: o && o.rawToks };
  }
  const h = /^(#{1,6}) (.*)$/.exec(line);
  if (h) {
    if (live && at != null) return { fullRaw: true };
    const pre = live ? `<span class="fmt-pre" data-src="${fmtAttr(h[1] + ' ')}" contenteditable="false"></span>` : '';
    return { html: pre + formatInline(h[2], h[1].length + 1, live ? { live: true } : null), classes: ['fmt-h', `fmt-h${h[1].length}`], level: 0 };
  }
  const o = live ? { live: true, rawFrom: at, rawTo: atTo } : null;
  return { html: formatInline(line, 0, o), classes: [], level: 0, rawTok: o && o.rawTok, rawToks: o && o.rawToks };
}
