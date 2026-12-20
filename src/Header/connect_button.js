// connect_button.js — the "Connect" button in the header (red dot = not connected).
// A click opens a small menu with two choices:
//   1. depends on how the page is open:
//      - opened as a file in Brave, folder access off → "Allow folder access in Brave"
//      - opened as a file (Chrome, or Brave with access on) → "Host this page locally"
//      - opened from a web address (localhost or the GitHub site) → "Connect to Google Drive"
//   2. always → "Select a folder on this computer"
// Once a folder is connected, the dot turns green, the label says "Connected", and the
// menu also lists the linked files (Notes file, Library.json, Customization.json, Bookmarks.json);
// clicking one lets you pick another file. Google Drive will show the same list later.
// If this HTML still holds data (a saved TeXidian.html), "Export … from this HTML"
// items appear at the top of that list.

import { icon } from '../Common/icons.js';
import { showToast } from '../Common/toast.js';
import { isFolderSupported, connectFolder, getConnection, onConnectionChange, getRememberedFolderName } from '../Notes_Data/folder_storage.js';
import { isBrave, showBraveHelp, showHostLocallyHelp, showDriveComingSoon, showNoFolderHelp } from './connect_help.js';
import { openLinkFileDialog } from './link_file_dialog.js';
import { kindsToExport, exportEmbedded } from '../Standalone/export_embedded.js';

const CONNECT_CSS = `
  .connect-chip {
    display: inline-flex; align-items: center; gap: 7px;
    height: 36px; max-width: 210px; padding: 0 12px;
    border-radius: var(--radius-sm); border: 1px solid var(--border);
    background: var(--surface); color: var(--text-secondary);
    font: inherit; font-size: 12.5px; font-weight: 600; white-space: nowrap;
    cursor: pointer; transition: all var(--transition);
  }
  .connect-chip:hover { color: var(--text); border-color: var(--accent); }
  .connect-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; background: #ef4444; }
  .connect-chip.is-connected .connect-dot { background: #22c55e; }

  .connect-menu {
    position: fixed; z-index: 150;                          /* menus: 150 */
    width: 290px; max-width: calc(100vw - 16px); padding: 6px;
    border-radius: var(--radius); border: 1px solid var(--border);
    background: var(--card); color: var(--text);
    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.45);
  }
  .connect-item {
    display: flex; align-items: flex-start; gap: 10px; width: 100%;
    padding: 9px 10px; border: none; border-radius: var(--radius-sm);
    background: none; color: inherit; font: inherit; text-align: left; cursor: pointer;
  }
  .connect-item:hover { background: var(--card-hover); }
  .connect-item svg { flex-shrink: 0; margin-top: 2px; color: var(--accent); }
  .connect-item-title { display: block; font-size: 13px; font-weight: 600; }
  .connect-item-text { display: block; font-size: 11.5px; color: var(--text-dim); margin-top: 2px; line-height: 1.4; }
  .connect-head { padding: 6px 10px 4px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-dim); }
  .connect-sep { height: 1px; margin: 6px 4px; background: var(--border); }

  @media (max-width: 440px) {
    .connect-chip { height: 32px; padding: 0 9px; font-size: 11.5px; }
  }
`;

// ---------- the first menu choice ----------

async function connectFirstChoice() {
  const isFile = location.protocol === 'file:';
  if (isFile && !isFolderSupported() && await isBrave()) {
    return { iconName: 'shield', title: 'Allow folder access in Brave', text: 'Brave has it switched off. Shows how to turn it on.', run: showBraveHelp };
  }
  if (isFile) {
    return { iconName: 'server', title: 'Host this page locally', text: 'Needed for Google Drive. Shows the commands for your computer.', run: showHostLocallyHelp };
  }
  return { iconName: 'cloud', title: 'Connect to Google Drive', text: 'Keep your notes files in Google Drive.', run: showDriveComingSoon };
}

// ---------- the second menu choice ----------

async function connectSecondChoice() {
  const remembered = isFolderSupported() ? await getRememberedFolderName() : '';
  return {
    iconName: 'folder',
    title: getConnection().folder ? 'Select another folder' : 'Select a folder on this computer',
    text: remembered ? `Last used: ${remembered}` : 'Your notes, library and settings files are kept there.',
    run: async () => {
      if (!isFolderSupported()) { showNoFolderHelp(); return; }
      try {
        if (await connectFolder()) {
          const c = getConnection();
          showToast(`Connected to ${c.folderName} — saving to ${c.notesFile}`);
        }
      } catch (e) {
        console.error(e);
        showToast(`Could not connect the folder: ${e.message || e}`, 'error', 4000);
      }
    },
  };
}

// ---------- the menu ----------

function connectCloseMenu() {
  const menu = document.querySelector('.connect-menu');
  if (menu) menu.remove();
  document.removeEventListener('pointerdown', connectOutsideClick, true);
  document.removeEventListener('keydown', connectEscape);
}

function connectOutsideClick(e) {
  if (!e.target.closest('.connect-menu') && !e.target.closest('.connect-chip')) connectCloseMenu();
}

function connectEscape(e) {
  if (e.key === 'Escape') connectCloseMenu();
}

// The linked files, shown only when a folder is connected
function connectFileItems() {
  const c = getConnection();
  if (!c.folder) return [];
  const row = (role, label, name) => ({
    iconName: 'file', title: label,
    text: name || 'Not linked — click to choose',
    run: () => openLinkFileDialog(role),
  });
  const exportLabels = { notes: 'notes', library: 'library', bookmarks: 'bookmarks', customization: 'customization' };
  const exports = kindsToExport().map(kind => ({
    iconName: 'upload', title: `Export ${exportLabels[kind]} from this HTML`,
    text: `Writes them into ${c.folderName}; the folder is used from then on.`,
    run: async () => {
      try {
        const name = await exportEmbedded(kind);
        if (name) showToast(`Exported to ${name}`);
      } catch (e) {
        console.error(e);
        showToast(`Could not export: ${e.message || e}`, 'error', 4000);
      }
    },
  }));
  return [
    ...exports,
    row('notes', 'Notes file', c.links.notes),
    row('library', 'Library', c.links.library),
    row('customization', 'Customization', c.links.customization),
    row('bookmarks', 'Bookmarks', c.links.bookmarks),
  ];
}

function connectEscapeHtml(text) {
  return String(text).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}

export async function openConnectMenu(chip) {
  connectCloseMenu();
  const fileItems = connectFileItems();
  const items = [...fileItems, await connectFirstChoice(), await connectSecondChoice()];
  const button = (it, i) => `
    <button type="button" class="connect-item" role="menuitem" data-i="${i}">
      ${icon(it.iconName, 16)}
      <span><span class="connect-item-title">${connectEscapeHtml(it.title)}</span><span class="connect-item-text">${connectEscapeHtml(it.text)}</span></span>
    </button>`;

  const menu = document.createElement('div');
  menu.className = 'connect-menu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = fileItems.length
    ? `<div class="connect-head">Folder: ${connectEscapeHtml(getConnection().folderName)}</div>
       ${fileItems.map(button).join('')}
       <div class="connect-sep"></div>
       ${items.slice(fileItems.length).map((it, i) => button(it, i + fileItems.length)).join('')}`
    : items.map(button).join('');
  menu.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-i]');
    if (!btn) return;
    connectCloseMenu();
    items[Number(btn.getAttribute('data-i'))].run();
  });
  document.body.appendChild(menu);

  // place it under the chip, kept inside the screen
  const r = chip.getBoundingClientRect();
  const left = Math.min(Math.max(8, r.right - menu.offsetWidth), window.innerWidth - menu.offsetWidth - 8);
  menu.style.top = `${r.bottom + 6}px`;
  menu.style.left = `${left}px`;

  document.addEventListener('pointerdown', connectOutsideClick, true);
  document.addEventListener('keydown', connectEscape);
}

// ---------- the button ----------

function connectShowState(chip) {
  const c = getConnection();
  chip.classList.toggle('is-connected', Boolean(c.folder));
  chip.querySelector('.connect-label').textContent = c.folder ? 'Connected' : 'Connect';
  chip.title = c.folder ? `Folder: ${c.folderName} — saving to ${c.notesFile}` : 'Choose where your notes are saved';
}

export function createConnectButton() {
  if (!document.getElementById('connect-style')) {
    const style = document.createElement('style');
    style.id = 'connect-style';
    style.textContent = CONNECT_CSS;
    document.head.appendChild(style);
  }
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'connect-chip';
  chip.innerHTML = '<span class="connect-dot"></span><span class="connect-label">Connect</span>';
  chip.addEventListener('click', () => {
    if (document.querySelector('.connect-menu')) connectCloseMenu();
    else openConnectMenu(chip);
  });
  connectShowState(chip);
  onConnectionChange(() => connectShowState(chip));
  return chip;
}
