// cite_card.js — click a citation ($\cite{key}$ → [1]) and a small card shows the paper(s) (owner, 2026-12-24;
// library step 2; the old app's cite popup): title, authors, year · journal, DOI / link, Copy key.
// Reading mode: a click; editing: Ctrl+click (a plain click puts the cursor there). Go to reference
// (when the note's References list shows it); Open PDF comes with step 4. Esc / a click elsewhere closes it.
// openCiteCard(keys, anchorElement)

import { findLibraryEntry } from './library_store.js';
import { BibEntryDoi, BibEntryLink } from './bibtex_parser.js';
import { showToast } from '../src/Common/toast.js';
import { setCiteClickHandler } from '../Notes/Writing_Engine/Math/math_engine.js';
import { goToReference } from './references_section.js';
import { openPaperPdf, paperHasPdf } from './pdf_open.js';

const CITE_CARD_CSS = `
  .cite-card { position: fixed; z-index: 240; width: min(380px, calc(100vw - 16px)); max-height: 60vh; overflow-y: auto; padding: 10px; border-radius: 12px;
    border: 1px solid var(--border); background: var(--card); box-shadow: 0 14px 34px rgba(0,0,0,0.35); display: flex; flex-direction: column; gap: 8px;
    font-family: var(--font-ui); scrollbar-width: thin; }
  .cite-card-one { display: flex; flex-direction: column; gap: 4px; padding: 4px 4px 6px; }
  .cite-card-one + .cite-card-one { border-top: 1px solid var(--border); padding-top: 10px; }
  .cite-card-top { display: flex; align-items: center; gap: 6px; }
  .cite-card-top code { font: 700 11.5px var(--font-code); color: var(--accent); background: var(--accent-soft); padding: 1px 7px; border-radius: 6px; }
  .cite-card-top button { margin-left: auto; height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text-secondary); font: 600 11px var(--font-ui); cursor: pointer; }
  .cite-card-top button:hover { border-color: var(--accent); color: var(--accent); }
  .cite-card-title { font: 600 14px/1.4 var(--font-note); color: var(--text); }
  .cite-card-meta { font: 12px/1.45 var(--font-ui); color: var(--text-secondary); }
  .cite-card-links { display: flex; gap: 12px; font: 12px var(--font-ui); }
  .cite-card-links a { color: var(--accent); text-decoration: none; }
  .cite-card-links a:hover { text-decoration: underline; }
  .cite-card-miss { font: 12.5px var(--font-ui); color: #ef4444; }
`;

let citeCardEl = null;

function citeCardEscape(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function citeCardShow(text) {
  return String(text || '').replace(/\\["'`^~=.]\{?([A-Za-z])\}?/g, '$1').replace(/\\&/g, '&').replace(/\\([A-Za-z]+)\s*/g, '$1').replace(/[{}]/g, '').replace(/~/g, ' ').trim();
}

function citeCardAuthors(text) {
  const names = citeCardShow(text).split(/\s+and\s+/i).map(n => n.trim()).filter(Boolean)
    .map(n => (n.includes(',') ? `${n.split(',').slice(1).join(' ').trim()} ${n.split(',')[0].trim()}`.trim() : n));
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : (names[0] || '');
}

export function closeCiteCard() {
  if (!citeCardEl) return;
  citeCardEl.remove();
  citeCardEl = null;
  document.removeEventListener('pointerdown', citeCardOutside, true);
  document.removeEventListener('keydown', citeCardEsc, true);
}

function citeCardOutside(e) {
  if (citeCardEl && !citeCardEl.contains(e.target) && !e.target.closest('[data-cite-keys]')) closeCiteCard();
}

function citeCardEsc(e) {
  if (e.key === 'Escape') { e.stopPropagation(); closeCiteCard(); }
}

export function openCiteCard(keys, anchor) {
  closeCiteCard();
  if (!document.getElementById('cite-card-style')) {
    const style = document.createElement('style');
    style.id = 'cite-card-style';
    style.textContent = CITE_CARD_CSS;
    document.head.appendChild(style);
  }
  const el = document.createElement('div');
  el.className = 'cite-card';
  el.innerHTML = keys.map((key) => {
    const e = findLibraryEntry(key);
    if (!e) return `<div class="cite-card-one"><div class="cite-card-top"><code>${citeCardEscape(key)}</code></div><div class="cite-card-miss">Not in your library — add its BibTeX in the Library.</div></div>`;
    const doi = BibEntryDoi(e);
    const link = BibEntryLink(e);
    const meta = [e.year, citeCardShow(e.journal), e.volume ? `vol. ${e.volume}` : '', e.pages ? `pp. ${String(e.pages).replace(/-+/g, '–')}` : ''].filter(Boolean).join(' · ');
    const inList = document.querySelector(`.note-page .note-refs li[data-ref-key="${CSS.escape(String(e.key).toLowerCase())}"]`);
    return `<div class="cite-card-one"><div class="cite-card-top"><code>${citeCardEscape(e.key)}</code>${inList ? `<button type="button" data-goref="${citeCardEscape(e.key)}" title="Scroll to it in the References list">Go to reference</button>` : ''}<button type="button" data-copy="${citeCardEscape(e.key)}" title="Copy the key"${inList ? ' style="margin-left:4px"' : ''}>Copy key</button>${paperHasPdf(e) ? `<button type="button" data-openpdf="${citeCardEscape(e.key)}" style="margin-left:4px" title="Open the PDF beside the note">Open PDF</button>` : ''}</div>
      ${e.title ? `<div class="cite-card-title">${citeCardEscape(citeCardShow(e.title))}</div>` : ''}
      ${e.author || e.editor ? `<div class="cite-card-meta">${citeCardEscape(citeCardAuthors(e.author || e.editor))}</div>` : ''}
      ${meta ? `<div class="cite-card-meta">${citeCardEscape(meta)}</div>` : ''}
      ${doi || link ? `<div class="cite-card-links">${doi ? `<a href="https://doi.org/${citeCardEscape(encodeURI(doi))}" target="_blank" rel="noopener">DOI</a>` : ''}${link ? `<a href="${citeCardEscape(link)}" target="_blank" rel="noopener">Link</a>` : ''}</div>` : ''}</div>`;
  }).join('');
  el.addEventListener('click', async (e) => {
    const op = e.target.closest('[data-openpdf]');
    if (op) { closeCiteCard(); openPaperPdf(findLibraryEntry(op.dataset.openpdf)); return; }
    const go = e.target.closest('[data-goref]');
    if (go) { closeCiteCard(); goToReference(go.dataset.goref); return; }
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); showToast('Key copied'); } catch (_) { showToast('Could not copy', 'error'); }
  });
  document.body.appendChild(el);
  const r = anchor.getBoundingClientRect();
  const left = Math.max(8, Math.min(r.left, window.innerWidth - el.offsetWidth - 8));
  const below = r.bottom + 6 + el.offsetHeight <= window.innerHeight - 8;
  el.style.left = `${left}px`;
  el.style.top = `${below ? r.bottom + 6 : Math.max(8, r.top - el.offsetHeight - 6)}px`;
  citeCardEl = el;
  setTimeout(() => document.addEventListener('pointerdown', citeCardOutside, true), 0);
  document.addEventListener('keydown', citeCardEsc, true);
}

setCiteClickHandler(openCiteCard);
window.addEventListener('hashchange', closeCiteCard);
