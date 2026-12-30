// notes_state.js — the notes that are open right now (in memory).
// Based on the old app's 00_State.js.
//
// - NotesState holds the open notes file. It keeps the old global name
//   window.NotesState, because the texidian-notes Claude skill uses it.
// - Helpers to add, change and delete notes.
// - Counts unsaved changes (for the Save button later): each changed, added or
//   removed block counts 1, and each note whose title/folder/tags/settings changed counts 1.
//   A new order of the notes (cards dragged) counts 1; a new folder order counts 1.
// - Other files can listen for changes with onNotesChange(fn).

import { newNotesFile, newNote, normalizeNotesFile, normalizeNote, makeBlockId } from './notes_format.js';

export const NotesState = newNotesFile();
window.NotesState = NotesState;

const stateListeners = new Set();
let stateBaselineBlocks = new Map(); // blockId -> { noteId, fp }
let stateBaselineNotes = new Map();  // noteId  -> fingerprint of everything except blocks
let stateBaselineOrder = [];         // note ids in their saved order
let stateBaselineFolders = [];       // folder names in their saved order

// ---------- change listeners ----------

// fn(reason) runs after every change. reason: 'load' | 'change' | 'saved'
export function onNotesChange(fn) {
  stateListeners.add(fn);
  return () => stateListeners.delete(fn);
}

function stateNotify(reason) {
  stateListeners.forEach((fn) => {
    try { fn(reason); } catch (e) { console.error('[notes] listener failed:', e); }
  });
}

// ---------- fingerprints (to see what changed) ----------

function stateBlockFp(block) {
  const copy = { ...block };
  delete copy._isEditing; // screen-only flags, not real changes
  delete copy._temp;
  // a TikZ / Mermaid picture drawn from the block's own code is not an edit (owner, 2026-12-26: opening a notes file
  // showed unsaved changes): the code counts; the picture is kept with the next Save
  if (copy.type === 'tikz' || copy.type === 'mermaid') { delete copy.svg; delete copy.svgKey; }
  try { return JSON.stringify(copy); } catch (_) { return String(block.id); }
}

function stateNoteFp(note) {
  const copy = { ...note, blocks: (note.blocks || []).map(b => b && b.id) }; // block order counts, content is checked per block
  try { return JSON.stringify(copy); } catch (_) { return String(note.id); }
}

// Remember the current notes as "saved" (unsaved count becomes 0)
function stateCaptureBaseline() {
  stateBaselineBlocks = new Map();
  stateBaselineNotes = new Map();
  stateBaselineOrder = NotesState.notes.map(n => n.id);
  stateBaselineFolders = [...(NotesState.folders || [])];
  NotesState.notes.forEach((note) => {
    stateBaselineNotes.set(note.id, stateNoteFp(note));
    note.blocks.forEach((b) => {
      if (b && b.id) stateBaselineBlocks.set(b.id, { noteId: note.id, fp: stateBlockFp(b) });
    });
  });
}

// ---------- loading ----------

// Steps run on every opened notes file before it counts as "saved" (so they never count as changes),
// e.g. Notes/Image_Store/image_store.js moves old pictures into the picture store.
const stateLoadSteps = [];
export function addNotesLoadStep(fn) {
  stateLoadSteps.push(fn);
}

// Two blocks with the SAME id (owner, 2026-12-30: a note brought in with "Connect old files" kept the ids of a note
// already there → the Save button showed "1" forever, since unsaved changes are counted per block id). Every repeat
// after the first gets a new id; in its own note, the callout / Columns lists and fold lines that named the old id
// follow it. Run before the "saved" copy is taken, so it is not a change; the next Save writes the new ids.
export function fixRepeatedBlockIds(state = NotesState) {
  const seen = new Set();
  let fixed = 0;
  (state.notes || []).forEach((note) => {
    const remap = new Map();
    const mine = new Set();
    (note.blocks || []).forEach((b) => {
      if (!b || !b.id) return;
      if (seen.has(b.id) && !mine.has(b.id)) { // first met in ANOTHER note: this note's copy gets a new id
        let id = makeBlockId();
        while (seen.has(id)) id = makeBlockId();
        remap.set(b.id, id);
        b.id = id;
        fixed++;
      } else if (mine.has(b.id)) { // twice in this note: the second one gets a new id (lists keep the first)
        let id = makeBlockId();
        while (seen.has(id)) id = makeBlockId();
        b.id = id;
        fixed++;
      }
      seen.add(b.id);
      mine.add(b.id);
    });
    if (!remap.size) return;
    const re = id => (remap.has(id) ? remap.get(id) : id);
    (note.blocks || []).forEach((b) => {
      if (!b) return;
      if (Array.isArray(b.members)) b.members = b.members.map(re);
      if (Array.isArray(b.rows)) b.rows = b.rows.map(row => (Array.isArray(row) ? row.map(re) : row));
      if (b.foldAt) b.foldAt = re(b.foldAt);
    });
  });
  return fixed;
}

// Replace everything with a notes file (parsed JSON, old or new). Returns false if it isn't one.
export function loadNotes(parsed) {
  const file = parsed ? normalizeNotesFile(parsed) : newNotesFile();
  if (!file) return false;
  Object.keys(NotesState).forEach(k => delete NotesState[k]);
  Object.assign(NotesState, file);
  const repeats = fixRepeatedBlockIds(NotesState);
  if (repeats) console.info(`[notes] ${repeats} block(s) shared an id with another block: given new ids`);
  stateLoadSteps.forEach((fn) => {
    try { fn(NotesState); } catch (e) { console.error('[notes] load step failed:', e); }
  });
  stateCaptureBaseline();
  stateNotify('load');
  return true;
}

// Put a safety copy back (browser_backup.js): its notes replace the open ones, but the opened file stays the
// "saved" version — so the copy counts as unsaved changes until Save writes it.
export function restoreNotesCopy(data) {
  const file = normalizeNotesFile(data);
  if (!file) return false;
  Object.keys(NotesState).forEach(k => delete NotesState[k]);
  Object.assign(NotesState, file);
  stateNotify('change');
  return true;
}

// ---------- reading ----------

export function getNote(id) {
  return NotesState.notes.find(n => n.id === id) || null;
}

// ---------- changing ----------

// Call after ANY change to NotesState (also used by outside scripts, like the old app).
export function SaveNotesState() {
  // keep the folder/tag lists in step with the notes (order kept, new ones added at the end)
  const folders = NotesState.notes.map(n => n.folder).filter(Boolean);
  const tags = NotesState.notes.flatMap(n => n.tags || []).filter(Boolean);
  NotesState.folders = [...NotesState.folders, ...folders.filter((f, i) => !NotesState.folders.includes(f) && folders.indexOf(f) === i)];
  NotesState.tags = [...NotesState.tags, ...tags.filter((t, i) => !NotesState.tags.includes(t) && tags.indexOf(t) === i)];
  stateNotify('change');
}
window.SaveNotesState = SaveNotesState;

export function addNote(fields = {}) {
  const note = newNote(fields);
  NotesState.notes.push(note);
  SaveNotesState();
  return note;
}

// changes: an object of fields to set, e.g. { title: 'New title' }
export function updateNote(id, changes) {
  const idx = NotesState.notes.findIndex(n => n.id === id);
  if (idx === -1) return null;
  NotesState.notes[idx] = normalizeNote({ ...NotesState.notes[idx], ...changes }, idx);
  SaveNotesState();
  return NotesState.notes[idx];
}

export function deleteNote(id) {
  const before = NotesState.notes.length;
  NotesState.notes = NotesState.notes.filter(n => n.id !== id);
  if (NotesState.notes.length === before) return false;
  SaveNotesState();
  return true;
}

// ---------- unsaved changes ----------

export function GetNotesUnsavedChangesCount() {
  let count = 0;
  const seenBlocks = new Set();

  NotesState.notes.forEach((note) => {
    const oldFp = stateBaselineNotes.get(note.id);
    if (oldFp === undefined || oldFp !== stateNoteFp(note)) count++; // new note, or its details changed
    note.blocks.forEach((b) => {
      if (!b || !b.id) return;
      seenBlocks.add(b.id);
      const old = stateBaselineBlocks.get(b.id);
      if (!old || old.fp !== stateBlockFp(b)) count++; // new or changed block
    });
  });

  stateBaselineBlocks.forEach((_, id) => { if (!seenBlocks.has(id)) count++; });                     // removed blocks
  stateBaselineNotes.forEach((_, id) => { if (!NotesState.notes.some(n => n.id === id)) count++; }); // removed notes

  // notes put in a new order (only notes that are in both the saved and the current list)
  const nowIds = NotesState.notes.map(n => n.id);
  const nowKept = nowIds.filter(id => stateBaselineNotes.has(id)).join('|');
  const savedKept = stateBaselineOrder.filter(id => nowIds.includes(id)).join('|');
  if (nowKept !== savedKept) count++;

  // folders put in a new order (folders in both lists)
  const nowFolders = NotesState.folders || [];
  const nowF = nowFolders.filter(f => stateBaselineFolders.includes(f)).join('\u0000');
  const savedF = stateBaselineFolders.filter(f => nowFolders.includes(f)).join('\u0000');
  if (nowF !== savedF) count++;
  return count;
}
window.GetNotesUnsavedChangesCount = GetNotesUnsavedChangesCount;

// Call after the notes were written to their file
export function markNotesSaved(savedAt = Date.now()) {
  NotesState.vaultMeta = { ...NotesState.vaultMeta, lastSaved: savedAt };
  stateCaptureBaseline();
  stateNotify('saved');
}

// Ask before closing the tab if there are unsaved changes
window.addEventListener('beforeunload', (e) => {
  if (GetNotesUnsavedChangesCount() > 0) {
    e.preventDefault();
    e.returnValue = '';
  }
});
