// pinned_editor.js — while you edit an equation (later: code, table, TikZ …), its block is FIXED just
// under the header and the note does not scroll (owner's design: "no disturbance while typing maths").
// - The block's place in the note keeps an empty space of the same height, so nothing jumps.
// - A light cover over the rest of the note catches clicks, so editing only ends with Ctrl+Enter,
//   Esc or the ✓ button (the header and the bottom toolbar stay usable).
// - The block may be as tall as the space between the header and the bottom toolbar; its code area
//   scrolls inside when it needs more (it also fits above a phone's on-screen keyboard).
// pinBlockItem(item, { onCoverClick }) / unpinBlockItem() / pinnedItem()

import { dockPanelBox } from './dock_panel.js';

const PIN_CSS = `
  body.blk-pinned .note-page { overflow: hidden; }
  .blk-pin-cover { position: fixed; inset: 0; z-index: 62; background: rgba(0, 0, 0, 0.28); }
  [data-theme="light"] .blk-pin-cover { background: rgba(15, 23, 42, 0.12); }
  .blk-item.is-pinned { position: fixed; z-index: 63; margin: 0; display: flex; flex-direction: column; box-sizing: border-box;
    background: var(--surface); border-color: var(--accent) !important; box-shadow: 0 22px 48px -18px rgba(0, 0, 0, 0.55);
    padding-top: 8px; padding-bottom: 8px; }
  .blk-item.is-pinned > :not(.blk-actions) { min-height: 0; }
  .blk-pin-space { pointer-events: none; }
`;

let pinState = null; // { item, space, cover, place, onCoverClick }

function pinEnsureStyle() {
  if (document.getElementById('blk-pin-style')) return;
  const style = document.createElement('style');
  style.id = 'blk-pin-style';
  style.textContent = PIN_CSS;
  document.head.appendChild(style);
}

// Where the pinned block may go: under the header, above the toolbar (and the phone keyboard)
function pinPlace() {
  if (!pinState) return;
  const { item, space } = pinState;
  const header = document.querySelector('.app-header');
  const headerBottom = header && !document.body.classList.contains('header-hidden') && !document.body.classList.contains('header-collapsed')
    ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
  const vv = window.visualViewport;
  const visibleBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
  const dock = document.querySelector('.note-dock');
  const dockBox = dock ? dock.getBoundingClientRect() : null;
  const dockTop = dockBox && dockBox.height > 0 ? dockBox.top : visibleBottom;
  const top = headerBottom + 20;                       // room for the block's small action bar
  let bottom = Math.min(visibleBottom, dockTop) - 12;
  const col = space.getBoundingClientRect();
  let width = col.width;
  const docked = dockPanelBox();                       // a popped-out writing panel takes room too
  if (docked && docked.side === 'bottom') bottom = Math.min(bottom, docked.rect.top - 12);
  if (docked && docked.side === 'right') width = Math.max(240, Math.min(width, docked.rect.left - 16 - col.left));
  item.style.top = `${top}px`;
  item.style.left = `${col.left}px`;
  item.style.width = `${width}px`;
  item.style.maxHeight = `${Math.max(140, bottom - top)}px`;
}

export function pinnedItem() {
  return pinState ? pinState.item : null;
}

export function pinBlockItem(item, { onCoverClick = () => {} } = {}) {
  if (pinState && pinState.item === item) return;
  unpinBlockItem();
  pinEnsureStyle();
  const space = document.createElement('div');
  space.className = 'blk-pin-space';
  space.style.height = `${item.offsetHeight}px`;
  item.before(space);
  const cover = document.createElement('div');
  cover.className = 'blk-pin-cover';
  cover.addEventListener('mousedown', (e) => { e.preventDefault(); onCoverClick(); });
  // the cover goes in the same layer as the block (the note page), just under it
  (item.closest('.note-page') || document.body).appendChild(cover);
  item.classList.add('is-pinned');
  document.body.classList.add('blk-pinned');
  pinState = { item, space, cover };
  pinPlace();
  window.addEventListener('resize', pinPlace);
  window.addEventListener('texidian-dock-panel', pinPlace);
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', pinPlace); window.visualViewport.addEventListener('scroll', pinPlace); }
}

export function unpinBlockItem() {
  if (!pinState) return;
  const { item, space, cover } = pinState;
  pinState = null;
  item.classList.remove('is-pinned');
  ['top', 'left', 'width', 'maxHeight'].forEach((k) => { item.style[k] = ''; });
  space.remove();
  cover.remove();
  document.body.classList.remove('blk-pinned');
  window.removeEventListener('resize', pinPlace);
  window.removeEventListener('texidian-dock-panel', pinPlace);
  if (window.visualViewport) { window.visualViewport.removeEventListener('resize', pinPlace); window.visualViewport.removeEventListener('scroll', pinPlace); }
}

// Keep its size right while it changes (e.g. the code grows)
export function refreshPinnedPlace() {
  pinPlace();
}
