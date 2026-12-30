// texidian_api.js — window.TeXidianAPI (version 9, 2026-12-30; version 6 rebuilt it for the new app, 2026-12-23).
// Version 9 adds the Desmos and Video / GIF (media) blocks, addMediaFromAccess(), and the callout fold line
// (setCalloutFold, foldFrom).
// Version 8 adds suggest(): the suggestions the app shows while typing (notes, papers, a note's tags, web links).
// Version 7 adds: TikZ / SVG / 3D / Mermaid / Columns blocks, Markdown and JSON → blocks or notes (as the app's
// paste does), the BibTeX library and citations, macros, moving blocks and HTML export.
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
import { columnsTidy, isColumns, columnsCanHold } from '../Notes/Blocks/Columns/columns_members.js';
import { blocksFromPastedText } from '../Notes/Blocks/block_editor.js';
import { pasteNoteFromText } from '../src/Notes_Card/note_copies.js';
import { getLibraryEntries, readBibtexForLibrary, addParsedToLibrary, getPaperGroups, citeLabel } from '../Library/library_store.js';
import { NOTE_CITATION_STYLES } from '../Library/cite_render.js';
import { exportNotesAsHtml } from '../src/Export/html_export.js';
import { suggestionList } from '../Notes/Writing_Engine/suggest.js';
import { MEDIA_INSIDE_MAX, mediaReadDataUrl, mediaTypeOf } from '../Notes/Blocks/Media/media_files.js';
import { DESMOS_TOOLS } from '../Desmos/desmos_block.js';

export const TEXIDIAN_API_VERSION = 9;
const API_TYPES = ['text', 'heading', 'equation', 'code', 'table', 'image', 'block', 'tikz', 'svg', 'three', 'mermaid', 'desmos', 'media', 'columns'];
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
  columnsTidy(note.blocks); // a Columns block's blocks kept right after it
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
  const fig = { caption: String(o.caption || ''), ...(o.numbered === false ? { allowNumbering: false } : { allowNumbering: true }), ...(o.tag ? { tag: String(o.tag).replace(/\s+/g, '') } : {}) };
  if (t === 'tikz') return { id, type: 'tikz', code: String(o.code || ''), ...fig }; // drawn by the app (needs the website)
  if (t === 'svg') return { id, type: 'svg', code: String(o.code || ''), ...fig, ...(o.width ? { width: Math.max(10, Math.min(100, Number(o.width))) } : {}) };
  if (t === 'mermaid') return { id, type: 'mermaid', code: String(o.code || ''), ...fig, ...(o.width ? { width: Math.max(10, Math.min(100, Number(o.width))) } : {}) };
  if (t === 'three') return { id, type: 'three', code: String(o.code || ''), height: Number(o.height) || 400, width: Math.max(10, Math.min(100, Number(o.width) || 100)), ...fig };
  if (t === 'desmos') { // a Desmos graph: drawn by Desmos with the user's own key (equations as LaTeX, drawn when it opens)
    const tool = DESMOS_TOOLS[o.tool] ? String(o.tool) : 'graphing';
    const link = String(o.link || '').trim();
    return { id, type: 'desmos', state: null, height: Math.max(200, Math.min(900, Number(o.height) || 400)), width: 100, ...fig,
      ...(tool !== 'graphing' ? { tool } : {}), ...(Array.isArray(o.expressions) && o.expressions.length ? { expressions: o.expressions.map(String) } : {}),
      ...(o.showList ? { showList: true } : {}), ...(link ? { link } : {}), ...(DESMOS_TOOLS[tool][3] ? {} : { allowNumbering: false }) };
  }
  if (t === 'media') { // a video / GIF: o.src = a "data:video/…" text (kept inside the notes file) or a web address
    const src = String(o.src || o.url || '');
    return { id, type: 'media', ...(src ? { src: src.startsWith('data:') ? putImage(src) : src } : {}), name: String(o.name || ''), mime: String(o.mime || (src.startsWith('data:') ? src.slice(5, src.indexOf(';')) : '')),
      ...fig, width: Math.max(20, Math.min(100, Number(o.width) || 100)), ...(o.loop ? { loop: true } : {}), ...(o.muted ? { muted: true } : {}) };
  }
  if (t === 'columns') return { id, type: 'columns', members: [], rows: [], rowRatios: [] }; // fill with setColumnsBlocks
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
  // The fold line of a collapsible callout: folded, its blocks ABOVE blockId stay visible (a question), blockId and the
  // ones after it hide (the answer). blockId = null takes the line away. Makes the callout collapsible.
  setCalloutFold: (noteRef, calloutId, blockId = null, { collapsed } = {}) => {
    const note = apiNote(noteRef);
    const c = apiBlock(note, calloutId);
    if (!isCallout(c)) throw new Error(`"${calloutId}" is not a callout.`);
    const ids = Array.isArray(c.members) ? c.members : [];
    if (blockId != null && ids.indexOf(blockId) < 1) throw new Error('blockId must be a block inside the callout, not its first one (setCalloutBlocks first).');
    c.collapsible = true;
    if (blockId == null) delete c.foldAt; else c.foldAt = blockId;
    if (collapsed != null) { if (collapsed) c.collapsed = true; else delete c.collapsed; }
    apiChanged(note);
    return { calloutId, foldAt: c.foldAt || null };
  },
  addToCallout: (noteRef, calloutId, blockIds = []) => {
    const note = apiNote(noteRef);
    const c = apiBlock(note, calloutId);
    return TeXidianAPI.setCalloutBlocks(note, calloutId, [...(Array.isArray(c.members) ? c.members : []), ...blockIds.filter(id => !(c.members || []).includes(id))]);
  },
  // columns: these blocks of the note side by side (they move right after the Columns block, in this order)
  setColumnsBlocks: (noteRef, columnsId, blockIds = []) => {
    const note = apiNote(noteRef);
    const c = apiBlock(note, columnsId);
    if (!isColumns(c)) throw new Error(`Block "${columnsId}" is not a Columns block.`);
    const chosen = blockIds.map(id => apiBlock(note, id)).filter(b => b !== c && columnsCanHold(b));
    chosen.forEach(b => note.blocks.splice(note.blocks.indexOf(b), 1));
    note.blocks.splice(note.blocks.indexOf(c) + 1, 0, ...chosen);
    c.members = chosen.map(b => b.id);
    c.rows = c.members.length ? [c.members.slice()] : [];
    c.rowRatios = c.members.length ? [c.members.map(() => 1)] : [];
    apiChanged(note);
    return c.members.slice();
  },
  // move a block (a callout / Columns block brings its blocks) to `at` (as insertBlock's at)
  moveBlock: (noteRef, blockId, at = 'end') => {
    const note = apiNote(noteRef);
    const b = apiBlock(note, blockId);
    const group = [b, ...((isCallout(b) || isColumns(b)) && Array.isArray(b.members) ? b.members.map(id => note.blocks.find(x => x.id === id)).filter(Boolean) : [])];
    group.forEach(x => note.blocks.splice(note.blocks.indexOf(x), 1));
    const index = apiIndex(note, at);
    note.blocks.splice(index, 0, ...group);
    apiChanged(note);
    return { noteId: note.id, index };
  },
  // Markdown / LaTeX (Obsidian too: # headings, > [!note] callouts, $$ maths, ``` code, ```mermaid, tables) → blocks,
  // exactly as pasting it into a note does. Returns { noteId, index, ids }.
  addMarkdown: (noteRef, markdown, at = 'end') => apiInsert(noteRef, blocksFromPastedText(String(markdown || '')), at),
  // a whole new note from Markdown or JSON (as the "+" box's Paste: a "# Title" first line becomes its title)
  addNoteFromText: (text, { title = '', folder = '' } = {}) => { const n = pasteNoteFromText(String(text || ''), { title, folder }); return { id: n.id, title: n.title, blocks: n.blocks.length }; },
  // library (Library.json): papers and citations. Cite in text as $\cite{key}$ (several: $\cite{a, b}$).
  listPapers: (query = '') => {
    const q = String(query || '').toLowerCase();
    return getLibraryEntries().filter(e => !q || `${e.key} ${e.title} ${e.author} ${e.year} ${e.group || ''}`.toLowerCase().includes(q))
      .map(e => ({ key: e.key, title: e.title || '', author: e.author || '', year: e.year || '', group: e.group || '', pdf: Boolean(e.pdf) }));
  },
  getPaper: (key) => { const e = getLibraryEntries().find(x => String(x.key).toLowerCase() === String(key).toLowerCase()); return e ? { ...e, label: citeLabel(e, 'authoryear') } : null; },
  addBibtex: (bibtex, { group = '', replace = false } = {}) => {
    const items = readBibtexForLibrary(String(bibtex || ''));
    if (!items.length) throw new Error('No BibTeX entry found (@article{key, …}).');
    return { ...addParsedToLibrary(items, { group, replace }), keys: items.map(i => i.entry.key) };
  },
  paperGroups: () => getPaperGroups(),
  citationStyles: () => NOTE_CITATION_STYLES.map(([key, label, example]) => ({ key, label, example })),
  // a note's citations: style 'numeric' | 'authoryear' | 'authortitle'; references { hidden, links, heading }
  setNoteCitations: (noteRef, { style, references } = {}) => {
    const note = apiNote(noteRef);
    if (style) { if (!NOTE_CITATION_STYLES.some(([k]) => k === style)) throw new Error(`Unknown style "${style}".`); note.citationStyle = style; }
    if (references && typeof references === 'object') note.references = { ...(note.references || {}), ...references };
    apiChanged(note);
    return { style: note.citationStyle || 'numeric', references: note.references || {} };
  },
  // macros (Notes.json, for every note): equation = \newcommand lines; tikz = lines put before every TikZ picture
  getMacros: () => ({ equation: String((NotesState.globalMacros || {}).equation || ''), tikz: String((NotesState.globalMacros || {}).tikz || '') }),
  setMacros: ({ equation, tikz } = {}) => {
    if (!NotesState.globalMacros || typeof NotesState.globalMacros !== 'object') NotesState.globalMacros = {};
    if (typeof equation === 'string') NotesState.globalMacros.equation = equation;
    if (typeof tikz === 'string') NotesState.globalMacros.tikz = tikz;
    SaveNotesState();
    apiRedraw(null);
    return TeXidianAPI.getMacros();
  },
  addMacro: (line, kind = 'equation') => {
    const now = TeXidianAPI.getMacros()[kind === 'tikz' ? 'tikz' : 'equation'];
    if (now.split('\n').some(l => l.trim() === String(line).trim())) return 'already there';
    return TeXidianAPI.setMacros({ [kind === 'tikz' ? 'tikz' : 'equation']: `${now.replace(/\s+$/, '')}\n${String(line).trim()}`.trim() });
  },
  // suggestions, as the app shows them while typing (Notes/Writing_Engine/suggest.js): what to write in [[…]], $\cite{…}$,
  // $\fig{…}$ / $\eq{…}$ / $\table{…}$ and [text](…). kind: 'notes' | 'papers' | 'fig' | 'eq' | 'table' | 'tags' | 'links';
  // noteRef: the note whose tags (default: the open note). → [{ label, hint, put }] (put = the exact text to write)
  suggest: (kind, query = '', noteRef = null) => suggestionList(kind, query, noteRef == null ? null : apiNote(noteRef)),
  // a note's tags by kind → { figures: [...], equations: [...], tables: [...] }
  noteTags: (noteRef) => {
    const note = apiNote(noteRef);
    const put = k => suggestionList(k, '', note).map(t => t.put);
    return { figures: put('fig'), equations: put('eq'), tables: put('table') };
  },
  // export: download notes as one read-only HTML file (title = the file's name)
  exportHtml: (noteRefs, title = '') => { const list = (Array.isArray(noteRefs) ? noteRefs : [noteRefs]).map(apiNote); return exportNotesAsHtml(list, title || list[0].title); },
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
  // A video / GIF from the access folder: up to 10 MB inside the notes file; bigger, the block points at the file in the
  // access folder (computer or Google Drive) and plays it from there (as the app does).
  addMediaFromAccess: async (noteRef, fileName, { caption = '', width = 100, tag = '', at = 'end', numbered, loop, muted } = {}) => {
    const file = await apiReadFile('access', fileName);
    const mime = mediaTypeOf(fileName, file.type);
    const base = { name: fileName, mime, size: file.size, caption, width, tag, numbered, loop, muted };
    let block;
    if (file.size <= MEDIA_INSIDE_MAX || window.__TEXIDIAN_STANDALONE__) block = apiNewBlock('media', { ...base, src: await mediaReadDataUrl(file.type ? file : new Blob([file], { type: mime })) });
    else {
      block = apiNewBlock('media', base);
      if (extraLocalHandle('access')) block.file = { where: 'local', name: fileName };
      else {
        const list = await ListDriveFolderChildren(getExtraFolders().access.drive.id, driveListOptions());
        const hit = list.find(f => f.name === fileName);
        block.file = { where: 'drive', name: fileName, id: hit ? hit.id : '' };
      }
    }
    block.size = file.size;
    const res = apiInsert(noteRef, block, at);
    return { ...res, kept: block.src ? 'inside the notes file' : 'in the access folder' };
  },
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
