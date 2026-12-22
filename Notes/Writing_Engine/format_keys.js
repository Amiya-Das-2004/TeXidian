// format_keys.js — keyboard shortcuts that add (or remove) formatting around the selection.
// Owner's keys; later they will be changeable in Customization.json, so they live in one table.
//   Ctrl+B **bold** · Ctrl+I *italic* · Ctrl+U <u>underline</u> ·
//   Ctrl+Shift+H ==highlight== · Ctrl+Shift+X ~~strike~~       (Cmd instead of Ctrl on a Mac)
// Nothing selected → the marks are put in and the cursor goes between them.
// Already formatted that way → the marks are taken away again.

import { lineShape, numberLabel } from './inline_format.js';

export const FORMAT_KEYS = [
  { key: 'b', shift: false, open: '**', close: '**', name: 'Bold' },
  { key: 'i', shift: false, open: '*', close: '*', name: 'Italic' },
  { key: 'u', shift: false, open: '<u>', close: '</u>', name: 'Underline' },
  { key: 'h', shift: true, open: '==', close: '==', name: 'Highlight' },
  { key: 'x', shift: true, open: '~~', close: '~~', name: 'Strike-through' },
];

// The format for this key press, or null
export function formatForKey(e) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  const k = String(e.key || '').toLowerCase();
  return FORMAT_KEYS.find(f => f.key === k && f.shift === e.shiftKey) || null;
}

// Add or remove `fmt` around raw[start…end]. Returns { raw, start, end } (the new selection).
export function toggleFormat(raw, start, end, fmt) {
  const { open, close } = fmt;
  const inner = raw.slice(start, end);
  // marks just outside the selection → remove them
  if (raw.slice(start - open.length, start) === open && raw.slice(end, end + close.length) === close
      && !(open === '*' && (raw[start - 2] === '*' || raw[end + 1] === '*'))) {
    return { raw: raw.slice(0, start - open.length) + inner + raw.slice(end + close.length), start: start - open.length, end: end - open.length };
  }
  // the selection itself includes the marks → remove them
  if (inner.length >= open.length + close.length && inner.startsWith(open) && inner.endsWith(close)) {
    const bare = inner.slice(open.length, inner.length - close.length);
    return { raw: raw.slice(0, start) + bare + raw.slice(end), start, end: start + bare.length };
  }
  // add them
  return { raw: raw.slice(0, start) + open + inner + close + raw.slice(end), start: start + open.length, end: end + open.length };
}

// ---------- for the toolbar buttons (B I U S and the pop-up formatting bar) ----------

// Wrap formats the toolbar can apply (the keys above share bold/italic/underline/strike/highlight)
export const FORMAT_TOOLS = {
  bold: FORMAT_KEYS[0], italic: FORMAT_KEYS[1], underline: FORMAT_KEYS[2], highlight: FORMAT_KEYS[3], strike: FORMAT_KEYS[4],
  code: { open: '`', close: '`', name: 'Code' },
  maths: { open: '$', close: '$', name: 'Inline maths' },
};

// Line formats: put (or take away) a list mark at the start of every selected line.
// kind: 'bullet' (style = the mark: '-' • ○ ■ ▸ – ➔ ✦ ◆), 'number' (style = '1' 'a' 'A' 'i' 'I'), 'task'.
// If every selected line already has that kind of mark in that style, the marks are taken away.
export function toggleLineFormat(raw, start, end, kind, style) {
  // only the list kinds; anything else changes nothing (before, an unknown name became a task list)
  if (!['bullet', 'number', 'task'].includes(kind)) return { raw, start, end };
  const lines = raw.split('\n');
  let pos = 0;
  let first = -1;
  let last = -1;
  lines.forEach((l, i) => {
    const lineEnd = pos + l.length;
    if (first < 0 && end >= pos && start <= lineEnd) first = i;
    if (start <= lineEnd && end >= pos) last = i;
    pos = lineEnd + 1;
  });
  if (first < 0) first = last = lines.length - 1;
  const bullet = kind === 'bullet' ? (style || '-') : '';
  const numStyle = kind === 'number' ? (style || '1') : '';
  const same = (sh) => sh.kind === kind && (kind !== 'bullet' || sh.bullet === bullet) && (kind !== 'number' || sh.style === numStyle);
  const already = lines.slice(first, last + 1).every(l => same(lineShape(l)));
  let shiftStart = 0;
  let shiftEnd = 0;
  let n = 1;
  for (let i = first; i <= last; i++) {
    const sh = lineShape(lines[i]);
    const indent = sh.kind && sh.kind !== 'rule' ? sh.indent : (lines[i].match(/^\s*/) || [''])[0];
    const body = sh.kind && sh.kind !== 'rule' ? sh.rest : lines[i].slice(indent.length);
    let mark = '';
    if (!already) mark = kind === 'bullet' ? `${bullet} ` : (kind === 'number' ? `${numberLabel(numStyle, n++)}. ` : '- [ ] ');
    const before = lines[i].length;
    lines[i] = indent + mark + body;
    const diff = lines[i].length - before;
    if (i === first) shiftStart = diff;
    shiftEnd += diff;
  }
  return { raw: lines.join('\n'), start: Math.max(0, start + shiftStart), end: Math.max(0, end + shiftEnd) };
}
