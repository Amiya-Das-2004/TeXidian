// pdf_files.js — paper PDFs in your document folder on this computer (owner, 2026-12-24; library step 4a; the old
// app's J_Paper_PDFs/03_Local_PDF_Folder.js). The document folder is the one connected in the Connect menu
// (extra_folders.js). Its PDFs (sub-folders too) are listed once per visit ("Find PDFs" lists them again).
// A paper's PDF is kept as paper.pdf = { local: 'sub/folder/Name.pdf', name } in Library.json (only the
// place — never the PDF itself).
//   localPdfFolder() → { handle, name, ready } · allowLocalPdfFolder() (from a click: asks the browser again)
//   listLocalPdfs(fresh) → [{ path, name }] · findPdfFor(entry, list) → best { path, name } or null
//   readLocalPdf(path) → File or null · pdfPathOf(handle) → the path of a chosen file inside the folder, or ''

import { getExtraFolders, extraLocalHandle, allowExtraLocal } from '../src/Notes_Data/extra_folders.js';
import { scorePaperFile } from './paper_name.js';

let pdfList = null; // [{ path, name }] of this visit
let pdfListFrom = null;

export function localPdfFolder() {
  const f = getExtraFolders().documents;
  return { handle: extraLocalHandle('documents'), name: f.localName || '', ready: Boolean(f.localReady) };
}

// After a browser restart the folder must be allowed again — only from a click
export async function allowLocalPdfFolder() {
  if (extraLocalHandle('documents')) return true;
  if (!getExtraFolders().documents.localName) return false;
  try { return await allowExtraLocal('documents'); } catch (_) { return false; }
}

async function pdfWalk(dir, prefix, out, depth) {
  if (depth > 8) return;
  for await (const [name, h] of dir.entries()) {
    if (name.startsWith('.')) continue;
    if (h.kind === 'directory') await pdfWalk(h, `${prefix}${name}/`, out, depth + 1);
    else if (/\.pdf$/i.test(name)) out.push({ path: `${prefix}${name}`, name });
  }
}

export async function listLocalPdfs(fresh = false) {
  const dir = extraLocalHandle('documents');
  if (!dir) return [];
  if (!fresh && pdfList && pdfListFrom === dir) return pdfList;
  const out = [];
  try { await pdfWalk(dir, '', out, 0); } catch (e) { console.warn('[pdf] could not list the document folder:', e); }
  pdfList = out;
  pdfListFrom = dir;
  return out;
}

// The best-fitting PDF for a paper (the naming scheme exactly, or its title + first author, or its key)
export function findPdfFor(entry, list) {
  let best = null;
  let bestScore = 0;
  (list || []).forEach((f) => {
    const s = scorePaperFile(entry, f.name);
    if (s > bestScore) { best = f; bestScore = s; }
  });
  return best;
}

export async function readLocalPdf(path) {
  const dir = extraLocalHandle('documents');
  if (!dir || !path) return null;
  try {
    const parts = String(path).split('/').filter(Boolean);
    let d = dir;
    for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p);
    const fh = await d.getFileHandle(parts[parts.length - 1]);
    return await fh.getFile();
  } catch (_) {
    return null; // moved or deleted
  }
}

// A file chosen with the browser's file box: its path inside the document folder ('' when outside it)
export async function pdfPathOf(fileHandle) {
  const dir = extraLocalHandle('documents');
  if (!dir || !fileHandle || typeof dir.resolve !== 'function') return '';
  try {
    const parts = await dir.resolve(fileHandle);
    return parts ? parts.join('/') : '';
  } catch (_) { return ''; }
}
