// bookmarks_button.js — opens / closes the bookmarks side panel (the old Bookmarks tab,
// merged into TeXidian; the panel lives in /Bookmark/bookmarks_panel.js).
// The button looks pressed while the panel is open.

import { createNavButton } from './nav_button.js';
import { toggleBookmarksPanel, onBookmarksPanelChange } from '../../Bookmark/bookmarks_panel.js';

export function createBookmarksButton() {
  const btn = createNavButton({ iconName: 'bookmark', title: 'Bookmarks', onClick: () => toggleBookmarksPanel() });
  onBookmarksPanelChange((open) => btn.classList.toggle('is-active', open));
  return btn;
}
