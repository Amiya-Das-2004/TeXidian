// folder_storage.js — your TeXidian folder on the computer.
// Based on the old app's D_Data_File/ (02_Handle_Store.js, 03_Data_File_Mode.js).
//
// - You pick the folder once. The browser remembers it (IndexedDB) and next
//   time only asks "Allow?" with one click.
// - getConnection() tells which folder is connected and which files are linked
//   (notes, library, customization); Save writes to the linked notes file.
// - The folder holds Notes*.json, Library.json, Customization.json, Bookmarks.json.
//   Reading and writing any of them goes through readJsonFile / writeJsonFile.
// - The old app's combined file (notes + bookmarks + more in one .json) can be read, but is
//   never written: its notes go to Notes.json and its bookmarks to Bookmarks.json (kept separate).
// - The folder can also be in Google Drive (Gdrive/: useStorageFolder with a Drive folder).
// - Works in Chrome and Edge (computer). Other browsers (Firefox, Safari, phones)
//   can't do this: there, use openJsonByUpload and downloadJson instead.

import { NotesState, loadNotes, markNotesSaved, GetNotesUnsavedChangesCount } from './notes_state.js';
import { parseNotesText } from './notes_format.js';
import { imagesForSave } from '../../Notes/Image_Store/image_store.js';

const FOLDER_DB_NAME = 'texidian-folder';
const FOLDER_DB_STORE = 'handles';
const FOLDER_DB_KEY = 'folder';

// ---------- can this browser do it? ----------

export function isFolderSupported() {
  return typeof window.showDirectoryPicker === 'function';
}

// ---------- remembering the folder (IndexedDB) ----------

function folderDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(FOLDER_DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(FOLDER_DB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// key: FOLDER_DB_KEY (the files folder) or another name (e.g. the document / access folder: extra_folders.js)
export async function folderRemember(handle, key = FOLDER_DB_KEY) {
  try {
    const db = await folderDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(FOLDER_DB_STORE, 'readwrite');
      if (handle) tx.objectStore(FOLDER_DB_STORE).put(handle, key);
      else tx.objectStore(FOLDER_DB_STORE).delete(key);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    console.warn('[folder] Could not remember the folder:', e);
  }
}

export async function folderRecall(key = FOLDER_DB_KEY) {
  try {
    const db = await folderDb();
    return await new Promise((resolve) => {
      const req = db.transaction(FOLDER_DB_STORE).objectStore(FOLDER_DB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch (_) {
    return null;
  }
}

// Ask (or check) permission to read and write the folder
export async function folderPermission(dir, ask) {
  if (typeof dir.queryPermission !== 'function') return true;
  const opts = { mode: 'readwrite' };
  if (await dir.queryPermission(opts) === 'granted') return true;
  if (!ask) return false;
  return (await dir.requestPermission(opts)) === 'granted';
}

// ---------- choosing the folder ----------

// Opens the browser's folder picker. Returns the folder, or null if cancelled.
export async function pickFolder() {
  if (!isFolderSupported()) return null;
  try {
    const dir = await window.showDirectoryPicker({ id: 'texidian', mode: 'readwrite' });
    await folderRemember(dir);
    return dir;
  } catch (e) {
    if (e && e.name === 'AbortError') return null; // user cancelled
    throw e;
  }
}

// The folder used last time. ask = true shows the browser's "Allow?" prompt if needed
// (it must be called from a click). Returns the folder, or null.
export async function reconnectFolder({ ask = false } = {}) {
  const dir = await folderRecall();
  if (!dir) return null;
  return (await folderPermission(dir, ask)) ? dir : null;
}

// ---------- files in the folder ----------

// Names of the notes files, e.g. ['Notes.json', 'Notes1.json', 'Notes2.json']
export async function listNotesFiles(dir) {
  const names = [];
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind === 'file' && /^notes.*\.json$/i.test(name)) names.push(name);
  }
  return names.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

// Read a JSON file as text. Returns null if it doesn't exist.
export async function readJsonFile(dir, name) {
  try {
    const handle = await dir.getFileHandle(name);
    return await (await handle.getFile()).text();
  } catch (e) {
    if (e && e.name === 'NotFoundError') return null;
    throw e;
  }
}

// The old app's combined file: notes, bookmarks and other tabs in one .json
export function isOldCombinedFile(parsed) {
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  return isObj(parsed) && ['NotesData', 'Bookmarks', 'LandingPageData', 'ProfessorsData', 'RDData'].some(k => isObj(parsed[k]));
}

// A file name that isn't used yet: preferred, else e.g. "Notes-from-Old.json", "Notes-from-Old-2.json"
export function freeFileName(files, preferred, fromName) {
  if (!files.includes(preferred)) return preferred;
  const base = `${preferred.replace(/\.json$/i, '')}-from-${String(fromName).replace(/\.json$/i, '')}`;
  let name = `${base}.json`;
  for (let n = 2; files.includes(name); n++) name = `${base}-${n}.json`;
  return name;
}

// Write data (an object) to a JSON file, creating it if needed.
// Never writes over an old combined file (so its other parts can't be lost).
export async function writeJsonFile(dir, name, data) {
  const before = await readJsonFile(dir, name);
  let combined = false;
  try { combined = Boolean(before) && isOldCombinedFile(JSON.parse(before)); } catch (_) { combined = false; }
  if (combined) throw new Error(`${name} is an old file with notes and bookmarks together. TeXidian only reads it; choose another file to save in.`);
  const handle = await dir.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  await writable.write(JSON.stringify(data, null, 2));
  await writable.close();
  if (dir === storageFolder) storagePresent.add(name);
}

// ---------- notes files ----------

// Open a notes file from the folder into the app. Throws with a readable message.
export async function openNotesFile(dir, name) {
  const text = await readJsonFile(dir, name);
  if (text === null) throw new Error(`${name} was not found in the folder.`);
  const result = parseNotesText(text);
  if (!result.ok) throw new Error(`${name}: ${result.error}`);
  loadNotes(result.file);
}

// Open the notes file `name` to be the linked notes file. Returns the name to link:
// the same name, or (for an old combined file) a separate notes file that now holds its notes.
async function storageOpenNotes(dir, name) {
  const text = await readJsonFile(dir, name);
  let parsed = null;
  try { parsed = JSON.parse(text); } catch (_) { parsed = null; }
  if (!isOldCombinedFile(parsed)) {
    await openNotesFile(dir, name);
    return name;
  }
  await openNotesFile(dir, name); // reads its "NotesData" part
  const separate = freeFileName(await listJsonFiles(dir), 'Notes.json', name);
  await saveNotesFile(dir, separate);
  return separate;
}

// Save the open notes into a file in the folder.
export async function saveNotesFile(dir, name) {
  const savedAt = Date.now();
  await writeJsonFile(dir, name, { ...NotesState, vaultMeta: { ...NotesState.vaultMeta, lastSaved: savedAt }, assets: imagesForSave() });
  markNotesSaved(savedAt); // only after the write worked: unsaved count -> 0
}

// ---------- the connected folder and its linked files ----------
// Four files are "linked" (connected) in the connected folder (names can be anything):
//   notes         — the notes file that is open (Save writes here)
//   library       — citations and PDF links (used from the Library step on)
//   customization — your colours and look (used from the Customization step on)
//   bookmarks     — saved web links
// A file connects by itself only when it has the default name (STORAGE_DEFAULT_NAMES);
// otherwise it stays "not connected" (red in the Connect menu) until you choose one.
// The links are remembered per folder in this browser (localStorage).

const STORAGE_LINKS_KEY = 'texidian_links::';
let storageFolder = null; // the connected folder, or null
let storageOnDrive = false; // the connected folder is in Google Drive
let storageLinks = { notes: '', library: '', customization: '', bookmarks: '' };
const STORAGE_ROLES = ['notes', 'library', 'customization', 'bookmarks'];
const STORAGE_DEFAULT_NAMES = {
  notes: ['Notes.json'],
  bookmarks: ['Bookmarks.json', 'Bookmark.json'],
  library: ['Library.json'],
  customization: ['Customization.json', 'Customisation.json'],
};
const storagePresent = new Set(); // names of the .json files known to be in the folder
const storageListeners = new Set();

// { folder, folderName, notesFile, links: {…}, connected: { notes, library, customization, bookmarks }, allConnected }
// connected[role] is true when a file is linked for it AND that file is in the folder.
export function getConnection() {
  const connected = {};
  STORAGE_ROLES.forEach((r) => { connected[r] = Boolean(storageFolder && storageLinks[r] && storagePresent.has(storageLinks[r])); });
  return {
    folder: storageFolder,
    folderName: storageFolder ? storageFolder.name : '',
    onDrive: storageOnDrive, // a Google Drive folder (Gdrive/)
    notesFile: storageLinks.notes,
    links: { ...storageLinks },
    connected,
    allConnected: STORAGE_ROLES.every(r => connected[r]),
  };
}

// The default-named file for a role in this list of files, or ''
function storageDefaultFile(role, files) {
  const wanted = STORAGE_DEFAULT_NAMES[role].map(n => n.toLowerCase());
  return files.find(f => wanted.includes(f.toLowerCase())) || '';
}

// fn() runs whenever the connection or a linked file changes
export function onConnectionChange(fn) {
  storageListeners.add(fn);
  return () => storageListeners.delete(fn);
}

function storageChanged() {
  if (storageFolder) {
    try { localStorage.setItem(STORAGE_LINKS_KEY + storageFolder.name, JSON.stringify(storageLinks)); } catch (_) {}
  }
  storageListeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
}

function storageSavedLinks(dir) {
  try { return JSON.parse(localStorage.getItem(STORAGE_LINKS_KEY + dir.name)) || {}; } catch (_) { return {}; }
}

// Names of every .json file in the folder
export async function listJsonFiles(dir) {
  const names = [];
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind === 'file' && /\.json$/i.test(name)) names.push(name);
  }
  return names.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

// Name of the folder used last time (or '' if none), without asking for permission
export async function getRememberedFolderName() {
  const dir = await folderRecall();
  return dir ? dir.name : '';
}

// If there are unsaved changes, ask before replacing them. Returns true to go on.
function storageOkToReplace(fileName) {
  const unsaved = GetNotesUnsavedChangesCount();
  return unsaved === 0 || window.confirm(`Open ${fileName}? Your ${unsaved} unsaved change(s) here will be replaced.`);
}

// Connect a folder: the one used last time (one "Allow" click), else the folder picker.
// Links its files: the ones linked last time (if still there), else the default names
// (Notes.json, Bookmarks.json, Library.json, Customization.json). Missing ones stay unlinked.
// Opens the notes file if one is linked.
// Must be called from a click. Returns true when connected.
export async function connectFolder() {
  let dir = await reconnectFolder({ ask: true });
  if (!dir) dir = await pickFolder();
  if (!dir) return false;
  return useStorageFolder(dir);
}

// Use this folder for the 4 files: a computer folder, or a Google Drive folder that works the same
// way (Gdrive/drive_folder.js: entries(), getFileHandle(), name). Same linking as connectFolder.
export async function useStorageFolder(dir) {
  const files = await listJsonFiles(dir);
  const saved = storageSavedLinks(dir);
  const links = {};
  STORAGE_ROLES.forEach((r) => {
    links[r] = saved[r] && files.includes(saved[r]) ? saved[r] : storageDefaultFile(r, files);
  });

  if (links.notes) {
    if (!storageOkToReplace(links.notes)) return false;
    links.notes = await storageOpenNotes(dir, links.notes);
  }
  storageFolder = dir;
  storageLinks = links;
  storageOnDrive = dir.storage === 'google-drive';
  storagePresent.clear();
  (await listJsonFiles(dir)).forEach(n => storagePresent.add(n));
  storageChanged();
  return true;
}

// Link a file in the connected folder. role: 'notes' | 'library' | 'customization' | 'bookmarks'.
// For notes: an existing file is opened; a new name starts an empty notes file there.
// A new name for library / customization makes an empty file there right away.
// (Bookmarks: use linkBookmarksFile in Bookmark/bookmarks_storage.js, which loads them.)
// Returns false if the user cancelled.
export async function linkFile(role, name) {
  if (!storageFolder) throw new Error('No folder is connected.');
  if (!STORAGE_ROLES.includes(role)) throw new Error(`Unknown file role: ${role}`);
  let fileName = /\.json$/i.test(name) ? name : `${name}.json`;

  if (role === 'notes') {
    if (!storageOkToReplace(fileName)) return false;
    const exists = (await listJsonFiles(storageFolder)).includes(fileName);
    if (exists) {
      fileName = await storageOpenNotes(storageFolder, fileName);
    } else {
      loadNotes(null);                            // a new, empty notes file…
      await saveNotesFile(storageFolder, fileName); // …made in the folder right away
    }
  } else if (role === 'library' || role === 'customization') {
    if (!(await listJsonFiles(storageFolder)).includes(fileName)) {
      await writeJsonFile(storageFolder, fileName, {}); // empty for now; filled in by later steps
    }
  }
  storagePresent.add(fileName);
  storageLinks = { ...storageLinks, [role]: fileName };
  storageChanged();
  return true;
}

// Save the open notes into the connected folder. Returns the file name.
export async function saveToConnectedFolder() {
  if (!storageFolder) throw new Error('No folder is connected.');
  if (!storageLinks.notes) throw new Error('No notes file is connected.');
  await saveNotesFile(storageFolder, storageLinks.notes);
  return storageLinks.notes;
}

// ---------- for browsers without folder access ----------

// Let the user choose one or more .json files. Returns [{ name, text }] ([] if cancelled).
export function openJsonFilesByUpload() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.multiple = true;
    input.onchange = async () => resolve(await Promise.all([...input.files].map(async f => ({ name: f.name, text: await f.text() }))));
    input.oncancel = () => resolve([]);
    input.click();
  });
}

// Download data (an object) as a .json file.
export function downloadJson(name, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
