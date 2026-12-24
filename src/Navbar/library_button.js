// library_button.js — opens the BibTeX library (papers you can cite with \cite{key}).
// The Library window: Library/library_window.js (owner, 2026-12-24).

import { createNavButton } from './nav_button.js';
import { openLibraryWindow } from '../../Library/library_window.js';

export function createLibraryButton() {
  return createNavButton({ iconName: 'book', title: 'Library', onClick: () => openLibraryWindow() });
}
