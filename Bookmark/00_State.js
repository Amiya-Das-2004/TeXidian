// TeXidian changes to the old file:
//  - data comes from the BookmarksData section inside TeXidian.html, or from the linked
//    Bookmarks.json (ApplyBookmarksData); no more #Bookmarks block;
//  - the old crash-recovery banner (00_Components/10_Recovery.js) is not used.

let bookmarkStateLoaded = false; // TeXidian: see LoadBookmarkState

export let BookmarkState = {
  bookmarks: [],
  sectionOrder: ['ALL']
};

let baselineBookmarksMap = (typeof window !== 'undefined' && window.__BOOKMARKS_BASELINE__)
  ? window.__BOOKMARKS_BASELINE__
  : new Map(); // id -> fingerprint string
let isBaselineCaptured = Boolean(typeof window !== 'undefined' && window.__BOOKMARKS_BASELINE_CAPTURED__);
let hasUnsavedBookmarkChanges = Boolean(typeof window !== 'undefined' && window.__BOOKMARKS_UNSAVED__);

if (typeof window !== 'undefined') {
  window.__BOOKMARKS_BASELINE__ = baselineBookmarksMap;
  window.__BOOKMARKS_BASELINE_CAPTURED__ = isBaselineCaptured;
  window.__BOOKMARKS_UNSAVED__ = hasUnsavedBookmarkChanges;
}

function getBookmarkFingerprint(b) {
  if (!b || typeof b !== 'object') return '';
  return JSON.stringify({
    name: String(b.name || '').trim(),
    url: String(b.url || '').trim(),
    group: String(b.group || '').trim(),
    customIcon: String(b.customIcon || '').trim(),
    useTitleLogo: Boolean(b.useTitleLogo)
  });
}

// The group order as compared for the unsaved count (fix: reordering groups showed no change)
let baselineSectionOrder = [];
function bookmarkOrderList(state) {
  return (state && Array.isArray(state.sectionOrder) ? state.sectionOrder : []).filter(g => g && g !== 'ALL');
}
// Only groups in both (a new group from a new bookmark is not a "reorder")
function bookmarkOrderChanged() {
  const now = bookmarkOrderList(BookmarkState);
  const a = now.filter(g => baselineSectionOrder.includes(g));
  const b = baselineSectionOrder.filter(g => now.includes(g));
  return JSON.stringify(a) !== JSON.stringify(b);
}

export function CaptureBookmarkBaseline(state = BookmarkState) {
  baselineBookmarksMap.clear();
  baselineSectionOrder = bookmarkOrderList(state);
  if (state && Array.isArray(state.bookmarks)) {
    state.bookmarks.forEach(b => {
      if (!b || !b.id) return;
      baselineBookmarksMap.set(b.id, getBookmarkFingerprint(b));
    });
  }
  isBaselineCaptured = true;
  hasUnsavedBookmarkChanges = false;
  if (typeof window !== 'undefined') {
    window.__BOOKMARKS_BASELINE__ = baselineBookmarksMap;
    window.__BOOKMARKS_BASELINE_CAPTURED__ = true;
    window.__BOOKMARKS_UNSAVED__ = false;
    window.__BOOKMARKS_UNSAVED_COUNT__ = 0;
    if (typeof window.MarkUnsavedChanges === 'function') {
      window.MarkUnsavedChanges(false, 0);
    }
  }
}

export function CalculateBookmarkChanges() {
  if (!isBaselineCaptured) {
    return { count: 0, isDirty: false, addedCount: 0, editedCount: 0, deletedCount: 0 };
  }

  let addedCount = 0;
  let editedCount = 0;
  let deletedCount = 0;
  const currentIds = new Set();

  if (BookmarkState && Array.isArray(BookmarkState.bookmarks)) {
    BookmarkState.bookmarks.forEach(b => {
      if (!b || !b.id) return;
      currentIds.add(b.id);
      const origFp = baselineBookmarksMap.get(b.id);
      if (origFp === undefined) {
        addedCount++;
      } else {
        const currFp = getBookmarkFingerprint(b);
        if (origFp !== currFp) {
          editedCount++;
        }
      }
    });
  }

  for (const [origId] of baselineBookmarksMap) {
    if (!currentIds.has(origId)) {
      deletedCount++;
    }
  }

  const orderChanged = bookmarkOrderChanged() ? 1 : 0; // groups reordered: one change
  const totalCount = addedCount + editedCount + deletedCount + orderChanged;
  const isDirty = totalCount > 0;

  return {
    count: totalCount,
    isDirty,
    addedCount,
    editedCount,
    deletedCount
  };
}

export function GetBookmarksUnsavedChangesCount() {
  const diff = CalculateBookmarkChanges();
  return diff.count;
}

export function HasUnsavedBookmarkChanges() {
  if (!isBaselineCaptured) return hasUnsavedBookmarkChanges;
  const diff = CalculateBookmarkChanges();
  return diff.isDirty;
}

export function SetBookmarksUnsavedChanges(dirty = true) {
  let isDirty = false;
  let count = 0;
  if (dirty === false) {
    isDirty = false;
    count = 0;
  } else if (isBaselineCaptured) {
    const diff = CalculateBookmarkChanges();
    isDirty = diff.isDirty;
    count = diff.count;
  } else {
    isDirty = Boolean(dirty);
    count = isDirty ? 1 : 0;
  }
  hasUnsavedBookmarkChanges = isDirty;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('texidian-bookmarks-change')); // (the unsaved-work copy follows)
  if (typeof window !== 'undefined') {
    window.__BOOKMARKS_UNSAVED__ = hasUnsavedBookmarkChanges;
    window.__BOOKMARKS_UNSAVED_COUNT__ = count;
    if (typeof window.MarkUnsavedChanges === 'function') {
      const overallDirty = typeof window.HasUnsavedChanges === 'function' ? window.HasUnsavedChanges() : hasUnsavedBookmarkChanges;
      const overallCount = typeof window.GetUnsavedChangesCount === 'function' ? window.GetUnsavedChangesCount() : count;
      window.MarkUnsavedChanges(overallDirty, overallCount);
    }
  }
}

export function LoadBookmarkState() {
  // Reuse in-memory state if already loaded (mirrors LoadNotesState): avoids
  // multi-KB re-parsing on route changes and never clobbers a user-approved
  // recovery restore with the on-disk vault.
  // TeXidian: load only once — after that the in-memory bookmarks are the truth
  // (even when empty), so deleted bookmarks never come back from the HTML.
  if (bookmarkStateLoaded) return BookmarkState;
  bookmarkStateLoaded = true;

  const dataBlock = typeof document !== 'undefined' ? document.getElementById('BookmarksData') : null;
  let domState = null;

  if (dataBlock && dataBlock.textContent.trim()) {
    try {
      const parsed = JSON.parse(dataBlock.textContent);
      if (parsed && typeof parsed === 'object') {
        const bms = parsed.bookmarks || parsed.bookmark || [];
        let secOrder = parsed.sectionOrder || [];
        if (!secOrder.includes('ALL')) secOrder.unshift('ALL');
        domState = {
          bookmarks: bms,
          sectionOrder: secOrder,
          _lastSaved: parsed._lastSaved || 0
        };
      }
    } catch (e) {
      console.error('Failed to parse Bookmarks JSON data block:', e);
    }
  }

  // 3. Pure, clean load directly from HTML data vault (#Bookmarks)
  if (domState) {
    BookmarkState = {
      bookmarks: domState.bookmarks,
      sectionOrder: domState.sectionOrder,
      _lastSaved: domState._lastSaved || 0
    };
    if (typeof window !== 'undefined') window.BookmarkState = BookmarkState;
    if (!isBaselineCaptured) {
      CaptureBookmarkBaseline(BookmarkState);
    }
    return BookmarkState;
  }

  // 3. Default empty state
  BookmarkState = { bookmarks: [], sectionOrder: ['ALL'], _lastSaved: 0 };
  if (typeof window !== 'undefined') window.BookmarkState = BookmarkState;
  if (!isBaselineCaptured) {
    CaptureBookmarkBaseline(BookmarkState);
  }
  return BookmarkState;
}

export function SaveBookmarkState(newState = null) {
  if (newState) BookmarkState = newState;

  if (typeof window !== 'undefined') {
    window.BookmarkState = BookmarkState;
    SetBookmarksUnsavedChanges(true);
  }
}

// TeXidian: replace the bookmarks with data read from Bookmarks.json (or another file).
// The result counts as saved (unsaved count 0). Accepts { bookmarks, sectionOrder }.
export function ApplyBookmarksData(parsed) {
  const data = (parsed && typeof parsed === 'object') ? parsed : {};
  const secOrder = Array.isArray(data.sectionOrder) ? data.sectionOrder.slice() : [];
  if (!secOrder.includes('ALL')) secOrder.unshift('ALL');
  bookmarkStateLoaded = true;
  BookmarkState = {
    bookmarks: Array.isArray(data.bookmarks) ? data.bookmarks : (Array.isArray(data.bookmark) ? data.bookmark : []),
    sectionOrder: secOrder,
    _lastSaved: data._lastSaved || 0
  };
  if (typeof window !== 'undefined') window.BookmarkState = BookmarkState;
  CaptureBookmarkBaseline(BookmarkState);
  if (typeof window !== 'undefined' && typeof window.initBookmarksApp === 'function' && document.querySelector('.bookmarks-panel .app-navbar')) {
    window.initBookmarksApp();
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('texidian-bookmarks-load'));
  return BookmarkState;
}

// TeXidian (owner, 2026-12-24): put a safety copy back (src/Notes_Data/browser_backup.js) — it counts as UNSAVED
// changes (the opened bookmarks stay the saved version until Save)
export function RestoreBookmarksCopy(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.bookmarks)) return false;
  const secOrder = Array.isArray(data.sectionOrder) ? data.sectionOrder.slice() : [];
  if (!secOrder.includes('ALL')) secOrder.unshift('ALL');
  BookmarkState = { bookmarks: data.bookmarks, sectionOrder: secOrder, _lastSaved: BookmarkState._lastSaved || 0 };
  if (typeof window !== 'undefined') {
    window.BookmarkState = BookmarkState;
    if (typeof window.initBookmarksApp === 'function' && document.querySelector('.bookmarks-panel .app-navbar')) window.initBookmarksApp();
  }
  SetBookmarksUnsavedChanges(true);
  return true;
}

// Function to empty/clear unsaved cache after downloading / saving standalone HTML
export function ClearBookmarkLocalCache() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('Bookmarks_Local_Cache');
    }
  } catch (e) {
    console.warn('Failed to clear Bookmarks_Local_Cache:', e);
  }
  CaptureBookmarkBaseline(BookmarkState);
}

if (typeof window !== 'undefined') {
  window.BookmarkState = BookmarkState;
  window.SaveBookmarkState = SaveBookmarkState;
  window.ClearBookmarkLocalCache = ClearBookmarkLocalCache;
  window.CaptureBookmarkBaseline = CaptureBookmarkBaseline;
  window.CalculateBookmarkChanges = CalculateBookmarkChanges;
  window.GetBookmarksUnsavedChangesCount = GetBookmarksUnsavedChangesCount;
  window.HasUnsavedBookmarkChanges = HasUnsavedBookmarkChanges;
  window.SetBookmarksUnsavedChanges = SetBookmarksUnsavedChanges;
}

// Initial load on import
BookmarkState = LoadBookmarkState();