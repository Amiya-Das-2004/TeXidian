// add_button.js — "+" makes a new note.
// Dimmed until the new-note box is built.

import { createNavButton } from './nav_button.js';

export function createAddButton() {
  return createNavButton({ iconName: 'plus', title: 'New note', soon: true, primary: true });
}
