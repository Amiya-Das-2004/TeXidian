// texidian_api.js — window.TeXidianAPI (version 6, rebuilt for the new app; owner, 2026-12-23).
// For scripts and assistants that drive TeXidian in a browser tab — e.g. Claude in Chrome with the
// texidian-notes skill. Same names as the old app's API (Notes branch: 03_Notes/G_Automation/) where the
// feature exists; the full list and examples: TeXidian_API/README.md.
// Every call uses the app's own code: block shapes, the picture store, SaveNotesState (unsaved count),
// and a redraw of the open note. Changes are UNSAVED until the user presses Save (Ctrl+S), like any edit.
// Files: the ACCESS folder (images and files for Claude) and the DOCUMENT folder (PDFs), each on this
// computer and / or in Google Drive (src/Notes_Data/extra_folders.js) — the computer one is looked in first.

import { NotesState, SaveNotesState, addNote, GetNotesUnsavedChangesCount } from '../src/Notes_Data/notes_state.js';
import { makeBlockId } from '../src/Notes_Data/notes_format.js';
import { openNotePage, openNoteId } from '../Notes/Note_Page/note_page.js';
import { imagesFromFilesQuiet } from '../Notes/Image_Store/image_input.js';
import { putImage } from '../Notes/Image_Store/image_store.js';
import { calloutTidy, isCallout, calloutCanHold } from '../Notes/Blocks/Callout/callout_members.js';
import { GetCalloutTypes } from '../Notes/Blocks/Callout/callout_types.js';
import { getExtraFolders, extraLocalHandle } from '../src/Notes_Data/extra_folders.js';
import { ListDriveFolderChildren, ReadDriveFileBlob } from '../Gdrive/drive_files.js';
import { GetCachedDriveToken } from '../Gdrive/drive_auth.js';
import { driveListOptions } from '../Gdrive/drive_full_search.js';

export const TEXIDIAN_API_VERSION = 6;
const API_TYPES = ['text', 'heading', 'equation', 'code', 'table', 'image', 'block'];
const API_IMAGE_RE = /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i;

// ---------- notes ----------

function apiNote(noteRef) {
  if (noteRef && typeof noteRef === 'object' && Array.isArray(noteRef.blocks)) return noteRef;
  const ref = String(noteRef == null ? '' : noteRef);
  const notes = NotesState.notes || [];
  const note = notes.find(n => n.id === ref) || notes.find(n => n.title === ref)
    || notes.find(n => String(n.title || '').toLowerCase() === ref.toLowerCase());
  if (!note) throw new Error(`No note "${ref}" (use listNotes()).`);
  if (!Array.isArray(note.blocks)) note.blocks = [];
  return note;
}

// Redraw: the open note again (if it is the one changed, or always with force)
function apiRedraw(note = null) {
  const open = openNoteId();
  if (!open || (note && note.id !== open)) return;
  const shown = (NotesState.notes || []).find(n => n.id === open);
  if (shown) openNotePage(shown);
}

function apiChanged(note, render = true) {
  calloutTidy(note.blocks); // callout text → a text block inside; blocks inside a callout kept after it
  SaveNotesState();
  if (render) apiRedraw(note);
}

// ---------- blocks ----------

// A new block with the app's shape (not inserted). type: see blockTypes()
function apiNewBlock(type, o = {}) {
  const t = type === 'callout' ? 'block' : type;
  if (!API_TYPES.includes(t)) throw new Error(`Unknown block type "${type}". Types: ${API_TYPES.join(', ')} (callout = 'block').`);
  const id = makeBlockId();
  if (t === 'text') return { id, type: 'text', content: String(o.content || '') };
  if (t === 'heading') {
    const lv = /^h?([1-6])$/.exec(String(o.level || 1));
    return { id, type: 'heading', level: `h${lv ? lv[1] : 1}`, title: String(o.title || '') };
  }
  if (t === 'equation') return { id, type: 'equation', tex: String(o.tex || ''), ...(o.numbered ? { allowNumbering: true } : {}), ...(o.tag ? { tag: String(o.tag).replace(/\s+/g, '') } : {}) };
  if (t === 'code') return { id, type: 'code', title: String(o.title || 'Code'), language: String(o.language || 'python'), code: String(o.code || '') };
  if (t === 'table') return { id, type: 'table', content: String(o.content || ''), ...(o.numbered ? { allowNumbering: true } : {}), ...(o.tag ? { tag: String(o.tag).replace(/\s+/g, '') } : {}) };
  if (t === 'image') {
    return { id, type: 'image', url: String(o.url || ''), caption: String(o.caption || ''), width: Math.max(10, Math.min(100, Number(o.width) || 100)),
      hasBorder: Boolean(o.border), ...(o.tag ? { tag: String(o.tag).replace(/\s+/g, '') } : {}), ...(o.numbered === false ? { allowNumbering: false } : {}) };
  }
  // callout: its text (o.content) becomes a text block inside it
  return { id, type: 'block', env: String(o.env || 'Theorem'), title: String(o.title || ''), ...(o.content ? { content: String(o.content) } : {}), ...(o.collapsible ? { collapsible: true } : {}) };
}

// at: 'end' (default) · 'start' · an index · { after: blockId } · { before: blockId }
function apiIndex(note, at) {
  const list = note.blocks;
  if (at === 'start') return 0;
  if (typeof at === 'number') return Math.max(0, Math.min(list.length, at));
  if (at && typeof at === 'object') {
    const id = at.after || at.before;
    const i = list.findIndex(b => b.id === id);
    if (i < 0) throw new Error(`No block "${id}" in "${note.title}".`);
    if (at.before) return i;
    let j = i + 1; // after a callout: after the blocks inside it
    if (isCallout(list[i]) && Array.isArray(list[i].members)) while (j < list.length && list[i].members.includes(list[j].id)) j++;
    return j;
  }
  return list.length;
}

function apiInsert(noteRef, blockOrArray, at = 'end', { render = true } = {}) {
  const note = apiNote(noteRef);
  const blocks = (Array.isArray(blockOrArray) ? blockOrArray : [blockOrArray]).map(b => ({ ...b, id: b.id || makeBlockId() }));
  const index = apiIndex(note, at);
  note.blocks.splice(index, 0, ...blocks);
  apiChanged(note, render);
  return { noteId: note.id, index, ids: blocks.map(b => b.id) };
}

function apiBlock(note, blockId) {
  const b = note.blocks.find(x => x.id === blockId);
  if (!b) throw new Error(`No block "${blockId}" in "${note.title}".`);
  return b;
}

// ---------- files in the access / document folders ----------

async function apiListFolder(role, { images = false } = {}) {
  const out = [];
  const local = extraLocalHandle(role);
  if (local) {
    for await (const [name, h] of local.entries()) {
      if (h.kind !== 'file' || (images && !API_IMAGE_RE.test(name))) continue;
      let size = 0; let lastModified = 0;
      try { const f = await h.getFile(); size = f.size; lastModified = f.lastModified; } catch (_) {}
      out.push({ name, where: 'computer', size, lastModified });
    }
  }
  const drive = getExtraFolders()[role].drive;
  if (drive && GetCachedDriveToken()) {
    const list = await ListDriveFolderChildren(drive.id, driveListOptions());
    list.filter(f => !/folder$/.test(f.mimeType) && (!images || API_IMAGE_RE.test(f.name) || /^image\//.test(f.mimeType)))
      .forEach(f => out.push({ name: f.name, where: 'drive', id: f.id, mimeType: f.mimeType }));
  }
  return out.sort((a, b) => (a.where === b.where ? (b.lastModified || 0) - (a.lastModified || 0) : (a.where === 'computer' ? -1 : 1)));
}

function apiFolderStatus(role) {
  const f = getExtraFolders()[role];
  return {
    computer: f.localName ? { name: f.localName, ready: f.localReady } : null,
    drive: f.drive ? { name: f.drive.name, ready: Boolean(GetCachedDriveToken()) } : null,
    help: 'Connect menu (header) → Connect ' + (role === 'documents' ? 'document' : 'access') + ' folder. A computer folder may need "Allow" after a browser restart; Google Drive needs the user signed in in this tab.',
  };
}

// A file from the folder as a File (computer first, then Drive)
async function apiReadFile(role, fileName) {
  const local = extraLocalHandle(role);
  if (local) {
    try { return await (await local.getFileHandle(fileName)).getFile(); } catch (_) { /* not here */ }
  }
  const drive = getExtraFolders()[role].drive;
  if (drive && GetCachedDriveToken()) {
    const list = await ListDriveFolderChildren(drive.id, driveListOptions());
    const hit = list.find(f => f.name === fileName);
    if (hit) {
      const blob = await ReadDriveFileBlob(hit.id);
      return new File([blob], fileName, { type: blob.type || hit.mimeType || '' });
    }
  }
  const s = apiFolderStatus(role);
  if (!s.computer && !s.drive) throw new Error(`No ${role === 'documents' ? 'document' : 'access'} folder is connected. ${s.help}`);
  throw new Error(`"${fileName}" is not in the ${role === 'documents' ? 'document' : 'access'} folder (or it needs "Allow" / Google sign-in). ${s.help}`);
}

async function apiAddImageRefs(noteRef, refs, { caption = '', width = 100, tag = '', at = 'end', numbered } = {}) {
  if (!refs.length) throw new Error('The picture could not be read.');
  const block = apiNewBlock('image', { url: refs[0], caption, width, tag, numbered });
  const res = apiInsert(noteRef, block, at);
  return { ...res, blockId: block.id, asset: refs[0] };
}

// ---------- the API ----------

export const TeXidianAPI = {
  version: TEXIDIAN_API_VERSION,
  // notes
  listNotes: () => (NotesState.notes || []).map(n => ({ id: n.id, title: n.title, folder: n.folder, blocks: (n.blocks || []).length })),
  getNote: noteRef => apiNote(noteRef),
  addNote: (fields = {}) => { const n = addNote(fields); return { id: n.id, title: n.title }; },
  openNote: (noteRef) => { const n = apiNote(noteRef); location.hash = `#Notes?id=${encodeURIComponent(n.id)}`; return n.id; },
  // blocks
  blockTypes: () => API_TYPES.slice(),
  createNewBlock: (type, options) => apiNewBlock(type, options),
  insertBlock: (noteRef, blockOrArray, at, opts) => apiInsert(noteRef, blockOrArray, at, opts),
  addBlock: (noteRef, type, options, at) => apiInsert(noteRef, apiNewBlock(type, options), at),
  updateBlock: (noteRef, blockId, patch = {}) => {
    const note = apiNote(noteRef);
    const b = apiBlock(note, blockId);
    Object.entries(patch).forEach(([k, v]) => { if (k !== 'id' && k !== 'type') { if (v === null) delete b[k]; else b[k] = v; } });
    apiChanged(note);
    return b;
  },
  removeBlock: (noteRef, blockId) => {
    const note = apiNote(noteRef);
    const i = note.blocks.findIndex(b => b.id === blockId);
    if (i < 0) return false;
    note.blocks.splice(i, 1);
    apiChanged(note);
    return true;
  },
  // callouts: put blocks of the note inside a callout (they move right after it); [] = empty it
  setCalloutBlocks: (noteRef, calloutId, blockIds = []) => {
    const note = apiNote(noteRef);
    const c = apiBlock(note, calloutId);
    if (!isCallout(c)) throw new Error(`Block "${calloutId}" is not a callout.`);
    const chosen = blockIds.map(id => apiBlock(note, id)).filter(b => b !== c && calloutCanHold(b));
    chosen.forEach(b => note.blocks.splice(note.blocks.indexOf(b), 1));
    note.blocks.splice(note.blocks.indexOf(c) + 1, 0, ...chosen);
    c.members = chosen.map(b => b.id);
    apiChanged(note);
    return c.members.slice();
  },
  // the same, keeping what is inside already (new blocks go after them)
  addToCallout: (noteRef, calloutId, blockIds = []) => {
    const note = apiNote(noteRef);
    const c = apiBlock(note, calloutId);
    return TeXidianAPI.setCalloutBlocks(note, calloutId, [...(Array.isArray(c.members) ? c.members : []), ...blockIds.filter(id => !(c.members || []).includes(id))]);
  },
  calloutTypes: () => GetCalloutTypes().map(t => ({ name: t.name, icon: t.icon, numbered: t.numbered, custom: Boolean(t.custom), light: t.light, dark: t.dark })),
  // folders and files
  accessFolderStatus: () => apiFolderStatus('access'),
  documentFolderStatus: () => apiFolderStatus('documents'),
  listAccessFiles: (opts = {}) => apiListFolder('access', opts),
  listInboxImages: () => apiListFolder('access', { images: true }), // old name
  listDocumentFiles: () => apiListFolder('documents'),
  readAccessFile: fileName => apiReadFile('access', fileName),
  readDocumentFile: fileName => apiReadFile('documents', fileName),
  // images
  addImageFromAccess: async (noteRef, fileName, opts = {}) => apiAddImageRefs(noteRef, await imagesFromFilesQuiet([await apiReadFile('access', fileName)]), opts),
  addImageFromInbox: (noteRef, fileName, opts) => TeXidianAPI.addImageFromAccess(noteRef, fileName, opts), // old name
  addImageFromDataUrl: async (noteRef, dataUrl, opts = {}) => {
    const blob = await (await fetch(dataUrl)).blob();
    const refs = /svg/.test(blob.type) ? [putImage(dataUrl)] : await imagesFromFilesQuiet([new File([blob], 'image', { type: blob.type })]);
    return apiAddImageRefs(noteRef, refs, opts);
  },
  addImageFromClipboard: async (noteRef, opts = {}) => {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      const type = item.types.find(t => t.startsWith('image/'));
      if (type) return apiAddImageRefs(noteRef, await imagesFromFilesQuiet([new File([await item.getType(type)], 'clipboard', { type })]), opts);
    }
    throw new Error('No picture on the clipboard.');
  },
  // drawing
  rerender: () => apiRedraw(null),
  unsavedChanges: () => GetNotesUnsavedChangesCount(),
};

// Stable globals (do not rename): the old app's names, used by the texidian-notes skill
window.TeXidianAPI = TeXidianAPI;
window.NotesState = NotesState;
window.SaveNotesState = SaveNotesState;
window.GetNotesUnsavedChangesCount = GetNotesUnsavedChangesCount;
window.initNotesApp = () => apiRedraw(null);
