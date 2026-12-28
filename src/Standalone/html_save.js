// html_save.js — Save when no folder (or Google Drive) is connected:
// writes the one-file TeXidian.html with your notes inside.
// - Chrome / Edge: the first Save asks where to put the file; later Saves overwrite
//   that same file (no pile of "TeXidian (1).html" copies). The file is remembered
//   per page address in this browser.
// - Other browsers: each Save downloads a new TeXidian.html.

import { desmosStripKey } from '../../Desmos/desmos_key.js';
import { embedMediaInCopies, notesHaveAccessMedia } from '../../Notes/Blocks/Media/media_files.js';
import { NotesState, markNotesSaved } from '../Notes_Data/notes_state.js';
import { buildStandaloneHtml } from './build_standalone.js';
import { getBookmarksData, markBookmarksSaved } from '../../Bookmark/bookmarks_storage.js';
import { imagesForSave } from '../../Notes/Image_Store/image_store.js';
import { getCustomizationData } from '../Customization/customization_store.js';
import { getLibraryData } from '../../Library/library_store.js';

const HTML_DB_NAME = 'texidian-html-file';
const HTML_DB_STORE = 'handles';
const HTML_DB_KEY = 'html::' + location.href.split('#')[0];

// ---------- remembering the HTML file (IndexedDB) ----------

function htmlDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(HTML_DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(HTML_DB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function htmlRemember(handle) {
  try {
    const db = await htmlDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(HTML_DB_STORE, 'readwrite');
      tx.objectStore(HTML_DB_STORE).put(handle, HTML_DB_KEY);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    console.warn('[save] Could not remember the HTML file:', e);
  }
}

async function htmlRecall() {
  try {
    const db = await htmlDb();
    return await new Promise((resolve) => {
      const req = db.transaction(HTML_DB_STORE).objectStore(HTML_DB_STORE).get(HTML_DB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch (_) {
    return null;
  }
}

async function htmlPermission(handle) {
  if (typeof handle.queryPermission !== 'function') return true;
  const opts = { mode: 'readwrite' };
  if (await handle.queryPermission(opts) === 'granted') return true;
  return (await handle.requestPermission(opts)) === 'granted';
}

// ---------- saving ----------

function htmlDownload(name, text) {
  const blob = new Blob([text], { type: 'text/html' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// This page's own file name when opened from disk, else TeXidian.html
function htmlSuggestedName() {
  if (location.protocol === 'file:') {
    const name = decodeURIComponent(location.pathname.split('/').pop() || '');
    if (/\.html?$/i.test(name)) return name;
  }
  return 'TeXidian.html';
}

// Save the HTML with the notes inside. Must run from a click or Ctrl+S.
// Returns the saved file's name, or '' if the user cancelled.
export async function saveHtmlFile() {
  const savedAt = Date.now();
  // videos kept in the access folder go INSIDE this file (owner, 2026-12-28: the single file holds everything)
  const notesList = notesHaveAccessMedia(NotesState.notes) ? (await embedMediaInCopies(NotesState.notes)).notes : NotesState.notes;
  const html = await buildStandaloneHtml({
    notes: { ...NotesState, notes: notesList, vaultMeta: { ...NotesState.vaultMeta, lastSaved: savedAt }, assets: imagesForSave({ notes: notesList }) },
    bookmarks: getBookmarksData(),
    library: getLibraryData(),
    customization: desmosStripKey(getCustomizationData()), // (your Desmos key stays out of the file: Desmos/desmos_key.js)
  });

  let name = htmlSuggestedName();
  if (typeof window.showSaveFilePicker === 'function') {
    let handle = await htmlRecall();
    if (handle && !(await htmlPermission(handle))) handle = null;
    if (!handle) {
      try {
        handle = await window.showSaveFilePicker({
          id: 'texidian-html',
          suggestedName: name,
          types: [{ description: 'TeXidian (HTML)', accept: { 'text/html': ['.html'] } }],
        });
      } catch (e) {
        if (e && e.name === 'AbortError') return ''; // cancelled
        throw e;
      }
      await htmlRemember(handle);
    }
    const writable = await handle.createWritable();
    await writable.write(html);
    await writable.close();
    name = handle.name;
  } else {
    htmlDownload(name, html);
  }

  markNotesSaved(savedAt); // unsaved count -> 0
  markBookmarksSaved();
  return name;
}
