// folder_menu.js — the window that opens from the "ALL ▾" button: the notes folders as tiles.
// Same look and use as the bookmark group list (Bookmark/02_Navbar/02_Sort_Groups.js) and the
// old notes folder list: a search box, a column count (− n +), a × to close, and tiles with
// how many notes each folder has.
// - Click a tile to show only that folder.
// - Drag a tile (mouse) to put the folders in a new order; the cards page follows that order
//   and Save lights up. "ALL" always stays first.

import { NotesState, SaveNotesState } from '../Notes_Data/notes_state.js';

const FOLDER_CSS = `
  .folder-menu {
    position: fixed; z-index: 150;                            /* menus: 150 */
    max-width: min(calc(100vw - 20px), 800px);
    max-height: min(480px, calc(100vh - 120px));
    padding: 14px; box-sizing: border-box; overflow: hidden;
    background: var(--surface); color: var(--text);
    border: 1px solid rgba(0, 255, 135, 0.35); border-radius: 14px;
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65), 0 0 20px rgba(0, 255, 135, 0.18);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
  }
  [data-theme="light"] .folder-menu {
    background: #ffffff; border-color: rgba(16, 185, 129, 0.35);
    box-shadow: 0 16px 36px rgba(16, 185, 129, 0.15), 0 4px 12px rgba(0, 0, 0, 0.08);
  }
  .folder-menu-head {
    display: flex; align-items: center; justify-content: space-between; gap: 6px;
    margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid var(--border);
  }
  .folder-menu-search { position: relative; flex: 1; min-width: 0; }
  .folder-menu-search svg {
    position: absolute; left: 8px; top: 50%; transform: translateY(-50%);
    width: 13px; height: 13px; color: var(--text-secondary);
  }
  .folder-menu-search input {
    width: 100%; height: 30px; padding: 0 8px 0 28px; box-sizing: border-box;
    border-radius: 8px; border: 1px solid var(--border); background: var(--card); color: var(--text);
    font: inherit; font-size: 11.5px; outline: none;
  }
  .folder-menu-search input:focus { border-color: var(--accent); }
  .folder-menu-cols {
    display: flex; align-items: center; gap: 2px; flex-shrink: 0; user-select: none;
    padding: 2px 5px; border-radius: 7px; background: var(--card); border: 1px solid var(--border);
  }
  .folder-menu-cols button {
    background: none; border: none; padding: 0 2px; cursor: pointer; line-height: 1;
    color: var(--text); font-size: 13px; font-weight: 700; transition: color 0.15s;
  }
  .folder-menu-cols button:disabled { opacity: 0.3; cursor: not-allowed; }
  .folder-menu-cols button:not(:disabled):hover { color: var(--accent); }
  .folder-menu-cols span { min-width: 14px; text-align: center; font-size: 11px; font-weight: 700; color: var(--accent); }
  .folder-menu-close {
    background: none; border: none; padding: 0 2px; cursor: pointer; line-height: 1; flex-shrink: 0;
    color: var(--text-secondary); font-size: 16px; transition: color 0.15s;
  }
  .folder-menu-close:hover { color: var(--text); }

  .folder-menu-grid {
    display: grid; gap: 8px; width: 100%; box-sizing: border-box; padding-right: 2px;
    max-height: min(360px, calc(100vh - 200px)); overflow-y: auto; overflow-x: hidden;
    scrollbar-width: thin; scrollbar-color: var(--border) transparent;
  }
  .folder-tile {
    display: flex; align-items: center; justify-content: space-between; box-sizing: border-box;
    padding: 8px 12px; border-radius: 9px; cursor: pointer; user-select: none;
    background: var(--card); border: 1px solid var(--border);
    color: var(--text-secondary); font-size: 12px; font-weight: 600;
    transition: border-color 0.2s, background 0.2s, color 0.2s, box-shadow 0.2s;
  }
  .folder-tile:hover { border-color: var(--accent); color: var(--text); background: var(--card-hover); }
  .folder-tile.is-active {
    border-color: var(--accent); background: rgba(139, 109, 255, 0.14); color: var(--accent);
    box-shadow: 0 0 12px var(--accent-glow);
  }
  .folder-tile.is-dragging { opacity: 0.25; border-style: dashed; border-color: var(--accent); transform: scale(0.95); }
  .folder-tile-name { margin-right: auto; padding-right: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .folder-tile-count {
    margin-left: auto; flex-shrink: 0; padding: 1px 6px; border-radius: 8px;
    font-size: 10.5px; font-weight: 700; color: var(--text-secondary);
    background: var(--surface); border: 1px solid var(--border);
  }
  .folder-tile.is-active .folder-tile-count { background: var(--accent); color: #ffffff; border-color: var(--accent); }
  .folder-menu-empty { padding: 6px 2px; font-size: 12px; color: var(--text-dim); }
`;

let folderCols = 2;          // columns of tiles (like the bookmark list, starts at 2)
let folderMenu = null;       // the open window, or null
let folderOpts = null;       // { button, getActive, onPick }
let folderDragTile = null;

function folderEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function folderEnsureStyle() {
  if (document.getElementById('folder-menu-style')) return;
  const style = document.createElement('style');
  style.id = 'folder-menu-style';
  style.textContent = FOLDER_CSS;
  document.head.appendChild(style);
}

// All tiles the same width, from the longest name (same numbers as the bookmark list)
function folderTileWidth(names) {
  const longest = names.reduce((m, n) => Math.max(m, String(n).length), 0);
  return Math.min(280, Math.max(150, Math.ceil(longest * 8.5) + 68));
}

function folderMaxCols(tileWidth) {
  const room = Math.min(window.innerWidth - 20, 780);
  return Math.max(1, Math.floor((room - 28 + 8) / (tileWidth + 8)));
}

export function isFolderMenuOpen() {
  return Boolean(folderMenu);
}

export function closeFolderMenu() {
  if (!folderMenu) return;
  folderMenu.remove();
  folderMenu = null;
  document.removeEventListener('pointerdown', folderOutside, true);
  document.removeEventListener('keydown', folderEscKey);
  window.removeEventListener('resize', folderDraw);
}

function folderOutside(e) {
  if (!e.target.closest('.folder-menu') && !e.target.closest('.group-btn')) closeFolderMenu();
}
function folderEscKey(e) {
  if (e.key === 'Escape') closeFolderMenu();
}

// Put the window under the "ALL ▾" button, inside the screen
function folderPlace() {
  if (!folderMenu) return;
  const r = folderOpts.button.getBoundingClientRect();
  folderMenu.style.top = `${r.bottom + 8}px`;
  folderMenu.style.left = `${Math.max(10, Math.min(r.left, window.innerWidth - folderMenu.offsetWidth - 10))}px`;
}

// Draw the tiles (after opening, typing in the search box, changing columns, resizing)
function folderDraw() {
  if (!folderMenu) return;
  const counts = new Map();
  NotesState.notes.forEach(n => counts.set(n.folder || 'General', (counts.get(n.folder || 'General') || 0) + 1));
  const folders = NotesState.folders || [];
  const all = ['ALL', ...folders];

  const width = folderTileWidth(all);
  const maxCols = folderMaxCols(width);
  folderCols = Math.min(Math.max(1, folderCols), maxCols);
  folderMenu.querySelector('.folder-menu-cols span').textContent = folderCols;
  folderMenu.querySelector('[data-cols="-1"]').disabled = folderCols <= 1;
  folderMenu.querySelector('[data-cols="1"]').disabled = folderCols >= maxCols;

  const grid = folderMenu.querySelector('.folder-menu-grid');
  if (folderCols === 1) {
    folderMenu.style.width = '250px';
    grid.style.gridTemplateColumns = '1fr';
  } else {
    folderMenu.style.width = 'max-content';
    grid.style.gridTemplateColumns = `repeat(${folderCols}, ${width}px)`;
  }

  const query = folderMenu.querySelector('.folder-menu-search input').value.toLowerCase().trim();
  const shown = all.filter(f => !query || f.toLowerCase().includes(query));
  const active = folderOpts.getActive();
  grid.innerHTML = shown.map(f => `
    <div class="folder-tile${active === f ? ' is-active' : ''}" data-folder="${folderEscape(f)}"
         ${f === 'ALL' ? '' : 'draggable="true"'} title="${f === 'ALL' ? 'All notes' : folderEscape(f)}">
      <span class="folder-tile-name">${folderEscape(f)}</span>
      <span class="folder-tile-count">${f === 'ALL' ? NotesState.notes.length : (counts.get(f) || 0)}</span>
    </div>`).join('') || '<div class="folder-menu-empty">No matching folders</div>';
  folderPlace();
}

// Slide the dragged tile to the target's place; the other tiles move smoothly
function folderMoveTo(grid, target) {
  const tiles = [...grid.querySelectorAll('.folder-tile')];
  const before = new Map(tiles.map(el => [el, el.getBoundingClientRect()]));
  const after = tiles.indexOf(folderDragTile) < tiles.indexOf(target);
  grid.insertBefore(folderDragTile, after ? target.nextSibling : target);
  tiles.forEach((el) => {
    if (el === folderDragTile) return;
    const old = before.get(el);
    const now = el.getBoundingClientRect();
    const dx = old.left - now.left;
    const dy = old.top - now.top;
    if (!dx && !dy) return;
    el.style.transition = 'none';
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    requestAnimationFrame(() => {
      el.style.transition = 'transform 0.24s cubic-bezier(0.2, 0, 0, 1)';
      el.style.transform = '';
    });
  });
}

// Save the new folder order. With a search on, only the shown folders swap places.
function folderCommit(grid) {
  const shownOrder = [...grid.querySelectorAll('.folder-tile')].map(el => el.dataset.folder).filter(f => f !== 'ALL');
  const folders = [...(NotesState.folders || [])];
  const places = [];
  folders.forEach((f, i) => { if (shownOrder.includes(f)) places.push(i); });
  if (places.length !== shownOrder.length) return;
  places.forEach((place, k) => { folders[place] = shownOrder[k]; });
  if (folders.join('\u0000') === (NotesState.folders || []).join('\u0000')) return;
  NotesState.folders = folders;
  SaveNotesState(); // the cards page redraws in the new order
}

// opts: { button, getActive: () => name, onPick: (name) => {} }
export function openFolderMenu(opts) {
  closeFolderMenu();
  folderEnsureStyle();
  folderOpts = opts;

  folderMenu = document.createElement('div');
  folderMenu.className = 'folder-menu';
  folderMenu.setAttribute('role', 'dialog');
  folderMenu.setAttribute('aria-label', 'Folders');
  folderMenu.innerHTML = `
    <div class="folder-menu-head">
      <div class="folder-menu-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input type="text" placeholder="Search folders..." autocomplete="off" aria-label="Search folders" />
      </div>
      <div class="folder-menu-cols">
        <button type="button" data-cols="-1" title="Fewer columns">&minus;</button>
        <span>2</span>
        <button type="button" data-cols="1" title="More columns">&plus;</button>
      </div>
      <button type="button" class="folder-menu-close" title="Close">&times;</button>
    </div>
    <div class="folder-menu-grid"></div>`;
  document.body.appendChild(folderMenu);

  const grid = folderMenu.querySelector('.folder-menu-grid');
  const search = folderMenu.querySelector('.folder-menu-search input');

  search.addEventListener('input', folderDraw);
  folderMenu.querySelector('.folder-menu-close').addEventListener('click', closeFolderMenu);
  folderMenu.querySelectorAll('[data-cols]').forEach((b) => b.addEventListener('click', () => {
    folderCols += Number(b.dataset.cols);
    folderDraw();
  }));

  grid.addEventListener('click', (e) => {
    const tile = e.target.closest('.folder-tile');
    if (!tile) return;
    const name = tile.dataset.folder;
    closeFolderMenu();
    opts.onPick(name);
  });

  grid.addEventListener('dragstart', (e) => {
    const tile = e.target.closest('.folder-tile[draggable="true"]');
    if (!tile) return;
    folderDragTile = tile;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', tile.dataset.folder);
    requestAnimationFrame(() => tile.classList.add('is-dragging'));
  });
  grid.addEventListener('dragover', (e) => {
    if (!folderDragTile) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const target = e.target.closest('.folder-tile[draggable="true"]'); // nothing moves in front of ALL
    if (target && target !== folderDragTile) folderMoveTo(grid, target);
  });
  grid.addEventListener('drop', (e) => { if (folderDragTile) e.preventDefault(); });
  grid.addEventListener('dragend', () => {
    if (!folderDragTile) return;
    folderDragTile.classList.remove('is-dragging');
    folderDragTile = null;
    folderCommit(grid);
    folderDraw();
  });

  folderDraw();
  search.focus();
  document.addEventListener('pointerdown', folderOutside, true);
  document.addEventListener('keydown', folderEscKey);
  window.addEventListener('resize', folderDraw);
}
