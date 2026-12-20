// bookmarks_button.js — opens the bookmarks side panel (the old Bookmarks tab,
// merged into TeXidian). Planned: a large panel sliding in from the right.
// Dimmed until the bookmarks are built.

import { createNavButton } from './nav_button.js';

export function createBookmarksButton() {
  return createNavButton({ iconName: 'bookmark', title: 'Bookmarks', soon: true });
}
