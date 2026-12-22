// note_route.js — opens and closes the note page from the page address.
// A note card (or a dot in the knowledge graph) sets the address to "#Notes?id=<note id>";
// this file then opens that note. Going back (browser back button, or the logo, which
// clears the address) shows the cards again. Reloading the page keeps the note open.
// If the note isn't in the open notes (e.g. another notes file is open), a message says
// so and the cards are shown.

import { getNote, onNotesChange } from '../../src/Notes_Data/notes_state.js';
import { showToast } from '../../src/Common/toast.js';
import { openNotePage, closeNotePage, isNotePageOpen } from './note_page.js';

// The note id in the address, or '' ("#Notes?id=<id>" or, from a [[Note^block]] link, "#Notes?id=<id>&goto=<block>")
function routeNoteId() {
  const m = /^#Notes\?id=([^&]+)/.exec(location.hash);
  if (!m) return '';
  try { return decodeURIComponent(m[1]); } catch (_) { return ''; }
}

// The block to show ("&goto=<block id or number>"), or ''
function routeGoto() {
  const m = /[?&]goto=([^&]+)/.exec(location.hash);
  if (!m) return '';
  try { return decodeURIComponent(m[1]); } catch (_) { return ''; }
}

// Scroll the note page to that block and mark it briefly
function routeShowBlock(note) {
  const ref = routeGoto();
  if (!ref) return;
  setTimeout(() => {
    const blocks = note.blocks || [];
    const block = blocks.find(b => b && b.id === ref) || (/^\d+$/.test(ref) ? blocks[parseInt(ref, 10) - 1] : null);
    const el = block && document.querySelector(`.note-page [data-block-id="${CSS.escape(block.id || '')}"]`);
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    el.style.outline = '2px solid #38bdf8';
    el.style.outlineOffset = '4px';
    el.style.borderRadius = '6px';
    setTimeout(() => { el.style.outline = ''; el.style.outlineOffset = ''; }, 1800);
  }, 120);
}

function routeShow({ quiet = false } = {}) {
  const id = routeNoteId();
  if (!id) { closeNotePage(); return; }
  const note = getNote(id);
  if (note) { openNotePage(note); routeShowBlock(note); return; }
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
