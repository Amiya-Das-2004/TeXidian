// delete_button.js — deletes the selected note cards (shows how many are selected).
// Dimmed until note cards can be selected.

import { createNavButton } from './nav_button.js';

export function createDeleteButton() {
  return createNavButton({ iconName: 'trash', title: 'Delete selected notes', soon: true });
}
