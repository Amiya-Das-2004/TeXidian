// block_list.js — draws all the blocks of a note, in order, into the note space.
// Each kind of block has its own folder (Text/, Heading/, …). Kinds not built yet show a small
// label with their name, so nothing in the note goes missing from view (and nothing is changed).
// An empty note shows one blank text line with the grey hint "Type here" (owner's design).
// Read-only for now: editing comes in step 5.

import { renderTextBlock, TEXT_CSS } from './Text/text_block.js';
import { renderHeadingBlock, HEADING_CSS } from './Heading/heading_block.js';

const LIST_CSS = `
  .blk-list { font-family: var(--font-note); font-size: 17px; line-height: 1.7; }
  .blk-soon {
    display: flex; align-items: center; gap: 8px; margin: 0.6em 0; padding: 8px 12px;
    border: 1px dashed var(--border); border-radius: 8px;
    font-family: var(--font-ui); font-size: 12.5px; color: var(--text-dim);
  }
  .blk-soon strong { color: var(--text-secondary); font-weight: 700; }
  .blk-empty-hint { color: var(--text-dim); font-style: italic; }
  @media (max-width: 520px) { .blk-list { font-size: 16px; } }
`;

// The kinds that can be drawn now
const LIST_RENDERERS = {
  text: renderTextBlock,
  heading: renderHeadingBlock,
};

// Names for kinds that come later
const LIST_LATER = {
  equation: 'Equation', code: 'Code', table: 'Table', tables: 'Table', image: 'Picture',
  block: 'Callout', theorem: 'Callout', columns: 'Columns', multicolumn: 'Columns', 'multi-column': 'Columns',
  tikz: 'TikZ drawing', three: '3D view',
};

function listEnsureStyle() {
  if (document.getElementById('blk-list-style')) return;
  const style = document.createElement('style');
  style.id = 'blk-list-style';
  style.textContent = LIST_CSS + TEXT_CSS + HEADING_CSS;
  document.head.appendChild(style);
}

function listLater(block) {
  const el = document.createElement('div');
  el.className = 'blk-soon';
  const name = LIST_LATER[block.type] || `"${block.type}"`;
  el.innerHTML = `<strong></strong><span>block — shown in a later step</span>`;
  el.querySelector('strong').textContent = name;
  return el;
}

// Returns an element holding the note's blocks
export function renderBlockList(note) {
  listEnsureStyle();
  const list = document.createElement('div');
  list.className = 'blk-list';
  const blocks = (note && Array.isArray(note.blocks)) ? note.blocks : [];

  if (!blocks.length) {
    const hint = document.createElement('div');
    hint.className = 'blk-text blk-empty-hint';
    hint.textContent = 'Type here';
    list.appendChild(hint);
    return list;
  }
  blocks.forEach((block) => {
    if (!block || typeof block !== 'object') return;
    const draw = LIST_RENDERERS[block.type || 'text'];
    const el = draw ? draw(block) : listLater(block);
    el.dataset.blockId = block.id || '';
    list.appendChild(el);
  });
  return list;
}
