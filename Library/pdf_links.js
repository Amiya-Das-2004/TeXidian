// pdf_links.js — following a link from a note back into the paper (owner, 2026-12-24; library step 5; the old app's
// N_PDF_Reader/07_Pdf_Links.js). A link copied in the PDF reader is a Markdown link [“quote” — Sigmund 2001, p. 3]
// (pdf:sig01#pa_xxx); clicking it (reading mode; editing: Ctrl+click) opens that paper's PDF beside the note,
// scrolled to the spot, which lights up. A link whose mark was removed still opens the paper.

import { findLibraryEntry } from './library_store.js';
import { pdfMark, parsePdfLink } from './pdf_marks.js';
import { openPaperPdf } from './pdf_open.js';
import { showToast } from '../src/Common/toast.js';

document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href^="pdf:"]');
  if (!a) return;
  e.preventDefault(); // (never let the browser try a "pdf:" address)
  if (a.closest('[contenteditable="true"]') && !(e.ctrlKey || e.metaKey)) return; // editing: a click puts the cursor there
  e.stopPropagation();
  const link = parsePdfLink(a.getAttribute('href'));
  if (!link) return;
  const entry = findLibraryEntry(link.key);
  if (!entry) { showToast(`“${link.key}” is not in your library`, 'error'); return; }
  openPaperPdf(entry, { target: link.id ? pdfMark(link.id) : null });
}, true);
