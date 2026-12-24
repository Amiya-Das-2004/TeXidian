// popup_menu.js — the small pop-up menu used on cards (bookmarks and notes).
// - openPopupMenu({ title, items, x, y, onPick }): shows a menu at screen point (x, y).
//   items: { key, iconName, label, danger?, disabled?, hint? } or 'sep' (a thin line).
//   A disabled item is dimmed and shows its hint (e.g. "comes with the note editor").
// - attachCardMenu(container, { selector, onOpen }): opens a menu on a card with
//   right-click (laptop) or press and hold (phone / tablet, about half a second).
//   Shift + right-click keeps the browser's own menu.
// Esc or a click outside closes the menu.

import { icon } from './icons.js';

const POPUP_HOLD_MS = 500;   // how long to hold on touch screens
const POPUP_MOVE_PX = 10;    // moving more than this cancels the hold (it's a scroll)

const POPUP_CSS = `
  .tx-menu {
    position: fixed; z-index: 250;                          /* menus: 250 — above dialogs (a menu opened inside a dialog) */
    min-width: 210px; max-width: calc(100vw - 16px); padding: 6px;
    border-radius: 12px; border: 1px solid var(--border);
    background: var(--card); color: var(--text);
    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.45);
    font-size: 13px;
  }
  .tx-menu-head { padding: 6px 10px 6px; font-size: 11px; font-weight: 700; color: var(--text-dim);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 260px; }
  .tx-menu-item {
    display: flex; align-items: center; gap: 10px; width: 100%;
    padding: 8px 10px; border: none; border-radius: 8px; background: none;
    color: inherit; font: inherit; text-align: left; cursor: pointer;
  }
  .tx-menu-glyph { width: 18px; flex-shrink: 0; text-align: center; font-weight: 700; } /* an item's mark instead of an icon (glyph, glyphStyle; or svg: our own drawing) */
  .tx-menu-item .tx-menu-glyph svg { display: block; margin: 0 auto; color: inherit; opacity: 1; }
  .tx-menu-item:hover, .tx-menu-item:focus-visible { background: var(--card-hover); outline: none; }
  .tx-menu-item svg { flex-shrink: 0; color: var(--text-secondary); }
  .tx-menu-item.is-danger, .tx-menu-item.is-danger svg { color: #ef4444; }
  .tx-menu-item.is-disabled { opacity: 0.45; cursor: default; }
  .tx-menu-item.is-disabled:hover { background: none; }
  .tx-menu-input { display: flex; align-items: center; gap: 8px; padding: 5px 10px; font-size: 12.5px; color: var(--text); }
  .tx-menu-input input { flex: 1; min-width: 0; height: 26px; box-sizing: border-box; padding: 0 8px; border-radius: 7px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 12.5px var(--font-ui); outline: none; }
  .tx-menu-input input:focus { border-color: var(--accent); }
  .tx-menu-hint { margin-left: auto; padding-left: 12px; font-size: 10.5px; color: var(--text-dim); white-space: nowrap; }
  .tx-menu-sep { height: 1px; margin: 4px 6px; background: var(--border); }
`;

function popupEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function popupEnsureStyle() {
  if (document.getElementById('tx-menu-style')) return;
  const style = document.createElement('style');
  style.id = 'tx-menu-style';
  style.textContent = POPUP_CSS;
  document.head.appendChild(style);
}

export function closePopupMenu() {
  const m = document.querySelector('.tx-menu');
  if (m) m.remove();
  document.removeEventListener('pointerdown', popupOutside, true);
  document.removeEventListener('keydown', popupEsc, true);
}
function popupOutside(e) {
  if (!e.target.closest('.tx-menu')) closePopupMenu();
}
function popupEsc(e) {
  if (e.key === 'Escape') { e.stopPropagation(); closePopupMenu(); }
}

// keepFocus: the menu does not take the cursor (e.g. a list type picked while typing: the text stays
// selected and in editing; owner, 2026-12-22)
export function openPopupMenu({ title = '', items = [], x = 0, y = 0, onPick, keepFocus = false }) {
  closePopupMenu();
  popupEnsureStyle();
  const menu = document.createElement('div');
  menu.className = 'tx-menu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = (title ? `<div class="tx-menu-head">${popupEscape(title)}</div>` : '') + items.map(it => it === 'sep'
    ? '<div class="tx-menu-sep"></div>'
    : (it && it.head) ? `<div class="tx-menu-head">${popupEscape(it.head)}</div>`
    : (it && it.input) ? `<label class="tx-menu-input"><span>${popupEscape(it.label)}</span><input type="text" data-input="${popupEscape(it.key)}" value="${popupEscape(it.value || '')}" placeholder="${popupEscape(it.placeholder || '')}" spellcheck="false" autocomplete="off"></label>`
    : `<button type="button" role="menuitem" class="tx-menu-item${it.danger ? ' is-danger' : ''}${it.disabled ? ' is-disabled' : ''}"
         data-key="${popupEscape(it.key)}"${it.disabled ? ' aria-disabled="true"' : ''}>${it.svg ? `<span class="tx-menu-glyph"${it.glyphStyle ? ` style="${popupEscape(it.glyphStyle)}"` : ''}>${it.svg}</span>` : it.glyph != null ? `<span class="tx-menu-glyph"${it.glyphStyle ? ` style="${popupEscape(it.glyphStyle)}"` : ''}>${popupEscape(it.glyph)}</span>` : icon(it.iconName, 15)}<span>${popupEscape(it.label)}</span>${it.hint ? `<span class="tx-menu-hint">${popupEscape(it.hint)}</span>` : ''}</button>`).join('');

  menu.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-key]');
    if (!btn || btn.classList.contains('is-disabled')) return;
    closePopupMenu();
    onPick(btn.getAttribute('data-key'));
  });

  // text boxes in the menu ({ input: true, key, label, value, placeholder, onInput(value) }): typed into in place;
  // Enter closes the menu (owner, 2026-12-24: the References list's title)
  items.filter(it => it && it.input).forEach((it) => {
    const box = menu.querySelector(`[data-input="${CSS.escape(String(it.key))}"]`);
    if (!box) return;
    box.addEventListener('input', () => { if (typeof it.onInput === 'function') it.onInput(box.value); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); closePopupMenu(); } });
  });

  document.body.appendChild(menu);
  menu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - menu.offsetWidth - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - menu.offsetHeight - 8))}px`;
  setTimeout(() => {
    document.addEventListener('pointerdown', popupOutside, true);
    document.addEventListener('keydown', popupEsc, true);
  }, 0);
  if (keepFocus) { menu.addEventListener('mousedown', (e) => { if (!e.target.closest('input')) e.preventDefault(); }); return; }
  const first = menu.querySelector('.tx-menu-item:not(.is-disabled)');
  if (first) first.focus({ preventScroll: true });
}

// Right-click / press and hold on any card matching selector inside container.
// onOpen(card, x, y) opens the menu. Call once; works for cards drawn later too.
export function attachCardMenu(container, { selector, onOpen }) {
  let holdTimer = null;
  let holdStart = null;
  let suppressClick = false;   // after a long press, the finger lifting must not "click" the card
  let lastHoldAt = 0;          // when the touch hold last opened the menu

  // right-click (laptop) — Android also sends this on a long press
  container.addEventListener('contextmenu', (e) => {
    const card = e.target.closest(selector);
    if (!card || e.shiftKey) return; // Shift + right-click: the browser's own menu
    e.preventDefault();
    if (Date.now() - lastHoldAt < 800) return; // Android: the touch hold already opened it
    clearTimeout(holdTimer);
    onOpen(card, e.clientX, e.clientY);
  });

  // press and hold (touch screens without a context-menu event, e.g. iPhone / iPad)
  container.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const card = e.target.closest(selector);
    if (!card) return;
    holdStart = { x: e.clientX, y: e.clientY };
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      suppressClick = true;
      lastHoldAt = Date.now();
      onOpen(card, holdStart.x, holdStart.y);
    }, POPUP_HOLD_MS);
  });
  container.addEventListener('pointermove', (e) => {
    if (!holdStart) return;
    if (Math.abs(e.clientX - holdStart.x) > POPUP_MOVE_PX || Math.abs(e.clientY - holdStart.y) > POPUP_MOVE_PX) {
      clearTimeout(holdTimer);
      holdStart = null;
    }
  });
  const holdEnd = () => { clearTimeout(holdTimer); holdStart = null; };
  container.addEventListener('pointerup', holdEnd);
  container.addEventListener('pointercancel', holdEnd);

  container.addEventListener('click', (e) => {
    if (suppressClick && e.target.closest(selector)) {
      e.preventDefault();
      e.stopPropagation();
    }
    suppressClick = false;
  }, true);
}
