// block_breakable.js — may a block continue on the next PDF page? (from the old app's 05_Block_Breakable.js)
// Owner, 2026-12-25: no switch on the blocks any more — the PDF dialog decides for the whole export:
// "Break blocks across pages" (mode 'all') or "Keep blocks whole" ('none').
// A breakable block only ever splits between its rows: lines of text, table rows (the header row repeats), rows of
// a Columns block, the text of a callout (its title line stays with it). Single pictures, equations, TikZ, SVG, 3D,
// code and headings are never split.

const BREAKABLE_TYPES = new Set(['text', 'image', 'table', 'tables', 'block', 'theorem', 'columns']);

export function isBreakableBlockType(block) {
  return Boolean(block) && BREAKABLE_TYPES.has(block.type || 'text');
}

// 'yes' | 'no' for the print copy. mode: 'all' (break blocks) or 'none' (keep them whole)
export function pdfBreakValue(block, mode = 'all') {
  if (!isBreakableBlockType(block)) return 'no';
  if (block.type === 'image' && !(block.grid && block.gridOn)) return 'no';
  return mode === 'none' ? 'no' : 'yes';
}
