// extra_folders.js — the DOCUMENT folder and the ACCESS folder (owner, 2026-12-23).
//   documents — where paper PDFs / documents are kept: the library looks for a paper's PDF here first.
//               Its place is also written into Library.json ("documentFolders").
//   access    — images and other files for Claude (window.TeXidianAPI, later): looked in first.
//               Its place is also written into Customization.json ("accessFolders").
// Each can have a folder ON THIS COMPUTER and a folder IN GOOGLE DRIVE at the same time (either or both
// can stay disconnected). The same folder may be used in several places (files folder, documents, access).
// Computer folders: the browser remembers them (IndexedDB) and asks "Allow?" with one click after a
// restart. Drive folders: { id, name } (this browser, and the JSON file above for other computers).

import { folderRemember, folderRecall, folderPermission, isFolderSupported, getConnection, onConnectionChange, readJsonFile, writeJsonFile } from './folder_storage.js';
import { getCustomization, setCustomization } from '../Customization/customization_store.js';

export const EXTRA_ROLES = ['documents', 'access'];
export const EXTRA_LABELS = { documents: 'Document folder', access: 'Access folder' };
const EXTRA_KEY = 'texidian-extra-folders'; // { documents: { localName, drive }, access: {…} }

const extraState = {
  documents: { local: null, localName: '', localReady: false, drive: null },
  access: { local: null, localName: '', localReady: false, drive: null },
};
const extraListeners = new Set();

export function onExtraFoldersChange(fn) {
  extraListeners.add(fn);
  return () => extraListeners.delete(fn);
}

// { documents: { localName, localReady (allowed this session), drive: {id,name}|null, connected }, access: … }
export function getExtraFolders() {
  const out = {};
  EXTRA_ROLES.forEach((r) => {
    const s = extraState[r];
    out[r] = { localName: s.localName, localReady: s.localReady, drive: s.drive ? { ...s.drive } : null, connected: Boolean(s.localName || s.drive) };
  });
  return out;
}

// The computer folder's handle when allowed (for reading its files), else null
export function extraLocalHandle(role) {
  const s = extraState[role];
  return s && s.localReady ? s.local : null;
}

function extraSummary() {
  const out = {};
  EXTRA_ROLES.forEach((r) => { out[r] = { localName: extraState[r].localName, drive: extraState[r].drive }; });
  return out;
}

// Write the place into this browser and into Library.json / Customization.json when they are connected
async function extraSave(role) {
  try { localStorage.setItem(EXTRA_KEY, JSON.stringify(extraSummary())); } catch (_) {}
  const place = { local: extraState[role].localName || '', drive: extraState[role].drive || null };
  const c = getConnection();
  try {
    if (role === 'documents' && c.connected.library) {
      const text = await readJsonFile(c.folder, c.links.library);
      let lib = {};
      try { lib = JSON.parse(text || '{}') || {}; } catch (_) { lib = {}; }
      lib.documentFolders = place;
      await writeJsonFile(c.folder, c.links.library, lib);
    }
    if (role === 'access' && c.connected.customization) setCustomization('accessFolders', place);
  } catch (e) {
    console.warn('[extra folders] could not write the place into the file:', e);
  }
  extraListeners.forEach((fn) => { try { fn(); } catch (err) { console.error(err); } });
}

// ---------- computer folders ----------

// From a click: choose (or change) the computer folder for a role. → true when connected.
export async function connectExtraLocal(role) {
  if (!isFolderSupported()) throw new Error('This browser can\'t open folders (use Chrome or Edge on a computer).');
  let dir;
  try {
    dir = await window.showDirectoryPicker({ id: `texidian-${role}`, mode: 'readwrite' });
  } catch (e) {
    if (e && e.name === 'AbortError') return false;
    throw e;
  }
  await folderRemember(dir, `extra-${role}`);
  Object.assign(extraState[role], { local: dir, localName: dir.name, localReady: true });
  await extraSave(role);
  return true;
}

// From a click: "Allow" the remembered computer folder again (after a browser restart)
export async function allowExtraLocal(role) {
  const s = extraState[role];
  if (!s.local) s.local = await folderRecall(`extra-${role}`);
  if (!s.local) return false;
  s.localReady = await folderPermission(s.local, true);
  extraListeners.forEach((fn) => { try { fn(); } catch (err) { console.error(err); } });
  return s.localReady;
}

export async function disconnectExtraLocal(role) {
  await folderRemember(null, `extra-${role}`);
  Object.assign(extraState[role], { local: null, localName: '', localReady: false });
  await extraSave(role);
}

// ---------- Google Drive folders ----------

export async function setExtraDrive(role, folder) {
  extraState[role].drive = folder ? { id: folder.id, name: folder.name } : null;
  await extraSave(role);
}

// ---------- start: what this browser (and the connected files) remember ----------

let extraStarted = false;
export async function startExtraFolders() {
  if (extraStarted) return;
  extraStarted = true;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(EXTRA_KEY) || '{}') || {}; } catch (_) { saved = {}; }
  for (const r of EXTRA_ROLES) {
    const s = saved[r] || {};
    extraState[r].drive = s.drive && s.drive.id ? s.drive : null;
    extraState[r].localName = s.localName || '';
    if (extraState[r].localName && isFolderSupported()) {
      extraState[r].local = await folderRecall(`extra-${r}`);
      extraState[r].localReady = extraState[r].local ? await folderPermission(extraState[r].local, false) : false;
      if (!extraState[r].local) extraState[r].localName = '';
    }
  }
  // another computer: take the Drive folders written in Library.json / Customization.json
  const adopt = async () => {
    const c = getConnection();
    let changed = false;
    try {
      if (!extraState.documents.drive && c.connected.library) {
        const lib = JSON.parse((await readJsonFile(c.folder, c.links.library)) || '{}') || {};
        const d = lib.documentFolders && lib.documentFolders.drive;
        if (d && d.id) { extraState.documents.drive = { id: d.id, name: d.name || 'Drive folder' }; changed = true; }
      }
      if (!extraState.access.drive && c.connected.customization) {
        const a = getCustomization('accessFolders', null);
        if (a && a.drive && a.drive.id) { extraState.access.drive = { id: a.drive.id, name: a.drive.name || 'Drive folder' }; changed = true; }
      }
    } catch (_) {}
    if (changed) {
      try { localStorage.setItem(EXTRA_KEY, JSON.stringify(extraSummary())); } catch (_) {}
      extraListeners.forEach((fn) => { try { fn(); } catch (err) { console.error(err); } });
    }
  };
  onConnectionChange(() => { adopt(); });
  adopt();
  extraListeners.forEach((fn) => { try { fn(); } catch (err) { console.error(err); } });
}
