// note_page.js — the page of one open note (step 1 of the note editor).
// It covers the cards page (the green navbar and the cards are hidden), under the header.
// From the top: the note's title, its folder (tags show only at the bottom of the note's card: owner), then the note space with the note's
// blocks (/Notes/Blocks/: typed in through block_editor.js; read-only in reading mode).
// The page scrolls on its own, with its scrollbar on the right.
// The header slides away while scrolling down and has a collapse button (header_hide.js).
// Going back to the cards: the logo, or the browser's back button (note_route.js).
// The floating toolbar sits at the bottom (/Notes/Floating_Toolbar/); its side panel button
// opens the side panel on the left (/Notes/Side_Panel/).

import { isDeck } from '../../Slides/slides_data.js';
import { mountDeckEditor, unmountDeckEditor, isDeckEditorOpen } from '../../Slides/deck_editor.js';
import './heading_fold.js'; // ▾ beside a heading folds what is under it (owner, 2026-12-24)
import { onNotesChange, getNote } from '../../src/Notes_Data/notes_state.js';
import { onThemeChange } from '../../src/Theme/theme.js';
import { icon } from '../../src/Common/icons.js';
import { startHeaderHide, stopHeaderHide } from './header_hide.js';
import { setSidePanelNote, closeSidePanel, restoreSidePanel } from '../Side_Panel/side_panel.js';
import { getFloatingToolbar } from '../Floating_Toolbar/floating_toolbar.js';
import { restoreReadingMode, isReadingMode, onReadingModeChange } from './reading_mode.js';
import { mountBlockEditor, unmountBlockEditor, setBlockEditorEditable, isEditorWriting, flushBlockEditor } from '../Blocks/block_editor.js';

const PAGE_CSS = `
  body.note-open .navbar-wrapper, body.note-open #root > main { display: none; }
  body.note-open { overflow: hidden; } /* only the note scrolls */

  .note-page {
    position: fixed; left: 0; right: 0; bottom: 0; top: var(--header-height); z-index: 50;
    overflow-y: auto; overflow-x: hidden;
    background: var(--bg); color: var(--text);
    transition: top 0.25s ease;
    scrollbar-width: thin; scrollbar-color: var(--border) transparent;
  }
  body.header-hidden .note-page, body.header-collapsed .note-page { top: 0; }
  .note-page[hidden] { display: none; }
  .note-page::-webkit-scrollbar { width: 10px; }
  .note-page::-webkit-scrollbar-track { background: transparent; }
  .note-page::-webkit-scrollbar-thumb { background: var(--border); border-radius: 10px; border: 2px solid var(--bg); }
  .note-page::-webkit-scrollbar-thumb:hover { background: var(--accent); }

  .note-page-inner {
    max-width: 860px; margin: 0 auto;
    padding: 36px clamp(16px, 4vw, 48px) 140px;
  }
  /* the note is a sheet of its own shade, so it stands apart from the screen around it (owner, 2026-12-24) */
  .note-page { --note-paper: color-mix(in srgb, var(--surface) 78%, var(--bg)); }
  [data-theme="light"] .note-page { --note-paper: #ffffff; }
  .note-page-inner { background: var(--note-paper); border: 1px solid var(--border); border-radius: 16px; margin: 18px auto 24px;
    box-shadow: 0 6px 24px -14px rgba(0, 0, 0, 0.35); min-height: calc(100% - 42px); box-sizing: border-box; }
  @media (max-width: 600px) { .note-page-inner { margin: 6px 4px 12px; border-radius: 12px; } }
  .note-page-title {
    margin: 0; font-size: clamp(24px, 4vw, 34px); font-weight: 800; line-height: 1.2;
    letter-spacing: -0.02em; overflow-wrap: anywhere;
  }
  .note-page-details { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }
  .note-page-folder {
    display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 700;
    letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-secondary);
  }
  .note-page-tag {
    padding: 2px 8px; border-radius: 6px; font-size: 10.5px; font-weight: 700; text-transform: uppercase;
    color: var(--accent); background: var(--accent-soft); border: 1px solid var(--border);
  }
  .note-page-line { height: 1px; margin: 22px 0 18px; background: var(--border); }
  .note-page-space { min-height: 50vh; }
`;

let pageEl = null;
let pageNoteId = '';

function pageEscape(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function pageBuild() {
  if (pageEl) return;
  if (!document.getElementById('note-page-style')) {
    const style = document.createElement('style');
    style.id = 'note-page-style';
    style.textContent = PAGE_CSS;
    document.head.appendChild(style);
  }
  pageEl = document.createElement('section');
  pageEl.className = 'note-page';
  pageEl.setAttribute('aria-label', 'Note');
  pageEl.hidden = true;
  document.body.appendChild(pageEl);

  // keep the page in step with the note (e.g. renamed in the edit box) — but not while you type
  onNotesChange(() => {
    if (!pageNoteId || pageEl.hidden || isEditorWriting()) return;
    const note = getNote(pageNoteId);
    if (!note) return; // note_route.js goes back to the cards
    if (isDeck(note) && isDeckEditorOpen()) return; // (a deck's editor draws itself: a redraw would lose its place)
    pageFill(note);
    setSidePanelNote(note);
  });
  // reading ↔ editing
  onReadingModeChange((reading) => { if (pageNoteId && !pageEl.hidden) setBlockEditorEditable(!reading); });
  // light ↔ dark: draw again (maths colours like \textcolor{#dc2626|#f87171} follow the theme)
  onThemeChange(() => { if (pageNoteId && !pageEl.hidden) setBlockEditorEditable(!isReadingMode()); });
}

function pageFill(note) {
  if (!note) return;
  if (isDeck(note)) { // a slide deck (Slides/): its own editor fills the page
    pageEl.innerHTML = '<div class="deck-page"></div>';
    mountDeckEditor(pageEl.querySelector('.deck-page'), note);
    return;
  }
  unmountDeckEditor();
  pageEl.innerHTML = `
    <div class="note-page-inner">
      <h1 class="note-page-title">${pageEscape(note.title || 'Untitled Note')}</h1>
      <div class="note-page-details">
        <span class="note-page-folder">${icon('folder', 13)} ${pageEscape(note.folder || 'General')}</span>
      </div>
      <div class="note-page-line"></div>
      <div class="note-page-space"></div>
    </div>`;
  mountBlockEditor(pageEl.querySelector('.note-page-space'), note, { editable: !isReadingMode() });
}

// The id of the note on screen ('' on the cards page)
export function openNoteId() {
  return pageEl && !pageEl.hidden ? pageNoteId : '';
}

export function isNotePageOpen() {
  return Boolean(pageEl && !pageEl.hidden);
}

// Show the page for this note (an object from NotesState)
export function openNotePage(note) {
  pageBuild();
  const another = pageNoteId !== note.id;
  flushBlockEditor();
  pageNoteId = note.id;
  restoreReadingMode();
  pageFill(note);
  pageEl.hidden = false;
  document.body.classList.add('note-open');
  setSidePanelNote(note);
  restoreSidePanel(); // very large screens: open beside the note
  document.body.appendChild(getFloatingToolbar());
  if (another) pageEl.scrollTop = 0;
  startHeaderHide(pageEl);
}

// Back to the cards
export function closeNotePage() {
  if (!pageEl || pageEl.hidden) return;
  unmountBlockEditor(); // saves what was typed
  unmountDeckEditor();
  pageEl.hidden = true;
  pageNoteId = '';
  document.body.classList.remove('note-open');
  closeSidePanel({ remember: false });
  getFloatingToolbar().remove();
  document.body.classList.remove('note-reading'); // the cards page has no reading mode
  stopHeaderHide();
}
