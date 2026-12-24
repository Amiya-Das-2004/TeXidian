// code_format.js — tidy JavaScript (and the HTML around it) by indenting (owner, 2026-12-24: the 3D block's
// "Format code"). Each line keeps its words; only the spaces at its start change: one level (2 spaces) per
// line that opens more { [ ( or HTML tags (not <br>, <img> …) than it closes; back one level after a line that
// closes more, and a line that starts by closing is drawn one level back (so `});` lines up with its opener).
// Text in strings and comments doesn't count.

const CODE_VOID_TAGS = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;

function codeCountable(line) {
  return line
    .replace(/\\./g, '')
    .replace(/`[^`]*`|"[^"]*"|'[^']*'/g, '""')
    .replace(/\/\*.*?\*\/|<!--.*?-->/g, '')
    .replace(/(^|[^:])\/\/.*$/, '$1');
}

function codeTagChange(line) {
  let n = 0;
  (line.match(/<\/?[A-Za-z][\w-]*[^>]*>/g) || []).forEach((t) => {
    const name = (t.match(/^<\/?([\w-]+)/) || [])[1] || '';
    if (CODE_VOID_TAGS.test(name) || /\/>$/.test(t)) return;
    n += t.startsWith('</') ? -1 : 1;
  });
  return n;
}

export function formatCodeIndent(code) {
  let depth = 0;
  const out = [];
  String(code || '').replace(/\r\n?/g, '\n').split('\n').forEach((raw) => {
    const line = raw.trim();
    if (!line) { if (out.length && out[out.length - 1] !== '') out.push(''); return; }
    const c = codeCountable(line);
    const opens = (c.match(/[{[(]/g) || []).length;
    const closes = (c.match(/[}\])]/g) || []).length;
    const lead = (c.match(/^([}\])]|<\/[\w-]+>)+/) || [''])[0];
    const net = opens - closes + codeTagChange(c);
    out.push('  '.repeat(Math.max(0, depth - (lead ? 1 : 0))) + line);
    depth = Math.max(0, depth + Math.sign(net));
  });
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
