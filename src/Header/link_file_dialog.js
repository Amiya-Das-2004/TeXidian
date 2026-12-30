// link_file_dialog.js — "which file should be used?" box, opened from the Connect menu.
// Lists the .json files in the connected folder. Click one to link it, or type a
// new name to start a new file (made in the folder right away). Used for the Notes file, Library.json, Customization.json
// and Bookmarks.json. Notes (owner, 2026-12-26): the files of the NOTES folder, with "Choose another folder".
// Google Drive (owner, 2026-12-30: "files are there but TeXidian is unable to see them"): with the drive.file
// permission Google shows TeXidian only the files it made or that were picked in Google's own window — so a Drive
// folder gets "Find my files in Google Drive" (the Picker, started in that folder); picked files then show here.

import { checkDriveNotesWritable } from './drive_write_access.js';
import { openDialog } from '../Common/dialog.js';
import { showToast } from '../Common/toast.js';
import { getConnection, listJsonFiles, linkFile } from '../Notes_Data/folder_storage.js';
import { linkBookmarksFile } from '../../Bookmark/bookmarks_storage.js';
import { openNotesFolderChooser } from './notes_folder_dialog.js';
import { PickFromDrive } from '../../Gdrive/drive_picker.js';

const LINK_ROLES = {
  notes:         { title: 'Choose the notes file',          newName: 'Notes.json' },
  library:       { title: 'Choose the library file',        newName: 'Library.json' },
  customization: { title: 'Choose the customization file',  newName: 'Customization.json' },
  bookmarks:     { title: 'Choose the bookmarks file',      newName: 'Bookmarks.json' },
};

const LINK_CSS = `
  .link-list { display: flex; flex-direction: column; gap: 4px; margin-bottom: 14px; max-height: 240px; overflow: auto; }
  .link-file {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 8px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: inherit; font-size: 13px; text-align: left; cursor: pointer;
  }
  .link-file:hover { border-color: var(--accent); }
  .link-file.is-current { border-color: var(--accent); background: var(--accent-soft); }
  .link-file small { color: var(--text-dim); font-size: 11px; }
  .link-new { display: flex; gap: 8px; }
  .link-new input {
    flex: 1; min-width: 0; height: 32px; padding: 0 10px;
    border-radius: var(--radius-sm); border: 1px solid var(--border);
    background: var(--bg-secondary); color: var(--text); font: inherit; font-size: 13px;
  }
  .link-new input:focus { outline: none; border-color: var(--accent); }
`;

function linkEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

async function linkChoose(role, name, close) {
  try {
    const done = role === 'bookmarks' ? await linkBookmarksFile(name) : await linkFile(role, name);
    if (done) {
      close();
      const linked = getConnection().links[role];
      const chosen = /\.json$/i.test(name) ? name : `${name}.json`;
      if (linked !== chosen) {
        // an old file with notes + bookmarks together: read, then kept in a separate file
        showToast(`Read ${role} from ${chosen}. They are saved in ${linked} (${chosen} is not changed).`, 'ok', 6000);
      } else {
        showToast(`Linked ${linked}`);
      }
      if (role === 'notes') checkDriveNotesWritable(); // a Drive file TeXidian may only read: say so now, not at Save
    }
  } catch (e) {
    console.error(e);
    showToast(`Could not link the file: ${e.message || e}`, 'error', 4000);
  }
}

// Google's window, started in the folder: the picked .json files become visible to TeXidian (drive.file). One file
// picked in this folder → linked at once; else the box opens again with them in the list.
async function linkFindOnDrive(role, dir, dirName) {
  let picked = [];
  try {
    picked = await PickFromDrive('file', { multiple: true, parentId: dir && dir.id, title: `Pick your ${LINK_ROLES[role].newName.replace('.json', '')} file (or several TeXidian files)` });
  } catch (e) {
    showToast(`Google Drive's window could not open: ${e.message || e}`, 'error', 6000);
    return;
  }
  if (!picked || !picked.length) { openLinkFileDialog(role); return; }
  const here = picked.filter(f => !f.parentId || !dir || !dir.id || f.parentId === dir.id);
  const away = picked.filter(f => !here.includes(f));
  if (away.length) showToast(`${away.map(f => f.name).join(', ')} ${away.length === 1 ? 'is' : 'are'} in another Drive folder: move ${away.length === 1 ? 'it' : 'them'} into “${dirName}”, or choose that folder.`, 'error', 7000);
  if (here.length === 1) { linkChoose(role, here[0].name, () => {}); return; }
  openLinkFileDialog(role);
}

// role: 'notes' | 'library' | 'customization' | 'bookmarks'
export async function openLinkFileDialog(role) {
  const def = LINK_ROLES[role];
  const c = getConnection();
  if (!def) return;
  if (role === 'notes' && !c.notesFolder) { openNotesFolderChooser(); return; } // a folder first
  if (role !== 'notes' && !c.folder) return;
  const dir = role === 'notes' ? c.notesFolder : c.folder;
  const dirName = role === 'notes' ? `${c.notesFolderName}${c.notesOnDrive ? ' (Google Drive)' : ''}` : c.folderName;
  const onDrive = role === 'notes' ? Boolean(c.notesOnDrive) : Boolean(c.onDrive);

  if (!document.getElementById('link-file-style')) {
    const style = document.createElement('style');
    style.id = 'link-file-style';
    style.textContent = LINK_CSS;
    document.head.appendChild(style);
  }

  const files = await listJsonFiles(dir);
  const current = c.links[role];
  const list = files.length
    ? files.map(f => `<button type="button" class="link-file${f === current ? ' is-current' : ''}" data-file="${linkEscape(f)}">
        <span>${linkEscape(f)}</span>${f === current ? '<small>linked</small>' : ''}</button>`).join('')
    : `<p class="tx-note">${onDrive ? 'TeXidian sees no .json file here yet.' : 'No .json files in this folder yet.'}</p>`;
  const driveFind = onDrive ? `<p class="tx-note" style="margin:0 0 6px">Files you put in this Drive folder yourself (uploaded, or made by another app) stay hidden
      from TeXidian until you pick them once in Google's window — Google's rule, so TeXidian never sees the rest of your Drive.</p>
      <button type="button" class="tx-btn" data-drive-find style="margin-bottom:14px">Find my files in Google Drive</button>` : '';

  openDialog({
    title: def.title,
    body: `
      <p class="tx-note">Folder: <strong>${linkEscape(dirName)}</strong>${role === 'notes' ? ' <button type="button" class="tx-btn" data-other-folder style="margin-left:6px;height:26px;padding:0 10px">Choose another folder</button>' : ''}</p>
      <div class="link-list">${list}</div>
      ${driveFind}
      <p class="tx-note">Or start a new file:</p>
      <div class="link-new">
        <input type="text" value="${linkEscape(files.includes(def.newName) ? '' : def.newName)}" placeholder="name.json" aria-label="New file name">
        <button type="button" class="tx-btn" data-new>Create</button>
      </div>`,
    buttons: [{ label: 'Cancel' }],
    onOpen: (box, close) => {
      box.addEventListener('click', (e) => {
        if (e.target.closest('[data-other-folder]')) { close(); openNotesFolderChooser(); return; }
        if (e.target.closest('[data-drive-find]')) { close(); linkFindOnDrive(role, dir, dirName); return; }
        const fileBtn = e.target.closest('[data-file]');
        if (fileBtn) { linkChoose(role, fileBtn.getAttribute('data-file'), close); return; }
        if (e.target.closest('[data-new]')) {
          const name = box.querySelector('.link-new input').value.trim();
          if (name) linkChoose(role, name, close);
        }
      });
      box.querySelector('.link-new input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.value.trim()) linkChoose(role, e.target.value.trim(), close);
      });
    },
  });
}
