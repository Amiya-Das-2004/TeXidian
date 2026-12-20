// browser_backup.js — a safety copy of your unsaved work, inside the browser.
// Based on the old app's 00_Components/10_Recovery.js.
//
// - While you work, a copy of the open notes is kept in this tab's
//   sessionStorage. It survives a reload or a browser crash (Chrome restores the tab).
// - It belongs to this page and this tab only, so it can't mix with other files.
// - It is never applied by itself: the app asks first (getBackupToRestore).
// - After a real Save it is deleted.
// - Images are left out (they make the copy too big for the browser's ~5 MB limit).

import { NotesState, onNotesChange, GetNotesUnsavedChangesCount } from './notes_state.js';

const BACKUP_KEY = 'TeXidian_Backup::Notes::' + location.pathname;
const BACKUP_DELAY_MS = 300; // wait until typing pauses

let backupTimer = null;
let backupWarned = false;

// Write the copy now. Returns false if the browser refused (no room).
function backupWriteNow() {
  clearTimeout(backupTimer);
  const { assets, ...withoutImages } = NotesState; // images are left out
  try {
    sessionStorage.setItem(BACKUP_KEY, JSON.stringify({ savedAt: Date.now(), data: withoutImages }));
    return true;
  } catch (e) {
    try { sessionStorage.removeItem(BACKUP_KEY); } catch (_) {} // never keep an old, wrong copy
    if (!backupWarned) {
      backupWarned = true;
      console.warn('[backup] No room for the safety copy. Save often.', e);
    }
    return false;
  }
}

export function clearBackup() {
  clearTimeout(backupTimer);
  try { sessionStorage.removeItem(BACKUP_KEY); } catch (_) {}
}

// The saved copy as { savedAt, data }, or null if there is none.
export function readBackup() {
  try {
    const raw = sessionStorage.getItem(BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.data) throw new Error('broken copy');
    return parsed;
  } catch (_) {
    clearBackup(); // a broken copy is removed, not retried forever
    return null;
  }
}

// A copy worth offering to restore: one exists and it differs from what is open.
export function getBackupToRestore() {
  const copy = readBackup();
  if (!copy) return null;
  const { assets, ...current } = NotesState;
  return JSON.stringify(copy.data) === JSON.stringify(current) ? null : copy;
}

// Start keeping the copy up to date. Call once at app start.
export function startBrowserBackup() {
  onNotesChange((reason) => {
    if (reason === 'saved') { clearBackup(); return; }
    if (reason === 'load') return; // a freshly opened file is already safe on disk
    clearTimeout(backupTimer);
    backupTimer = setTimeout(() => {
      if (GetNotesUnsavedChangesCount() === 0) clearBackup(); // changed back to the saved version
      else backupWriteNow();
    }, BACKUP_DELAY_MS);
  });
}
