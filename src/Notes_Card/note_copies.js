// note_copies.js — making copies of a whole note.
// - copyNoteToClipboard(note): puts the whole note on the clipboard as text (JSON):
//   title, folder, tags, properties, dates, settings, every block, and the pictures it uses.
// - pasteNoteFromText(text): makes a new note from that text — also in another notes file.
//   It keeps everything (title, folder, tags, details, content); only the ids are new.
// - duplicateNote(id): a copy right after the original, titled "… (copy)".
// New ids are given to the note and its blocks, and the note's own links between its
// blocks (e.g. columns that list their blocks) are updated to the new ids.

import { jsonFromPaste, notesFromJson } from './note_json_paste.js';
import { blocksFromPastedText } from '../../Notes/Blocks/block_editor.js';
import { NotesState, SaveNotesState } from '../Notes_Data/notes_state.js';
import { normalizeNote, makeNoteId, makeBlockId } from '../Notes_Data/notes_format.js';

const COPY_KIND = 'texidian-note';   // marks clipboard text as a TeXidian note
const COPY_VERSION = 1;

// Pictures are kept once per notes file (NotesState.assets) and used as "asset:<hash>"
function copiesAssetsUsed(note) {
  const text = JSON.stringify(note);
  const used = {};
  const re = /asset:([A-Za-z0-9_-]+)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const hash = m[1];
    if (NotesState.assets && NotesState.assets[hash]) used[hash] = NotesState.assets[hash];
  }
  return used;
}

// A deep copy of the note with a new note id and new block ids (links inside follow)
export function copiesWithNewIds(note) {
  let text = JSON.stringify(note);
  const ids = (note.blocks || []).map(b => b && b.id).filter(Boolean);
  const used = new Set();
  ids.forEach((oldId) => {
    let newId = makeBlockId();
    while (used.has(newId)) newId = makeBlockId();
    used.add(newId);
    const safe = oldId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    text = text.replace(new RegExp(`(?<![A-Za-z0-9_])${safe}(?![A-Za-z0-9_])`, 'g'), newId);
  });
  const copy = JSON.parse(text);
  copy.id = makeNoteId();
  (copy.blocks || []).forEach(b => { if (b) delete b._isEditing; });
  return copy;
}

export function noteToCopyText(note) {
  return JSON.stringify({ kind: COPY_KIND, version: COPY_VERSION, note, assets: copiesAssetsUsed(note) }, null, 2);
}

export async function copyNoteToClipboard(note) {
  await navigator.clipboard.writeText(noteToCopyText(note));
}

// Returns the new note, or throws an Error with a short message
export function pasteNoteFromText(text, { title = '', folder = '' } = {}) {
  const found = jsonFromPaste(text); // JSON (also inside ``` fences, with small mistakes mended: note_json_paste.js)
  if (!found) return pasteNoteFromMarkdown(text, { title, folder }); // plain text / Markdown (e.g. from Obsidian): a new note
  if (found.error) throw new Error(`The JSON can't be read: ${found.error}`);
  const data = found.data;
  if (!(data && data.kind === COPY_KIND)) { // JSON from elsewhere (e.g. another AI): one or more notes, forgivingly read
    const made = notesFromJson(data, { title, folder }).map((n, i) => normalizeNote(n, NotesState.notes.length + i));
    if (!made.length) throw new Error('This JSON has no note in it (it needs a title, blocks or content)');
    NotesState.notes.push(...made);
    SaveNotesState();
    made[0].pastedCount = made.length; // (for the message; not saved: removed below)
    const first = made[0];
    setTimeout(() => { delete first.pastedCount; }, 0);
    return first;
  }
  // our own copy text ("Copy note")
  const src = data.note;
  if (!src || typeof src !== 'object' || Array.isArray(src) || !('title' in src || 'blocks' in src)) {
    throw new Error('The clipboard has no copied note');
  }
  const assets = data && data.kind === COPY_KIND && data.assets && typeof data.assets === 'object' ? data.assets : {};

  const copy = copiesWithNewIds(src);
  if (!NotesState.assets || typeof NotesState.assets !== 'object') NotesState.assets = {};
  Object.entries(assets).forEach(([hash, url]) => {
    if (!NotesState.assets[hash] && typeof url === 'string') NotesState.assets[hash] = url;
  });
  const note = normalizeNote(copy, NotesState.notes.length);
  NotesState.notes.push(note);
  SaveNotesState(); // also adds its folder and tags to the lists
  return note;
}

// Markdown / plain text → a new note (owner, 2026-12-25). Its title: the one typed in the box, else the
// properties' "title:", else a "# Heading" at the very start (taken out of the note), else the first line.
export function pasteNoteFromMarkdown(text, { title = '', folder = '' } = {}) {
  let src = String(text || '').replace(/\r\n?/g, '\n');
  if (!src.trim()) throw new Error('The clipboard is empty');
  let name = String(title || '').trim();
  const props = /^---\n([\s\S]*?)\n---\n/.exec(src);
  if (!name && props) { const t = /^title:\s*["']?(.+?)["']?\s*$/m.exec(props[1]); if (t) name = t[1].trim(); }
  const firstH1 = /^(?:---\n[\s\S]*?\n---\n)?\s*#\s+(.+?)\s*#*\s*$/m.exec(src);
  if (!name && firstH1 && src.replace(/^---\n[\s\S]*?\n---\n/, '').trimStart().startsWith('# ')) {
    name = firstH1[1].trim();
    src = src.replace(/^(---\n[\s\S]*?\n---\n)?(\s*)#\s+.+\n?/, '$1');
  }
  if (!name) name = (src.replace(/^---\n[\s\S]*?\n---\n/, '').split('\n').find(l => l.trim()) || 'Pasted note').replace(/^[#>\-*\s]+/, '').slice(0, 80).trim() || 'Pasted note';
  const blocks = blocksFromPastedText(src);
  const note = normalizeNote({ title: name, folder: String(folder || '').trim() || 'General', blocks }, NotesState.notes.length);
  NotesState.notes.push(note);
  SaveNotesState();
  return note;
}

export function duplicateNote(id) {
  const idx = NotesState.notes.findIndex(n => n.id === id);
  if (idx === -1) return null;
  const src = NotesState.notes[idx];
  const copy = copiesWithNewIds(src);
  copy.title = `${src.title || 'Untitled'} (copy)`;
  delete copy.slug; // a new one is made from the new title
  copy.meta = { ...(copy.meta || {}), created: new Date().toISOString().slice(0, 10) };
  const note = normalizeNote(copy, idx + 1);
  NotesState.notes.splice(idx + 1, 0, note);
  SaveNotesState();
  return note;
}
