// image_store.js — where pictures live (step 9a). Same file format as the old app:
//   - every picture is kept ONCE in the notes file, in NotesState.assets = { hash: dataUrl };
//   - a block holds only the short reference "asset:<hash>" (the hash is made from the picture,
//     so the same picture pasted twice is stored once).
// Rebuilt from the old Asset_Store.js / Asset_Migrate.js (same hash, same refs, so old notes and
// the old app's files open with their pictures).
//   - Old notes with a picture written inside the block (a long "data:image/…" text) are moved
//     into the store when the notes are opened; that doesn't count as a change.
//   - Saving writes only the pictures some note still uses (imagesForSave), so deleted pictures
//     leave the file. They stay in memory for this visit, so Ctrl+Z still brings them back.
//   - On screen a picture is shown through a short "blob:" address (made once per picture), not
//     the long text, so the page stays fast.
// The browser's crash backup leaves pictures out (they are too big for it; see browser_backup.js).

import { NotesState, addNotesLoadStep } from '../../src/Notes_Data/notes_state.js';

export const IMAGE_REF_PREFIX = 'asset:';

const imageMemory = new Map();     // hash → dataUrl: every picture seen this visit (also removed ones)
const imageObjectUrls = new Map(); // hash → "blob:" address for <img src>

export function isImageRef(value) {
  return typeof value === 'string' && value.startsWith(IMAGE_REF_PREFIX);
}

function imageRefHash(ref) {
  return isImageRef(ref) ? ref.slice(IMAGE_REF_PREFIX.length) : '';
}

// cyrb53 with two seeds → 26 hex characters (the old app's hash: same picture = same ref)
function imageCyrb53(str, seed) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

function imageHash(dataUrl) {
  return imageCyrb53(dataUrl, 0) + imageCyrb53(dataUrl, 0x9e3779b9).slice(2);
}

function imageAssets() {
  if (!NotesState.assets || typeof NotesState.assets !== 'object') NotesState.assets = {};
  return NotesState.assets;
}

// Store a picture (a "data:" text) once; returns its "asset:<hash>". Anything else comes back as it is.
export function putImage(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return dataUrl;
  const hash = imageHash(dataUrl);
  imageMemory.set(hash, dataUrl);
  imageAssets()[hash] = dataUrl;
  return IMAGE_REF_PREFIX + hash;
}

// The picture's "data:" text ('' if unknown). Not a ref → returned as it is (e.g. a web address).
export function imageData(value) {
  if (!isImageRef(value)) return value || '';
  const hash = imageRefHash(value);
  const assets = imageAssets();
  if (assets[hash]) return assets[hash];
  const kept = imageMemory.get(hash) || '';
  if (kept) assets[hash] = kept; // removed at a save, used again (e.g. Ctrl+Z): back in the file
  return kept;
}

function imageToBlob(dataUrl) {
  const comma = dataUrl.indexOf(',');
  const header = dataUrl.slice(5, comma);
  const body = dataUrl.slice(comma + 1);
  const mime = header.split(';')[0] || 'application/octet-stream';
  if (/;base64/i.test(header)) {
    const bin = atob(body.replace(/\s+/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }
  return new Blob([decodeURIComponent(body)], { type: mime });
}

// The address to put in <img src> ('' if the picture is missing)
export function imageUrl(value) {
  if (!isImageRef(value)) return value || '';
  const hash = imageRefHash(value);
  if (imageObjectUrls.has(hash)) { imageData(value); return imageObjectUrls.get(hash); }
  const data = imageData(value);
  if (!data) return '';
  try {
    const url = URL.createObjectURL(imageToBlob(data));
    imageObjectUrls.set(hash, url);
    return url;
  } catch (_) {
    return data;
  }
}

// Size in bytes of a stored picture (about), for messages
export function imageBytes(value) {
  const data = imageData(value);
  const comma = data.indexOf(',');
  if (comma < 0) return data.length;
  return /;base64/i.test(data.slice(0, comma)) ? Math.round((data.length - comma - 1) * 0.75) : data.length - comma - 1;
}

// fn(value) for each field of a block that may hold a picture; a returned string replaces it
export function forEachBlockImage(block, fn) {
  if (!block || typeof block !== 'object') return;
  const visit = (obj, key) => {
    if (typeof obj[key] !== 'string') return;
    const next = fn(obj[key]);
    if (typeof next === 'string') obj[key] = next;
  };
  if (block.type === 'three') { visit(block, 'snapshot'); return; } // a 3D view's picture
  if (block.type === 'media') { visit(block, 'src'); visit(block, 'poster'); return; } // a video / GIF and its frame picture (owner, 2026-12-28)
  if (block.type === 'desmos') { visit(block, 'picture'); return; } // a Desmos graph's picture (2026-12-28: it was missing, so the picture was not saved)
  if (block.type === 'image') {
    visit(block, 'url');
    visit(block, 'content');
    const cells = block.grid && Array.isArray(block.grid.cells) ? block.grid.cells : [];
    cells.forEach(cell => { if (cell) visit(cell, 'src'); });
  }
  if (Array.isArray(block.columns)) { // columns hold blocks of their own (later step)
    block.columns.forEach(col => (Array.isArray(col) ? col : (col && col.blocks) || []).forEach(b => forEachBlockImage(b, fn)));
  }
}

// { hash: dataUrl } of the pictures the notes use: what a save writes as "assets"
export function imagesForSave(state = NotesState) {
  const out = {};
  (state.notes || []).forEach(note => (note.blocks || []).forEach(block => forEachBlockImage(block, (v) => {
    if (!isImageRef(v)) return;
    const data = imageData(v);
    if (data) out[imageRefHash(v)] = data;
  })));
  // a slide deck's files (Slides/: pictures / videos added with + File, used by its code) — kept too
  (state.notes || []).forEach((note) => {
    if (!note || !note.files || typeof note.files !== 'object') return;
    Object.values(note.files).forEach(f => ['src', 'url', 'poster'].forEach((k) => {
      const v = f && f[k];
      if (!isImageRef(v)) return;
      const data = imageData(v);
      if (data) out[imageRefHash(v)] = data;
    }));
  });
  return out;
}

// After opening a notes file: remember its pictures, and move pictures written inside old
// blocks into the store. Returns how many were moved.
export function adoptNotesImages(state = NotesState) {
  Object.entries(state.assets || {}).forEach(([hash, data]) => {
    if (typeof data === 'string' && data.startsWith('data:')) imageMemory.set(hash, data);
  });
  let moved = 0;
  (state.notes || []).forEach(note => (note.blocks || []).forEach(block => forEachBlockImage(block, (v) => {
    if (!v.startsWith('data:')) return v;
    moved++;
    return putImage(v);
  })));
  return moved;
}

addNotesLoadStep(adoptNotesImages);
