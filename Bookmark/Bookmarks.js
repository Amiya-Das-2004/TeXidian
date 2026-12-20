// Bookmarks.js — starts the bookmarks inside the side panel.
// Based on the old 02_Bookmarks/Bookmarks.js. Changes for TeXidian:
//  - it draws into the side panel's box, not the whole page (#root);
//  - no own header or footer: TeXidian's header (Save, theme) is used;
//  - no page-wide colours: TeXidian's theme is used (bookmark-only colours live in
//    bookmarks_panel.js);
//  - messages use TeXidian's toast;
//  - edit / delete / open … are in a menu: right-click a card, or press and hold on touch
//    screens (bookmark_context_menu.js); the small buttons on each card are hidden.
// The old bookmark bar, cards and add/edit box are used unchanged.

import { BookmarkState, LoadBookmarkState } from './00_State.js';
import { GetNavbarHTML, InitNavbar, RenderSectionsDropdownGrid } from './02_Navbar.js';
import { GetModalHTML, InitModal, OpenBookmarkModal, DeleteBookmark } from './03_Add_Edit_Delete.js';
import { GetBookmarkCardsContainerHTML, RenderBookmarksGrid } from './04_Bookmark_Cards.js';
import { showToast } from '../src/Common/toast.js';
import { attachBookmarkContextMenu } from './bookmark_context_menu.js';

let bookmarksBox = null; // the panel's content box
let bookmarksRefresh = () => {}; // redraws the cards (set by initBookmarksApp)
let bookmarksMenuAttached = false;

function ShowBookmarkToast(msg) {
  showToast(msg);
}

// container: the box to draw into (given once by the side panel; later calls redraw it)
export function initBookmarksApp(container = null) {
  if (container) bookmarksBox = container;
  if (!bookmarksBox) return;
  LoadBookmarkState();

  bookmarksBox.innerHTML = `
    <div class="bm-navbar-mount">${GetNavbarHTML()}</div>
    <div class="bm-main">${GetBookmarkCardsContainerHTML()}</div>
    <div class="bm-modal-mount">${GetModalHTML()}</div>
  `;

  function RefreshView() {
    const cardsContainer = document.getElementById('bookmark-section-container');
    RenderBookmarksGrid(cardsContainer, BookmarkState, {
      onEdit: (b) => OpenBookmarkModal(b, BookmarkState),
      onDelete: (id) => DeleteBookmark(id, BookmarkState, RefreshView, ShowBookmarkToast)
    });
    RenderSectionsDropdownGrid(BookmarkState, () => RefreshView(), () => RefreshView());
  }

  InitNavbar(BookmarkState, {
    onSectionChange: () => RefreshView(),
    onOrderChange: () => RefreshView(),
    onAddClick: () => OpenBookmarkModal(null, BookmarkState),
    onViewChange: () => RefreshView(),
    showToast: ShowBookmarkToast
  });

  InitModal(BookmarkState, () => RefreshView(), ShowBookmarkToast);

  RefreshView();
  bookmarksRefresh = RefreshView;

  // the card menu (attached once to the panel box; it works for redrawn cards too)
  if (!bookmarksMenuAttached) {
    bookmarksMenuAttached = true;
    attachBookmarkContextMenu(bookmarksBox, {
      getBookmark: (id) => BookmarkState.bookmarks.find(x => String(x.id) === String(id)),
      getGroup: (b) => ({ name: b.group, items: BookmarkState.bookmarks.filter(x => x.group === b.group) }),
      onEdit: (b) => OpenBookmarkModal(b, BookmarkState),
      onDelete: (id) => DeleteBookmark(id, BookmarkState, () => bookmarksRefresh(), ShowBookmarkToast),
    });
  }
}

if (typeof window !== 'undefined') {
  window.initBookmarksApp = initBookmarksApp;
}
