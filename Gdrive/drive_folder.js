// drive_folder.js — a Google Drive folder dressed as a computer folder (FileSystemDirectoryHandle), so the
// storage code (src/Notes_Data/folder_storage.js) uses it unchanged: the Connect menu's 4 files (Notes,
// Bookmarks, Library, Customization), Save, linking files — all the same as a folder on the computer.
// (Rebuilt from the old app's H_Google_Drive/04_Drive_Handle.js, which dressed ONE file as a file handle.)
//   folder: name · storage 'google-drive' · id · entries() → [name, fileHandle] · getFileHandle(name, {create})
//   file:   kind 'file' · name · getFile() → { name, lastModified, text() } · createWritable() → { write, close }
// With the drive.file permission, Google shows only the files TeXidian made (or that were opened with it)
// — the rest of your Drive is never visible.
// Which Drive folder this browser uses is remembered (localStorage, per address): driveRememberFolder / driveRememberedFolder.

import { driveListOptions } from './drive_full_search.js';
import { ListDriveFolderChildren, ReadDriveFileText, UpdateDriveFileText, CreateDriveJsonFile, GetDriveFileInfo } from './drive_files.js';

const DRIVE_FOLDER_KEY = 'texidian-drive-folder';
const DRIVE_FOLDER_TYPE = 'application/vnd.google-apps.folder';

export function driveRememberFolder(folder) {
  try {
    if (folder) localStorage.setItem(DRIVE_FOLDER_KEY, JSON.stringify({ id: folder.id, name: folder.name }));
    else localStorage.removeItem(DRIVE_FOLDER_KEY);
  } catch (_) {}
}

export function driveRememberedFolder() {
  try {
    const f = JSON.parse(localStorage.getItem(DRIVE_FOLDER_KEY) || 'null');
    return f && f.id ? f : null;
  } catch (_) { return null; }
}

function driveNotFound(name) {
  const e = new Error(`${name} was not found in the Google Drive folder.`);
  e.name = 'NotFoundError'; // like a computer folder
  return e;
}

function makeDriveFileHandle(file) {
  // the last content read or written, by Drive's modified time: saving doesn't download it again
  let cache = { lastModified: 0, text: null };
  return {
    kind: 'file',
    storage: 'google-drive',
    id: file.id,
    name: file.name,
    async getFile() {
      const info = await GetDriveFileInfo(file.id);
      return {
        name: info.name || file.name,
        lastModified: info.lastModified,
        text: async () => {
          if (cache.text !== null && cache.lastModified === info.lastModified) return cache.text;
          const text = await ReadDriveFileText(file.id);
          cache = { lastModified: info.lastModified, text };
          return text;
        },
      };
    },
    async createWritable() {
      const parts = [];
      return {
        write: async (chunk) => { parts.push(typeof chunk === 'string' ? chunk : await new Blob([chunk]).text()); },
        close: async () => {
          const text = parts.join('');
          const info = await UpdateDriveFileText(file.id, text); // Drive keeps earlier versions
          cache = { lastModified: info.lastModified, text };
        },
      };
    },
  };
}

// folder: { id, name }
export function makeDriveFolder(folder) {
  let children = null; // name → file handle (made by entries / getFileHandle)
  const load = async () => {
    const list = await ListDriveFolderChildren(folder.id, driveListOptions()); // full folder search: every file
    const map = new Map();
    list.filter(f => f.mimeType !== DRIVE_FOLDER_TYPE).forEach((f) => { if (!map.has(f.name)) map.set(f.name, makeDriveFileHandle(f)); });
    children = map;
    return map;
  };
  return {
    kind: 'directory',
    storage: 'google-drive',
    id: folder.id,
    name: folder.name,
    async *entries() {
      const map = await load(); // fresh every time (files may have been added on another computer)
      for (const [name, handle] of map) yield [name, handle];
    },
    async getFileHandle(name, { create = false } = {}) {
      const map = children || await load();
      if (map.has(name)) return map.get(name);
      if (!create) throw driveNotFound(name);
      const made = await CreateDriveJsonFile(name, '{}', folder.id);
      const handle = makeDriveFileHandle(made);
      map.set(name, handle);
      return handle;
    },
  };
}
