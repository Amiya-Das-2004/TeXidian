// group_filter.js — the "ALL ▾" folder filter button.
// A click opens the folder window (folder_menu.js: tiles with note counts, search, columns,
// drag to reorder). Picking a folder shows only its notes (the cards listen with onGroupChange(fn)).

import { icon } from '../Common/icons.js';
import { NotesState, onNotesChange } from '../Notes_Data/notes_state.js';
import { openFolderMenu, closeFolderMenu, isFolderMenuOpen } from './folder_menu.js';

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

  @media (max-width: 600px) { .group-btn { padding: 0 9px; } .group-btn .group-label { max-width: 90px; } }
`;

function groupSet(name, btn) {
  groupActive = name;
  btn.querySelector('.group-label').textContent = name === 'ALL' ? 'All' : name;
  groupListeners.forEach((fn) => { try { fn(name); } catch (e) { console.error(e); } });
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
    if (isFolderMenuOpen()) closeFolderMenu();
    else openFolderMenu({ button: btn, getActive: () => groupActive, onPick: (name) => groupSet(name, btn) });
  });
  // a folder that no longer exists → back to All
  onNotesChange(() => {
    if (groupActive !== 'ALL' && !NotesState.folders.includes(groupActive)) groupSet('ALL', btn);
  });
  return btn;
}
