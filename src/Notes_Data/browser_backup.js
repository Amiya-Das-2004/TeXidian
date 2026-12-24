// browser_backup.js — a safety copy of your unsaved work, inside the browser (based on the old app's
// 00_Components/10_Recovery.js; owner, 2026-12-24: "Restore your unsaved work?").
//
// - While you work (a moment after typing pauses), a copy of the open notes — pictures included — is kept in
//   this browser's lasting storage (IndexedDB). It survives a reload, a crash AND closing the tab or browser.
// - Each copy belongs to one notes file: the connected folder + the notes file's name (or this one-file
//   TeXidian.html, or "no file yet"). A copy is only ever offered for that same file.
// - When that file is opened again and a copy differs from it, a box asks: Restore · Discard · Not now.
//   Restore puts the copy back as UNSAVED changes (the file is not touched until you press Save);
//   Discard deletes the copy; Not now keeps it for next time.
// - After a real Save (or when the changes are undone back to the saved file) the copy is deleted.
// Only the notes are copied (bookmarks have their own saving).
// startBrowserBackup() · clearBackup() · checkBackupToRestore()

import { NotesState, onNotesChange, GetNotesUnsavedChangesCount, restoreNotesCopy } from './notes_state.js';
import { getConnection } from './folder_storage.js';
import { isStandalonePage } from '../Standalone/build_standalone.js';
import { openDialog } from '../Common/dialog.js';
import { showToast } from '../Common/toast.js';

const BACKUP_DB = 'texidian-unsaved-work';
const BACKUP_STORE = 'copies';
const BACKUP_DELAY_MS = 700; // wait until typing pauses

let backupTimer = null;
let backupDb = null;
let backupAsking = false;
let backupStarted = false;

// Which notes file is open: "folder name / Notes.json", this one-file HTML, or no file
function backupSource() {
  const c = getConnection();
  if (c.folder && c.notesFile) return `${c.onDrive ? 'drive' : 'folder'}:${c.folderName}/${c.notesFile}`;
  if (isStandalonePage()) return `html:${location.pathname}`;
  return `none:${location.pathname}`;
}

function backupSourceLabel(source) {
  const [kind, rest] = [source.slice(0, source.indexOf(':')), source.slice(source.indexOf(':') + 1)];
  if (kind === 'folder' || kind === 'drive') return `${rest}${kind === 'drive' ? ' (Google Drive)' : ''}`;
  if (kind === 'html') return 'this TeXidian file';
  return 'the notes made before a file was connected';
}

function backupOpen() {
  if (backupDb) return backupDb;
  backupDb = new Promise((resolve, reject) => {
    const req = indexedDB.open(BACKUP_DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(BACKUP_STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { backupDb = null; reject(req.error); };
  });
  return backupDb;
}

async function backupDo(mode, fn) {
  const db = await backupOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BACKUP_STORE, mode);
    const req = fn(tx.objectStore(BACKUP_STORE));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
  });
}

async function backupWriteNow() {
  clearTimeout(backupTimer);
  const source = backupSource();
  try {
    const copy = { savedAt: Date.now(), source, changes: GetNotesUnsavedChangesCount(), data: JSON.parse(JSON.stringify(NotesState)) };
    await backupDo('readwrite', s => s.put(copy, source));
  } catch (e) {
    console.warn('[backup] the safety copy could not be kept. Save often.', e);
  }
}

export async function clearBackup(source = backupSource()) {
  clearTimeout(backupTimer);
  try { await backupDo('readwrite', s => s.delete(source)); } catch (_) { /* nothing kept */ }
}

async function backupRead(source) {
  try { return (await backupDo('readonly', s => s.get(source))) || null; } catch (_) { return null; }
}

function backupWhen(ms) {
  const d = new Date(ms);
  const today = new Date().toDateString() === d.toDateString();
  return today ? `today at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

// Is there a copy for the open file that differs from it? → ask
export async function checkBackupToRestore() {
  if (backupAsking) return;
  const source = backupSource();
  const copy = await backupRead(source);
  if (!copy || !copy.data) return;
  if (JSON.stringify(copy.data) === JSON.stringify(NotesState)) { clearBackup(source); return; } // nothing lost
  if (GetNotesUnsavedChangesCount() > 0) return; // already working on changes in this tab: don't interrupt
  backupAsking = true;
  const lastSaved = Number(NotesState.vaultMeta && NotesState.vaultMeta.lastSaved) || 0;
  const newerFile = lastSaved > copy.savedAt;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  openDialog({
    title: 'Restore your unsaved work?',
    body: `<p style="margin:0 0 8px">Changes to <b>${esc(backupSourceLabel(source))}</b> from <b>${esc(backupWhen(copy.savedAt))}</b> were never saved${copy.changes ? ` (${copy.changes} change${copy.changes === 1 ? '' : 's'})` : ''}. A copy was kept in this browser.</p>
      <p style="margin:0;color:var(--text-secondary);font-size:13px">Restore puts them back as unsaved changes — your file is changed only when you press Save.${newerFile ? '<br><b>Note:</b> the file was saved after this copy was made (perhaps in another tab) — restoring brings back the older copy.' : ''}</p>`,
    buttons: [
      { label: 'Not now', onClick: () => { backupAsking = false; } },
      { label: 'Discard', onClick: () => { backupAsking = false; clearBackup(source); showToast('The kept copy was deleted'); } },
      {
        label: 'Restore', primary: true,
        onClick: () => {
          backupAsking = false;
          if (restoreNotesCopy(copy.data)) {
            if (location.hash.startsWith('#Notes')) window.dispatchEvent(new HashChangeEvent('hashchange')); // the open note is drawn again
            showToast('Your unsaved work is back — press Save to keep it', 'ok', 4500);
          } else showToast('The kept copy could not be read', 'error');
        },
      },
    ],
    onDismiss: () => { backupAsking = false; },
  });
}

// Start keeping the copy up to date, and ask at start and whenever a notes file is opened. Call once.
export function startBrowserBackup() {
  if (backupStarted) return;
  backupStarted = true;
  try { sessionStorage.removeItem(`TeXidian_Backup::Notes::${location.pathname}`); } catch (_) { /* the old, tab-only copy */ }
  onNotesChange((reason) => {
    clearTimeout(backupTimer);
    if (reason === 'saved') { clearBackup(); return; }
    if (reason === 'load') { setTimeout(checkBackupToRestore, 600); return; } // (once the file's name is linked)
    backupTimer = setTimeout(() => {
      if (GetNotesUnsavedChangesCount() === 0) clearBackup(); // changed back to the saved version
      else backupWriteNow();
    }, BACKUP_DELAY_MS);
  });
  setTimeout(checkBackupToRestore, 1200); // the app opened without loading a file
  window.addEventListener('pagehide', () => { if (GetNotesUnsavedChangesCount() > 0) backupWriteNow(); });
}
