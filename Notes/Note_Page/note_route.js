// note_route.js — opens and closes the note page from the page address.
// A note card (or a dot in the knowledge graph) sets the address to "#Notes?id=<note id>";
// this file then opens that note. Going back (browser back button, or the logo, which
// clears the address) shows the cards again. Reloading the page keeps the note open.
// If the note isn't in the open notes (e.g. another notes file is open), a message says
// so and the cards are shown.

import { getNote, onNotesChange } from '../../src/Notes_Data/notes_state.js';
import { showToast } from '../../src/Common/toast.js';
import { openNotePage, closeNotePage, isNotePageOpen } from './note_page.js';

// The note id in the address, or ''
function routeNoteId() {
  const m = /^#Notes\?id=(.+)$/.exec(location.hash);
  if (!m) return '';
  try { return decodeURIComponent(m[1]); } catch (_) { return ''; }
}

function routeShow({ quiet = false } = {}) {
  const id = routeNoteId();
  if (!id) { closeNotePage(); return; }
  const note = getNote(id);
  if (note) { openNotePage(note); return; }
  closeNotePage();
  if (!quiet) showToast('That note is not in the open notes file', 'error');
  history.replaceState(null, '', location.pathname + location.search); // back to the cards
}

window.addEventListener('hashchange', () => routeShow());

// When notes are loaded (or a note is deleted), check the address again
onNotesChange((reason) => {
  const id = routeNoteId();
  if (!id) return;
  if (reason === 'load' && !isNotePageOpen()) routeShow({ quiet: true });
  else if (isNotePageOpen() && !getNote(id)) routeShow();
});

// At start: a reload with a note's address opens that note
setTimeout(() => routeShow({ quiet: true }), 0);
