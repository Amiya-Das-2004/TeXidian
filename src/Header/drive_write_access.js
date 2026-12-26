// drive_write_access.js — a notes file in Google Drive that TeXidian may read but not change (owner, 2026-12-26).
// Google lets TeXidian change only the files it made, or files you picked in Google's own file window (the
// drive.file permission — so it never sees the rest of your Drive). A file put in Drive another way (uploaded,
// made by another app) can still be READ with Full folder search, but Save is refused ("no edit access").
// This box offers the two ways out, when such a file is chosen and again if a save is refused:
//   · "Allow editing (pick it once)": Google's window opens in the notes folder; picking that file gives TeXidian
//     the right to change it (from then on, on every computer).
//   · "Save as a new file": the notes go into a new file TeXidian makes in the same folder (the old one stays as it is).
// checkDriveNotesWritable() (after choosing a file) · offerDriveWriteAccess({ retry }) (after a refused save)

import { openDialog } from '../Common/dialog.js';
import { showToast } from '../Common/toast.js';
import { getConnection, listJsonFiles, linkFile, saveToConnectedFolder, saveNotesFile } from '../Notes_Data/folder_storage.js';
import { CanWriteDriveFile } from '../../Gdrive/drive_files.js';
import { PickFromDrive } from '../../Gdrive/drive_picker.js';
import { driveHasPickerKeys } from '../../Gdrive/drive_config.js';

function dwEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

async function dwFileId(name) {
  const c = getConnection();
  if (!c.notesFolder || !c.notesOnDrive) return '';
  try { const h = await c.notesFolder.getFileHandle(name); return h.id || ''; } catch (_) { return ''; }
}

// A free name like "Mathematics (TeXidian).json"
async function dwNewName(name) {
  const taken = await listJsonFiles(getConnection().notesFolder);
  const base = name.replace(/\.json$/i, '');
  let n = `${base} (TeXidian).json`;
  for (let k = 2; taken.includes(n); k++) n = `${base} (TeXidian ${k}).json`;
  return n;
}

export function offerDriveWriteAccess({ retry = false } = {}) {
  const c = getConnection();
  const name = c.links.notes;
  if (!c.notesOnDrive || !name) return;
  openDialog({
    title: 'TeXidian can read this file, but not save it',
    body: `<p><strong>${dwEscape(name)}</strong> was put in Google Drive outside TeXidian. Google lets TeXidian change only the
      files it made, or files you pick once in Google's own window — so it never touches the rest of your Drive.</p>
      <p class="tx-note">Your notes are open and nothing is lost. Choose one:</p>`,
    buttons: [
      { label: 'Later' },
      {
        label: 'Save as a new file',
        onClick: async () => {
          try {
            const fresh = await dwNewName(name);
            // keep what is open (unsaved edits too): the new file is made from it
            await saveNotesFile(getConnection().notesFolder, fresh);
            await linkFile('notes', fresh);
            showToast(`Saved to ${fresh} (TeXidian made it, so it can save there). ${name} is unchanged.`, 'ok', 6000);
          } catch (e) { console.error(e); showToast(`Could not save: ${e.message || e}`, 'error', 5000); }
        },
      },
      {
        label: 'Allow editing (pick it once)', primary: true,
        onClick: async () => {
          if (!driveHasPickerKeys()) { showToast('Google\'s file window needs the API key and project number (Connect → Google Drive ⚙)', 'error', 5000); return; }
          try {
            const picked = await PickFromDrive('file', { parentId: getConnection().notesFolder.id, title: `Pick ${name} so TeXidian may save it` });
            if (!picked) return;
            if (picked.name !== name) { showToast(`You picked ${picked.name}: pick ${name} to allow saving it`, 'error', 5000); return; }
            if (retry) { const saved = await saveToConnectedFolder(); showToast(`Saved to ${saved}`); } else showToast(`TeXidian may now save ${name}`);
          } catch (e) { console.error(e); showToast(`Google Drive: ${e.message || e}`, 'error', 5000); }
        },
      },
    ],
  });
}

// Right after a Drive notes file is chosen: ask Google (quietly) whether TeXidian may change it
export async function checkDriveNotesWritable() {
  const c = getConnection();
  if (!c.notesOnDrive || !c.links.notes) return;
  const id = await dwFileId(c.links.notes);
  if (!id) return;
  try { if (!(await CanWriteDriveFile(id))) offerDriveWriteAccess(); } catch (_) { /* (Save will tell) */ }
}
