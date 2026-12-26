// browser_backup.js — a safety copy of your unsaved work, inside the browser (based on the old app's
// 00_Components/10_Recovery.js; owner, 2026-12-24: "Restore your unsaved work?").
//
// - While you work (a moment after typing pauses), a copy of what is NOT saved yet is kept in this browser's
//   lasting storage (IndexedDB). It survives a reload, a crash AND closing the tab or browser. It holds:
//     notes (pictures included) and bookmarks — when they have unsaved changes (they wait for Save);
//     the library and the customization — only while their file is not connected (when it is, every change
//     is written to Library.json / Customization.json at once, so nothing is ever unsaved there).
// - Each copy belongs to one place: the connected folder (or this one-file TeXidian.html, or "no folder yet").
//   It is only ever offered for that same place.
// - When that file is opened again and a copy differs from it, a box asks: Restore · Discard · Not now.
//   Restore puts the copy back as UNSAVED changes (the file is not touched until you press Save);
//   Discard deletes the copy; Not now keeps it for next time.
// - After a real Save (or when the changes are undone back to the saved file) the copy is deleted.
// startBrowserBackup() · clearBackup() · checkBackupToRestore()

import { NotesState, onNotesChange, GetNotesUnsavedChangesCount, restoreNotesCopy } from './notes_state.js';
import { getConnection, onConnectionChange } from './folder_storage.js';
import { getBookmarksData } from '../../Bookmark/bookmarks_storage.js';
import { GetBookmarksUnsavedChangesCount, RestoreBookmarksCopy } from '../../Bookmark/00_State.js';
import { getLibraryData, libraryFileLinked, onLibraryChange, restoreLibraryCopy } from '../../Library/library_store.js';
import { getCustomizationData, onCustomizationChange, restoreCustomizationCopy } from '../Customization/customization_store.js';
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

// Which place is open: the connected folder (Google Drive or this computer), this one-file HTML, or none
function backupSource() {
  const c = getConnection();
  if (c.notesFolder) return `${c.notesOnDrive ? 'drive' : 'folder'}:${c.notesFolderName}`; // (notes have their own folder)
  if (c.folder) return `${c.onDrive ? 'drive' : 'folder'}:${c.folderName}`;
  if (isStandalonePage()) return `html:${location.pathname}`;
  return `none:${location.pathname}`;
}

function backupSourceLabel(source) {
  const [kind, rest] = [source.slice(0, source.indexOf(':')), source.slice(source.indexOf(':') + 1)];
  if (kind === 'folder' || kind === 'drive') return `the folder ${rest}${kind === 'drive' ? ' (Google Drive)' : ''}`;
  if (kind === 'html') return 'this TeXidian file';
  return 'the work done before a folder was connected';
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

const BACKUP_LABELS = { notes: 'notes', bookmarks: 'bookmarks', library: 'library', customization: 'customization' };
const backupClone = v => JSON.parse(JSON.stringify(v));
let backupBaseLib = '';    // the library / customization as they were opened (only changes are worth a copy)
let backupBaseCustom = '';

// What is not saved right now: { notes?, bookmarks?, library?, customization? } (each { data, changes })
function backupParts() {
  const parts = {};
  const n = GetNotesUnsavedChangesCount();
  if (n > 0) parts.notes = { data: backupClone(NotesState), changes: n };
  const b = GetBookmarksUnsavedChangesCount();
  if (b > 0) parts.bookmarks = { data: backupClone(getBookmarksData()), changes: b };
  const c = getConnection();
  const lib = JSON.stringify(getLibraryData());
  if (!libraryFileLinked() && lib !== backupBaseLib) parts.library = { data: JSON.parse(lib), changes: 0 };
  const custom = JSON.stringify(getCustomizationData());
  if (!c.connected.customization && custom !== backupBaseCustom) parts.customization = { data: JSON.parse(custom), changes: 0 };
  return parts;
}

async function backupWriteNow() {
  clearTimeout(backupTimer);
  const source = backupSource();
  try {
    const parts = backupParts();
    if (!Object.keys(parts).length) { await clearBackup(source); return; } // everything is saved
    await backupDo('readwrite', s => s.put({ savedAt: Date.now(), source, parts }, source));
  } catch (e) {
    console.warn('[backup] the safety copy could not be kept. Save often.', e);
  }
}

function backupSoon() {
  clearTimeout(backupTimer);
  backupTimer = setTimeout(backupWriteNow, BACKUP_DELAY_MS);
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
  if (!copy) return;
  const parts = copy.parts || (copy.data ? { notes: { data: copy.data, changes: copy.changes || 0 } } : {}); // (first copies: notes only)
  const now = { notes: NotesState, bookmarks: getBookmarksData(), library: getLibraryData(), customization: getCustomizationData() };
  const strip = (k, v) => (k === 'bookmarks' ? JSON.stringify({ ...v, _lastSaved: 0 }) : JSON.stringify(v));
  const stillLoose = k => (k === 'library' ? !libraryFileLinked() : k === 'customization' ? !getConnection().connected.customization : true); // (a linked file is the truth)
  const lost = Object.keys(parts).filter(k => BACKUP_LABELS[k] && stillLoose(k) && parts[k] && parts[k].data && strip(k, parts[k].data) !== strip(k, now[k]));
  if (!lost.length) { clearBackup(source); return; } // nothing lost
  if (GetNotesUnsavedChangesCount() > 0 || GetBookmarksUnsavedChangesCount() > 0) return; // already working on changes in this tab
  backupAsking = true;
  const what = lost.map(k => `${BACKUP_LABELS[k]}${parts[k].changes ? ` (${parts[k].changes} change${parts[k].changes === 1 ? '' : 's'})` : ''}`);
  const whatText = what.length > 1 ? `${what.slice(0, -1).join(', ')} and ${what[what.length - 1]}` : what[0];
  const lastSaved = Number(NotesState.vaultMeta && NotesState.vaultMeta.lastSaved) || 0;
  const newerFile = lastSaved > copy.savedAt;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  openDialog({
    title: 'Restore your unsaved work?',
    body: `<p style="margin:0 0 8px">Changes to your <b>${esc(whatText)}</b> in ${esc(backupSourceLabel(source))} from <b>${esc(backupWhen(copy.savedAt))}</b> were never saved. A copy was kept in this browser.</p>
      <p style="margin:0;color:var(--text-secondary);font-size:13px">Restore puts them back as unsaved changes — your files are changed only when you press Save (the library and customization: when their file is connected).${newerFile ? '<br><b>Note:</b> the file was saved after this copy was made (perhaps in another tab) — restoring brings back the older copy.' : ''}</p>`,
    buttons: [
      { label: 'Not now', onClick: () => { backupAsking = false; } },
      { label: 'Discard', onClick: () => { backupAsking = false; clearBackup(source); showToast('The kept copy was deleted'); } },
      {
        label: 'Restore', primary: true,
        onClick: () => {
          backupAsking = false;
          const done = lost.filter(k => (k === 'notes' ? restoreNotesCopy(parts[k].data)
            : k === 'bookmarks' ? RestoreBookmarksCopy(parts[k].data)
            : k === 'library' ? restoreLibraryCopy(parts[k].data)
            : restoreCustomizationCopy(parts[k].data)));
          if (done.includes('notes') && location.hash.startsWith('#Notes')) window.dispatchEvent(new HashChangeEvent('hashchange')); // the open note is drawn again
          if (done.length) showToast('Your unsaved work is back — press Save to keep it', 'ok', 4500);
          else showToast('The kept copy could not be read', 'error');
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
  const baseNow = () => { backupBaseLib = JSON.stringify(getLibraryData()); backupBaseCustom = JSON.stringify(getCustomizationData()); };
  let checkTimer = null;
  const checkSoon = (ms = 700) => { clearTimeout(checkTimer); checkTimer = setTimeout(checkBackupToRestore, ms); };
  onNotesChange((reason) => {
    if (reason === 'load') { checkSoon(); return; } // (once the file's name is linked)
    backupSoon(); // (after a Save, the copy is rewritten without what was saved — or deleted)
  });
  window.addEventListener('texidian-bookmarks-change', backupSoon);
  window.addEventListener('texidian-bookmarks-load', () => checkSoon());
  onLibraryChange(backupSoon);
  onCustomizationChange(backupSoon);
  onConnectionChange(() => { baseNow(); checkSoon(900); });
  setTimeout(() => { baseNow(); checkBackupToRestore(); }, 1200); // as opened (the one-file HTML's own library / settings)
  window.addEventListener('pagehide', () => { backupWriteNow(); });
}
