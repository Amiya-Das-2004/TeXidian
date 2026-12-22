// block_list.js — draws all the blocks of a note, in order, into the note space.
// Each kind of block has its own folder (Text/, Heading/, …). Kinds not built yet show a small
// label with their name, so nothing in the note goes missing from view (and nothing is changed).
// Text and heading blocks can be typed in (step 5); `ctx` (from block_editor.js) says whether
// editing is on and receives what the blocks ask for (new block, join, go to the next one …).
// An empty note shows one blank text block with the grey hint "Type here" (owner's design).
// Edit mode looks block-like, like the old app: each block in a box (outline when pointed at,
// purple while being edited) and a gap between blocks whose "+ Add block" (only on hover) opens the block picker row in place.
// Reading mode stays smooth: no boxes, no gaps.

import { renderTextBlock, TEXT_CSS } from './Text/text_block.js';
import { renderHeadingBlock, HEADING_CSS } from './Heading/heading_block.js';
import { renderEquationBlock, EQUATION_CSS } from './Equation/equation_block.js';
import { renderImageBlock, IMAGE_CSS } from './Image/image_block.js';
import { FORMAT_CSS } from '../Writing_Engine/inline_format.js';
import { icon } from '../../src/Common/icons.js';
import { PICKER_CSS } from './block_menu.js';

const LIST_CSS = `
  .blk-item { position: relative; border: 1px solid transparent; border-radius: 10px; padding: 1px 12px;
    transition: border-color 0.2s, background 0.2s, box-shadow 0.2s; }
  .blk-list.is-editing .blk-item:hover { border-color: var(--border); }
  .blk-list.is-editing .blk-item:focus-within { border-color: var(--accent); background: var(--surface);
    box-shadow: 0 8px 24px -14px rgba(0, 0, 0, 0.5); }
  .blk-item > .blk-text, .blk-item > .blk-heading, .blk-item > .blk-eq, .blk-item > .blk-img, .blk-item > .blk-soon { margin-top: 0.25em; margin-bottom: 0.25em; }
  .blk-gap { position: relative; height: 14px; margin: -2px 0; display: flex; align-items: center; justify-content: center; cursor: pointer; }
  .blk-gap::before { content: ''; position: absolute; left: 12px; right: 12px; top: 50%; height: 1.5px; background: transparent; transition: background 0.2s; }
  .blk-gap:hover::before { background: color-mix(in srgb, var(--accent) 50%, transparent); }
  .blk-gap-btn { position: relative; z-index: 1; display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 10px;
    border-radius: 999px; border: 1px solid var(--accent); background: var(--surface); color: var(--accent);
    font: 700 10.5px var(--font-ui); cursor: pointer; opacity: 0; transform: scale(0.9); transition: opacity 0.2s, transform 0.2s; }
  .blk-gap:hover .blk-gap-btn, .blk-gap-btn:focus-visible { opacity: 1; transform: none; }
  .blk-gap-btn:hover { background: var(--accent); color: #fff; }
  /* phones / tablets (no hover): only the gaps next to the block being edited show their button */
  @media (hover: none) {
    .blk-gap { height: 10px; }
    .blk-item:focus-within + .blk-gap .blk-gap-btn, .blk-gap:has(+ .blk-item:focus-within) .blk-gap-btn { opacity: 0.8; transform: none; }
  }
  .blk-actions { position: absolute; top: -13px; right: 10px; z-index: 5; display: none; gap: 2px; padding: 2px;
    border-radius: 999px; border: 1px solid var(--border); background: var(--surface); box-shadow: 0 6px 16px rgba(0, 0, 0, 0.25); }
  .blk-list.is-editing .blk-item:focus-within > .blk-actions, .blk-item.is-pinned > .blk-actions { display: flex; } /* only while editing the block */
  .blk-act { width: 24px; height: 22px; padding: 0; border: none; border-radius: 999px; background: none; color: var(--text-secondary);
    display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
  .blk-act:hover { background: var(--card-hover); color: var(--text); }
  .blk-act.is-up svg { transform: rotate(180deg); }
  .blk-act.is-danger:hover { color: #ef4444; }
  .blk-act.is-done { color: #fff; background: #16a34a; margin-left: 2px; }
  .blk-act.is-done:hover { background: #22c55e; color: #fff; }
  /* the ✓ only matters while a block is being edited */
  .blk-item:not(:focus-within):not(.is-pinned) .blk-act.is-done { display: none; }
  .blk-list { font-family: var(--font-note); font-size: 17px; line-height: 1.7; }
  .blk-soon {
    display: flex; align-items: center; gap: 8px; margin: 0.6em 0; padding: 8px 12px;
    border: 1px dashed var(--border); border-radius: 8px;
    font-family: var(--font-ui); font-size: 12.5px; color: var(--text-dim);
  }
  .blk-soon strong { color: var(--text-secondary); font-weight: 700; }
  @media (max-width: 520px) { .blk-list { font-size: 16px; } }
`;

// The kinds that can be drawn now
const LIST_RENDERERS = {
  text: renderTextBlock,
  heading: renderHeadingBlock,
  equation: renderEquationBlock,
  image: renderImageBlock,
};

// Names for kinds that come later
const LIST_LATER = {
  code: 'Code', table: 'Table', tables: 'Table',
  block: 'Callout', theorem: 'Callout', columns: 'Columns', multicolumn: 'Columns', 'multi-column': 'Columns',
  tikz: 'TikZ drawing', three: '3D view',
};

function listEnsureStyle() {
  if (document.getElementById('blk-list-style')) return;
  const style = document.createElement('style');
  style.id = 'blk-list-style';
  style.textContent = LIST_CSS + TEXT_CSS + HEADING_CSS + FORMAT_CSS + EQUATION_CSS + IMAGE_CSS + PICKER_CSS;
  document.head.appendChild(style);
}

function listLater(block) {
  const el = document.createElement('div');
  el.className = 'blk-soon';
  const name = LIST_LATER[block.type] || `"${block.type}"`;
  el.contentEditable = 'false';
  el.innerHTML = `<strong></strong><span>block — shown in a later step</span>`;
  el.querySelector('strong').textContent = name;
  return el;
}

// Can the cursor go into this block? (text, headings and equations, for now)
export function isTypingBlock(block) {
  return Boolean(block) && (block.type === 'text' || block.type === 'heading' || block.type === 'equation' || !block.type);
}

// The small bar on a block (edit mode): move up / down, duplicate, delete
function listActions(block, ctx) {
  const bar = document.createElement('div');
  bar.className = 'blk-actions';
  bar.contentEditable = 'false';
  bar.innerHTML = [
    ['up', 'chevronDown', 'Move up (Ctrl+Shift+↑)', 'is-up'], ['down', 'chevronDown', 'Move down (Ctrl+Shift+↓)', ''],
    ['duplicate', 'copy', 'Duplicate', ''], ['delete', 'trash', 'Delete (Ctrl+Z brings it back)', 'is-danger'],
    ['done', 'check', 'Done editing', 'is-done'],
  ].map(([act, ic, title, cls]) => `<button type="button" class="blk-act ${cls}" data-act="${act}" title="${title}" aria-label="${title}">${icon(ic, 13)}</button>`).join('');
  bar.addEventListener('mousedown', e => e.preventDefault()); // keep the cursor where it is
  bar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (btn) { e.stopPropagation(); ctx.blockAction(block, btn.dataset.act); }
  });
  return bar;
}

// The gap before block number `index`, with its "+ Add block" button
function listGap(index, ctx) {
  const gap = document.createElement('div');
  gap.className = 'blk-gap';
  gap.contentEditable = 'false';
  gap.innerHTML = '<button type="button" class="blk-gap-btn" title="Add a block here">+ Add block</button>';
  gap.addEventListener('mousedown', e => e.preventDefault()); // keep the cursor where it is
  gap.addEventListener('click', (e) => {
    e.stopPropagation();
    ctx.openMenuAt(index, gap);
  });
  return gap;
}

// Returns an element holding these blocks (each block's element gets data-block-id)
export function renderBlockList(blocks, ctx) {
  listEnsureStyle();
  const list = document.createElement('div');
  const editing = Boolean(ctx && ctx.editable);
  list.className = `blk-list${editing ? ' is-editing' : ''}`;
  blocks.forEach((block, index) => {
    if (!block || typeof block !== 'object') return;
    // reading mode: empty text blocks (e.g. the one under a new heading) leave no blank gap
    if (!editing && (block.type === 'text' || !block.type) && !String(block.content || '').trim()) return;
    const draw = LIST_RENDERERS[block.type || 'text'];
    const el = draw ? draw(block, ctx) : listLater(block);
    el.dataset.blockId = block.id || '';
    if (!editing) { list.appendChild(el); return; }
    const item = document.createElement('div');
    item.className = 'blk-item';
    item.appendChild(el);
    item.appendChild(listActions(block, ctx));
    list.append(listGap(index, ctx), item);
  });
  if (editing) list.appendChild(listGap(blocks.length, ctx));
  return list;
}
