// embedded_data.js — the data kept INSIDE the one-file TeXidian.html.
// The file has four data sections (like the old app's <script id="NotesData">):
//   NotesData, LibraryData, BookmarksData, CustomizationData
// - On start, the notes inside the page are loaded (when it is a saved TeXidian.html).
// - When saving the HTML, the current data is written into these sections.
// - Once a folder is connected, data still inside the HTML can be exported to it
//   (see the Connect menu); after that the folder's files are used instead.

import { loadNotes } from '../Notes_Data/notes_state.js';

// kind → id of its <script type="application/json"> section
export const EMBEDDED_IDS = {
  notes: 'NotesData',
  library: 'LibraryData',
  bookmarks: 'BookmarksData',
  customization: 'CustomizationData',
};

// The section's text as it was in the page when it opened (kept, because loading
// may change the page later). '' if the page has no such section.
const embeddedAtStart = {};
Object.entries(EMBEDDED_IDS).forEach(([kind, id]) => {
  const el = document.getElementById(id);
  embeddedAtStart[kind] = el ? el.textContent.trim() : '';
});

// The section as parsed JSON, or null if missing / empty / broken
export function readEmbedded(kind) {
  const text = embeddedAtStart[kind];
  if (!text) return null;
  try { return JSON.parse(text); } catch (_) { return null; }
}

// Does the HTML hold real data of this kind? (notes / bookmarks: at least one)
export function hasEmbedded(kind) {
  const data = readEmbedded(kind);
  if (!data || typeof data !== 'object') return false;
  if (kind === 'notes') return Array.isArray(data.notes) && data.notes.length > 0;
  if (kind === 'bookmarks') return Array.isArray(data.bookmarks) && data.bookmarks.length > 0;
  return Object.keys(data).length > 0;
}

// Load the notes stored inside the page, if any. Returns true if notes were loaded.
export function loadEmbeddedNotes() {
  if (!hasEmbedded('notes')) return false;
  return loadNotes(readEmbedded('notes'));
}

// A short fingerprint of a section's text (to remember "already exported")
export function embeddedFingerprint(kind) {
  const text = embeddedAtStart[kind] || '';
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return `${text.length}-${h.toString(36)}`;
}

// JSON that is safe inside <script>…</script> (a "</script>" in a note can't end it early)
export function jsonForScript(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
