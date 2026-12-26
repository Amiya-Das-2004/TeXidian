// connect_button.js — the "Connect" button in the header (red dot = not connected).
// A click opens a small menu with two choices:
//   1. depends on how the page is open:
//      - opened as a file in Brave, folder access off → "Allow folder access in Brave"
//      - opened as a file (Chrome, or Brave with access on) → "Connect to Google Drive" → "File offline"
//        (go to the site, or host locally: the commands)
//      - opened from a web address (localhost or the GitHub site) → "Connect to Google Drive" (Gdrive/:
//        a "TeXidian" folder in your Drive, used like a computer folder; ⚙ = setup / own Client ID)
//   2. always → "Select a folder on this computer"
// Before a folder is connected the menu shows ONLY these two choices (owner, 2026-12-22): a folder
// comes first. Connecting one looks for Notes.json, Bookmarks.json, Library.json, Customization.json
// and connects the ones it finds by themselves; then the menu opens again and lists the 4 files —
// Notes, Bookmarks, Library, Customization — each with a dot: green = connected, red = not (click to
// choose or create its file in the folder). Below them, "Connect old files" joins old or loose files
// into the 4 (Old_File/old_file_import.js).
// The header dot is green only when all 4 are connected. Google Drive shows the same list.
// NOTES (owner, 2026-12-26) have their own folder: the Notes row is always there — "Connect a notes folder"
// (computer / Google Drive / the main folder: notes_folder_dialog.js), then red "No notes connected" until a
// file of that folder is chosen (link_file_dialog.js, which also has "Choose another folder").
// If this HTML still holds data (a saved TeXidian.html), "Export … from this HTML"
// items appear at the top of that list.

import { checkDriveNotesWritable } from './drive_write_access.js';
import { openNotesFolderChooser } from './notes_folder_dialog.js';
import { icon } from '../Common/icons.js';
import { showToast } from '../Common/toast.js';
import { isFolderSupported, connectFolder, getConnection, onConnectionChange, getRememberedFolderName, rememberedNotesPlace, restoreNotesFolder } from '../Notes_Data/folder_storage.js';
import { isBrave, showBraveHelp, showHostLocallyHelp, showNoFolderHelp } from './connect_help.js';
import { driveMenuState, driveRememberedName, drivePrepare, connectGoogleDrive, chooseDriveFolder } from '../../Gdrive/drive_connect.js';
import { openDriveSetup } from '../../Gdrive/drive_setup_help.js';

import { openLinkFileDialog } from './link_file_dialog.js';
import { kindsToExport, exportEmbedded } from '../Standalone/export_embedded.js';
import { connectOldFile } from '../Old_File/old_file_import.js';
import { openExtraFolderDialog } from './extra_folder_dialog.js';
import { getExtraFolders, startExtraFolders, onExtraFoldersChange, EXTRA_ROLES, EXTRA_LABELS } from '../Notes_Data/extra_folders.js';
import { openDialog } from '../Common/dialog.js';
import { PickFromDrive } from '../../Gdrive/drive_picker.js';
import { ReadDriveFileText } from '../../Gdrive/drive_files.js';
import { driveCapableOrigin, driveClientId, driveHasPickerKeys, driveKeys } from '../../Gdrive/drive_config.js';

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
  .connect-file-dot { width: 9px; height: 9px; margin: 4px 3px 0; border-radius: 50%; flex-shrink: 0; background: #ef4444; }
  .connect-file-dot.is-on { background: #22c55e; }
  .connect-gear { margin-left: auto; flex-shrink: 0; display: inline-flex; padding: 4px; border-radius: 6px; color: var(--text-dim); }
  .connect-gear:hover { background: var(--accent-soft); color: var(--text); }
  .connect-gear svg { color: inherit; margin: 0; }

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
    return { iconName: 'cloud', title: 'Connect to Google Drive', text: 'This page is a file: go to the site, or host it locally.', run: showHostLocallyHelp };
  }
  // a web address: Google Drive (Gdrive/) — ⚙ opens its setup / "Use my own Client ID"
  const state = driveMenuState();
  const gear = driveKeys().from === 'site' ? null : () => openDriveSetup(); // the site's own keys: nothing to set
  const thenMenu = async (ok) => { if (ok) { const chip = document.querySelector('.connect-chip'); if (chip) openConnectMenu(chip); } };
  if (state === 'setup') {
    return { iconName: 'cloud', title: 'Connect to Google Drive', text: 'Needs your Google keys for this address.', run: () => openDriveSetup(async () => thenMenu(await connectGoogleDrive())) };
  }
  drivePrepare();
  if (state === 'connected') {
    return { iconName: 'cloud', title: 'Choose a folder in your Drive', text: `Now: ${getConnection().folderName}. Google's folder window: any folder of your Drive.`, run: async () => thenMenu(await chooseDriveFolder()), gear };
  }
  const last = driveRememberedName();
  return {
    iconName: 'cloud', title: 'Connect to Google Drive',
    text: last ? `Last used: ${last} (in your Drive)` : 'Sign in with your Google account, then choose a folder (or create one).',
    run: async () => thenMenu(await connectGoogleDrive()), gear,
  };
}

// ---------- the second menu choice ----------

async function connectSecondChoice() {
  const remembered = isFolderSupported() ? await getRememberedFolderName() : '';
  return {
    iconName: 'folder',
    title: getConnection().folder && !getConnection().onDrive ? 'Select another folder' : 'Connect locally', // (owner: Drive connected ≠ a computer folder)
    text: remembered ? `Last used: ${remembered}` : 'Your library, bookmarks and settings files are kept there (notes: their own folder, above).',
    run: async () => {
      if (!isFolderSupported()) { showNoFolderHelp(); return; }
      try {
        if (await connectFolder()) {
          const c = getConnection();
          const n = Object.values(c.connected).filter(Boolean).length;
          showToast(`Connected to ${c.folderName} — ${n} of 4 files found`);
          const chip = document.querySelector('.connect-chip');
          if (chip) openConnectMenu(chip); // show the 4 files and their dots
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

// Choose the file for a role; connects a folder first if none is connected.
// Also used by others (e.g. the code block's "Custom…" needs a Customization file).
export async function connectChooseFile(role) {
  if (role === 'notes') { openLinkFileDialog('notes'); return; } // (the notes folder first, if none)
  if (!getConnection().folder) {
    if (!isFolderSupported()) { showNoFolderHelp(); return; }
    try {
      if (!(await connectFolder())) return;
    } catch (e) {
      console.error(e);
      showToast(`Could not connect the folder: ${e.message || e}`, 'error', 4000);
      return;
    }
    const c = getConnection();
    if (c.connected[role]) { showToast(`Connected ${c.links[role]}`); return; } // found by its default name
  }
  openLinkFileDialog(role);
}

// "Connect old files": from this computer, or from Google Drive (pick the .json files in Google's window)
function connectOldFromWhere() {
  const driveOk = driveCapableOrigin() && driveClientId() && driveHasPickerKeys();
  if (!driveOk) { connectOldFile(); return; } // only the computer is possible here
  openDialog({
    title: 'Connect old files',
    body: '<p>Where are the old files?</p>',
    buttons: [
      { label: 'On this computer', onClick: () => connectOldFile() },
      {
        label: 'In Google Drive', primary: true,
        onClick: async () => {
          try {
            const picked = await PickFromDrive('file', { multiple: true, title: 'Choose the old TeXidian files (.json)' });
            if (!picked.length) return;
            const files = await Promise.all(picked.map(async f => ({ name: f.name, text: await ReadDriveFileText(f.id) })));
            connectOldFile(files);
          } catch (e) {
            console.error(e);
            showToast(`Google Drive: ${e.message || e}`, 'error', 5000);
          }
        },
      },
    ],
  });
}

// The Notes row (always shown): its own folder, then its file
function connectNotesRow() {
  const c = getConnection();
  if (!c.notesFolder) {
    const last = rememberedNotesPlace();
    return {
      dot: false, title: 'Notes',
      text: last ? `Connect the notes folder — last used: ${last.name}${last.where === 'drive' ? ' (Drive)' : ''}${last.file ? `, ${last.file}` : ''}` : 'Connect a notes folder — on this computer or in Google Drive',
      run: async () => {
        if (last) {
          try {
            if (await restoreNotesFolder({ ask: true })) { // the folder (and file) used last time
              const now = getConnection();
              if (now.connected.notes) { checkDriveNotesWritable(); showToast(`Notes: ${now.links.notes}`); const chip = document.querySelector('.connect-chip'); if (chip) openConnectMenu(chip); } else openLinkFileDialog('notes');
              return;
            }
          } catch (e) { console.warn(e); }
        }
        openNotesFolderChooser();
      },
    };
  }
  const where = `${c.notesOnDrive ? 'Drive' : 'Folder'}: ${c.notesFolderName}`;
  return {
    dot: c.connected.notes, title: 'Notes file',
    text: c.connected.notes ? `${c.links.notes} — ${where}` : `No notes connected — ${where}. Click to choose a file (or another folder)`,
    run: () => openLinkFileDialog('notes'),
  };
}

// The 4 files (always shown) and, with a folder, the "Export … from this HTML" choices
function connectFileItems() {
  const c = getConnection();
  const row = (role, label) => ({
    dot: c.connected[role], title: label,
    text: c.connected[role] ? c.links[role] : 'Not connected — click to choose',
    run: () => connectChooseFile(role),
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
    connectNotesRow(),
    row('bookmarks', 'Bookmarks file'),
    row('library', 'Library file'),
    row('customization', 'Customization file'),
    {
      iconName: 'upload', title: 'Connect old files',
      text: 'Add old or loose files (combined, notes, bookmarks, library) into these 4 files.',
      run: () => connectOldFromWhere(),
    },
    ...EXTRA_ROLES.map((role) => {
      const f = getExtraFolders()[role];
      const where = [f.localName ? `Computer: ${f.localName}` : '', f.drive ? `Drive: ${f.drive.name}` : ''].filter(Boolean).join(' · ');
      return { dot: f.connected, title: `Connect ${EXTRA_LABELS[role].toLowerCase()}`, text: where || (role === 'documents' ? 'Optional — your PDFs and documents' : 'Optional — images and files for Claude'), run: () => openExtraFolderDialog(role) };
    }),
    ...(c.folder ? exports : []),
  ];
}

function connectEscapeHtml(text) {
  return String(text).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}

export async function openConnectMenu(chip) {
  connectCloseMenu();
  const fileItems = getConnection().folder ? connectFileItems() : [connectNotesRow()]; // no main folder yet: the Notes row + the two choices
  const items = [...fileItems, await connectFirstChoice(), await connectSecondChoice()];
  const button = (it, i) => `
    <button type="button" class="connect-item" role="menuitem" data-i="${i}">
      ${'dot' in it ? `<span class="connect-file-dot${it.dot ? ' is-on' : ''}" aria-label="${it.dot ? 'connected' : 'not connected'}"></span>` : icon(it.iconName, 16)}
      <span><span class="connect-item-title">${connectEscapeHtml(it.title)}</span><span class="connect-item-text">${connectEscapeHtml(it.text)}</span></span>
      ${it.gear ? `<span class="connect-gear" data-gear="${i}" title="Google Drive setup / use my own Client ID" role="button">${icon('settings', 15)}</span>` : ''}
    </button>`;

  const menu = document.createElement('div');
  menu.className = 'connect-menu';
  menu.setAttribute('role', 'menu');
  const folderName = getConnection().folderName;
  const where = getConnection().onDrive ? 'Google Drive' : 'Folder';
  menu.innerHTML = `<div class="connect-head">${folderName ? `Main ${where.toLowerCase()}: ${connectEscapeHtml(folderName)}` : 'Your files'}</div>
       ${fileItems.map(button).join('')}
       ${fileItems.length ? '<div class="connect-sep"></div>' : ''}
       ${items.slice(fileItems.length).map((it, i) => button(it, i + fileItems.length)).join('')}`;
  menu.addEventListener('click', (e) => {
    const gearBtn = e.target.closest('[data-gear]');
    if (gearBtn) { connectCloseMenu(); items[Number(gearBtn.getAttribute('data-gear'))].gear(); return; }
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

// Green dot only when all 4 files are connected
function connectShowState(chip) {
  const c = getConnection();
  const count = Object.values(c.connected).filter(Boolean).length;
  chip.classList.toggle('is-connected', c.allConnected);
  chip.querySelector('.connect-label').textContent = !c.folder ? 'Connect' : (c.allConnected ? 'Connected' : `Connected ${count}/4`);
  chip.title = c.folder ? `${c.onDrive ? 'Google Drive' : 'Folder'}: ${c.folderName} — ${count} of 4 files connected` : 'Choose where your notes are saved';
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
  startExtraFolders(); // the document / access folders remembered by this browser
  onExtraFoldersChange(() => { if (document.querySelector('.connect-menu')) openConnectMenu(chip); });
  return chip;
}
