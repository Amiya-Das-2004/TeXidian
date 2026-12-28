// media_files.js — where a Media block's video / GIF lives (owner, 2026-12-28; plan.md "Media").
//   · Up to 10 MB (MEDIA_INSIDE_MAX): INSIDE the notes file, like pictures ("asset:<hash>" in block.src,
//     the data once in NotesState.assets — image_store.js).
//   · Larger: the user may keep it in the ACCESS FOLDER instead (Connect menu → Access folder; on this computer
//     or in Google Drive). The block then keeps only { file: { where: 'local' | 'drive', name, id } } and the
//     video still plays inside the note.
//   · Exports (HTML) and the single-file TeXidian.html put every video INSIDE the HTML (embedMediaInCopies):
//     the file plays on its own (owner).
// mediaPlayUrl(block) · storeMediaFile(file, where) · embedMediaInCopies(notes) · mediaReadDataUrl(file)

import { putImage, imageUrl } from '../../Image_Store/image_store.js';
import { getExtraFolders, extraLocalHandle } from '../../../src/Notes_Data/extra_folders.js';
import { CreateDriveLargeFile, ReadDriveFileBlob } from '../../../Gdrive/drive_files.js';

export const MEDIA_INSIDE_MAX = 10 * 1024 * 1024;

// A file's type from its name, when the computer gives none (owner, 2026-12-28: an .ogg / .avi with no type would not
// play at all — the browser needs the type)
const MEDIA_TYPES = { mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mkv: 'video/webm', mov: 'video/quicktime', ogv: 'video/ogg', ogg: 'video/ogg',
  oga: 'audio/ogg', avi: 'video/x-msvideo', wmv: 'video/x-ms-wmv', flv: 'video/x-flv', '3gp': 'video/3gpp', mpeg: 'video/mpeg', mpg: 'video/mpeg', gif: 'image/gif' };
export function mediaTypeOf(name, given = '') {
  if (given && given !== 'application/octet-stream') return given;
  const ext = (String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '';
  return MEDIA_TYPES[ext] || given || '';
}
const mediaTyped = (blob, name, mime) => (blob.type && blob.type !== 'application/octet-stream' ? blob : new Blob([blob], { type: mediaTypeOf(name, mime) || 'video/mp4' }));

// File / Blob → "data:…" text
export function mediaReadDataUrl(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result || ''));
    r.onerror = () => rej(r.error || new Error('The file could not be read.'));
    r.readAsDataURL(file);
  });
}

// Where the access folder is: 'local' (allowed this visit), 'local-asleep' (needs Allow), 'drive', or ''
export function mediaAccessPlace() {
  const f = getExtraFolders().access || {};
  if (f.localName && extraLocalHandle('access')) return 'local';
  if (f.drive && f.drive.id) return 'drive';
  if (f.localName) return 'local-asleep';
  return '';
}

// A free name in the computer folder ("clip.mp4" → "clip (2).mp4" when taken)
async function mediaFreeName(dir, name) {
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  for (let i = 1; i < 500; i++) {
    const tryName = i === 1 ? name : `${base} (${i})${ext}`;
    try { await dir.getFileHandle(tryName); } catch (e) { if (e && e.name === 'NotFoundError') return tryName; throw e; }
  }
  return `${base} ${Date.now()}${ext}`;
}

// Keep a file: where = 'inside' → { src: 'asset:…' }; 'access' → { file: { where, name, id } } (in the access folder)
export async function storeMediaFile(file, where) {
  const name = String(file.name || 'media').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'media';
  if (where !== 'access') return { src: putImage(await mediaReadDataUrl(mediaTyped(file, name, file.type))) };
  const place = mediaAccessPlace();
  if (place === 'local') {
    const dir = extraLocalHandle('access');
    const free = await mediaFreeName(dir, name);
    const handle = await dir.getFileHandle(free, { create: true });
    const w = await handle.createWritable();
    await w.write(file);
    await w.close();
    return { file: { where: 'local', name: free } };
  }
  if (place === 'drive') {
    const folder = getExtraFolders().access.drive;
    const info = await CreateDriveLargeFile(name, file, file.type || 'application/octet-stream', folder.id);
    return { file: { where: 'drive', name: info.name || name, id: info.id } };
  }
  const e = new Error(place === 'local-asleep' ? 'Allow your access folder first (Connect menu → Access folder → Allow).' : 'Connect your access folder first (Connect menu → Access folder).');
  e.needsFolder = true;
  throw e;
}

const mediaUrls = new Map(); // 'local:name' / 'drive:id' → "blob:" address (made once per visit)

// The address for <video src> / <img src> ('' when there is nothing). Throws with a plain message when the
// access folder must be allowed / connected first.
export async function mediaPlayUrl(block) {
  if (block.src) return imageUrl(block.src);
  const f = block.file;
  if (!f || !f.name) return '';
  const key = `${f.where}:${f.where === 'drive' ? f.id : f.name}`;
  if (mediaUrls.has(key)) return mediaUrls.get(key);
  const blob = mediaTyped(await mediaFileBlob(f), f.name, block.mime);
  const url = URL.createObjectURL(blob);
  mediaUrls.set(key, url);
  return url;
}

async function mediaFileBlob(f) {
  if (f.where === 'drive') {
    if (!f.id) throw new Error('This video\'s Google Drive file is not known.');
    return ReadDriveFileBlob(f.id);
  }
  const dir = extraLocalHandle('access');
  if (!dir) {
    const e = new Error(getExtraFolders().access.localName ? 'This video is in your access folder: allow it first (Connect menu → Access folder → Allow).' : 'This video is in your access folder: connect it first (Connect menu → Access folder).');
    e.needsFolder = true;
    throw e;
  }
  try { return await (await dir.getFileHandle(f.name)).getFile(); } catch (_) {
    throw new Error(`“${f.name}” is no longer in your access folder.`);
  }
}

// Copies of notes for an HTML file: every Media block's file from the access folder put INSIDE (block.src), so the
// HTML plays on its own. Returns { notes, missing } (missing: names that could not be read — they stay links).
export async function embedMediaInCopies(notes) {
  const copies = JSON.parse(JSON.stringify(notes || []));
  const missing = [];
  for (const n of copies) {
    for (const b of (n.blocks || [])) {
      if (!b || b.type !== 'media' || b.src || !b.file) continue;
      try { b.src = putImage(await mediaReadDataUrl(await mediaFileBlob(b.file))); delete b.file; } catch (_) { missing.push(b.file.name); }
    }
  }
  return { notes: copies, missing };
}

// Does any of these notes keep a video in the access folder?
export function notesHaveAccessMedia(notes) {
  return (notes || []).some(n => (n.blocks || []).some(b => b && b.type === 'media' && !b.src && b.file));
}
