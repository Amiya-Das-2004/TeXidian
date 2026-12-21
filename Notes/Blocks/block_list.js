// block_list.js — draws all the blocks of a note, in order, into the note space.
// Each kind of block has its own folder (Text/, Heading/, …). Kinds not built yet show a small
// label with their name, so nothing in the note goes missing from view (and nothing is changed).
// Text and heading blocks can be typed in (step 5); `ctx` (from block_editor.js) says whether
// editing is on and receives what the blocks ask for (new block, join, go to the next one …).
// An empty note shows one blank text block with the grey hint "Type here" (owner's design).

import { renderTextBlock, TEXT_CSS } from './Text/text_block.js';
import { renderHeadingBlock, HEADING_CSS } from './Heading/heading_block.js';
import { renderEquationBlock, EQUATION_CSS } from './Equation/equation_block.js';
import { FORMAT_CSS } from '../Writing_Engine/inline_format.js';

const LIST_CSS = `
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
};

// Names for kinds that come later
const LIST_LATER = {
  code: 'Code', table: 'Table', tables: 'Table', image: 'Picture',
  block: 'Callout', theorem: 'Callout', columns: 'Columns', multicolumn: 'Columns', 'multi-column': 'Columns',
  tikz: 'TikZ drawing', three: '3D view',
};

function listEnsureStyle() {
  if (document.getElementById('blk-list-style')) return;
  const style = document.createElement('style');
  style.id = 'blk-list-style';
  style.textContent = LIST_CSS + TEXT_CSS + HEADING_CSS + FORMAT_CSS + EQUATION_CSS;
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

// Returns an element holding these blocks (each element gets data-block-id)
export function renderBlockList(blocks, ctx) {
  listEnsureStyle();
  const list = document.createElement('div');
  list.className = 'blk-list';
  blocks.forEach((block) => {
    if (!block || typeof block !== 'object') return;
    const draw = LIST_RENDERERS[block.type || 'text'];
    const el = draw ? draw(block, ctx) : listLater(block);
    el.dataset.blockId = block.id || '';
    list.appendChild(el);
  });
  return list;
}
