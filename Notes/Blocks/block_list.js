// block_list.js — draws all the blocks of a note, in order, into the note space.
// Each kind of block has its own folder (Text/, Heading/, …). Kinds not built yet show a small
// label with their name, so nothing in the note goes missing from view (and nothing is changed).
// Text and heading blocks can be typed in (step 5); `ctx` (from block_editor.js) says whether
// editing is on and receives what the blocks ask for (new block, join, go to the next one …).
// An empty note shows one blank text block with the grey hint "Type here" (owner's design).
// Edit mode looks block-like, like the old app: each block in a box (outline when pointed at,
// purple while being edited, with its floating bar in the gap above: Block_Frame/block_bar.js) and a gap
// between blocks whose "+ Add block" opens the block picker row in place: on hover when you are not writing;
// while you write, only the gap right under your block shows it (owner, 2026-12-22).
// Reading mode stays smooth: no boxes, no gaps.

import { renderTextBlock, TEXT_CSS } from './Text/text_block.js';
import { renderHeadingBlock, HEADING_CSS } from './Heading/heading_block.js';
import { renderEquationBlock, EQUATION_CSS } from './Equation/equation_block.js';
import { renderImageBlock, IMAGE_CSS } from './Image/image_block.js';
import { renderCodeBlock, CODE_BLOCK_CSS } from './Code/code_block.js';
import { renderTableBlock, TABLE_CSS } from './Table/table_block.js';
import { renderCalloutBlock, CALLOUT_BLOCK_CSS } from './Callout/callout_block.js';
import { calloutHolders, calloutMembers, isCallout } from './Callout/callout_members.js';
import { CALLOUT_FOLD_CSS, calloutFoldIndex, calloutFoldGap } from './Callout/callout_fold.js';
import { renderColumnsBlock, COLUMNS_CSS } from './Columns/columns_block.js';
import { renderTikzBlock, TIKZ_CSS } from './TikZ/tikz_block.js';
import { renderThreeBlock, THREE_CSS } from './Three_D/three_block.js';
import { renderSvgBlock, SVG_CSS } from './SVG/svg_block.js';
import { renderMermaidBlock, MERMAID_CSS } from './Mermaid/mermaid_block.js';
import { renderDesmosBlock, DESMOS_CSS } from '../../Desmos/desmos_block.js';
import { renderMediaBlock, MEDIA_CSS } from './Media/media_block.js';
import { columnsHolders, columnsMembers, isColumns } from './Columns/columns_members.js';
import { FORMAT_CSS } from '../Writing_Engine/inline_format.js';
import { PICKER_CSS } from './block_menu.js';
import { makeBlockBar, BLOCK_BAR_CSS } from './Block_Frame/block_bar.js';

const LIST_CSS = `
  .blk-item { position: relative; border: 1px solid transparent; border-radius: 10px; padding: 1px 12px;
    transition: border-color 0.2s, background 0.2s, box-shadow 0.2s; }
  .blk-list.is-editing .blk-item:hover { border-color: var(--border); }
  .blk-list.is-editing .blk-item:focus-within { border-color: var(--accent); background: var(--surface);
    box-shadow: 0 8px 24px -14px rgba(0, 0, 0, 0.5); }
  .blk-item > .blk-text, .blk-item > .blk-heading, .blk-item > .blk-eq, .blk-item > .blk-img, .blk-item > .blk-code, .blk-item > .blk-table, .blk-item > .blk-callout, .blk-item > .blk-soon { margin-top: 0.25em; margin-bottom: 0.25em; }
  .blk-gap { position: relative; height: 14px; margin: -2px 0; display: flex; align-items: center; justify-content: center; cursor: pointer; }
  .blk-gap::before { content: ''; position: absolute; left: 12px; right: 12px; top: 50%; height: 1.5px; background: transparent; transition: background 0.2s; }
  .blk-gap:hover::before { background: color-mix(in srgb, var(--accent) 50%, transparent); }
  .blk-gap-btn { position: relative; z-index: 1; display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 10px;
    border-radius: 999px; border: 1px solid var(--accent); background: var(--surface); color: var(--accent);
    font: 700 10.5px var(--font-ui); cursor: pointer; opacity: 0; transform: scale(0.9); transition: opacity 0.2s, transform 0.2s; }
  .blk-gap:hover .blk-gap-btn, .blk-gap-btn:focus-visible { opacity: 1; transform: none; }
  .blk-gap-btn:hover { background: var(--accent); color: #fff; }
  /* while you write in a block (owner): "+ Add block" only right under that block, always shown;
     the other gaps do nothing (the block's floating bar sits in the gap above it) */
  .blk-list.is-editing:focus-within .blk-gap { pointer-events: none; }
  .blk-list.is-editing:focus-within .blk-gap .blk-gap-btn { opacity: 0; }
  .blk-list.is-editing:focus-within .blk-gap::before { background: transparent; }
  .blk-list.is-editing .blk-item:focus-within + .blk-gap { pointer-events: auto; }
  .blk-list.is-editing .blk-item:focus-within + .blk-gap .blk-gap-btn { opacity: 1; transform: none; }
  @media (hover: none) { .blk-gap { height: 10px; } } /* phones / tablets: only the one under the block you are in */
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
  code: renderCodeBlock,
  table: renderTableBlock,
  tables: renderTableBlock,
  block: renderCalloutBlock,
  theorem: renderCalloutBlock,
  tikz: renderTikzBlock,
  three: renderThreeBlock,
  svg: renderSvgBlock,
  mermaid: renderMermaidBlock,
  desmos: renderDesmosBlock,
  media: renderMediaBlock,
  columns: renderColumnsBlock,
  multicolumn: renderColumnsBlock,
  'multi-column': renderColumnsBlock,
};

// Names for kinds that come later
const LIST_LATER = {
};

function listEnsureStyle() {
  if (document.getElementById('blk-list-style')) return;
  const style = document.createElement('style');
  style.id = 'blk-list-style';
  style.textContent = LIST_CSS + TEXT_CSS + HEADING_CSS + FORMAT_CSS + EQUATION_CSS + IMAGE_CSS + CODE_BLOCK_CSS + TABLE_CSS + CALLOUT_BLOCK_CSS + COLUMNS_CSS + TIKZ_CSS + THREE_CSS + SVG_CSS + MERMAID_CSS + DESMOS_CSS + MEDIA_CSS + CALLOUT_FOLD_CSS + PICKER_CSS + BLOCK_BAR_CSS;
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

// Can the cursor go into this block? (text, headings, equations, code, tables)
export function isTypingBlock(block) {
  return Boolean(block) && (block.type === 'text' || block.type === 'heading' || block.type === 'equation' || block.type === 'code' || block.type === 'table' || block.type === 'tables' || block.type === 'block' || block.type === 'theorem' || !block.type);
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
// One block drawn for reading, alone (e.g. the callout's "Add blocks" list); a callout: its box only
export function renderBlockPreview(block, ctx) {
  listEnsureStyle();
  const draw = LIST_RENDERERS[block.type || 'text'];
  const el = draw ? draw(block, { ...ctx, editable: false }) : listLater(block);
  if (isCallout(block) && el._dockSlot) el._dockSlot.remove();
  return el;
}

// One block drawn with THIS ctx, editable or not, without the note's strip or gaps (the Slides editor, 2026-12-31:
// a block on a slide is edited with its own tools; el._barTools holds its strip tools). A callout: its box only.
export function renderBlockAlone(block, ctx) {
  listEnsureStyle();
  const draw = LIST_RENDERERS[block.type || 'text'];
  const el = draw ? draw(block, ctx) : listLater(block);
  el.dataset.blockId = block.id || '';
  if (isCallout(block) && el._dockSlot) el._dockSlot.remove();
  return el;
}

export function renderBlockList(blocks, ctx) {
  listEnsureStyle();
  const list = document.createElement('div');
  const editing = Boolean(ctx && ctx.editable);
  list.className = `blk-list${editing ? ' is-editing' : ''}`;
  const holders = calloutHolders(blocks); // blocks inside a callout are drawn in it (owner, 2026-12-22)
  const colHolders = columnsHolders(blocks); // columns' blocks: tagged while editing, side by side when reading
  const drawOne = (block, index) => {
    // reading mode: empty text blocks (e.g. the one under a new heading) leave no blank gap
    if (!editing && (block.type === 'text' || !block.type) && !String(block.content || '').trim()) return null;
    const draw = LIST_RENDERERS[block.type || 'text'];
    const el = draw ? draw(block, ctx) : listLater(block);
    el.dataset.blockId = block.id || '';
    if (isCallout(block) && el._dockSlot) { // its blocks, one under another
      const ids = calloutMembers(block);
      const foldK = calloutFoldIndex(block, ids); // "Fold here" line (owner, 2026-12-30: callout_fold.js)
      let shown = 0;
      ids.forEach((id, k) => {
        const i = blocks.findIndex(b => b && b.id === id);
        const inner = i >= 0 ? drawOne(blocks[i], i) : null;
        if (!inner) return;
        if (editing && block.collapsible && shown > 0) el._dockSlot.appendChild(calloutFoldGap(block, id, ctx));
        if (foldK > 0 && k >= foldK) inner.classList.add('blk-fold-below');
        el._dockSlot.appendChild(inner);
        shown++;
      });
    }
    if (isColumns(block) && !editing && el._dockRows) { // reading: the columns' blocks in their row(s)
      el._dockRows.forEach(({ ids, slot }) => ids.forEach((id) => {
        const i = blocks.findIndex(b => b && b.id === id);
        const inner = i >= 0 ? drawOne(blocks[i], i) : null;
        if (inner) slot.appendChild(inner);
      }));
    }
    if (!editing) return el;
    const item = document.createElement('div');
    item.className = 'blk-item';
    item.appendChild(el);
    if (colHolders.has(block.id)) { // editing: "Column 2" tag and a coloured line on its left
      const k = columnsMembers(colHolders.get(block.id)).indexOf(block.id) + 1;
      item.classList.add('is-col-member');
      item.insertAdjacentHTML('afterbegin', `<span class="blk-col-tag">Column ${k}</span>`);
    }
    // headings, equations, pictures, code: the strip is a row inside the block (owner); text: it floats above
    const inside = ['equation', 'image', 'heading', 'code', 'table', 'tables', 'block', 'theorem', 'columns', 'multicolumn', 'multi-column', 'tikz', 'three', 'svg', 'mermaid', 'desmos', 'media'].includes(block.type);
    const bar = makeBlockBar(block, ctx, index + 1, { inside, extra: el._barTools || null });
    if (inside) item.prepend(bar); else item.appendChild(bar);
    return item;
  };
  blocks.forEach((block, index) => {
    if (!block || typeof block !== 'object' || holders.has(block.id)) return;
    if (!editing && colHolders.has(block.id)) return; // reading: drawn inside its Columns block
    const item = drawOne(block, index);
    if (!item) return;
    if (editing) list.append(listGap(index, ctx));
    list.appendChild(item);
  });
  if (editing) list.appendChild(listGap(blocks.length, ctx));
  return list;
}
