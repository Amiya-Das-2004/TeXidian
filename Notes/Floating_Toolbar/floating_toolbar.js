// floating_toolbar.js — the round dock at the bottom of the note page (like the old app's).
// Buttons, in the old order (dividers between groups):
//   Back · Side panel · Reading/Editing · Macros · Fonts, Text size · Library, Export PDF · Numbering · ? (shortcuts)
// The formatting buttons (B I U S, more formatting) moved to the bar above the block you are editing
// (Notes/Blocks/Block_Frame/block_bar.js; owner, 2026-12-22).
// Working now: Back (to the cards), Side panel, Reading/Editing switch, ? (shortcuts pop-up).
// The others are dimmed and say they come in a later step.
// Shown only while a note is open (note_page.js adds and removes it).
// Phones: when the on-screen keyboard opens, the dock moves up so it stays above the keyboard.

import { openMacrosWindow } from '../Macros/macros_window.js';
import { openPdfExportDialog } from '../../src/Export/PDF/pdf_dialog.js';
import { icon } from '../../src/Common/icons.js';
import { showToast } from '../../src/Common/toast.js';
import { toggleSidePanel, onSidePanelChange, isSidePanelOpen } from '../Side_Panel/side_panel.js';
import { isReadingMode, setReadingMode, onReadingModeChange } from '../Note_Page/reading_mode.js';
import { openShortcutsHelp } from './shortcuts_help.js';
import { openLibraryWindow } from '../../Library/library_window.js';
import { openPopupMenu } from '../../src/Common/popup_menu.js';
import { NOTE_CITATION_STYLES, noteCitationStyle } from '../../Library/cite_render.js';
import { noteReferenceSettings } from '../../Library/references_section.js';
import { NotesState, SaveNotesState } from '../../src/Notes_Data/notes_state.js';
import { openNoteId } from '../Note_Page/note_page.js';
import { redrawOpenNote } from '../Blocks/block_editor.js';

// # Numbering (owner, 2026-12-24): for now the open note's citation style ($\cite{key}$ → [1] or (Einstein, 1935));
// more numbering settings come with the toolbar settings step
let titleTimer = null;
function openNumberingMenu(btn) {
  const note = (NotesState.notes || []).find(n => n.id === openNoteId());
  if (!note) return;
  const now = noteCitationStyle(note);
  const refs = noteReferenceSettings(note);
  const r = btn.getBoundingClientRect();
  const setRefs = (change) => { note.references = { ...(note.references || {}), ...change }; };
  openPopupMenu({
    title: 'Citations in this note', x: r.left, y: r.top - 8,
    items: [...NOTE_CITATION_STYLES.map(([k, label, eg]) => ({ key: k, glyph: k === now ? '●' : '○', label, hint: eg })), 'sep',
      { key: 'refs', glyph: refs.hidden ? '☐' : '☑', label: 'References list at the end' },
      { key: 'links', glyph: refs.links ? '☑' : '☐', label: 'DOI and links in the list' },
      { input: true, key: 'heading', label: 'Title', value: refs.heading, placeholder: 'References',
        onInput: (v) => { // the list's title, typed in place (owner, 2026-12-24)
          setRefs({ heading: v.trim() || 'References' });
          SaveNotesState();
          clearTimeout(titleTimer);
          titleTimer = setTimeout(redrawOpenNote, 250);
        } }],
    onPick: (key) => {
      if (key === 'refs') setRefs({ hidden: !refs.hidden });
      else if (key === 'links') setRefs({ links: !refs.links });
      else note.citationStyle = key;
      SaveNotesState();
      redrawOpenNote();
    },
  });
}

const DOCK_CSS = `
  .note-dock {
    position: fixed; left: 0; right: 0; bottom: 14px; z-index: 66; margin: 0 auto; width: fit-content; /* above the side panel's backdrop */
    /* centred with margins, not translateX(-50%): that can land on half a pixel and blur the icons (owner) */
    display: flex; align-items: center; gap: 6px; padding: 5px;
    max-width: calc(100vw - 16px); overflow-x: auto; scrollbar-width: none;
    border-radius: 999px; border: 1px solid var(--border);
    background: color-mix(in srgb, var(--surface) 94%, transparent);
    backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
    box-shadow: 0 14px 40px rgba(0, 0, 0, 0.35); user-select: none;
  }
  body:not(.note-open) .note-dock { display: none; }
  .note-dock::-webkit-scrollbar { display: none; }
  .note-dock-btn {
    width: 32px; height: 32px; flex-shrink: 0; padding: 0; border-radius: 50%; cursor: pointer;
    display: inline-flex; align-items: center; justify-content: center;
    border: 1px solid var(--border); background: var(--surface); color: var(--text);
    transition: transform 0.2s, color 0.2s, border-color 0.2s, background 0.2s;
  }
  .note-dock-btn:hover { transform: translateY(-1px); }
  .note-dock-btn[data-key="numbering"] { width: auto; padding: 0 9px; border-radius: 999px; font: 800 10.5px var(--font-ui); letter-spacing: 0.08em; }
  .note-dock-btn.is-soon { opacity: 0.4; }
  .note-dock-btn.is-soon:hover { transform: none; }
  .note-dock-btn.sky:hover, .note-dock-btn.sky.is-on { color: #38bdf8; border-color: rgba(56, 189, 248, 0.55); background: rgba(56, 189, 248, 0.1); }
  .note-dock-btn.green:hover, .note-dock-btn.green.is-on { color: #22c55e; border-color: rgba(34, 197, 94, 0.55); background: rgba(34, 197, 94, 0.1); }
  .note-dock-btn.purple:hover { color: #c084fc; border-color: rgba(192, 132, 252, 0.55); background: rgba(192, 132, 252, 0.1); }
  .note-dock-btn.amber:hover { color: #fbbf24; border-color: rgba(251, 191, 36, 0.55); background: rgba(251, 191, 36, 0.1); }
  .note-dock-sep { width: 1px; height: 20px; flex-shrink: 0; background: var(--border); }
  @media (max-width: 520px) { .note-dock .is-soon, .note-dock .sep-soon { display: none; } } /* room on phones: "later" buttons hidden */
  body.note-open .tx-toast { bottom: 72px; } /* messages show above the dock, not on it */

  @media (max-width: 768px) { .note-dock { gap: 4px; padding: 4px; } .note-dock-btn { width: 30px; height: 30px; } .note-dock-sep { height: 18px; } }
  @media (max-width: 520px) { .note-dock { gap: 3px; padding: 3px; bottom: 10px; } .note-dock-btn { width: 28px; height: 28px; } .note-dock-btn svg { width: 14px; height: 14px; } }
`;

// key, icon, colour, title, what it does ('' = comes later); 'sep' = a divider
const DOCK_ITEMS = [
  { key: 'back', iconName: 'arrowLeft', color: 'sky', title: 'Back to the notes', run: () => { location.hash = ''; } },
  'sep',
  { key: 'side', iconName: 'sidebar', color: 'green', title: 'Side panel', run: () => toggleSidePanel() },
  'sep',
  { key: 'mode', iconName: 'eye', color: 'green', title: 'Reading mode', run: () => setReadingMode(!isReadingMode()) },
  'sep',
  { key: 'macros', iconName: 'sigma', color: 'purple', title: 'Macros (maths and TikZ, for all notes)', run: () => openMacrosWindow() },
  'sep-soon',
  { key: 'font', iconName: 'type', color: 'sky', title: 'Font' },
  { key: 'size', iconName: 'textSize', color: 'sky', title: 'Text size' },
  'sep-soon',
  { key: 'library', iconName: 'book', color: 'sky', title: 'Library', run: () => openLibraryWindow() },
  { key: 'pdf', iconName: 'file', color: 'sky', title: 'Export as PDF', run: () => { const id = openNoteId(); if (id) openPdfExportDialog(id); } },
  'sep-soon',
  { key: 'numbering', text: 'CITE', color: 'amber', title: 'Citations in this note', run: btn => openNumberingMenu(btn) }, // owner, 2026-12-24: a CITE capsule, not #
  'sep',
  { key: 'help', iconName: 'help', color: 'sky', title: 'Shortcuts', run: () => openShortcutsHelp() },
];

let dockEl = null;
function dockShowState() {
  const side = dockEl.querySelector('[data-key="side"]');
  side.classList.toggle('is-on', isSidePanelOpen());
  side.setAttribute('aria-pressed', isSidePanelOpen() ? 'true' : 'false');
  // the switch shows where it takes you: an eye in editing mode, a pencil in reading mode
  const mode = dockEl.querySelector('[data-key="mode"]');
  const reading = isReadingMode();
  mode.innerHTML = icon(reading ? 'edit' : 'eye', 16);
  mode.title = reading ? 'Editing mode' : 'Reading mode';
  mode.setAttribute('aria-label', mode.title);
}

// The dock (made once; note_page.js puts it on the page while a note is open)
export function getFloatingToolbar() {
  if (dockEl) return dockEl;
  if (!document.getElementById('note-dock-style')) {
    const style = document.createElement('style');
    style.id = 'note-dock-style';
    style.textContent = DOCK_CSS;
    document.head.appendChild(style);
  }
  dockEl = document.createElement('div');
  dockEl.className = 'note-dock';
  dockEl.setAttribute('role', 'toolbar');
  dockEl.setAttribute('aria-label', 'Note tools');
  dockEl.innerHTML = DOCK_ITEMS.map(it => (typeof it === 'string'
    ? `<span class="note-dock-sep${it === 'sep-soon' ? ' sep-soon' : ''}" aria-hidden="true"></span>`
    : `<button type="button" class="note-dock-btn ${it.color}${it.run ? '' : ' is-soon'}" data-key="${it.key}"
         title="${it.title}${it.run ? '' : ' (comes in a later step)'}" aria-label="${it.title}">${it.text ? it.text : icon(it.iconName, 16)}</button>`)).join('');
  dockEl.addEventListener('mousedown', e => e.preventDefault()); // the dock never takes the cursor out of the text

  dockEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-key]');
    if (!btn) return;
    e.stopPropagation(); // e.g. don't let the side panel's "click outside" close it right away
    const item = DOCK_ITEMS.find(it => typeof it !== 'string' && it.key === btn.dataset.key);
    if (item && item.run) item.run(btn);
    else if (item) showToast(`${item.title}: comes in a later step`);
  });
  // keep it above the on-screen keyboard (the visible part of the page shrinks when it opens)
  const vv = window.visualViewport;
  if (vv) {
    const lift = () => {
      const hidden = Math.max(0, window.innerHeight - (vv.offsetTop + vv.height));
      dockEl.style.bottom = hidden > 40 ? `${hidden + 8}px` : '';
    };
    vv.addEventListener('resize', lift);
    vv.addEventListener('scroll', lift);
  }
  onSidePanelChange(dockShowState);
  onReadingModeChange(dockShowState);
  dockShowState();
  return dockEl;
}
