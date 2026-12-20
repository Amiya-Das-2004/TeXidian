// format_keys.js — keyboard shortcuts that add (or remove) formatting around the selection.
// Owner's keys; later they will be changeable in Customization.json, so they live in one table.
//   Ctrl+B **bold** · Ctrl+I *italic* · Ctrl+U <u>underline</u> ·
//   Ctrl+Shift+H ==highlight== · Ctrl+Shift+X ~~strike~~       (Cmd instead of Ctrl on a Mac)
// Nothing selected → the marks are put in and the cursor goes between them.
// Already formatted that way → the marks are taken away again.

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
