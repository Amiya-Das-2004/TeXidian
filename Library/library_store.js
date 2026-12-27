// library_store.js — the library in memory (owner, 2026-12-24; the old app's 03_Library.js "State CRUD").
// Library.json: { bibliography: [entries], paperGroups: [group names, in your order], citationStyle (old;
//   how citations look is now chosen in each note), documentFolders (where the paper PDFs are —
//   extra_folders.js writes it) }. An entry: { id, key, type, title, author, year, journal, volume, pages,
//   doi, url, abstract, raw (its BibTeX), group (owner, 2026-12-24: your own group name, '' = none), createdAt }.
// Like Customization.json: read when the file is linked (or from the one-file HTML), and every change is
// written to the linked file right away. No file linked: kept for this visit (and in the one-file HTML's
// next save); a message says to connect a Library file.
// Old notes files kept the library inside them (NotesState.bibliography / citationStyle): those papers are
// shown too, and the next change writes them all into Library.json (the notes file is not changed).
// getLibraryPart(key) · setLibraryPart(key, value) · getPaperGroups() · setPaperGroup(idOrKey, group) · renamePaperGroup(old, new) · setPaperPdf(idOrKey, pdf) · setPaperPdfs(map) ·
// getLibraryEntries() · findLibraryEntry(key) · getCitationStyle() · setCitationStyle(s) · saveLibraryEntry(e)
// → { ok, error } · deleteLibraryEntry(idOrKey) · readBibtexForLibrary(raw) · addParsedToLibrary(list)
// · getLibraryData() · onLibraryChange(fn) · startLibrary() · citeLabel(entry, style, num) · citeAuthors(entry)

import { getConnection, onConnectionChange, readJsonFile, writeJsonFile } from '../src/Notes_Data/folder_storage.js';
import { readEmbedded } from '../src/Standalone/embedded_data.js';
import { NotesState } from '../src/Notes_Data/notes_state.js';
import { showToast } from '../src/Common/toast.js';
import { parseBibtex, libraryEntryFromParsed } from './bibtex_parser.js';

export const CITATION_STYLES = [['numeric', 'Numbered — [1]'], ['authoryear', 'Author, year — (Einstein et al., 1935)'], ['authortitle', 'Author, title — (Einstein et al., Can Quantum…)']];
let libData = {};
let libFrom = '';
let libWarned = false;
const libListeners = new Set();

function libIsObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function libNotify() {
  libListeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
}

export function onLibraryChange(fn) {
  libListeners.add(fn);
  return () => libListeners.delete(fn);
}

// Everything (a copy, with the old notes file's papers joined in), e.g. for the one-file HTML's save
export function getLibraryData() {
  return { ...JSON.parse(JSON.stringify(libData)), bibliography: getLibraryEntries().map(e => ({ ...e })), citationStyle: getCitationStyle() };
}

// The papers: Library.json's, then any the old notes file still holds (by key)
export function getLibraryEntries() {
  const own = Array.isArray(libData.bibliography) ? libData.bibliography : [];
  const old = Array.isArray(NotesState.bibliography) ? NotesState.bibliography : [];
  const keys = new Set(own.map(e => String(e.key || '').toLowerCase()));
  return [...own, ...old.filter(e => e && e.key && !keys.has(String(e.key).toLowerCase()))];
}

export function findLibraryEntry(key) {
  const k = String(key || '').trim().toLowerCase();
  return k ? getLibraryEntries().find(e => String(e.key || '').toLowerCase() === k) || null : null;
}

export function getCitationStyle() {
  const s = libData.citationStyle || NotesState.citationStyle;
  return CITATION_STYLES.some(([k]) => k === s) ? s : 'numeric';
}

export function libraryFileLinked() {
  const c = getConnection();
  return Boolean(c.folder && c.connected.library);
}

// Write the papers (+ style, groups) into the linked file; other things in it (documentFolders …) stay
async function libWrite(entries, style, groups = getPaperGroups(entries)) {
  libData = { ...libData, bibliography: entries, citationStyle: style, paperGroups: groups };
  libNotify();
  const c = getConnection();
  if (c.folder && c.connected.library) {
    try {
      const text = await readJsonFile(c.folder, c.links.library);
      let onDisk = {};
      try { onDisk = text ? JSON.parse(text) : {}; } catch (_) { onDisk = {}; }
      const mine = { pdfAnnotations: libData.pdfAnnotations, pdfLinkStyle: libData.pdfLinkStyle };
      Object.keys(mine).forEach((k) => { if (mine[k] === undefined) delete mine[k]; });
      libData = { ...(libIsObj(onDisk) ? onDisk : {}), ...mine, bibliography: entries, citationStyle: style, paperGroups: groups };
      await writeJsonFile(c.folder, c.links.library, libData);
      return true;
    } catch (e) {
      showToast(`Could not write ${c.links.library}: ${e.message || e}`, 'error', 4000);
      return false;
    }
  }
  if (!libWarned && !window.__TEXIDIAN_STANDALONE__) { // (the single-file page keeps it inside the HTML: no message)
    libWarned = true;
    showToast('Kept for now — connect a Library file (Connect menu) to keep your library for good', 'ok', 4500);
  }
  return false;
}

// Your groups: the saved order, then any a paper uses that the list lacks ('' — no group — is not one)
export function getPaperGroups(entries = getLibraryEntries()) {
  const saved = Array.isArray(libData.paperGroups) ? libData.paperGroups.filter(g => typeof g === 'string' && g.trim()) : [];
  const out = [...new Set(saved.map(g => g.trim()))];
  entries.forEach((e) => { const g = String((e && e.group) || '').trim(); if (g && !out.includes(g)) out.push(g); });
  return out;
}

// Put a paper in a group ('' = no group)
export function setPaperGroup(idOrKey, group) {
  const t = String(idOrKey || '').toLowerCase();
  const g = String(group || '').trim();
  const list = getLibraryEntries().map(e => (String(e.id || '').toLowerCase() === t || String(e.key || '').toLowerCase() === t ? { ...e, group: g } : e));
  const groups = getPaperGroups(list);
  libWrite(list, getCitationStyle(), g && !groups.includes(g) ? [...groups, g] : groups);
}

// Rename a group (every paper in it moves along); new name '' → its papers get no group
export function renamePaperGroup(from, to) {
  const a = String(from || '').trim();
  const b = String(to || '').trim();
  if (!a || a === b) return;
  const list = getLibraryEntries().map(e => (String(e.group || '').trim() === a ? { ...e, group: b } : e));
  const groups = getPaperGroups(list).map(g => (g === a ? b : g)).filter(Boolean);
  libWrite(list, getCitationStyle(), [...new Set(groups)]);
}

// Another part of Library.json (e.g. pdfAnnotations, pdfLinkStyle): get it, or write it (only that part changes)
export function getLibraryPart(key, fallback = null) {
  return libData[key] !== undefined ? libData[key] : fallback;
}

export async function setLibraryPart(key, value) {
  libData = { ...libData, [key]: value };
  libNotify();
  const c = getConnection();
  if (!(c.folder && c.connected.library)) return false;
  try {
    const text = await readJsonFile(c.folder, c.links.library);
    let onDisk = {};
    try { onDisk = text ? JSON.parse(text) : {}; } catch (_) { onDisk = {}; }
    libData = { ...(libIsObj(onDisk) ? onDisk : {}), bibliography: getLibraryEntries(), citationStyle: getCitationStyle(), paperGroups: getPaperGroups(), [key]: value };
    await writeJsonFile(c.folder, c.links.library, libData);
    return true;
  } catch (e) {
    showToast(`Could not write ${c.links.library}: ${e.message || e}`, 'error', 4000);
    return false;
  }
}

// Remember where a paper's PDF is (pdf = { local, name } — only the place, never the PDF) or forget it (null)
export function setPaperPdf(idOrKey, pdf) {
  const t = String(idOrKey || '').toLowerCase();
  const list = getLibraryEntries().map((e) => {
    if (String(e.id || '').toLowerCase() !== t && String(e.key || '').toLowerCase() !== t) return e;
    const next = { ...e };
    if (pdf) next.pdf = { ...pdf }; else delete next.pdf;
    return next;
  });
  libWrite(list, getCitationStyle());
}

// Many at once (Find PDFs): Map id/key → pdf
export function setPaperPdfs(found) {
  if (!found.size) return;
  const list = getLibraryEntries().map(e => (found.has(e.id || e.key) ? { ...e, pdf: { ...found.get(e.id || e.key) } } : e));
  libWrite(list, getCitationStyle());
}

export function setCitationStyle(style) {
  const s = CITATION_STYLES.some(([k]) => k === style) ? style : 'numeric';
  libWrite(getLibraryEntries(), s);
  return s;
}

// Add or change one paper. A key used by another paper is refused.
export function saveLibraryEntry(entry) {
  const key = String((entry && entry.key) || '').trim();
  if (!key) return { ok: false, error: 'The citation key is missing.' };
  const list = getLibraryEntries().slice();
  const twin = list.find(e => String(e.key || '').toLowerCase() === key.toLowerCase() && e.id !== entry.id);
  if (twin) return { ok: false, error: `The key “${key}” is already used by “${twin.title || twin.key}”.` };
  const item = { ...entry, key };
  const at = list.findIndex(e => e.id === entry.id);
  if (at >= 0) list[at] = item; else list.unshift(item);
  libWrite(list, getCitationStyle());
  return { ok: true, entry: item };
}

export function deleteLibraryEntry(idOrKey) {
  const t = String(idOrKey || '').trim().toLowerCase();
  const list = getLibraryEntries();
  const left = list.filter(e => String(e.id || '').toLowerCase() !== t && String(e.key || '').toLowerCase() !== t);
  if (left.length === list.length) return false;
  if (Array.isArray(NotesState.bibliography)) { // an old paper must not come back from the notes file
    NotesState.bibliography = NotesState.bibliography.filter(e => String(e.id || '').toLowerCase() !== t && String(e.key || '').toLowerCase() !== t);
  }
  libWrite(left, getCitationStyle());
  return true;
}

// Pasted BibTeX → the papers it holds, each marked: new / same key as one in the library
export function readBibtexForLibrary(raw) {
  return parseBibtex(raw).map((p, i) => {
    const entry = libraryEntryFromParsed(p, raw, i);
    const same = findLibraryEntry(entry.key);
    return { entry, same };
  });
}

// Add the read papers (one write). replace: a paper with the same key is replaced; else it is skipped.
// group: the group the new papers go in ('' = none); a replaced paper keeps its own group unless one is given
export function addParsedToLibrary(items, { replace = false, group = '' } = {}) {
  const list = getLibraryEntries().slice();
  const g = String(group || '').trim();
  let added = 0;
  let replaced = 0;
  let skipped = 0;
  items.forEach(({ entry }) => {
    const at = list.findIndex(e => String(e.key || '').toLowerCase() === String(entry.key).toLowerCase());
    if (at < 0) { list.unshift({ ...entry, group: g }); added++; } else if (replace) { list[at] = { ...entry, id: list[at].id, group: g || list[at].group || '', createdAt: list[at].createdAt || entry.createdAt }; replaced++; } else skipped++;
  });
  if (added || replaced) libWrite(list, getCitationStyle());
  return { added, replaced, skipped };
}

// ---------- how a citation reads ----------

// "Einstein", "Einstein & Podolsky", "Einstein et al." (surnames as written)
export function citeAuthors(entry) {
  const names = String((entry && (entry.author || entry.editor)) || '').split(/\s+and\s+/i).map((n) => {
    const t = n.replace(/[{}]/g, '').trim();
    if (!t || /^others$/i.test(t)) return '';
    return t.includes(',') ? t.split(',')[0].trim() : t.split(/\s+/).pop();
  }).filter(Boolean);
  if (!names.length) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names[0]} et al.`;
}

// The text a citation shows: [1] · (Einstein et al., 1935) · (Einstein et al., Can Quantum…)
export function citeLabel(entry, style = getCitationStyle(), num = null) {
  if (!entry) return '[?]';
  if (style === 'authoryear') {
    const a = citeAuthors(entry) || entry.key;
    return `(${a}${entry.year ? `, ${entry.year}` : ''})`;
  }
  if (style === 'authortitle') {
    const a = citeAuthors(entry) || entry.key;
    const t = String(entry.title || '').replace(/[{}]/g, '');
    return `(${a}${t ? `, ${t.length > 32 ? `${t.slice(0, 30).trim()}…` : t}` : ''})`;
  }
  return `[${num != null ? num : '#'}]`;
}

// Put a safety copy back (src/Notes_Data/browser_backup.js; only kept while no Library file is linked)
export function restoreLibraryCopy(data) {
  if (!libIsObj(data)) return false;
  libData = { ...libData, ...data };
  libNotify();
  return true;
}

// ---------- start ----------

async function libLoadLinked() {
  const c = getConnection();
  const name = c.folder && c.connected.library ? c.links.library : '';
  if (!name || name === libFrom) return;
  try {
    const text = await readJsonFile(c.folder, name);
    const parsed = text ? JSON.parse(text) : {};
    if (libIsObj(parsed)) {
      // papers added before connecting are kept too (they go into the file at the next change)
      const before = Array.isArray(libData.bibliography) ? libData.bibliography : [];
      const fileList = Array.isArray(parsed.bibliography) ? parsed.bibliography : [];
      const keys = new Set(fileList.map(e => String(e.key || '').toLowerCase()));
      libData = { ...libData, ...parsed, bibliography: [...fileList, ...before.filter(e => !keys.has(String(e.key || '').toLowerCase()))] };
      libFrom = name;
      libNotify();
    }
  } catch (e) {
    showToast(`${name} could not be read: ${e.message || e}`, 'error', 4000);
  }
}

export function startLibrary() {
  const embedded = readEmbedded('library');
  if (libIsObj(embedded)) libData = { ...embedded };
  onConnectionChange(() => { libLoadLinked(); });
  libLoadLinked();
}
