// notes_format.js — what a notes file (Notes.json, Notes1.json …) looks like.
// Based on the old app's 00_State.js (sanitizeNote / normalizeNotesPayload).
//
// One rule, different from the old app: fields we don't know are KEPT, never
// deleted. We only fill in what is missing. So old files open, and data from
// newer or other versions is not lost.
//
// This file only checks and fixes data. It never saves anything.

export const NOTES_FORMAT_VERSION = 2; // the old app's files count as version 1

// LaTeX macros every new notes file starts with (same as the old app)
export const DEFAULT_GLOBAL_MACROS = {
  equation: `\\newcommand{\\mb}[1]{\\mathbf{#1}}
\\newcommand{\\cancelto}[2]{\\htmlClass{lh-cancelto}{\\htmlClass{lh-cancelto-base}{#2}\\htmlClass{lh-cancelto-val}{\\scriptstyle #1}}}
\\newcommand{\\comment}[1]{\\textcolor{#dc2626|#f87171}{[#1]}}
\\newcommand{\\R}{\\mathbb{R}}
\\newcommand{\\C}{\\mathbb{C}}
\\newcommand{\\N}{\\mathbb{N}}
\\newcommand{\\Z}{\\mathbb{Z}}`,
  tikz: `\\usetikzlibrary{patterns, angles, calc, quotes, shapes, arrows, arrows.meta, positioning, intersections, fadings}
\\tikzset{
  blockv/.style={
    rectangle,
    draw,
    fill=blue!20,
    text centered,
    minimum height=2em,
    minimum width=7cm,
    rounded corners
  },
  blockh/.style={
    rectangle,
    draw,
    fill=blue!20,
    text width=3cm,
    text centered,
    rounded corners,
    minimum height=2cm
  },
  timeline/.style={
    draw=blue,
    thick,
    rounded rectangle,
    fill=white,
    text width=3.6cm,
    align=left,
    font=\\small
  },
  arrow/.style={
    ->,
    thick
  }
}`
};

// ---------- small helpers ----------

function formatIsObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function formatRandom() {
  return Math.random().toString(36).slice(2, 6);
}

function formatToday() {
  return new Date().toISOString().slice(0, 10);
}

// "My First Note" -> "my-first-note"
function formatSlug(title, idx) {
  const s = String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return s || `note-${idx}`;
}

export function makeNoteId() {
  return `note_${Date.now()}_${formatRandom()}`;
}

export function makeBlockId() {
  return `b_${Date.now()}_${formatRandom()}`;
}

// Add a list's new items to the end, keeping the existing order
function formatMergeLists(existing, extra) {
  const base = Array.isArray(existing) ? existing.filter(Boolean) : [];
  const all = [...base, ...(Array.isArray(extra) ? extra : []).filter(Boolean)];
  return all.filter((v, i) => all.indexOf(v) === i); // no repeats
}

// ---------- empty things ----------

// A brand-new, empty notes file
export function newNotesFile() {
  return {
    formatVersion: NOTES_FORMAT_VERSION,
    vaultMeta: { title: 'My Notes', version: '1.0.0', lastSaved: 0 },
    globalMacros: { ...DEFAULT_GLOBAL_MACROS },
    tableTemplates: [],
    tikzTemplates: [],
    tikzFonts: {},
    folders: [],
    tags: [],
    notes: [],
    assets: {}   // images, stored once each: { hash: dataUrl }, used by blocks as "asset:<hash>"
  };
}

// A brand-new note (pass any fields to set them)
export function newNote(fields = {}) {
  return normalizeNote({ id: makeNoteId(), ...fields });
}

// ---------- fixing one note ----------

// Old notes kept a plain description; newer ones use a list of properties.
function formatProperties(n) {
  let props = Array.isArray(n.properties) ? n.properties.filter(p => formatIsObject(p)) : [];
  if (!props.length && typeof n.description === 'string' && n.description.trim()) {
    props = [{ key: 'Description', value: n.description.trim(), type: 'text' }];
  }
  return props;
}

// Every block must be an object with an id
function formatBlocks(blocks, idx) {
  if (!Array.isArray(blocks)) return [];
  return blocks
    .filter(b => formatIsObject(b))
    .map((b, bIdx) => (b.id ? b : { ...b, id: `b_${Date.now()}_${idx}_${bIdx}_${formatRandom()}` }));
}

// Takes any note (old, new or broken) and returns a complete one.
// Unknown fields stay; missing ones are filled with defaults.
export function normalizeNote(n, idx = 0) {
  const src = formatIsObject(n) ? n : {};
  return {
    ...src,  // keep everything, including fields we don't know
    id: src.id || `note_${Date.now()}_${idx}_${formatRandom()}`,
    slug: src.slug || formatSlug(src.title, idx),
    title: src.title || 'Untitled Note',
    folder: src.folder || 'General',
    tags: Array.isArray(src.tags) ? src.tags.filter(Boolean) : [],
    description: typeof src.description === 'string' ? src.description : '',
    properties: formatProperties(src),
    meta: formatIsObject(src.meta) ? src.meta : { created: formatToday(), author: 'User' },
    blocks: formatBlocks(src.blocks, idx)
  };
}

// ---------- fixing a whole file ----------

// Old files could carry macros inside each note. Macros are global now:
// copy each note's lines into the global set (once), then empty the note's copy.
function formatMergeNoteMacros(file) {
  ['equation', 'tikz'].forEach((kind) => {
    let globalText = typeof file.globalMacros[kind] === 'string' ? file.globalMacros[kind] : '';
    const existing = new Set(globalText.split('\n').map(l => l.trim()).filter(Boolean));
    file.notes.forEach((note) => {
      const local = formatIsObject(note.macros) && typeof note.macros[kind] === 'string' ? note.macros[kind] : '';
      if (!local.trim()) return;
      const newLines = local.split('\n').filter(l => l.trim() && !existing.has(l.trim()));
      if (newLines.length) {
        globalText = `${globalText.replace(/\s+$/, '')}\n% --- merged from note: ${note.title || note.id} ---\n${newLines.join('\n')}`;
        newLines.forEach(l => existing.add(l.trim()));
      }
      note.macros = { ...note.macros, [kind]: '' };
    });
    file.globalMacros[kind] = globalText;
  });
}

// Takes any parsed notes file (old app, new app, or partly broken) and returns
// a complete one. Returns null if it isn't a notes file at all.
// Note: old files also hold "bibliography" and "citationStyle". They are kept
// untouched here; the Library step will move them into Library.json.
export function normalizeNotesFile(parsed) {
  if (!formatIsObject(parsed)) return null;
  // The old app's combined file keeps the notes under "NotesData" (and bookmarks under "Bookmarks")
  if (formatIsObject(parsed.NotesData) && !Array.isArray(parsed.notes)) parsed = parsed.NotesData;

  const notes = Array.isArray(parsed.notes) ? parsed.notes.map(normalizeNote) : [];
  const file = {
    ...parsed,  // keep everything, including fields we don't know
    formatVersion: NOTES_FORMAT_VERSION,
    vaultMeta: formatIsObject(parsed.vaultMeta) ? parsed.vaultMeta : { title: 'My Notes', version: '1.0.0', lastSaved: 0 },
    globalMacros: formatIsObject(parsed.globalMacros) ? { ...parsed.globalMacros } : { ...DEFAULT_GLOBAL_MACROS },
    tableTemplates: Array.isArray(parsed.tableTemplates) ? parsed.tableTemplates : [],
    tikzTemplates: Array.isArray(parsed.tikzTemplates) ? parsed.tikzTemplates : [],
    tikzFonts: formatIsObject(parsed.tikzFonts) ? parsed.tikzFonts : {},
    // folder and tag lists: keep their order, add any that notes use but the list lacks
    folders: formatMergeLists(parsed.folders, notes.map(n => n.folder)),
    tags: formatMergeLists(parsed.tags, notes.flatMap(n => n.tags)),
    notes,
    assets: formatIsObject(parsed.assets) ? parsed.assets : {}
  };
  formatMergeNoteMacros(file);
  return file;
}

// Reads the text of a .json file. Returns { ok: true, file } or { ok: false, error }.
export function parseNotesText(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    return { ok: false, error: 'This file is not valid JSON.' };
  }
  const file = normalizeNotesFile(parsed);
  if (!file) return { ok: false, error: 'This file does not look like a notes file.' };
  return { ok: true, file };
}
