// pdf_open.js — open a paper's PDF, and link / find PDFs (owner, 2026-12-24; library step 4a; the old app's
// J_Paper_PDFs/05_PDF_Open.js). Order: the PDF in your document folder on this computer (instant, offline) →
// the paper's DOI page → its web link. (Google Drive comes in step 4b.)
// openPaperPdf(entry) · paperHasPdf(entry) · linkPaperPdf(entry) · findPdfsForLibrary() → { found, without }

import { showToast } from '../src/Common/toast.js';
import { localPdfFolder, allowLocalPdfFolder, listLocalPdfs, findPdfFor, readLocalPdf, pdfPathOf } from './pdf_files.js';
import { getLibraryEntries, setPaperPdf, setPaperPdfs } from './library_store.js';
import { BibEntryDoi, BibEntryLink } from './bibtex_parser.js';
import { openPdfReader } from './pdf_reader.js';

export function paperHasPdf(entry) {
  return Boolean(entry && entry.pdf && entry.pdf.local);
}

function pdfOpenWeb(entry) {
  const doi = BibEntryDoi(entry);
  const link = BibEntryLink(entry);
  const url = doi ? `https://doi.org/${encodeURI(doi)}` : link;
  if (!url) return false;
  window.open(url, '_blank', 'noopener');
  return true;
}

// From a click (the browser may ask to allow the document folder again)
export async function openPaperPdf(entry) {
  if (!entry) return;
  if (paperHasPdf(entry)) {
    const ok = localPdfFolder().ready || await allowLocalPdfFolder();
    const file = ok ? await readLocalPdf(entry.pdf.local) : null;
    if (file) {
      openPdfReader({ file, title: entry.pdf.name || entry.key });
      return;
    }
    showToast(ok ? `“${entry.pdf.name}” is no longer in your document folder — use Find PDFs or Link PDF in the Library` : 'Allow your document folder first (Connect menu)', 'error', 4500);
    return;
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

// Link a PDF by hand: choose it in the browser's file box (it must be inside the document folder)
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
  setPaperPdf(entry.id || entry.key, { local: path, name: handles[0].name });
  showToast(`PDF linked: ${handles[0].name}`);
}

export function unlinkPaperPdf(entry) {
  setPaperPdf(entry.id || entry.key, null);
  showToast('PDF unlinked (the file is not touched)');
}

// Look through the document folder (and its sub-folders) for the papers' PDFs
export async function findPdfsForLibrary() {
  if (!(await pdfNeedFolder())) return null;
  const list = await listLocalPdfs(true);
  const paths = new Set(list.map(f => f.path));
  const found = new Map();
  let without = 0;
  getLibraryEntries().forEach((e) => {
    if (paperHasPdf(e) && paths.has(e.pdf.local)) return; // linked and still there
    const hit = findPdfFor(e, list);
    if (hit) found.set(e.id || e.key, { local: hit.path, name: hit.name }); else without++;
  });
  setPaperPdfs(found);
  return { found: found.size, without, files: list.length };
}
