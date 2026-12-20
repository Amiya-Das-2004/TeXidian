// export_embedded.js — move data that is inside this HTML into the connected folder.
// Shown in the Connect menu once a folder is connected and the HTML still holds data
// (notes, library, bookmarks or customization).
// - If the folder has no file for it yet: it is written to the linked name
//   (e.g. Notes.json) and linked.
// - If the folder already has that file: it is written to a NEW file
//   (e.g. Notes-from-HTML.json) and that file is linked. Nothing is overwritten.
// - Each export is remembered in this browser, so the choice doesn't come back.

import { readEmbedded, hasEmbedded, embeddedFingerprint } from './embedded_data.js';
import { getConnection, listJsonFiles, writeJsonFile, linkFile } from '../Notes_Data/folder_storage.js';

const EXPORT_KEY = 'texidian_exported::';

const EXPORT_DEFAULT_NAMES = {
  notes: 'Notes.json',
  library: 'Library.json',
  bookmarks: 'Bookmarks.json',
  customization: 'Customization.json',
};

function exportDoneKey(kind) {
  return EXPORT_KEY + kind + '::' + embeddedFingerprint(kind);
}

// Kinds that still have data inside this HTML that wasn't exported yet
export function kindsToExport() {
  return Object.keys(EXPORT_DEFAULT_NAMES).filter((kind) => {
    if (!hasEmbedded(kind)) return false;
    try { return !localStorage.getItem(exportDoneKey(kind)); } catch (_) { return true; }
  });
}

// "Notes-from-HTML.json", or "Notes-from-HTML-2.json" if that is taken too
function exportFreeName(base, taken) {
  const stem = base.replace(/\.json$/i, '');
  let name = `${stem}-from-HTML.json`;
  for (let n = 2; taken.includes(name); n++) name = `${stem}-from-HTML-${n}.json`;
  return name;
}

// Export one kind into the connected folder. Returns the file name written, or '' if cancelled.
export async function exportEmbedded(kind) {
  const c = getConnection();
  if (!c.folder) throw new Error('No folder is connected.');
  const data = readEmbedded(kind);
  if (!data) throw new Error('This HTML has no such data.');

  const taken = await listJsonFiles(c.folder);
  const wanted = c.links[kind] || EXPORT_DEFAULT_NAMES[kind];
  const target = taken.includes(wanted) ? exportFreeName(wanted, taken) : wanted;

  await writeJsonFile(c.folder, target, data);
  if (!(await linkFile(kind, target))) return ''; // user kept their unsaved changes
  try { localStorage.setItem(exportDoneKey(kind), String(Date.now())); } catch (_) {}
  return target;
}
