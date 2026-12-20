// bookmark_context_menu.js — the menu on a bookmark card (TeXidian addition).
// - Laptop: right-click a card.
// - Phone / tablet: press and hold a card (about half a second).
// Choices: Open in new tab · Copy link · Edit · Delete.
// Shift + right-click shows the browser's own menu instead (e.g. Chrome's
// "Open link in new tab in group" — a web page can't put tabs into tab groups itself).
// The small edit/delete buttons that used to sit on every card are hidden (bookmarks_panel.js).
// The menu itself and the right-click / press-and-hold handling are in src/Common/popup_menu.js.

import { showToast } from '../src/Common/toast.js';
import { openPopupMenu, attachCardMenu } from '../src/Common/popup_menu.js';

const MENU_CSS = `
  /* phones: no system "preview link" popup on a long press */
  .bookmarks-panel .bookmark-card { -webkit-touch-callout: none; }
`;

async function menuCopy(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Link copied');
  } catch (_) {
    showToast('Could not copy the link', 'error');
  }
}

// Open the menu for bookmark b at screen point (x, y)
function menuOpen(b, x, y, { onEdit, onDelete }) {
  openPopupMenu({
    title: b.name || b.url,
    x, y,
    items: [
      { key: 'open', iconName: 'external', label: 'Open in new tab' },
      { key: 'copy', iconName: 'copy', label: 'Copy link' },
      'sep',
      { key: 'edit', iconName: 'edit', label: 'Edit' },
      { key: 'delete', iconName: 'trash', label: 'Delete', danger: true },
    ],
    onPick: (key) => {
      if (key === 'open') window.open(b.url, '_blank', 'noopener');
      if (key === 'copy') menuCopy(b.url);
      if (key === 'edit') onEdit(b);
      if (key === 'delete') onDelete(b.id);
    },
  });
}

// Turn on the menu for every card inside container (call once; works for redrawn cards too).
// options: { getBookmark(id), onEdit(b), onDelete(id) }
export function attachBookmarkContextMenu(container, options) {
  if (!document.getElementById('bm-menu-style')) {
    const style = document.createElement('style');
    style.id = 'bm-menu-style';
    style.textContent = MENU_CSS;
    document.head.appendChild(style);
  }
  attachCardMenu(container, {
    selector: '.bookmark-card',
    onOpen: (card, x, y) => {
      const b = options.getBookmark(card.dataset.id);
      if (b) menuOpen(b, x, y, options);
    },
  });
}
