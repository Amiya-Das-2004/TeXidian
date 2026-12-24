// pdf_open.js — open a paper's PDF, and link / find PDFs (owner, 2026-12-24; library steps 4a–4b; the old app's
// J_Paper_PDFs/05_PDF_Open.js). A paper keeps only where its PDF is: pdf = { local: 'sub/Name.pdf', drive: { id,
// name }, name } (one or both). Opening, fastest first:
//   1. the PDF in your document folder on this computer (instant, offline)
//   2. the Google Drive PDF: the copy kept in this browser (instant, offline; a newer Drive version replaces it in
//      the background), else downloaded once and kept
//   3. the paper's DOI page · 4. its web link
// openPaperPdf(entry) · paperHasPdf(entry) · paperPdfWhere(entry) · linkPaperPdf(entry) · linkDrivePaperPdf(entry) ·
// unlinkPaperPdf(entry) · findPdfsForLibrary() → { found, without, files, driveNote }

import { showToast } from '../src/Common/toast.js';
import { localPdfFolder, allowLocalPdfFolder, listLocalPdfs, findPdfFor, readLocalPdf, pdfPathOf } from './pdf_files.js';
import { driveDocFolder, listDrivePdfs, pickDrivePdf, readDrivePdf, refreshDrivePdf } from './pdf_drive.js';
import { getLibraryEntries, setPaperPdf, setPaperPdfs } from './library_store.js';
import { BibEntryDoi, BibEntryLink } from './bibtex_parser.js';
import { openPdfReader } from './pdf_reader.js';
import { driveFullSearchOn } from '../Gdrive/drive_full_search.js';

export function paperHasPdf(entry) {
  const p = entry && entry.pdf;
  return Boolean(p && (p.local || (p.drive && p.drive.id)));
}

// 'Computer', 'Drive', 'Computer + Drive' or ''
export function paperPdfWhere(entry) {
  const p = (entry && entry.pdf) || {};
  return [p.local ? 'Computer' : '', p.drive && p.drive.id ? 'Drive' : ''].filter(Boolean).join(' + ');
}

function pdfOpenWeb(entry) {
  const doi = BibEntryDoi(entry);
  const link = BibEntryLink(entry);
  const url = doi ? `https://doi.org/${encodeURI(doi)}` : link;
  if (!url) return false;
  window.open(url, '_blank', 'noopener');
  return true;
}

// From a click (the browser may ask to allow the document folder, or Google to sign in)
// target: a mark (pdf_marks.js) — the reader scrolls to it and lights it up
export async function openPaperPdf(entry, { target = null } = {}) {
  if (!entry) return;
  const p = entry.pdf || {};
  const title = p.name || (p.drive && p.drive.name) || entry.key;
  if (p.local) {
    const ok = localPdfFolder().ready || (localPdfFolder().name && await allowLocalPdfFolder());
    const file = ok ? await readLocalPdf(p.local) : null;
    if (file) { openPdfReader({ file, title, key: entry.key, target }); return; }
    if (!(p.drive && p.drive.id)) {
      showToast(ok ? `“${p.name}” is no longer in your document folder — Find PDFs or Link PDF in the Library` : 'Allow your document folder first (Connect menu)', 'error', 4500);
      return;
    }
  }
  if (p.drive && p.drive.id) {
    try {
      showToast('Opening the PDF from Google Drive…', 'ok', 1800);
      const { file, fromCache } = await readDrivePdf(p.drive);
      const reader = await openPdfReader({ file, title, key: entry.key, target });
      if (fromCache) refreshDrivePdf(p.drive).then((newer) => { if (newer) showToast('A newer version of this PDF came from Google Drive — it opens next time', 'ok', 4000); });
      return reader;
    } catch (e) {
      showToast(`Google Drive: ${String((e && e.message) || e)}`, 'error', 5000);
      return;
    }
  }
  if (!pdfOpenWeb(entry)) showToast('No PDF for this paper yet — link one in the Library (⋯ → Link PDF), or Find PDFs', 'ok', 4000);
}

async function pdfNeedFolder() {
  const f = localPdfFolder();
  if (f.ready) return true;
  if (f.name && await allowLocalPdfFolder()) return true;
  showToast(f.name ? 'Allow your document folder first (Connect menu)' : 'Connect your document folder first: Connect menu → Document folder', 'error', 4500);
  return false;
}

// Link a PDF on this computer: the browser's file box (it must be inside the document folder)
export async function linkPaperPdf(entry) {
  if (!(await pdfNeedFolder())) return;
  if (typeof window.showOpenFilePicker !== 'function') { showToast('This browser can\'t choose files this way (use Chrome or Edge on a computer)', 'error'); return; }
  let handles;
  try {
    handles = await window.showOpenFilePicker({ types: [{ description: 'PDF', accept: { 'application/pdf': ['.pdf'] } }], startIn: localPdfFolder().handle, multiple: false });
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    throw e;
  }
  const path = await pdfPathOf(handles[0]);
  if (!path) { showToast(`Choose a PDF inside your document folder (${localPdfFolder().name})`, 'error', 4500); return; }
  setPaperPdf(entry.id || entry.key, { ...(entry.pdf || {}), local: path, name: handles[0].name });
  showToast(`PDF linked: ${handles[0].name}`);
}

// Link a PDF in Google Drive: Google's file window
export async function linkDrivePaperPdf(entry) {
  try {
    const picked = await pickDrivePdf(entry);
    if (!picked) return;
    setPaperPdf(entry.id || entry.key, { ...(entry.pdf || {}), drive: picked, name: (entry.pdf && entry.pdf.name) || picked.name });
    showToast(`PDF linked from Google Drive: ${picked.name}`);
  } catch (e) {
    showToast(String((e && e.message) || e), 'error', 5000);
  }
}

export function unlinkPaperPdf(entry) {
  setPaperPdf(entry.id || entry.key, null);
  showToast('PDF unlinked (the file is not touched)');
}

// Look through the document folder — on this computer and on Google Drive — for the papers' PDFs
export async function findPdfsForLibrary() {
  const f = localPdfFolder();
  const drive = driveDocFolder();
  if (!f.name && !drive) { showToast('Connect your document folder first: Connect menu → Document folder', 'error', 4500); return null; }
  const local = f.name && (f.ready || await allowLocalPdfFolder()) ? await listLocalPdfs(true) : [];
  let remote = [];
  let driveNote = '';
  if (drive) {
    try { remote = await listDrivePdfs(); } catch (e) { driveNote = `Google Drive: ${String((e && e.message) || e)}`; }
    if (!driveNote && !driveFullSearchOn()) driveNote = 'Google Drive shows TeXidian only the PDFs it already knows — turn on “Full folder search” (Connect → Document folder) to find them all, or use Link PDF from Drive';
  }
  const localPaths = new Set(local.map(x => x.path));
  const driveIds = new Set(remote.map(x => x.id));
  const found = new Map();
  let without = 0;
  getLibraryEntries().forEach((e) => {
    const p = { ...(e.pdf || {}) };
    let changed = false;
    if (local.length && !(p.local && localPaths.has(p.local))) {
      const hit = findPdfFor(e, local);
      if (hit) { p.local = hit.path; p.name = p.name || hit.name; changed = true; }
    }
    if (remote.length && !(p.drive && driveIds.has(p.drive.id))) {
      const hit = findPdfFor(e, remote);
      if (hit) { p.drive = { id: hit.id, name: hit.name }; p.name = p.name || hit.name; changed = true; }
    }
    if (changed) found.set(e.id || e.key, p);
    else if (!paperHasPdf(e)) without++;
  });
  setPaperPdfs(found);
  return { found: found.size, without, files: local.length + remote.length, driveNote };
}
