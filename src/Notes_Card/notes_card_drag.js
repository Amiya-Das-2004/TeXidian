// notes_card_drag.js — drag note cards to rearrange them inside their folder.
// Works like the bookmark cards (Bookmark/04_Bookmark_Cards.js): while you drag, the other
// cards slide out of the way; when you let go, the new order is kept (and Save lights up).
// - Mouse, and touch screens whose browser supports drag and drop (like bookmark cards).
// - Only inside one folder: a card can't be dragged into another folder.
// - With a search active, only the cards shown move; hidden notes keep their places.

import { NotesState, SaveNotesState } from '../Notes_Data/notes_state.js';

const DRAG_CSS = `
  .notes-grid .note-card[draggable="true"] { -webkit-user-drag: element; }
  .notes-grid .note-card.is-dragging {
    opacity: 0.25 !important;
    border-style: dashed !important;
    border-color: var(--accent, #8b6dff) !important;
    transform: scale(0.96) !important;
  }
`;

let dragCard = null;   // the card being dragged
let dragGrid = null;   // its folder's grid
let dragStartOrder = '';

function dragEnsureStyle() {
  if (document.getElementById('notes-card-drag-style')) return;
  const style = document.createElement('style');
  style.id = 'notes-card-drag-style';
  style.textContent = DRAG_CSS;
  document.head.appendChild(style);
}

function dragCardIds(grid) {
  return [...grid.querySelectorAll(':scope > .note-card')].map(el => el.dataset.id);
}

// Move the dragged card before/after the target card, sliding the others smoothly
function dragMoveTo(target, after) {
  const cards = [...dragGrid.querySelectorAll(':scope > .note-card')];
  const before = new Map(cards.map(el => [el, el.getBoundingClientRect()]));

  dragGrid.insertBefore(dragCard, after ? target.nextSibling : target);

  cards.forEach((el) => {
    if (el === dragCard) return;
    const old = before.get(el);
    const now = el.getBoundingClientRect();
    const dx = old.left - now.left;
    const dy = old.top - now.top;
    if (!dx && !dy) return;
    el.style.transition = 'none';
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    requestAnimationFrame(() => {
      el.style.transition = 'transform 0.24s cubic-bezier(0.2, 0, 0, 1)';
      el.style.transform = '';
    });
  });
}

// Write the folder's new card order into the notes list (only those cards' places change)
function dragCommit(grid) {
  const ids = dragCardIds(grid);
  if (ids.join('|') === dragStartOrder) return;
  const notes = NotesState.notes;
  const places = [];
  const moved = [];
  notes.forEach((n, i) => { if (ids.includes(n.id)) places.push(i); });
  ids.forEach(id => { const n = notes.find(x => x.id === id); if (n) moved.push(n); });
  if (places.length !== moved.length) return;
  places.forEach((place, k) => { notes[place] = moved[k]; });
  SaveNotesState();
}

// Turn on dragging for the cards inside container (safe to call after each redraw)
export function enableNoteCardDrag(container) {
  if (!container) return;
  dragEnsureStyle();
  if (container.dataset.cardDrag) return; // the listeners below are added once per container
  container.dataset.cardDrag = '1';

  // A card becomes draggable when it is pressed (mouse or finger), so cards redrawn by the
  // old code (e.g. after ticking one) work too. On touch screens the browser starts the drag
  // after a press and hold, the same as bookmark cards.
  container.addEventListener('pointerdown', (e) => {
    const card = e.target.closest && e.target.closest('.notes-grid > .note-card');
    if (card) card.draggable = true;
  });

  container.addEventListener('dragstart', (e) => {
    const card = e.target.closest && e.target.closest('.notes-grid > .note-card');
    if (!card) return;
    dragCard = card;
    dragGrid = card.parentElement;
    dragStartOrder = dragCardIds(dragGrid).join('|');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', card.dataset.id);
    requestAnimationFrame(() => card.classList.add('is-dragging')); // keep the drag picture solid
  });

  container.addEventListener('dragover', (e) => {
    if (!dragCard) return;
    const grid = e.target.closest && e.target.closest('.notes-grid');
    if (grid !== dragGrid) return; // other folders don't accept the card
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const target = e.target.closest('.note-card');
    if (!target || target === dragCard || target.parentElement !== dragGrid) return;
    const cards = [...dragGrid.querySelectorAll(':scope > .note-card')];
    const after = cards.indexOf(dragCard) < cards.indexOf(target);
    dragMoveTo(target, after);
  });

  container.addEventListener('drop', (e) => {
    if (dragCard) e.preventDefault();
  });

  container.addEventListener('dragend', () => {
    if (!dragCard) return;
    const grid = dragGrid;
    dragCard.classList.remove('is-dragging');
    dragCard = null;
    dragGrid = null;
    dragCommit(grid);
  });
}
