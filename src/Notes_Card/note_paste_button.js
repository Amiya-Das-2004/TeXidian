// note_paste_button.js — the "Paste" button in the "+" new-note box.
// After "Copy note" (card menu), clicking Paste makes that note here, with everything it
// had: title, folder, tags, details and content. Works in another notes file too.
// Any other text (e.g. a Markdown note copied from Obsidian) becomes a new note: its blocks made as when pasted
// into a note, its title from the box's Title (if typed), the "# Heading" at its start or its first line, its
// group from the box's Groups (owner, 2026-12-25).
// - The browser may ask once to allow reading the clipboard.
// - If it can't read the clipboard, a small box opens: press Ctrl+V (or long-press → Paste) in it.
// Shown only when adding a note (hidden in the edit box).

import { icon } from '../Common/icons.js';
import { showToast } from '../Common/toast.js';
import { openDialog } from '../Common/dialog.js';
import { pasteNoteFromText } from './note_copies.js';
import { CloseNoteModal } from './06_Add_Edit_Button.js';

const PASTE_CSS = `
  .note-paste-btn {
    display: inline-flex; align-items: center; gap: 6px; margin-left: auto; margin-right: 10px;
    height: 28px; padding: 0 10px; border-radius: 7px; cursor: pointer;
    border: 1px solid var(--border); background: var(--card); color: var(--text);
    font: inherit; font-size: 12px; font-weight: 600;
  }
  .note-paste-btn:hover { border-color: var(--accent); color: var(--accent); }
  #notes-add-edit-modal[data-mode="edit"] .note-paste-btn { display: none; }
  .note-paste-area {
    width: 100%; min-height: 90px; box-sizing: border-box; padding: 8px 10px; resize: vertical;
    border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--text);
    font-family: var(--font-code); font-size: 12px;
  }
`;

function pasteMake(text) {
  try {
    const val = (id) => { const el = document.getElementById(id); return el && el.isConnected && el.offsetParent ? el.value : (pasteBox[id] || ''); };
    const note = pasteNoteFromText(text, { title: val('notes-modal-title-input'), folder: val('notes-modal-folder-input') });
    CloseNoteModal();
    showToast(note.pastedCount > 1 ? `Pasted ${note.pastedCount} notes` : `Pasted "${note.title}"`);
    return true;
  } catch (err) {
    showToast(err.message || 'Could not paste the note', 'error');
    return false;
  }
}

// When the clipboard can't be read directly: paste into a small box instead
function pasteAskForText() {
  let area = null; // the box closes before a button's onClick runs, so keep the textarea here
  openDialog({
    title: 'Paste a note',
    body: `<p>Press Ctrl+V (on a phone: press and hold, then Paste) in the box below — a note copied with "Copy note", or Markdown text.</p>
           <textarea class="note-paste-area" aria-label="Copied note"></textarea>`,
    buttons: [
      { label: 'Cancel' },
      { label: 'Paste note', primary: true, onClick: () => { if (area) pasteMake(area.value); } },
    ],
    onOpen: (box, close) => {
      area = box.querySelector('.note-paste-area');
      area.focus();
      area.addEventListener('paste', (e) => {
        const text = e.clipboardData && e.clipboardData.getData('text');
        if (!text) return;
        e.preventDefault();
        if (pasteMake(text)) close();
      });
    },
  });
}

const pasteBox = {}; // the "+" box's Title / Groups when Paste was clicked (the box may close before the paste)

async function pasteClick() {
  ['notes-modal-title-input', 'notes-modal-folder-input'].forEach((id) => { const el = document.getElementById(id); pasteBox[id] = el ? el.value : ''; });
  let text = null;
  try {
    text = await navigator.clipboard.readText();
  } catch (_) {
    text = null;
  }
  if (text === null) { CloseNoteModal(); pasteAskForText(); return; } // the "+" box would cover the paste box
  pasteMake(text);
}

// Adds the button to the new-note box (call once, after the box is on the page)
export function addNotePasteButton() {
  const header = document.querySelector('#notes-add-edit-modal .notes-modal-header');
  if (!header || header.querySelector('.note-paste-btn')) return;
  if (!document.getElementById('note-paste-style')) {
    const style = document.createElement('style');
    style.id = 'note-paste-style';
    style.textContent = PASTE_CSS;
    document.head.appendChild(style);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'note-paste-btn';
  btn.title = 'Paste a note copied with "Copy note", or Markdown text (e.g. from Obsidian) as a new note';
  btn.innerHTML = `${icon('clipboard', 14)}<span>Paste</span>`;
  btn.addEventListener('click', pasteClick);
  header.insertBefore(btn, header.querySelector('.notes-modal-close-btn'));
}
