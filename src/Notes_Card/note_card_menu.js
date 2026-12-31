// note_card_menu.js — the menu on a note card.
// Opens from the card's "⋯" button, by right-click (laptop) or press and hold (phone / tablet).
// Choices, in the owner's order:
//   Export as HTML (src/Export/html_export.js: a read-only file with this note) · Export as PDF (src/Export/PDF/pdf_dialog.js)
//   Copy note                        (the whole note to the clipboard; "+" box → Paste makes it again)
//   Duplicate                        (a copy right after it, "… (copy)")
// Moving to another folder is done with the card's Edit button.

import { openPdfExportDialog } from '../Export/PDF/pdf_dialog.js';
import { exportNotesAsHtml } from '../Export/html_export.js';
import { showToast } from '../Common/toast.js';
import { openPopupMenu, attachCardMenu } from '../Common/popup_menu.js';
import { getNote } from '../Notes_Data/notes_state.js';
import { copyNoteToClipboard, duplicateNote } from './note_copies.js';

const NOTE_MENU_CSS = `
  /* phones: no system popup on a long press */
  .notes-grid .note-card { -webkit-touch-callout: none; }
`;

function noteMenuEnsureStyle() {
  if (document.getElementById('note-menu-style')) return;
  const style = document.createElement('style');
  style.id = 'note-menu-style';
  style.textContent = NOTE_MENU_CSS;
  document.head.appendChild(style);
}

async function noteMenuCopy(note) {
  try {
    await copyNoteToClipboard(note);
    showToast('Note copied. Use Paste in the "+" box to add it.');
  } catch (_) {
    showToast('Could not copy the note', 'error');
  }
}

function noteMenuDuplicate(note) {
  const copy = duplicateNote(note.id);
  if (copy) showToast(`Made "${copy.title}"`);
}

// Show the menu for note at screen point (x, y)
export function openNoteMenu(note, x, y) {
  if (!note) return;
  openPopupMenu({
    title: note.title || 'Untitled Note',
    x, y,
    items: note.kind === 'slides' // a slide deck (owner, 2026-12-31): copy, no duplicate, no PDF; its HTML export comes with Slides step 4
      ? [{ key: 'copy', iconName: 'copy', label: 'Copy slides' }]
      : [
        { key: 'html', iconName: 'code', label: 'Export as HTML', hint: 'read-only file' },
        { key: 'pdf', iconName: 'file', label: 'Export as PDF', hint: 'A4, LaTeX look' },
        'sep',
        { key: 'copy', iconName: 'copy', label: 'Copy note' },
        { key: 'duplicate', iconName: 'layers', label: 'Duplicate' },
      ],
    onPick: (key) => {
      if (key === 'pdf') openPdfExportDialog(note.id);
      if (key === 'html') exportNotesAsHtml([note], note.title || 'Untitled Note');
      if (key === 'copy') noteMenuCopy(note);
      if (key === 'duplicate') noteMenuDuplicate(note);
    },
  });
}

// The card's "⋯" button (the old cards call this name): the menu opens under the button
export function OpenNoteActionsMenu(anchor, note) {
  const r = anchor.getBoundingClientRect();
  openNoteMenu(getNote(note.id) || note, r.left, r.bottom + 6);
}

// Right-click / press and hold on the cards inside container (call once per container)
export function attachNoteCardMenu(container) {
  if (!container || container.dataset.cardMenu) return;
  container.dataset.cardMenu = '1';
  noteMenuEnsureStyle();
  attachCardMenu(container, {
    selector: '.notes-grid .note-card',
    onOpen: (card, x, y) => openNoteMenu(getNote(card.dataset.id), x, y),
  });
}
