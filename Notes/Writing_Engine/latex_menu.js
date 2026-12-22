// latex_menu.js — right-click menu in the equation's and the table's code (owner, 2026-12-22).
// Right-click in the code → a small menu (Shift + right-click: the browser's own menu):
//   Format code — tidies the LaTeX: \begin / \end, \hline-like rules and each row ("\\") on their own
//     lines, the inside of environments indented by 2 spaces, the "&" columns lined up, extra spaces and
//     empty lines removed. Markdown tables: the "|" columns lined up.
//   Wrap the selection — \frac{…}{}, \sqrt{…}, \left( … \right), \text{…}, \mathbf{…}, and (equations)
//     \begin{aligned} … \end{aligned}. With nothing selected, an empty one is put in at the cursor.
//   Table (table code only) — insert a row below the current row, add a column at the end, add \hline
//     under the current row.
// Changes go in through the browser's own typing (Ctrl+Z undoes them) and count as typing in the block.
// attachLatexMenu(textarea, { kind: 'equation' | 'table' })

import { openPopupMenu } from '../../src/Common/popup_menu.js';

const LATEX_RULES = /^\\(hline|toprule|midrule|bottomrule|cline\{[^}]*\}|cmidrule(\([^)]*\))?\{[^}]*\})\s*/;

// Put text in place of [from, to] the way typing would (so Ctrl+Z works), then select [selFrom, selTo]
function latexReplace(ta, from, to, text, selFrom, selTo) {
  ta.focus();
  ta.setSelectionRange(from, to);
  let done = false;
  try { done = document.execCommand('insertText', false, text); } catch (_) { done = false; }
  if (!done) {
    ta.setRangeText(text, from, to, 'end');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  if (selFrom != null) ta.setSelectionRange(selFrom, selTo == null ? selFrom : selTo);
}

// Split a row at its top-level "&" (not \&, not inside { })
function latexCells(row) {
  const cells = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === '\\' && i + 1 < row.length) { cur += ch + row[i + 1]; i++; continue; }
    if (ch === '{') depth++;
    if (ch === '}') depth = Math.max(0, depth - 1);
    if (ch === '&' && depth === 0) { cells.push(cur); cur = ''; continue; }
    cur += ch;
  }
  cells.push(cur);
  return cells;
}

// Line up the "&" columns of a run of rows (each "a & b & c \\")
function latexAlignRows(rows, indent) {
  const parsed = rows.map((r) => {
    const m = /^(.*?)(\s*\\\\(\[[^\]]*\])?)?\s*$/.exec(r.trim());
    return { cells: latexCells(m[1]).map(c => c.trim()), end: m[2] ? ` ${m[2].trim()}` : '' };
  });
  const widths = [];
  parsed.forEach(p => p.cells.forEach((c, i) => { widths[i] = Math.max(widths[i] || 0, c.length); }));
  // "&=" stays together (aligned equations); other cells get " & "
  return parsed.map(p => indent + p.cells.map((c, i) => {
    const cell = i < p.cells.length - 1 ? c.padEnd(widths[i]) : c;
    return i === 0 ? cell : (/^[=<>]/.test(c) ? `&${cell}` : `& ${cell}`);
  }).join(' ').replace(/ +$/, '') + p.end);
}

// Markdown table: line up the "|" columns
function latexFormatMarkdown(code) {
  const lines = code.trim().split('\n').map(l => l.trim()).filter(Boolean);
  const rows = lines.map(l => l.replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
  const widths = [];
  rows.forEach((r, ri) => r.forEach((c, i) => {
    const need = ri === 1 ? 3 + (c.startsWith(':') ? 1 : 0) + (c.endsWith(':') ? 1 : 0) : c.length;
    widths[i] = Math.max(widths[i] || 3, need);
  }));
  return rows.map((r, ri) => `| ${r.map((c, i) => {
    if (ri === 1) { // the --- line keeps its alignment marks
      const left = c.startsWith(':');
      const right = c.endsWith(':');
      return `${left ? ':' : ''}${'-'.repeat(Math.max(3, widths[i] - (left ? 1 : 0) - (right ? 1 : 0)))}${right ? ':' : ''}`;
    }
    return c.padEnd(widths[i]);
  }).join(' | ')} |`).join('\n');
}

// Tidy LaTeX code (see the top of this file)
export function formatLatexCode(code) {
  const src = String(code || '');
  if (/^\s*\|/.test(src) && /\n\s*\|?\s*:?-{3,}/.test(src)) return latexFormatMarkdown(src);
  // 1. one piece per line: \begin{…}, \end{…}, rules, rows ending in \\ (with an optional [2pt])
  let text = src.replace(/\r\n?/g, '\n')
    .replace(/[ \t]*(\\begin\{[^}]*\}(\{[^}]*\}|\[[^\]]*\])*)[ \t]*/g, '\n$1\n')
    .replace(/[ \t]*(\\end\{[^}]*\})[ \t]*/g, '\n$1\n')
    .replace(/(\\\\(\[[^\]]*\])?)[ \t]*(?!\n)/g, '$1\n')
    .replace(/[ \t]*(\\(hline|toprule|midrule|bottomrule)\b|\\cline\{[^}]*\})[ \t]*/g, '\n$1\n');
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  // 2. indent by \begin / \end depth, and line up the & of each run of rows
  const out = [];
  let depth = 0;
  let run = [];
  const flush = () => { if (run.length) { out.push(...latexAlignRows(run, '  '.repeat(depth))); run = []; } };
  lines.forEach((line) => {
    if (/^\\end\{/.test(line)) { flush(); depth = Math.max(0, depth - 1); out.push('  '.repeat(depth) + line); return; }
    if (/^\\begin\{/.test(line)) { flush(); out.push('  '.repeat(depth) + line); depth++; return; }
    if (LATEX_RULES.test(line) || !line) { flush(); out.push(line ? '  '.repeat(depth) + line : ''); return; }
    if (latexCells(line).length > 1 || /\\\\(\[[^\]]*\])?\s*$/.test(line)) { run.push(line); return; }
    flush();
    out.push('  '.repeat(depth) + line.replace(/[ \t]{2,}/g, ' '));
  });
  flush();
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ---------- table helpers ----------

function latexLineAt(text, pos) {
  const start = text.lastIndexOf('\n', pos - 1) + 1;
  const endAt = text.indexOf('\n', pos);
  const end = endAt < 0 ? text.length : endAt;
  return { start, end, line: text.slice(start, end) };
}

// The row the cursor is in: its line, else the nearest row line above it, else below it
// (a row = cells with "&", ending in "\\", or a Markdown "|" line; never \begin / \end / \hline)
function latexIsRow(line) {
  if (/\\(begin|end)\{/.test(line) || LATEX_RULES.test(line.trim())) return false;
  return latexCells(line).length > 1 || /\\\\(\[[^\]]*\])?\s*$/.test(line) || /^\s*\|/.test(line);
}
function latexRowAt(text, pos) {
  const here = latexLineAt(text, pos);
  if (latexIsRow(here.line)) return here;
  for (let at = here; at.start > 0;) { at = latexLineAt(text, at.start - 1); if (latexIsRow(at.line)) return at; }
  for (let at = here; at.end < text.length;) { at = latexLineAt(text, at.end + 1); if (latexIsRow(at.line)) return at; }
  return here;
}

function latexInsertRow(ta) {
  const text = ta.value;
  const row = latexRowAt(text, ta.selectionStart);
  if (/^\s*\|/.test(row.line)) { // Markdown
    const n = row.line.replace(/^\s*\||\|\s*$/g, '').split('|').length;
    const fresh = `\n|${'  |'.repeat(n)}`;
    latexReplace(ta, row.end, row.end, fresh, row.end + 3);
    return;
  }
  const n = latexCells(row.line.replace(/\\\\.*$/, '')).length;
  const indent = (row.line.match(/^\s*/) || [''])[0];
  const fresh = `\n${indent}${Array(n).fill('').join(' & ')} \\\\`;
  latexReplace(ta, row.end, row.end, fresh, row.end + 1 + indent.length);
}

function latexAddColumn(ta) {
  const text = ta.value;
  let next;
  if (/^\s*\|/.test(text)) { // Markdown: a cell at the end of every row
    next = text.split('\n').map((l, i) => (/^\s*\|/.test(l) ? l.replace(/\|?\s*$/, i === 1 ? '| --- |' : '|  |') : l)).join('\n');
  } else {
    next = text.replace(/(\\begin\{(tabular\*?|tabularx|array)\}(\{[^}]*\})?\{)([^}]*)\}/, (m, open, env, width, spec) => `${open}${spec}${/\|\s*$/.test(spec) ? 'c|' : 'c'}}`)
      .split('\n').map((l) => {
        if (LATEX_RULES.test(l.trim()) || /\\(begin|end)\{/.test(l)) return l;
        if (latexCells(l).length > 1 || /\\\\(\[[^\]]*\])?\s*$/.test(l)) return l.replace(/\s*(\\\\(\[[^\]]*\])?)\s*$/, ' &  $1');
        return l;
      }).join('\n');
  }
  latexReplace(ta, 0, text.length, next, ta.selectionStart);
}

function latexAddHline(ta) {
  const row = latexRowAt(ta.value, ta.selectionStart);
  const indent = (row.line.match(/^\s*/) || [''])[0];
  latexReplace(ta, row.end, row.end, `\n${indent}\\hline`, row.end + indent.length + 7);
}

// ---------- the menu ----------

const LATEX_WRAPS = [
  ['frac', '\\frac{a}{b}', '\\frac{', '}{}'], ['sqrt', '\\sqrt{…}', '\\sqrt{', '}'],
  ['left', '\\left( … \\right)', '\\left( ', ' \\right)'], ['text', '\\text{…}', '\\text{', '}'],
  ['mathbf', '\\mathbf{…}', '\\mathbf{', '}'],
];

export function attachLatexMenu(ta, { kind = 'equation' } = {}) {
  ta.addEventListener('contextmenu', (e) => {
    if (e.shiftKey) return; // the browser's own menu
    e.preventDefault();
    const items = [
      { key: 'format', glyph: '⇥', label: 'Format code', hint: 'tidy' },
      { head: 'Wrap the selection' },
      ...LATEX_WRAPS.map(([k, label]) => ({ key: `wrap:${k}`, glyph: '∘', label })),
    ];
    if (kind === 'equation') items.push({ key: 'aligned', glyph: '∘', label: '\\begin{aligned} … \\end{aligned}' });
    if (kind === 'table') {
      items.push({ head: 'Table' },
        { key: 'row', glyph: '+', label: 'Insert a row below' },
        { key: 'col', glyph: '+', label: 'Add a column (at the end)' },
        { key: 'hline', glyph: '—', label: 'Add \\hline below this row' });
    }
    openPopupMenu({
      x: e.clientX, y: e.clientY, items, keepFocus: true,
      onPick: (key) => {
        const a = ta.selectionStart;
        const b = ta.selectionEnd;
        const sel = ta.value.slice(a, b);
        if (key === 'format') { latexReplace(ta, 0, ta.value.length, formatLatexCode(ta.value), 0); return; }
        if (key === 'aligned') {
          const body = sel || '';
          latexReplace(ta, a, b, `\\begin{aligned}\n  ${body}\n\\end{aligned}`, a + 18 + body.length);
          return;
        }
        if (key === 'row') { latexInsertRow(ta); return; }
        if (key === 'col') { latexAddColumn(ta); return; }
        if (key === 'hline') { latexAddHline(ta); return; }
        const wrap = LATEX_WRAPS.find(([k]) => `wrap:${k}` === key);
        if (wrap) {
          const [, , open, close] = wrap;
          // the cursor ends inside: after the selection (or inside the empty braces); \frac: in the denominator
          const at = a + open.length + sel.length + (wrap[0] === 'frac' && sel ? 2 : 0);
          latexReplace(ta, a, b, `${open}${sel}${close}`, at);
        }
      },
    });
  });
}
