// bookmark_context_menu.js — the menu on a bookmark card (TeXidian addition).
// - Laptop: right-click a card.
// - Phone / tablet: press and hold a card (about half a second).
// Choices: Open in new tab · Open all in this group · Copy link · Edit · Delete.
// The small edit/delete buttons that used to sit on every card are hidden (bookmarks_panel.js).

import { icon } from '../src/Common/icons.js';
import { showToast } from '../src/Common/toast.js';

const MENU_HOLD_MS = 500;   // how long to hold for the menu on touch screens
const MENU_MOVE_PX = 10;    // moving more than this cancels the hold (it's a scroll)

const MENU_CSS = `
  .bm-menu {
    position: fixed; z-index: 150;                          /* menus: 150 */
    min-width: 210px; max-width: calc(100vw - 16px); padding: 6px;
    border-radius: 12px; border: 1px solid var(--border);
    background: var(--card); color: var(--text);
    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.45);
    font-size: 13px;
  }
  .bm-menu-head { padding: 6px 10px 6px; font-size: 11px; font-weight: 700; color: var(--text-dim);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 260px; }
  .bm-menu-item {
    display: flex; align-items: center; gap: 10px; width: 100%;
    padding: 8px 10px; border: none; border-radius: 8px; background: none;
    color: inherit; font: inherit; text-align: left; cursor: pointer;
  }
  .bm-menu-item:hover, .bm-menu-item:focus-visible { background: var(--card-hover); outline: none; }
  .bm-menu-item svg { flex-shrink: 0; color: var(--text-secondary); }
  .bm-menu-item.is-danger, .bm-menu-item.is-danger svg { color: #ef4444; }
  .bm-menu-sep { height: 1px; margin: 4px 6px; background: var(--border); }
  /* phones: no system "preview link" popup on a long press */
  .bookmarks-panel .bookmark-card { -webkit-touch-callout: none; }
`;

function menuEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function menuClose() {
  const m = document.querySelector('.bm-menu');
  if (m) m.remove();
  document.removeEventListener('pointerdown', menuOutside, true);
  document.removeEventListener('keydown', menuEsc, true);
}
function menuOutside(e) {
  if (!e.target.closest('.bm-menu')) menuClose();
}
function menuEsc(e) {
  if (e.key === 'Escape') { e.stopPropagation(); menuClose(); }
}

async function menuCopy(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Link copied');
  } catch (_) {
    showToast('Could not copy the link', 'error');
  }
}

// Open the menu for bookmark b at screen point (x, y)
function menuOpen(b, x, y, { getGroup, onEdit, onDelete }) {
  menuClose();
  const group = getGroup(b);
  const items = [
    { key: 'open', iconName: 'external', label: 'Open in new tab' },
    { key: 'group', iconName: 'layers', label: `Open all in “${group.name || 'this group'}” (${group.items.length})` },
    { key: 'copy', iconName: 'copy', label: 'Copy link' },
    'sep',
    { key: 'edit', iconName: 'edit', label: 'Edit' },
    { key: 'delete', iconName: 'trash', label: 'Delete', danger: true },
  ];
  const menu = document.createElement('div');
  menu.className = 'bm-menu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = `<div class="bm-menu-head">${menuEscape(b.name || b.url)}</div>` + items.map(it => it === 'sep'
    ? '<div class="bm-menu-sep"></div>'
    : `<button type="button" role="menuitem" class="bm-menu-item${it.danger ? ' is-danger' : ''}" data-key="${it.key}">${icon(it.iconName, 15)}<span>${menuEscape(it.label)}</span></button>`).join('');

  menu.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-key]');
    if (!btn) return;
    menuClose();
    const key = btn.getAttribute('data-key');
    if (key === 'open') window.open(b.url, '_blank', 'noopener');
    if (key === 'group') {
      // browsers may block all but the first new tab; they then show a "pop-ups blocked" notice
      group.items.forEach(item => window.open(item.url, '_blank', 'noopener'));
    }
    if (key === 'copy') menuCopy(b.url);
    if (key === 'edit') onEdit(b);
    if (key === 'delete') onDelete(b.id);
  });

  document.body.appendChild(menu);
  const left = Math.max(8, Math.min(x, window.innerWidth - menu.offsetWidth - 8));
  const top = Math.max(8, Math.min(y, window.innerHeight - menu.offsetHeight - 8));
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
  setTimeout(() => {
    document.addEventListener('pointerdown', menuOutside, true);
    document.addEventListener('keydown', menuEsc, true);
  }, 0);
  const first = menu.querySelector('.bm-menu-item');
  if (first) first.focus({ preventScroll: true });
}

// Turn on the menu for every card inside container (call once; works for redrawn cards too).
// options: { getBookmark(id), getGroup(b) → { name, items }, onEdit(b), onDelete(id) }
export function attachBookmarkContextMenu(container, options) {
  if (!document.getElementById('bm-menu-style')) {
    const style = document.createElement('style');
    style.id = 'bm-menu-style';
    style.textContent = MENU_CSS;
    document.head.appendChild(style);
  }

  let holdTimer = null;
  let holdStart = null;
  let suppressClick = false;   // after a long press, the finger lifting must not open the link
  let lastHoldAt = 0;         // when the touch hold last opened the menu

  const show = (card, x, y) => {
    const b = options.getBookmark(card.dataset.id);
    if (!b) return;
    menuOpen(b, x, y, options);
  };

  // right-click (laptop) — Android also sends this on a long press
  container.addEventListener('contextmenu', (e) => {
    const card = e.target.closest('.bookmark-card');
    if (!card) return;
    e.preventDefault();
    if (Date.now() - lastHoldAt < 800) return; // Android: the touch hold already opened it
    clearTimeout(holdTimer);
    show(card, e.clientX, e.clientY);
  });

  // press and hold (touch screens without a context-menu event, e.g. iPhone / iPad)
  container.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const card = e.target.closest('.bookmark-card');
    if (!card) return;
    holdStart = { x: e.clientX, y: e.clientY };
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      suppressClick = true;
      lastHoldAt = Date.now();
      show(card, holdStart.x, holdStart.y);
    }, MENU_HOLD_MS);
  });
  container.addEventListener('pointermove', (e) => {
    if (!holdStart) return;
    if (Math.abs(e.clientX - holdStart.x) > MENU_MOVE_PX || Math.abs(e.clientY - holdStart.y) > MENU_MOVE_PX) {
      clearTimeout(holdTimer);
      holdStart = null;
    }
  });
  const holdEnd = () => { clearTimeout(holdTimer); holdStart = null; };
  container.addEventListener('pointerup', holdEnd);
  container.addEventListener('pointercancel', holdEnd);

  container.addEventListener('click', (e) => {
    if (suppressClick && e.target.closest('.bookmark-card')) {
      e.preventDefault();
      e.stopPropagation();
    }
    suppressClick = false;
  }, true);
}
