// text_block.js — a text block: the note's normal writing.
// Stored as { type: 'text', content }. For now it is shown as plain text with its line breaks
// kept; **bold**, lists, links and $maths$ come with the Writing Engine (later steps).
// Read-only for now (editing comes in step 5).

export const TEXT_CSS = `
  .blk-text { margin: 0.35em 0; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--text); }
  .blk-text:empty { min-height: 1.7em; }
`;

export function renderTextBlock(block) {
  const el = document.createElement('div');
  el.className = 'blk-text';
  el.textContent = String(block.content || '');
  return el;
}
