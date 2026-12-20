// Bookmarks.js — starts the bookmarks inside the side panel.
// Based on the old 02_Bookmarks/Bookmarks.js. Changes for TeXidian:
//  - it draws into the side panel's box, not the whole page (#root);
//  - no own header or footer: TeXidian's header (Save, theme) is used;
//  - no page-wide colours: TeXidian's theme is used (bookmark-only colours live in
//    bookmarks_panel.js);
//  - messages use TeXidian's toast.
// The old bookmark bar, cards and add/edit box are used unchanged.

import { BookmarkState, LoadBookmarkState } from './00_State.js';
import { GetNavbarHTML, InitNavbar, RenderSectionsDropdownGrid } from './02_Navbar.js';
import { GetModalHTML, InitModal, OpenBookmarkModal, DeleteBookmark } from './03_Add_Edit_Delete.js';
import { GetBookmarkCardsContainerHTML, RenderBookmarksGrid } from './04_Bookmark_Cards.js';
import { showToast } from '../src/Common/toast.js';

let bookmarksBox = null; // the panel's content box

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
}

if (typeof window !== 'undefined') {
  window.initBookmarksApp = initBookmarksApp;
}
