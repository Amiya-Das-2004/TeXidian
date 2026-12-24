// block_breakable.js — "Breakable", like LaTeX's breakable boxes: may this block continue on the next PDF page?
// Copied from the old app's I_PDF_Export/05_Block_Breakable.js.
//   block.breakable === false → kept whole on one page; absent (default) → breakable.
//   It only ever splits between its rows: lines of text, table rows (the header row repeats), rows of a Columns
//   block, the text of a callout (its title line stays with it). Single pictures, equations, TikZ, SVG, 3D, code
//   and headings are never split.
// The switch sits in the block's tool strip (block_bar.js) while editing. The PDF dialog can override it for one
// export: each block's setting / break all / keep all whole.

import { icon } from '../../../src/Common/icons.js';

const BREAKABLE_TYPES = new Set(['text', 'image', 'table', 'tables', 'block', 'theorem', 'columns']);

const BREAKABLE_CSS = `
  .pdf-break-toggle { display: inline-flex; align-items: center; gap: 4px; height: 25px; padding: 0 7px; border-radius: 6px; cursor: pointer; flex-shrink: 0;
    border: 1px solid var(--border); background: var(--surface); color: var(--text-secondary); font: 600 10.5px var(--font-ui); user-select: none; }
  .pdf-break-toggle:hover { color: var(--text); }
  .pdf-break-toggle[aria-pressed="true"] { color: #0ea5e9; border-color: rgba(14, 165, 233, .5); background: rgba(14, 165, 233, .1); }
  .pdf-break-toggle .pdf-break-box { width: 11px; height: 11px; border-radius: 3px; border: 1.5px solid currentColor; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; }
  .pdf-break-toggle[aria-pressed="true"] .pdf-break-box::after { content: ''; width: 5px; height: 5px; border-radius: 1px; background: currentColor; }
`;

// Blocks that get the switch (the others are single pieces: never split)
export function isBreakableBlockType(block) {
  return Boolean(block) && BREAKABLE_TYPES.has(block.type || 'text');
}

// 'yes' | 'no' for the print copy. mode (PDF dialog): 'blocks' (each block's setting), 'all', 'none'.
// Single pieces (equation, TikZ, code, heading, a one-picture block) are always 'no'.
export function pdfBreakValue(block, mode = 'blocks') {
  if (!isBreakableBlockType(block)) return 'no';
  if (block.type === 'image' && !(block.grid && block.gridOn)) return 'no';
  if (mode === 'all') return 'yes';
  if (mode === 'none') return 'no';
  return block.breakable === false ? 'no' : 'yes';
}

const BREAK_TITLE_ON = 'Breakable in the PDF: this block may continue on the next page (only between its rows). Click to keep it whole on one page.';
const BREAK_TITLE_OFF = 'Kept whole on one page in the PDF. Click to let it continue on the next page (between its rows).';

// The switch for the block's tool strip; onChange() after it flips (the editor saves + one undo step)
export function makeBreakableToggle(block, onChange) {
  if (!isBreakableBlockType(block) || (block.type === 'image' && !(block.grid && block.gridOn))) return null;
  if (!document.getElementById('pdf-breakable-style')) {
    const st = document.createElement('style');
    st.id = 'pdf-breakable-style';
    st.textContent = BREAKABLE_CSS;
    document.head.appendChild(st);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pdf-break-toggle';
  const paint = () => {
    const on = block.breakable !== false;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.title = on ? BREAK_TITLE_ON : BREAK_TITLE_OFF;
    btn.innerHTML = `<span class="pdf-break-box"></span>${icon('scissors', 11)}<span>Breakable</span>`;
  };
  paint();
  btn.addEventListener('mousedown', e => e.preventDefault()); // keep the text caret
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (typeof onChange === 'function') onChange(() => { if (block.breakable === false) delete block.breakable; else block.breakable = false; });
    paint();
  });
  return btn;
}
