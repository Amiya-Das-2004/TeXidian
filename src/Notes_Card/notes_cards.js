// notes_cards.js — the main page area: the note cards, or the knowledge graph.
// Replaces the old A_Notes_Card_View.js (which also built its own navbar). Uses the old
// card code (02_Notes_Card.js) and the old new-note box (06_Add_Edit_Button.js) as they were.
// - Redraws when notes change, or when the navbar's layout / folder / search change
//   (not while a note page covers the cards: then once you come back).
// - The navbar's graph button switches between cards and graph (setGraphMode).
// - Cards can be dragged to a new place in their folder (notes_card_drag.js).
// - Card menu: "⋯", right-click or press and hold (note_card_menu.js); Paste in the "+" box.

import { NotesState, onNotesChange } from '../Notes_Data/notes_state.js';
import { onCardViewChange } from '../Navbar/view_toggle.js';
import { onGroupChange } from '../Navbar/group_filter.js';
import { onSearchChange } from '../Navbar/search_bar.js';
import { GetNotesCardsContainerHTML, RenderNotesGrid } from './02_Notes_Card.js';
import { GetNoteModalHTML, InitNoteModal, OpenNoteModal } from './06_Add_Edit_Button.js';
import { enableNoteCardDrag } from './notes_card_drag.js';
import { attachNoteCardMenu } from './note_card_menu.js';
import { addNotePasteButton } from './note_paste_button.js';
import { createGraphPage } from '../../Graph_View/graph_page.js';

const CARDS_CSS = `
  /* the old card code used its own names for the header/navbar heights */
  :root { --notes-header-height: var(--header-height); --notes-toolbar-height: var(--navbar-height); }
  .notes-area .notes-cards-container { padding-top: 0; }
`;

let cardsArea = null;
let cardsGraphMode = false;
const cardsModeListeners = new Set();

// The new-note / edit-note box: added to the page once
function cardsEnsureModal() {
  if (document.getElementById('notes-add-edit-modal')) return;
  const mount = document.createElement('div');
  mount.id = 'notes-modal-standalone-mount';
  mount.innerHTML = GetNoteModalHTML();
  document.body.appendChild(mount);
  InitNoteModal(() => cardsRender());
  addNotePasteButton();
}

// Open the box for a new note (navbar "+")
export function openNewNoteBox() {
  cardsEnsureModal();
  OpenNoteModal(null);
}

function cardsRender() {
  if (!cardsArea) return;
  if (cardsGraphMode) {
    cardsArea.innerHTML = '';
    cardsArea.appendChild(createGraphPage());
    return;
  }
  let container = cardsArea.querySelector('#notes-cards-container');
  if (!container) {
    cardsArea.innerHTML = GetNotesCardsContainerHTML();
    container = cardsArea.querySelector('#notes-cards-container');
  }
  RenderNotesGrid(container, NotesState);
  enableNoteCardDrag(container);
  attachNoteCardMenu(container);
}

export function isGraphMode() {
  return cardsGraphMode;
}

export function onGraphModeChange(fn) {
  cardsModeListeners.add(fn);
  return () => cardsModeListeners.delete(fn);
}

export function setGraphMode(on) {
  cardsGraphMode = Boolean(on);
  cardsRender();
  cardsModeListeners.forEach((fn) => { try { fn(cardsGraphMode); } catch (e) { console.error(e); } });
}

// Makes the area and returns it (put it in the page below the navbar)
export function createNotesArea() {
  if (!document.getElementById('notes-cards-style')) {
    const style = document.createElement('style');
    style.id = 'notes-cards-style';
    style.textContent = CARDS_CSS;
    document.head.appendChild(style);
  }
  cardsArea = document.createElement('div');
  cardsArea.className = 'notes-area';
  cardsEnsureModal();

  let pending = false;
  let missed = false; // changes while a note page covers the cards (e.g. typing): redraw on return
  const later = () => {
    if (document.body.classList.contains('note-open')) { missed = true; return; }
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; if (!cardsGraphMode) cardsRender(); });
  };
  window.addEventListener('hashchange', () => requestAnimationFrame(() => {
    if (missed && !document.body.classList.contains('note-open')) { missed = false; later(); }
  }));
  onNotesChange(later);
  onCardViewChange(later);
  onGroupChange(later);
  onSearchChange(later);
  cardsRender();
  return cardsArea;
}
