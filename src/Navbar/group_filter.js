// group_filter.js — the "ALL ▾" folder filter.
// A click opens a list of folders (from the open notes) with how many notes each has.
// Picking one shows only that folder's notes (the cards, built later, listen with
// onGroupChange(fn)). The old app's extras — drag to reorder, column count —
// come in the folders step.

import { icon } from '../Common/icons.js';
import { NotesState, onNotesChange } from '../Notes_Data/notes_state.js';

const groupListeners = new Set();
let groupActive = 'ALL';

export function getActiveGroup() {
  return groupActive;
}

export function onGroupChange(fn) {
  groupListeners.add(fn);
  return () => groupListeners.delete(fn);
}

const GROUP_CSS = `
  .group-btn { padding: 0 12px; color: #ffffff; letter-spacing: 0.2px; }
  .group-btn .group-label { max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-transform: uppercase; }
  .group-btn .group-chevron { width: 13px !important; height: 13px !important; opacity: 0.8; }
  .group-btn:hover { color: #00ff87; }
  [data-theme="light"] .group-btn { color: #065f46; }
  [data-theme="light"] .group-btn:hover { color: #047857; }

  .group-menu {
    position: fixed; z-index: 150;                            /* menus: 150 */
    min-width: 200px; max-width: min(calc(100vw - 16px), 320px); max-height: 60vh; overflow: auto;
    padding: 6px; border-radius: 12px;
    background: var(--card); color: var(--text);
    border: 1px solid rgba(0, 255, 135, 0.35);
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65), 0 0 20px rgba(0, 255, 135, 0.18);
  }
  [data-theme="light"] .group-menu { border-color: rgba(16, 185, 129, 0.35); box-shadow: 0 16px 36px rgba(16, 185, 129, 0.15), 0 4px 12px rgba(0, 0, 0, 0.08); }
  .group-item {
    display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%;
    padding: 8px 10px; border: none; border-radius: 8px; background: none; color: inherit;
    font: inherit; font-size: 13px; text-align: left; cursor: pointer;
  }
  .group-item:hover { background: rgba(0, 255, 135, 0.15); color: #00ff87; }
  .group-item.is-active { background: rgba(0, 255, 135, 0.25); color: #00ff87; font-weight: 700; }
  [data-theme="light"] .group-item:hover { background: rgba(16, 185, 129, 0.12); color: #047857; }
  [data-theme="light"] .group-item.is-active { background: rgba(16, 185, 129, 0.2); color: #047857; }
  .group-count { font-size: 11px; color: var(--text-dim); }
  .group-empty { padding: 8px 10px; font-size: 12.5px; color: var(--text-dim); }

  @media (max-width: 600px) { .group-btn { padding: 0 9px; } .group-btn .group-label { max-width: 90px; } }
`;

function groupEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function groupCloseMenu() {
  const menu = document.querySelector('.group-menu');
  if (menu) menu.remove();
  document.removeEventListener('pointerdown', groupOutside, true);
  document.removeEventListener('keydown', groupEscKey);
}
function groupOutside(e) {
  if (!e.target.closest('.group-menu') && !e.target.closest('.group-btn')) groupCloseMenu();
}
function groupEscKey(e) {
  if (e.key === 'Escape') groupCloseMenu();
}

function groupSet(name, btn) {
  groupActive = name;
  btn.querySelector('.group-label').textContent = name === 'ALL' ? 'All' : name;
  groupListeners.forEach((fn) => { try { fn(name); } catch (e) { console.error(e); } });
}

function groupOpenMenu(btn) {
  groupCloseMenu();
  const counts = new Map();
  NotesState.notes.forEach(n => counts.set(n.folder, (counts.get(n.folder) || 0) + 1));
  const folders = NotesState.folders;
  const item = (name, label, count) => `
    <button type="button" class="group-item${groupActive === name ? ' is-active' : ''}" data-group="${groupEscape(name)}">
      <span>${groupEscape(label)}</span><span class="group-count">${count}</span></button>`;

  const menu = document.createElement('div');
  menu.className = 'group-menu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = item('ALL', 'All notes', NotesState.notes.length)
    + (folders.length ? folders.map(f => item(f, f, counts.get(f) || 0)).join('') : '<div class="group-empty">No folders yet</div>');
  menu.addEventListener('click', (e) => {
    const it = e.target.closest('[data-group]');
    if (!it) return;
    groupSet(it.getAttribute('data-group'), btn);
    groupCloseMenu();
  });
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect();
  menu.style.top = `${r.bottom + 8}px`;
  menu.style.left = `${Math.min(r.left, window.innerWidth - menu.offsetWidth - 8)}px`;
  document.addEventListener('pointerdown', groupOutside, true);
  document.addEventListener('keydown', groupEscKey);
}

export function createGroupFilter() {
  if (!document.getElementById('group-style')) {
    const style = document.createElement('style');
    style.id = 'group-style';
    style.textContent = GROUP_CSS;
    document.head.appendChild(style);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'nav-btn group-btn';
  btn.title = 'Show one folder';
  btn.innerHTML = `${icon('filter', 16)}<span class="group-label">All</span>${icon('chevronDown', 13).replace('<svg ', '<svg class="group-chevron" ')}`;
  btn.addEventListener('click', () => {
    if (document.querySelector('.group-menu')) groupCloseMenu();
    else groupOpenMenu(btn);
  });
  // a folder that no longer exists → back to All
  onNotesChange(() => {
    if (groupActive !== 'ALL' && !NotesState.folders.includes(groupActive)) groupSet('ALL', btn);
  });
  return btn;
}
