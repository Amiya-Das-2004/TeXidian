// add_button.js — "+" opens the box to make a new note (old new-note box, src/Notes_Card/).

import { createNavButton } from './nav_button.js';
import { openNewNoteBox } from '../Notes_Card/notes_cards.js';

export function createAddButton() {
  return createNavButton({ iconName: 'plus', title: 'New note', primary: true, onClick: () => openNewNoteBox() });
}
