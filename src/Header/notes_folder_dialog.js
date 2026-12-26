// notes_folder_dialog.js — "Where is the notes folder?" (owner, 2026-12-26): notes have their own folder, separate from
// the main folder (Library, Bookmarks, Customization). Choose: a folder on this computer, a folder in Google Drive
// (Google's folder window), or the main folder. Then the notes file is chosen in it (link_file_dialog.js), whose box
// also has "Choose another folder".
// openNotesFolderChooser({ thenChooseFile = true })

import { openDialog } from '../Common/dialog.js';
import { showToast } from '../Common/toast.js';
import { getConnection, isFolderSupported, chooseNotesFolderOnComputer, useNotesDriveFolder, useMainFolderForNotes } from '../Notes_Data/folder_storage.js';
import { driveCapableOrigin, driveClientId, driveHasPickerKeys } from '../../Gdrive/drive_config.js';
import { GetDriveToken } from '../../Gdrive/drive_auth.js';
import { PickFromDrive } from '../../Gdrive/drive_picker.js';
import { openDriveSetup } from '../../Gdrive/drive_setup_help.js';
import { showNoFolderHelp } from './connect_help.js';
import { openLinkFileDialog } from './link_file_dialog.js';

function nfEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

async function nfAfter(ok, thenChooseFile) {
  if (!ok) return;
  const c = getConnection();
  showToast(`Notes folder: ${c.notesFolderName}${c.notesOnDrive ? ' (Google Drive)' : ''} — now choose a notes file`);
  if (thenChooseFile) openLinkFileDialog('notes');
}

export function openNotesFolderChooser({ thenChooseFile = true } = {}) {
  const c = getConnection();
  const driveOk = driveCapableOrigin() && driveClientId();
  const buttons = [
    {
      label: 'On this computer',
      onClick: async () => {
        if (!isFolderSupported()) { showNoFolderHelp(); return; }
        try { await nfAfter(await chooseNotesFolderOnComputer(), thenChooseFile); } catch (e) { console.error(e); showToast(`Could not use the folder: ${e.message || e}`, 'error', 4000); }
      },
    },
  ];
  if (driveOk) {
    buttons.push({
      label: 'In Google Drive', primary: true,
      onClick: async () => {
        if (!driveHasPickerKeys()) { openDriveSetup(); showToast('Choosing a Drive folder needs the API key and project number', 'ok', 4000); return; }
        try {
          await GetDriveToken({ interactive: true });
          const picked = await PickFromDrive('folder', { title: 'Choose the folder with your notes files' });
          if (picked) await nfAfter(await useNotesDriveFolder({ id: picked.id, name: picked.name }), thenChooseFile);
        } catch (e) { console.error(e); showToast(`Google Drive: ${e.message || e}`, 'error', 5000); }
      },
    });
  }
  if (c.folder && c.folder !== c.notesFolder) {
    buttons.unshift({
      label: `Use the main folder (${c.folderName})`,
      onClick: async () => { try { await nfAfter(await useMainFolderForNotes(), thenChooseFile); } catch (e) { console.error(e); showToast(String(e.message || e), 'error', 4000); } },
    });
  }
  openDialog({
    title: c.notesFolder ? 'Choose another notes folder' : 'Where is your notes folder?',
    body: `<p>Your notes files (.json) can be in any folder — on this computer or in Google Drive. Library, bookmarks and
      customization stay in the main folder${c.folder ? ` (<strong>${nfEscape(c.folderName)}</strong>)` : ''}.</p>
      ${c.notesFolder ? `<p class="tx-note">Now: <strong>${nfEscape(c.notesFolderName)}</strong>${c.notesOnDrive ? ' (Google Drive)' : ''}</p>` : ''}`,
    buttons: [{ label: 'Cancel' }, ...buttons],
  });
}
