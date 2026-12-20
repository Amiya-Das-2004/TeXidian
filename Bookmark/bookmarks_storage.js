// bookmarks_storage.js — where the bookmarks are saved (TeXidian addition).
// - Nothing connected: they are inside TeXidian.html (BookmarksData section, read by 00_State.js
//   when the page opens; written by Save → html_save.js).
// - Folder connected: the linked Bookmarks file (Connect menu). When a bookmarks file is
//   linked, it is loaded; Save writes the bookmarks there if they changed. If none is linked
//   yet and there are changes, Save links "Bookmarks.json".
// - linkBookmarksFile(name) (Connect menu → Bookmarks): an existing file is loaded; a new name
//   starts an empty bookmarks file, written to the folder right away.
// - The old app's combined file (notes + bookmarks in one .json): its "Bookmarks" part is read
//   and saved into a separate Bookmarks.json (the old file is never written).

import { BookmarkState, ApplyBookmarksData, CaptureBookmarkBaseline, GetBookmarksUnsavedChangesCount } from './00_State.js';
import { getConnection, onConnectionChange, listJsonFiles, readJsonFile, writeJsonFile, linkFile, isOldCombinedFile, freeFileName } from '../src/Notes_Data/folder_storage.js';

let storageLoadedKey = ''; // folder + file last loaded, so it isn't loaded twice

// The bookmarks as they are written to a file
export function getBookmarksData() {
  return { bookmarks: BookmarkState.bookmarks, sectionOrder: BookmarkState.sectionOrder, _lastSaved: Date.now() };
}

export function markBookmarksSaved() {
  CaptureBookmarkBaseline(BookmarkState);
}

function bookmarksOkToReplace(name) {
  const unsaved = GetBookmarksUnsavedChangesCount();
  return unsaved === 0 || window.confirm(`Open ${name}? Your ${unsaved} unsaved bookmark change(s) here will be replaced.`);
}

// Load bookmarks file `name` (it exists). Returns the name to link: the same, or for an old
// combined file a separate bookmarks file that now holds its bookmarks.
async function bookmarksOpen(dir, name) {
  const parsed = JSON.parse(await readJsonFile(dir, name));
  if (!isOldCombinedFile(parsed)) {
    ApplyBookmarksData(parsed);
    return name;
  }
  ApplyBookmarksData(parsed.Bookmarks || {});
  const separate = freeFileName(await listJsonFiles(dir), 'Bookmarks.json', name);
  await writeJsonFile(dir, separate, getBookmarksData());
  markBookmarksSaved();
  return separate;
}

// Link (and load, or create) a bookmarks file in the connected folder. Returns false if cancelled.
export async function linkBookmarksFile(name) {
  const c = getConnection();
  if (!c.folder) throw new Error('No folder is connected.');
  let fileName = /\.json$/i.test(name) ? name : `${name}.json`;
  if (!bookmarksOkToReplace(fileName)) return false;
  if ((await listJsonFiles(c.folder)).includes(fileName)) {
    fileName = await bookmarksOpen(c.folder, fileName);
  } else {
    ApplyBookmarksData({});                                   // a new, empty bookmarks file…
    await writeJsonFile(c.folder, fileName, getBookmarksData()); // …made in the folder right away
    markBookmarksSaved();
  }
  storageLoadedKey = c.folderName + '::' + fileName; // already loaded: don't load it again
  await linkFile('bookmarks', fileName);
  return true;
}

// Load the linked bookmarks file when a folder is connected
async function bookmarksLoadLinked() {
  const c = getConnection();
  const name = c.links.bookmarks;
  if (!c.folder || !name) return;
  const key = c.folderName + '::' + name;
  if (key === storageLoadedKey) return;
  storageLoadedKey = key;
  try {
    if (!(await listJsonFiles(c.folder)).includes(name)) return; // not there: written on the next Save
    if (!bookmarksOkToReplace(name)) return;
    const linked = await bookmarksOpen(c.folder, name);
    if (linked !== name) {
      storageLoadedKey = c.folderName + '::' + linked;
      await linkFile('bookmarks', linked);
    }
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
