// library_button.js — opens the BibTeX library (papers you can cite with \cite{key}).
// Dimmed until the library is built.

import { createNavButton } from './nav_button.js';

export function createLibraryButton() {
  return createNavButton({ iconName: 'book', title: 'Library', soon: true });
}
