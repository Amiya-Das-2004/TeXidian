// read_only.js — an exported HTML opens read-only (owner, 2026-12-24; the old app's F_Share/02_Shared_View.js).
// A file made by "Export as HTML" (html_export.js) carries vaultMeta.shared = { readOnly: true, title }. Then:
//   · notes are always in reading mode (the edit switch is hidden);
//   · nothing can be changed or saved: Connect, Save, New note, Delete, the note cards' ⋯ / ✎ / 🗑, the
//     Library / Bookmarks buttons, "+ Add block" are hidden; no unsaved-work copy is kept;
//   · what works: the note cards (and their groups), opening notes, the side panel outline, [[links]] between the
//     exported notes, the knowledge graph of these notes, citations and their references, light / dark.
// isReadOnlyExport() · startReadOnly()

import { NotesState } from '../Notes_Data/notes_state.js';
import { isStandalonePage } from '../Standalone/build_standalone.js';
import { lockReadingMode } from '../../Notes/Note_Page/reading_mode.js';

const READONLY_CSS = `
  body.tx-readonly .connect-chip, body.tx-readonly .save-btn, body.tx-readonly #notes-delete-btn,
  body.tx-readonly .nav-btn[title="New note"], body.tx-readonly .nav-btn[title="Library"], body.tx-readonly .nav-btn[title="Bookmarks"],
  body.tx-readonly .note-card-actions, body.tx-readonly .note-card-checkbox-wrap, body.tx-readonly .notes-group-export,
  body.tx-readonly .note-dock-btn[data-key="mode"], body.tx-readonly .note-dock-btn[data-key="library"], body.tx-readonly .note-dock-btn[data-key="pdf"],
  body.tx-readonly .note-dock-btn[data-key="macros"], body.tx-readonly .note-dock-btn[data-key="font"], body.tx-readonly .note-dock-btn[data-key="size"],
  body.tx-readonly .note-dock-btn[data-key="numbering"], body.tx-readonly .note-dock-sep, body.tx-readonly .nlogo-edit { display: none !important; }
  .tx-readonly-tag { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--border);
    font: 700 11px var(--font-ui); color: var(--text-secondary); letter-spacing: 0.04em; white-space: nowrap; }
`;

export function isReadOnlyExport() {
  const s = NotesState.vaultMeta && NotesState.vaultMeta.shared;
  return Boolean(isStandalonePage() && s && s.readOnly);
}

export function startReadOnly() {
  if (!isReadOnlyExport()) return;
  const style = document.createElement('style');
  style.id = 'tx-readonly-style';
  style.textContent = READONLY_CSS;
  document.head.appendChild(style);
  document.body.classList.add('tx-readonly');
  lockReadingMode();
  const title = NotesState.vaultMeta.shared.title || '';
  if (title) document.title = `${title} — TeXidian`;
  // a small "Read only" tag where Connect / Save were
  const put = () => {
    const right = document.querySelector('.app-header .header-right');
    if (!right) { setTimeout(put, 200); return; }
    if (right.querySelector('.tx-readonly-tag')) return;
    const tag = document.createElement('span');
    tag.className = 'tx-readonly-tag';
    tag.textContent = 'READ ONLY';
    tag.title = `A read-only copy${title ? ` of “${title}”` : ''}, exported from TeXidian`;
    right.prepend(tag);
  };
  put();
}
