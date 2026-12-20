// folder_storage.js — your TeXidian folder on the computer.
// Based on the old app's D_Data_File/ (02_Handle_Store.js, 03_Data_File_Mode.js).
//
// - You pick the folder once. The browser remembers it (IndexedDB) and next
//   time only asks "Allow?" with one click.
// - The folder holds Notes*.json, Library.json, Customization.json, Bookmarks.json.
//   Reading and writing any of them goes through readJsonFile / writeJsonFile.
// - Works in Chrome and Edge (computer). Other browsers (Firefox, Safari, phones)
//   can't do this: there, use openJsonByUpload and downloadJson instead.

import { NotesState, loadNotes, markNotesSaved } from './notes_state.js';
import { parseNotesText } from './notes_format.js';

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

async function folderRemember(handle) {
  try {
    const db = await folderDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(FOLDER_DB_STORE, 'readwrite');
      tx.objectStore(FOLDER_DB_STORE).put(handle, FOLDER_DB_KEY);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    console.warn('[folder] Could not remember the folder:', e);
  }
}

async function folderRecall() {
  try {
    const db = await folderDb();
    return await new Promise((resolve) => {
      const req = db.transaction(FOLDER_DB_STORE).objectStore(FOLDER_DB_STORE).get(FOLDER_DB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch (_) {
    return null;
  }
}

// Ask (or check) permission to read and write the folder
async function folderPermission(dir, ask) {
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

// Write data (an object) to a JSON file, creating it if needed.
export async function writeJsonFile(dir, name, data) {
  const handle = await dir.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  await writable.write(JSON.stringify(data, null, 2));
  await writable.close();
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

// Save the open notes into a file in the folder.
export async function saveNotesFile(dir, name) {
  const savedAt = Date.now();
  await writeJsonFile(dir, name, { ...NotesState, vaultMeta: { ...NotesState.vaultMeta, lastSaved: savedAt } });
  markNotesSaved(savedAt); // only after the write worked: unsaved count -> 0
}

// ---------- for browsers without folder access ----------

// Let the user choose a .json file. Returns its text, or null if cancelled.
export function openJsonByUpload() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => resolve(input.files[0] ? await input.files[0].text() : null);
    input.oncancel = () => resolve(null);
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
