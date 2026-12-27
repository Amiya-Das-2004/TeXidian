// customization_store.js — the Customization file in memory (step 10b): settings for the app and every
// notes file (owner, 2026-12-22): code highlighters and colours now; later callout styles, fonts,
// toolbar. (Things that belong to one notes file, like heading numbering, stay in Notes.json.)
// - Read from the linked Customization.json when the folder is connected (and again when the link
//   changes), or from the one-file HTML (CustomizationData) when it was saved inside it.
// - A change is written to the linked file right away (no Save needed), like the old app's import does.
//   No file linked yet: the change is kept for this visit and in the one-file HTML's next save, and a
//   message says to connect a Customization file to keep it.
// getCustomization(key, fallback), setCustomization(key, value), getCustomizationData(), onCustomizationChange(fn)

import { getConnection, onConnectionChange, readJsonFile, writeJsonFile } from '../Notes_Data/folder_storage.js';
import { readEmbedded } from '../Standalone/embedded_data.js';
import { showToast } from '../Common/toast.js';

let customData = {};
let customFrom = '';     // the linked file the data came from ('' = none)
let customWarned = false;
const customListeners = new Set();

function customIsObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function customNotify() {
  customListeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
}

// Everything (a copy), e.g. for the one-file HTML's save
export function getCustomizationData() {
  return JSON.parse(JSON.stringify(customData));
}

export function getCustomization(key, fallback = null) {
  return customData[key] !== undefined ? customData[key] : fallback;
}

export function onCustomizationChange(fn) {
  customListeners.add(fn);
  return () => customListeners.delete(fn);
}

// Change one setting and write the file (if linked). Resolves true when written to the file.
export async function setCustomization(key, value) {
  customData = { ...customData, [key]: value };
  customNotify();
  const c = getConnection();
  if (c.folder && c.connected.customization) {
    try {
      // read the file first and change only this setting (others may have written to it, e.g. an import)
      const text = await readJsonFile(c.folder, c.links.customization);
      let onDisk = {};
      try { onDisk = text ? JSON.parse(text) : {}; } catch (_) { onDisk = {}; }
      customData = { ...customData, ...(customIsObj(onDisk) ? onDisk : {}), [key]: value }; // the file wins, then this change
      await writeJsonFile(c.folder, c.links.customization, customData);
      return true;
    } catch (e) {
      showToast(`Could not write ${c.links.customization}: ${e.message || e}`, 'error', 4000);
      return false;
    }
  }
  if (!customWarned && !window.__TEXIDIAN_STANDALONE__) { // (the single-file page keeps it inside the HTML: no message)
    customWarned = true;
    showToast('Kept for now — connect a Customization file (Connect menu) to keep it for good', 'ok', 4500);
  }
  return false;
}

// Put a safety copy back (src/Notes_Data/browser_backup.js; only kept while no Customization file is linked)
export function restoreCustomizationCopy(data) {
  if (!customIsObj(data)) return false;
  customData = { ...customData, ...data };
  customNotify();
  return true;
}

// (Re)read the linked file when the connection changes
async function customLoadLinked() {
  const c = getConnection();
  const name = c.folder && c.connected.customization ? c.links.customization : '';
  if (!name || name === customFrom) return;
  try {
    const text = await readJsonFile(c.folder, name);
    const parsed = text ? JSON.parse(text) : {};
    if (customIsObj(parsed)) {
      customData = { ...customData, ...parsed }; // what was made before connecting is kept too
      customFrom = name;
      customNotify();
    }
  } catch (e) {
    showToast(`${name} could not be read: ${e.message || e}`, 'error', 4000);
  }
}

// Start: what the one-file HTML holds, then whatever file gets linked
export function startCustomization() {
  const embedded = readEmbedded('customization');
  if (customIsObj(embedded)) customData = { ...embedded };
  onConnectionChange(() => { customLoadLinked(); });
  customLoadLinked();
}
