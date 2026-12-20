// view_toggle.js — switch the note cards between Grid and List layout.
// The choice is remembered in this browser. Shows the icon of the CURRENT layout
// (as in the old app); the tooltip says what a click switches to.
// The note cards (built later) listen with onCardViewChange(fn).

import { icon } from '../Common/icons.js';

const VIEW_KEY = 'texidian_card_view';
const viewListeners = new Set();

// 'grid' | 'list'
export function getCardView() {
  try { return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'; } catch (_) { return 'grid'; }
}

export function onCardViewChange(fn) {
  viewListeners.add(fn);
  return () => viewListeners.delete(fn);
}

function viewShow(btn) {
  const isGrid = getCardView() === 'grid';
  btn.innerHTML = icon(isGrid ? 'grid' : 'list', 16);
  btn.title = isGrid ? 'Switch to list view' : 'Switch to grid view';
  btn.setAttribute('aria-label', btn.title);
}

export function createViewToggle() {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'nav-btn';
  viewShow(btn);
  btn.addEventListener('click', () => {
    const next = getCardView() === 'grid' ? 'list' : 'grid';
    try { localStorage.setItem(VIEW_KEY, next); } catch (_) {}
    viewShow(btn);
    viewListeners.forEach((fn) => { try { fn(next); } catch (e) { console.error(e); } });
  });
  return btn;
}
