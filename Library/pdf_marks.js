// pdf_marks.js — links into papers and highlights (owner, 2026-12-24; library step 5; the old app's
// N_PDF_Reader/04_Pdf_Annotations.js). Kept in Library.json, never in the PDF:
//   pdfAnnotations = [{ id, key, page, rects: [{ p, x, y, w, h }], text, color: null | 'yellow' | 'green' | 'blue' | 'red', created }]
//     key   = the paper's BibTeX key (renaming / moving the PDF never breaks a link)
//     rects = boxes as parts of the page (0–1, from the top-left); p = the page of each box
//     color = a lasting highlight (null: only lit up when its link is opened)
//   pdfLinkStyle = 'quote-cite' | 'cite' | 'quote' — how a copied link reads in a note
// A link in a note is a normal Markdown link: [“quote” — Sigmund 2001, p. 3](pdf:sig01#pa_xxx)
// pdfMarksFor(key) · pdfMark(id) · addPdfMark({ key, rects, text, color }) · setPdfMarkColor(id, c) · removePdfMark(id) ·
// pdfLinkStyle() · setPdfLinkStyle(s) · pdfLinkText(mark) · parsePdfLink(url) → { key, id } | null

import { getLibraryPart, setLibraryPart, findLibraryEntry } from './library_store.js';

export const PDF_MARK_COLORS = { yellow: '#facc15', green: '#4ade80', blue: '#60a5fa', red: '#f87171' };
export const PDF_LINK_STYLES = [['quote-cite', '“Quote” — Sigmund 2001, p. 3'], ['cite', 'Sigmund 2001, p. 3'], ['quote', '“Quote”']];
const PDF_QUOTE_MAX = 90;

function pdfMarksAll() {
  const v = getLibraryPart('pdfAnnotations', []);
  return Array.isArray(v) ? v : [];
}

export function pdfMarksFor(key) {
  const k = String(key || '').toLowerCase();
  return pdfMarksAll().filter(a => String(a.key || '').toLowerCase() === k);
}

export function pdfMark(id) {
  return pdfMarksAll().find(a => a.id === id) || null;
}

export function addPdfMark({ key, rects = [], text = '', color = null }) {
  const mark = { id: `pa_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, key, page: rects[0] ? rects[0].p : 1, rects, text: String(text || '').trim(), color, created: Date.now() };
  setLibraryPart('pdfAnnotations', [...pdfMarksAll(), mark]);
  return mark;
}

export function setPdfMarkColor(id, color) {
  setLibraryPart('pdfAnnotations', pdfMarksAll().map(a => (a.id === id ? { ...a, color: color || null } : a)));
}

export function removePdfMark(id) {
  setLibraryPart('pdfAnnotations', pdfMarksAll().filter(a => a.id !== id));
}

export function pdfLinkStyle() {
  const s = getLibraryPart('pdfLinkStyle', 'quote-cite');
  return PDF_LINK_STYLES.some(([k]) => k === s) ? s : 'quote-cite';
}

export function setPdfLinkStyle(s) {
  setLibraryPart('pdfLinkStyle', PDF_LINK_STYLES.some(([k]) => k === s) ? s : 'quote-cite');
}

// "Sigmund 2001"
function pdfShortCite(key) {
  const e = findLibraryEntry(key);
  if (!e) return String(key || '?');
  const first = String(e.author || e.editor || '').split(/\s+and\s+/i)[0].replace(/[{}\\]/g, '').trim();
  const surname = first.includes(',') ? first.split(',')[0].trim() : (first.split(/\s+/).pop() || '');
  return `${surname || e.key}${e.year ? ` ${e.year}` : ''}`;
}

// Text that is safe in a Markdown link's [ … ]: no brackets, backslashes, $ or line breaks
function pdfSafe(text) {
  return String(text || '').replace(/[[\]]/g, '').replace(/\\/g, '/').replace(/\$/g, 'S').replace(/\s+/g, ' ').trim();
}

// The text to paste into a note for a mark (in the chosen style)
export function pdfLinkText(mark, style = pdfLinkStyle()) {
  const pages = [...new Set((mark.rects || []).map(r => r.p))].sort((a, b) => a - b);
  const where = pages.length > 1 ? `pp. ${pages[0]}–${pages[pages.length - 1]}` : `p. ${pages[0] || mark.page}`;
  const cite = pdfSafe(`${pdfShortCite(mark.key)}, ${where}`);
  let quote = pdfSafe(mark.text);
  if (quote.length > PDF_QUOTE_MAX) quote = `${quote.slice(0, quote.slice(0, PDF_QUOTE_MAX).lastIndexOf(' ') || PDF_QUOTE_MAX).trim()} …`;
  const shown = style === 'cite' || !quote ? cite : style === 'quote' ? `“${quote}”` : `“${quote}” — ${cite}`;
  return `[${shown}](pdf:${encodeURIComponent(mark.key)}#${mark.id})`;
}

export function parsePdfLink(url) {
  const m = /^pdf:([^#\s]+)(?:#(\S+))?$/i.exec(String(url || '').trim());
  return m ? { key: decodeURIComponent(m[1]), id: m[2] || '' } : null;
}
