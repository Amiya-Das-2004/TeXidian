// drive_connect.js — "Connect to Google Drive" in the Connect menu (owner, 2026-12-22).
// One click: Google's sign-in window (your own account) → the folder used last time comes back; the first
// time a box asks: choose a folder in your Drive, or create a "TeXidian" folder → it works exactly like a
// folder on the computer: the Connect menu lists the 4 files (Notes, Bookmarks, Library, Customization),
// found by their default names or chosen / created there; Save writes to Google Drive.
// "Choose another Drive folder" uses Google's folder window (needs the API key + project number).
// Pages opened from disk can't sign in to Google: they get "Host this page locally" instead.
// No keys for this address: the setup helper opens (drive_setup_help.js).

import { showToast } from '../src/Common/toast.js';
import { useStorageFolder, getConnection } from '../src/Notes_Data/folder_storage.js';
import { driveCapableOrigin, driveClientId, driveHasPickerKeys } from './drive_config.js';
import { GetDriveToken, LoadGoogleSignIn } from './drive_auth.js';
import { CreateDriveFolder, GetDriveFolderInfo } from './drive_files.js';
import { openDialog } from '../src/Common/dialog.js';
import { makeDriveFolder, driveRememberFolder, driveRememberedFolder } from './drive_folder.js';
import { PickFromDrive } from './drive_picker.js';
import { openDriveSetup } from './drive_setup_help.js';
import { driveFullSearchOn } from './drive_full_search.js';

export const DRIVE_FOLDER_NAME = 'TeXidian';

// What the Connect menu shows for Google Drive
export function driveMenuState() {
  if (!driveCapableOrigin()) return 'file';
  if (!driveClientId()) return 'setup';
  const c = getConnection();
  return c.onDrive ? 'connected' : 'ready';
}

export function driveRememberedName() {
  const f = driveRememberedFolder();
  return f ? f.name : '';
}

// Start loading Google's sign-in early (the menu opened), so a click can open its window at once
export function drivePrepare() {
  if (driveCapableOrigin() && driveClientId()) LoadGoogleSignIn().catch(() => {});
}

async function driveUse(folder) {
  driveRememberFolder(folder);
  const ok = await useStorageFolder(makeDriveFolder(folder));
  if (ok) {
    const c = getConnection();
    const n = Object.values(c.connected).filter(Boolean).length;
    if (n || driveFullSearchOn()) showToast(`Google Drive: ${folder.name} — ${n} of 4 files found`);
    else showToast(`Google Drive: ${folder.name}. Files already in it are visible after “Connect old files → In Google Drive”, or with Full folder search.`, 'ok', 7000);
  }
  return ok;
}

// From a click. Returns true when Google Drive is connected.
// Owner (2026-12-23): no folder is made by itself — the folder used last time comes back; otherwise a box
// asks: "Choose a folder in your Drive" (Google's folder window) or "Create a TeXidian folder".
export async function connectGoogleDrive() {
  if (!driveClientId()) { openDriveSetup(() => connectGoogleDrive()); return false; }
  try {
    await GetDriveToken({ interactive: true }); // Google's window (first time / after an hour)
    let folder = driveRememberedFolder();
    if (folder) folder = await GetDriveFolderInfo(folder.id); // still there?
    if (folder) return await driveUse(folder);
  } catch (e) {
    console.error(e);
    showToast(`Google Drive: ${e.message || e}`, 'error', 5000);
    return false;
  }
  return new Promise((resolve) => {
    openDialog({
      title: 'Which Drive folder?',
      body: '<p>Choose the folder for your TeXidian files, or make a new one.</p>',
      buttons: [
        {
          label: 'Create a TeXidian folder',
          onClick: async () => {
            try { resolve(await driveUse(await CreateDriveFolder(DRIVE_FOLDER_NAME))); } catch (e) { console.error(e); showToast(`Google Drive: ${e.message || e}`, 'error', 5000); resolve(false); }
          },
        },
        { label: 'Choose a folder in your Drive', primary: true, onClick: async () => resolve(await chooseDriveFolder()) },
      ],
      onDismiss: () => resolve(false),
    });
  });
}

// Google's folder window: use another folder of your Drive (needs the API key + project number)
export async function chooseDriveFolder() {
  if (!driveHasPickerKeys()) { openDriveSetup(); showToast('Choosing a Drive folder needs the API key and project number', 'ok', 4000); return false; }
  try {
    const picked = await PickFromDrive('folder', { title: 'Choose the folder for your TeXidian files' });
    if (!picked) return false;
    return await driveUse({ id: picked.id, name: picked.name });
  } catch (e) {
    console.error(e);
    showToast(`Google Drive: ${e.message || e}`, 'error', 5000);
    return false;
  }
}
