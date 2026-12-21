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
//   [[Wiki link]] (shown as a chip; it opens notes in a later step)
//   $maths$ and $$maths$$ on one line are drawn by the maths engine (Math/math_engine.js)
//   \* \_ \~ \= \` \$ \[ \< \\ = the character itself
// Whole lines: "- " "* " "+ " bullets, "1. " "1) " numbered, "- [ ] " / "- [x] " tasks,
// "# …" headings written inside old text blocks; tabs or 2 spaces in front = one level deeper.

import { renderMath } from './Math/math_engine.js';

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
  .fmt-wiki { color: #a78bfa; background: rgba(167, 139, 250, 0.12); border-radius: 5px; padding: 0 4px; }
  .fmt-math { cursor: text; }
  .fmt-math-display { display: block; text-align: center; }
  .blk-line.is-fmt.fmt-li { padding-left: calc(var(--lvl, 0) * 1.5em + 1.5em); }
  .fmt-marker { position: absolute; left: calc(var(--lvl, 0) * 1.5em); width: 1.3em; text-align: right;
    padding-right: 0.25em; color: var(--text-secondary); user-select: none; }
  .fmt-bullet::before { content: '•'; font-weight: 700; }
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
      flush(at); out += `<span class="fmt-wiki">${fmtText(m[1], at + 2)}</span>`; i += m[0].length; runStart = base + i; continue;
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
        const colour = m[1].split('|')[0];
        flush(at);
        out += `<span style="color:${fmtEscape(colour)}">${formatInline(s.slice(i + m[0].length, close), at + m[0].length)}</span>`;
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

// What kind of line this is, for Enter (continue the list) and Tab (indent).
// Returns { indent, marker, rest, kind: 'bullet'|'number'|'task'|'' , number, done }
export function lineShape(line) {
  let m;
  if ((m = /^(\s*)([-*+]) \[( |x|X)\] (.*)$/.exec(line))) {
    return { indent: m[1], marker: `${m[2]} [${m[3]}] `, rest: m[4], kind: 'task', done: m[3] !== ' ' };
  }
  if ((m = /^(\s*)([-*+]) (.*)$/.exec(line))) return { indent: m[1], marker: `${m[2]} `, rest: m[3], kind: 'bullet' };
  if ((m = /^(\s*)(\d+)([.)]) (.*)$/.exec(line))) return { indent: m[1], marker: `${m[2]}${m[3]} `, rest: m[4], kind: 'number', number: Number(m[2]), sep: m[3] };
  return { indent: '', marker: '', rest: line, kind: '' };
}

// How deep a list line is: each tab or 2 spaces = one level
function fmtLevel(indent) {
  let spaces = 0;
  for (const c of indent) spaces += c === '\t' ? 2 : 1;
  return Math.floor(spaces / 2);
}

// Format a whole line. Returns { html, classes, level }
export function formatLine(line) {
  const shape = lineShape(line);
  if (shape.kind) {
    const start = shape.indent.length + shape.marker.length;
    const level = fmtLevel(shape.indent);
    let marker = '';
    if (shape.kind === 'bullet') marker = '<span class="fmt-marker fmt-bullet" contenteditable="false"></span>';
    if (shape.kind === 'number') marker = `<span class="fmt-marker" contenteditable="false">${shape.number}${fmtEscape(shape.sep)}</span>`;
    if (shape.kind === 'task') {
      const box = shape.indent.length + 3; // where " " / "x" sits in the raw line
      marker = `<span class="fmt-marker" contenteditable="false"><input type="checkbox" class="fmt-task" data-box="${box}"${shape.done ? ' checked' : ''} tabindex="-1" aria-label="Done"></span>`;
    }
    const body = formatInline(shape.rest, start);
    return { html: marker + (shape.done ? `<span class="fmt-done">${body}</span>` : body), classes: ['fmt-li'], level };
  }
  const h = /^(#{1,6}) (.*)$/.exec(line);
  if (h) return { html: formatInline(h[2], h[1].length + 1), classes: ['fmt-h', `fmt-h${h[1].length}`], level: 0 };
  return { html: formatInline(line, 0), classes: [], level: 0 };
}
