// bookmarks_panel.js — the bookmarks side panel (opened from the navbar's Bookmarks button).
// It slides in from the RIGHT (the notes outline will be on the left), under the header
// and the green navbar (so the navbar's Bookmarks button can close it again), and covers
// a large part of the screen.
//
// Width follows the screen: as wide as 5 bookmark cards at full size (about 780 px),
// but never wider than the screen. The cards per row follow the panel's width:
//   narrow  → 3 per row, logos a bit smaller (the minimum)
//   medium  → 4 per row
//   wide    → 5 per row, full size (the maximum)
// Inside, from the top: a small title (red bookmark logo + "Bookmarks"), the old red
// bookmark bar, then the bookmarks (empty until you add some or link a Bookmarks.json).
// Click outside the panel or press Esc to close it. On phones a thin strip of the page
// stays visible on the left, so there is always somewhere to tap to close it.

import { initBookmarksApp } from './Bookmarks.js';

const PANEL_MAX_WIDTH = 780; // fits 5 cards at full size

const PANEL_CSS = `
  .bookmarks-backdrop {
    position: fixed; left: 0; right: 0; bottom: 0; top: calc(var(--header-height) + var(--navbar-height)); z-index: 90;
    background: rgba(0, 0, 0, 0.35);
    opacity: 0; pointer-events: none; transition: opacity 0.2s ease;
  }
  .bookmarks-backdrop.is-open { opacity: 1; pointer-events: auto; }

  .bookmarks-panel {
    position: fixed; top: calc(var(--header-height) + var(--navbar-height)); right: 0; bottom: 0; z-index: 95;
    width: min(${PANEL_MAX_WIDTH}px, calc(100vw - 40px));
    display: flex; flex-direction: column;
    background: var(--bg); color: var(--text);
    border-left: 1px solid var(--border);
    box-shadow: -18px 0 48px rgba(0, 0, 0, 0.35);
    transform: translateX(100%); transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    container-type: inline-size; container-name: bmpanel;
    /* colours the old Bookmarks page defined for itself */
    --green: #4ade80; --orange: #fb923c; --red: #f87171; --cyan: #22d3ee;
    --yellow: #facc15; --purple: #a78bfa; --pink: #f472b6;
    --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.25); --shadow-md: 0 4px 16px rgba(0, 0, 0, 0.3); --shadow-lg: 0 12px 40px rgba(0, 0, 0, 0.4);
    --bm-navbar-height: 64px;
  }
  /* open: no transform at all, so the old add/edit box (position: fixed) covers the whole screen */
  .bookmarks-panel.is-open { transform: none; }

  .bookmarks-panel-body { flex: 1; overflow-y: auto; overflow-x: hidden; }

  /* small title at the top: red bookmark logo + "Bookmarks" (same red as the old Bookmarks tab) */
  .bookmarks-panel-title {
    display: flex; align-items: center; gap: 10px; flex-shrink: 0;
    padding: 14px 18px 4px;
    color: #ef4444; font-size: 15px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase;
    user-select: none;
  }
  .bookmarks-panel-title svg { width: 22px; height: 22px; }

  /* the old bookmark bar: fixed to the page → stays at the top of the panel while the bookmarks scroll.
     Its wrapper is the one that sticks (the bar alone has no room to stick inside it). */
  .bookmarks-panel .bm-navbar-mount { position: sticky; top: 0; z-index: 60; background: var(--bg); }
  .bookmarks-panel .app-navbar { position: relative; top: 0; left: auto; right: auto; z-index: 60; }
  .bookmarks-panel .navbar-inner { max-width: none; }
  .bookmarks-panel .bm-main { padding: 16px 16px 40px; }
  /* edit / delete are in the card menu (right-click or press and hold), not on the card */
  .bookmarks-panel .bookmark-card .card-actions { display: none !important; }

  /* the old "check links" button had no size on wide screens (showed as a thin line) */
  .bookmarks-panel .toolbar .icon-toolbar-btn { width: 36px; height: 36px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
  .bookmarks-panel .toolbar .icon-toolbar-btn svg { width: 16px; height: 16px; }
  /* group titles stick right under the bookmark bar (its real height is measured: --bm-navbar-height) */
  .bookmarks-panel .section-title { top: var(--bm-navbar-height); margin-top: 0; box-shadow: 0 6px 8px -6px rgba(0, 0, 0, 0.25); }

  /* ---------- cards per row follow the PANEL width (min 3, max 5) ---------- */
  .bookmarks-panel .group-grid.view-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .bookmarks-panel .group-grid.view-grid .bookmark-card .favicon { width: 36px; height: 36px; }
  .bookmarks-panel .group-grid.view-grid .bookmark-card .title { font-size: 10px; }
  @container bmpanel (min-width: 560px) {
    .bookmarks-panel .group-grid.view-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
    .bookmarks-panel .group-grid.view-grid .bookmark-card .favicon { width: 40px; height: 40px; }
    .bookmarks-panel .group-grid.view-grid .bookmark-card .title { font-size: 11px; }
  }
  @container bmpanel (min-width: 700px) {
    .bookmarks-panel .group-grid.view-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
    .bookmarks-panel .group-grid.view-grid .bookmark-card .favicon { width: 44px; height: 44px; }
  }
`;

let panelEl = null;
let panelBackdrop = null;
let panelStarted = false;
const panelListeners = new Set();

export function isBookmarksPanelOpen() {
  return Boolean(panelEl && panelEl.classList.contains('is-open'));
}

// fn(isOpen) runs when the panel opens or closes
export function onBookmarksPanelChange(fn) {
  panelListeners.add(fn);
  return () => panelListeners.delete(fn);
}

function panelNotify() {
  const open = isBookmarksPanelOpen();
  panelListeners.forEach((fn) => { try { fn(open); } catch (e) { console.error(e); } });
}

function panelBuild() {
  if (panelEl) return;
  if (!document.getElementById('bookmarks-panel-style')) {
    const style = document.createElement('style');
    style.id = 'bookmarks-panel-style';
    style.textContent = PANEL_CSS;
    document.head.appendChild(style);
  }
  panelBackdrop = document.createElement('div');
  panelBackdrop.className = 'bookmarks-backdrop';
  panelBackdrop.addEventListener('click', closeBookmarksPanel);

  panelEl = document.createElement('aside');
  panelEl.className = 'bookmarks-panel';
  panelEl.setAttribute('aria-label', 'Bookmarks');
  panelEl.innerHTML = `
    <div class="bookmarks-panel-title">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21l-7-4.5L5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" fill="currentColor"/></svg>
      <span>Bookmarks</span>
    </div>
    <div class="bookmarks-panel-body"></div>`;

  document.body.append(panelBackdrop, panelEl);
  document.addEventListener('keydown', (e) => {
    // Esc closes the panel, unless a bookmark box (add/edit) is open on top of it
    if (e.key === 'Escape' && isBookmarksPanelOpen() && !document.querySelector('.modal-overlay:not(.hidden)')) closeBookmarksPanel();
  });
}

// Keep --bm-navbar-height equal to the bar's real height (it differs on phones and laptops,
// and the bar can be redrawn), so the group titles stop right under it.
function panelWatchBarHeight() {
  const update = () => {
    const mount = panelEl.querySelector('.bm-navbar-mount');
    if (mount && mount.offsetHeight) panelEl.style.setProperty('--bm-navbar-height', `${mount.offsetHeight}px`);
  };
  const watcher = new ResizeObserver(update);
  const watchMount = () => { const m = panelEl.querySelector('.bm-navbar-mount'); if (m) watcher.observe(m); update(); };
  watchMount();
  new MutationObserver(watchMount).observe(panelEl.querySelector('.bookmarks-panel-body'), { childList: true });
}

export function openBookmarksPanel() {
  panelBuild();
  if (!panelStarted) {
    panelStarted = true;
    initBookmarksApp(panelEl.querySelector('.bookmarks-panel-body'));
    panelWatchBarHeight();
  }
  panelEl.classList.add('is-open');
  panelBackdrop.classList.add('is-open');
  panelNotify();
}

export function closeBookmarksPanel() {
  if (!panelEl) return;
  panelEl.classList.remove('is-open');
  panelBackdrop.classList.remove('is-open');
  panelNotify();
}

export function toggleBookmarksPanel() {
  if (isBookmarksPanelOpen()) closeBookmarksPanel();
  else openBookmarksPanel();
}
