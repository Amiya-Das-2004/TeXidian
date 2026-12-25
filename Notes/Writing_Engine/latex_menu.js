// latex_menu.js — right-click menu in the equation's and the table's code (owner, 2026-12-22).
// Right-click in the code → a small menu (Shift + right-click: the browser's own menu):
//   Format code — tidies the LaTeX: \begin / \end, \hline-like rules and each row ("\\") on their own
//     lines, the inside of environments indented by 2 spaces, the "&" columns lined up, extra spaces and
//     empty lines removed. Markdown tables: the "|" columns lined up.
// Equation code (owner, 2026-12-22) has only: Format code · \begin{aligned} … \end{aligned} (around the
//   selection, or empty at the cursor) · Cut · Copy · Paste.
// Table code (owner, 2026-12-22) has only: Format code · Empty Markdown table · Empty LaTeX table · Select all ·
//   Cut · Copy · Paste (a long press opens it on a phone).
// Changes go in through the browser's own typing (Ctrl+Z undoes them) and count as typing in the block.
// TikZ code (owner, 2026-12-24): Format code (only re-indents: { } and \begin / \end, nothing else moves —
//   TikZ's & and \\ mean other things) · Empty tikzpicture · Select all · Cut · Copy · Paste.
// SVG and 3D code (owner, 2026-12-24): Format code (their own formatter) · the starter structures
//   (+ Starter …, put in at the cursor) · Select all · Cut · Copy · Paste — pass { format(code), starters: [{ label, code }] }.
// Code block (owner, 2026-12-25): Select all · Cut · Copy · Paste.
// attachLatexMenu(textarea, { kind: 'equation' | 'table' | 'tikz' | 'code', format, starters })

import { openPopupMenu } from '../../src/Common/popup_menu.js';
import { showToast } from '../../src/Common/toast.js';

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

// TikZ: indent by \begin / \end and { } / [ ] depth; lines keep their words (owner, 2026-12-24)
export function formatTikzCode(code) {
  let depth = 0;
  const out = [];
  String(code || '').replace(/\r\n?/g, '\n').split('\n').forEach((raw) => {
    const line = raw.trim();
    if (!line) { if (out.length && out[out.length - 1] !== '') out.push(''); return; }
    const clean = line.replace(/\\[{}\[\]%]/g, '').replace(/%.*/, '');
    const count = (text, re) => (text.match(re) || []).length;
    const opens = count(clean, /\\begin\{/g) + count(clean, /[{[]/g);
    const closes = count(clean, /\\end\{/g) + count(clean, /[}\]]/g);
    const lead = (clean.match(/^(\\end\{[^}]*\}|[}\]])+/) || [''])[0];
    const leadCloses = count(lead, /\\end\{/g) + count(lead.replace(/\\end\{[^}]*\}/g, ''), /[}\]]/g);
    out.push('  '.repeat(Math.max(0, depth - leadCloses)) + line);
    depth = Math.max(0, depth + opens - closes);
  });
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ---------- the menu ----------

// Empty tables to start from (table code menu)
const EMPTY_MARKDOWN_TABLE = '| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n|  |  |  |\n|  |  |  |';
const EMPTY_LATEX_TABLE = '\\begin{tabular}{|l|l|l|}\n  \\hline\n   &  &  \\\\\n  \\hline\n   &  &  \\\\\n  \\hline\n\\end{tabular}';

// Put a piece of code at the cursor, on its own lines
function latexInsertBlock(ta, code) {
  const a = ta.selectionStart;
  const b = ta.selectionEnd;
  const before = ta.value.slice(0, a);
  const lead = before && !before.endsWith('\n') ? '\n\n' : (before && !before.endsWith('\n\n') ? '\n' : '');
  latexReplace(ta, a, b, `${lead}${code}\n`, a + lead.length + code.length + 1);
}

async function latexClipboard(ta, key) {
  const a = ta.selectionStart;
  const b = ta.selectionEnd;
  if (key === 'all') { ta.focus(); ta.setSelectionRange(0, ta.value.length); return; }
  if (key === 'copy' || key === 'cut') {
    if (a === b) return;
    try { await navigator.clipboard.writeText(ta.value.slice(a, b)); } catch (_) { ta.focus(); document.execCommand('copy'); }
    if (key === 'cut') latexReplace(ta, a, b, '', a);
    return;
  }
  if (key === 'paste') {
    try {
      const text = await navigator.clipboard.readText();
      if (text) latexReplace(ta, a, b, text, a + text.length);
    } catch (_) { showToast('Paste with Ctrl+V (the browser blocked reading the clipboard)'); }
  }
}

export function attachLatexMenu(ta, { kind = 'equation', format = null, starters = [] } = {}) {
  // right-click (a long press on a phone): the menu; Shift + right-click: the browser's own menu
  let lastHold = 0; // when a long press opened the menu (the phone's own right-click may follow)
  const open = (x, y) => {
    let items;
    if (format) {
      items = [
        { key: 'cformat', glyph: '⇥', label: 'Format code', hint: 'indent' },
        ...starters.map((st, i) => ({ key: `starter${i}`, glyph: '+', label: st.label })),
        { key: 'all', glyph: '▢', label: 'Select all' },
        { key: 'cut', glyph: '✂', label: 'Cut' },
        { key: 'copy', glyph: '⧉', label: 'Copy' },
        { key: 'paste', glyph: '⎘', label: 'Paste' },
      ];
    } else if (kind === 'code') { // the code block (owner, 2026-12-25): the clipboard only
      items = [
        { key: 'all', glyph: '▢', label: 'Select all' },
        { key: 'cut', glyph: '✂', label: 'Cut' },
        { key: 'copy', glyph: '⧉', label: 'Copy' },
        { key: 'paste', glyph: '⎘', label: 'Paste' },
      ];
    } else if (kind === 'tikz') {
      items = [
        { key: 'tformat', glyph: '⇥', label: 'Format code', hint: 'indent' },
        { key: 'tikzpic', glyph: '+', label: 'Empty tikzpicture' },
        { key: 'all', glyph: '▢', label: 'Select all' },
        { key: 'cut', glyph: '✂', label: 'Cut' },
        { key: 'copy', glyph: '⧉', label: 'Copy' },
        { key: 'paste', glyph: '⎘', label: 'Paste' },
      ];
    } else if (kind === 'table') { // owner, 2026-12-22: only these
      items = [
        { key: 'format', glyph: '⇥', label: 'Format code', hint: 'tidy' },
        { key: 'md', glyph: '+', label: 'Empty Markdown table' },
        { key: 'tex', glyph: '+', label: 'Empty LaTeX table' },
        { key: 'all', glyph: '▢', label: 'Select all' },
        { key: 'cut', glyph: '✂', label: 'Cut' },
        { key: 'copy', glyph: '⧉', label: 'Copy' },
        { key: 'paste', glyph: '⎘', label: 'Paste' },
      ];
    } else {
      items = [ // equation code (owner, 2026-12-22): only these
        { key: 'format', glyph: '⇥', label: 'Format code', hint: 'tidy' },
        { key: 'aligned', glyph: '∘', label: '\\begin{aligned} … \\end{aligned}' },
        { key: 'cut', glyph: '✂', label: 'Cut' },
        { key: 'copy', glyph: '⧉', label: 'Copy' },
        { key: 'paste', glyph: '⎘', label: 'Paste' },
      ];
    }
    openPopupMenu({
      x, y, items, keepFocus: true,
      onPick: (key) => {
        const a = ta.selectionStart;
        const b = ta.selectionEnd;
        const sel = ta.value.slice(a, b);
        if (key === 'format') { latexReplace(ta, 0, ta.value.length, formatLatexCode(ta.value), 0); return; }
        if (key === 'cformat') { latexReplace(ta, 0, ta.value.length, format(ta.value), 0); return; }
        if (key.startsWith('starter')) { const st = starters[Number(key.slice(7))]; if (st) latexInsertBlock(ta, st.code); return; }
        if (key === 'tformat') { latexReplace(ta, 0, ta.value.length, formatTikzCode(ta.value), 0); return; }
        if (key === 'tikzpic') { latexInsertBlock(ta, '\\begin{tikzpicture}\n  \n\\end{tikzpicture}'); return; }
        if (key === 'md') { latexInsertBlock(ta, EMPTY_MARKDOWN_TABLE); return; }
        if (key === 'tex') { latexInsertBlock(ta, EMPTY_LATEX_TABLE); return; }
        if (['all', 'cut', 'copy', 'paste'].includes(key)) { latexClipboard(ta, key); return; }
        if (key === 'aligned') {
          latexReplace(ta, a, b, `\\begin{aligned}\n  ${sel}\n\\end{aligned}`, a + 18 + sel.length);
          return;
        }
      },
    });
  };
  ta.addEventListener('contextmenu', (e) => {
    if (e.shiftKey) return;
    e.preventDefault();
    if (Date.now() - lastHold < 800) return; // the long press already opened it
    open(e.clientX, e.clientY);
  });
  // a long press (phones that send no right-click, e.g. iPhone): hold still for 0.55 s
  let hold = null;
  let start = null;
  ta.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    start = { x: t.clientX, y: t.clientY };
    clearTimeout(hold);
    hold = setTimeout(() => { hold = null; lastHold = Date.now(); open(start.x, start.y); }, 550);
  }, { passive: true });
  ta.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    if (hold && start && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) { clearTimeout(hold); hold = null; }
  }, { passive: true });
  ['touchend', 'touchcancel'].forEach(ev => ta.addEventListener(ev, () => { clearTimeout(hold); hold = null; }, { passive: true }));
}
