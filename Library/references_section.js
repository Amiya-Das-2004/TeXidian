// references_section.js — the automatic References list at the end of a note (owner, 2026-12-24; library step 3;
// the old app's K_References/03_References_Section.js). It is not a block: it is made again from the note's
// citations each time the note is drawn and while you type (a moment after), and lists only the papers the
// note cites — numbered in cited order ([1] …, IEEE-like) or, for the author styles, alphabetical (APA-like).
// Each: its text, DOI / Link. A key not in the library: "key — not in your library".
// Settings per note (the floating toolbar's # menu): note.references = { hidden, heading, links }.
// drawReferences(holder, note) · noteReferenceSettings(note) · goToReference(key)

import { buildReferenceList, referenceMarkupToHtml } from './reference_format.js';
import { findLibraryEntry } from './library_store.js';
import { openPaperPdf, paperHasPdf } from './pdf_open.js';

export const REFERENCES_CSS = `
  .note-refs { margin: 2.2em 0 1em; padding-top: 1em; border-top: 1px solid var(--border); font-family: var(--font-note); color: var(--text); }
  .note-refs-head { margin: 0 0 0.7em; font: 700 1.25em/1.3 var(--font-ui); color: var(--text); }
  .note-refs ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.55em; }
  .note-refs li { display: flex; gap: 0.6em; font-size: 0.94em; line-height: 1.55; border-radius: 6px; padding: 2px 4px; transition: background 0.4s; }
  .note-refs li.is-lit { background: rgba(56, 189, 248, 0.18); }
  .note-refs-n { flex-shrink: 0; min-width: 2.2em; color: #38bdf8; font-weight: 600; }
  .note-refs-text { min-width: 0; overflow-wrap: anywhere; }
  .note-refs-links { white-space: nowrap; font: 12px var(--font-ui); margin-left: 0.4em; }
  .note-refs-links a { color: var(--accent); text-decoration: none; margin-right: 0.6em; }
  .note-refs-links a:hover { text-decoration: underline; }
  .note-refs-miss { color: #ef4444; }
`;

function refsHtmlEscape(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function noteReferenceSettings(note) {
  const r = (note && note.references && typeof note.references === 'object') ? note.references : {};
  const s = r.settings && typeof r.settings === 'object' ? { ...r.settings, ...r } : r; // (old notes: references.settings)
  return { hidden: Boolean(s.hidden), heading: typeof s.heading === 'string' && s.heading.trim() ? s.heading.trim() : 'References', links: s.links !== false && s.showDoi !== false };
}

function refsStyle() {
  if (document.getElementById('note-refs-style')) return;
  const style = document.createElement('style');
  style.id = 'note-refs-style';
  style.textContent = REFERENCES_CSS;
  document.head.appendChild(style);
}

// Put (or update, or take away) the list at the end of holder
export function drawReferences(holder, note) {
  if (!holder) return;
  refsStyle();
  let sec = holder.querySelector(':scope > .note-refs');
  const set = noteReferenceSettings(note);
  const list = set.hidden ? [] : buildReferenceList(note);
  if (!list.length) { if (sec) sec.remove(); return; }
  if (!sec) {
    sec = document.createElement('section');
    sec.className = 'note-refs';
    sec.contentEditable = 'false';
    holder.appendChild(sec);
  } else if (sec !== holder.lastElementChild) holder.appendChild(sec);
  sec.innerHTML = `<h2 class="note-refs-head">${refsHtmlEscape(set.heading)}</h2><ol>${list.map((x) => {
    const pdf = x.entry && paperHasPdf(x.entry) ? `<a href="#" data-ref-pdf="${refsHtmlEscape(x.entry.key)}" title="Open the PDF beside the note">PDF</a>` : '';
    const links = set.links && (x.doi || x.url || pdf) ? `<span class="note-refs-links">${pdf}${x.doi ? `<a href="https://doi.org/${refsHtmlEscape(encodeURI(x.doi))}" target="_blank" rel="noopener">DOI</a>` : ''}${x.url ? `<a href="${refsHtmlEscape(x.url)}" target="_blank" rel="noopener">Link</a>` : ''}</span>` : '';
    const n = x.number ? `[${x.number}]` : (x.entry ? '' : '[?]');
    return `<li data-ref-key="${refsHtmlEscape(String(x.key).toLowerCase())}">${n ? `<span class="note-refs-n">${n}</span>` : ''}<span class="note-refs-text">${x.entry
      ? referenceMarkupToHtml(x.text) : `<span class="note-refs-miss">${refsHtmlEscape(x.key)} — not in your library</span>`}${links}</span></li>`;
  }).join('')}</ol>`;
}

// A click on "PDF" in the list opens it beside the note
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('[data-ref-pdf]');
  if (!a) return;
  e.preventDefault();
  openPaperPdf(findLibraryEntry(a.dataset.refPdf));
});

// Scroll to a paper's line in the list and light it up briefly → true when it is there
export function goToReference(key) {
  const li = document.querySelector(`.note-page .note-refs li[data-ref-key="${CSS.escape(String(key).toLowerCase())}"]`);
  if (!li) return false;
  li.scrollIntoView({ block: 'center', behavior: 'smooth' });
  li.classList.add('is-lit');
  setTimeout(() => li.classList.remove('is-lit'), 1800);
  return true;
}
