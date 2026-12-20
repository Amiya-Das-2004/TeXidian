// bookmarks_storage.js — where the bookmarks are saved (TeXidian addition).
// - Nothing connected: they are inside TeXidian.html (BookmarksData section, read by 00_State.js
//   when the page opens; written by Save → html_save.js).
// - Folder connected: the linked Bookmarks file (Connect menu). When a bookmarks file is
//   linked, it is loaded; Save writes the bookmarks there if they changed. If none is linked
//   yet and there are changes, Save links "Bookmarks.json".

import { BookmarkState, ApplyBookmarksData, CaptureBookmarkBaseline, GetBookmarksUnsavedChangesCount } from './00_State.js';
import { getConnection, onConnectionChange, listJsonFiles, readJsonFile, writeJsonFile, linkFile } from '../src/Notes_Data/folder_storage.js';

let storageLoadedKey = ''; // folder + file last loaded, so it isn't loaded twice

// The bookmarks as they are written to a file
export function getBookmarksData() {
  return { bookmarks: BookmarkState.bookmarks, sectionOrder: BookmarkState.sectionOrder, _lastSaved: Date.now() };
}

export function markBookmarksSaved() {
  CaptureBookmarkBaseline(BookmarkState);
}

// Load the linked bookmarks file when a folder is connected or another file is linked
async function bookmarksLoadLinked() {
  const c = getConnection();
  const name = c.links.bookmarks;
  if (!c.folder || !name) return;
  const key = c.folderName + '::' + name;
  if (key === storageLoadedKey) return;
  storageLoadedKey = key;
  try {
    if (!(await listJsonFiles(c.folder)).includes(name)) return; // new file: written on the next Save
    const unsaved = GetBookmarksUnsavedChangesCount();
    if (unsaved > 0 && !window.confirm(`Open ${name}? Your ${unsaved} unsaved bookmark change(s) here will be replaced.`)) return;
    ApplyBookmarksData(JSON.parse(await readJsonFile(c.folder, name)));
  } catch (e) {
    console.error('[bookmarks] Could not load', name, e);
  }
}
onConnectionChange(() => { bookmarksLoadLinked(); });

// Save the bookmarks into the connected folder, if they changed. Returns the file name or ''.
export async function saveBookmarksToConnectedFolder() {
  const c = getConnection();
  if (!c.folder || GetBookmarksUnsavedChangesCount() === 0) return '';
  let name = c.links.bookmarks;
  if (!name) {
    name = 'Bookmarks.json';
    storageLoadedKey = c.folderName + '::' + name; // don't reload what we are about to write
    await linkFile('bookmarks', name);
  }
  await writeJsonFile(c.folder, name, getBookmarksData());
  markBookmarksSaved();
  return name;
}

// Ask before closing the tab if bookmarks have unsaved changes (notes do the same)
window.addEventListener('beforeunload', (e) => {
  if (GetBookmarksUnsavedChangesCount() > 0) {
    e.preventDefault();
    e.returnValue = '';
  }
});
