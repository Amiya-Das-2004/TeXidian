// suggest.js — suggestions while you type, wherever you type in a note (owner, 2026-12-26: "where ever suitable apply
// auto suggest"): text blocks, headings, captions, callout titles, table code, the References title …
//   [[…        → your notes (Enter puts "Title]]")              (text blocks / headings: their own [[ box already)
//   \cite{…    → the library's papers (key, author, year)        (text blocks: their own \cite box already)
//   \fig{ \eq{ \eqref{ \table{ \ref{ …  → the tags used in this note (figures, equations, tables)
//   ](…        → web links: your bookmarks and the links already in your notes  ([text](url) links)
// ↑ ↓ choose · Enter / Tab put it in · Esc closes. Typing on filters it; a click elsewhere closes it.
// Text inputs and table code are found by themselves (one listener for the whole page); text blocks and headings
// hand their raw text through el._suggestRaw = { get(), sel() → { start, end }, apply(raw, caret) } (or _citeRaw).
// maybeShowSuggest(el, { skip: ['wiki', 'cite'] }) · handleSuggestKeydown(e, el) → true when it used the key

import { NotesState } from '../../src/Notes_Data/notes_state.js';
import { openNoteId } from '../Note_Page/note_page.js';
import { getLibraryEntries } from '../../Library/library_store.js';
import { BookmarkState } from '../../Bookmark/00_State.js';

const SUGGEST_CSS = `
  .tx-suggest { position: fixed; z-index: 260; min-width: 220px; max-width: min(440px, calc(100vw - 16px)); max-height: 260px; overflow-y: auto;
    padding: 4px; border-radius: 10px; border: 1px solid var(--border); background: var(--card); color: var(--text);
    box-shadow: 0 14px 36px rgba(0,0,0,0.35); font: 13px var(--font-ui); scrollbar-width: thin; }
  .tx-suggest-head { padding: 4px 8px 3px; font: 700 10.5px var(--font-ui); letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-dim); }
  .tx-suggest-item { display: flex; flex-direction: column; gap: 1px; padding: 6px 8px; border-radius: 7px; cursor: pointer; }
  .tx-suggest-item.is-on { background: var(--accent-soft); }
  .tx-suggest-item b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tx-suggest-item small { color: var(--text-dim); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tx-suggest-none { padding: 8px; color: var(--text-dim); font-style: italic; font-size: 12px; }
`;

let sgEl = null;
let sgCtx = null; // { el, kind, at (where the typed part starts), end, items, active }

function sgStyle() {
  if (document.getElementById('tx-suggest-style')) return;
  const st = document.createElement('style');
  st.id = 'tx-suggest-style';
  st.textContent = SUGGEST_CSS;
  document.head.appendChild(st);
}

function sgEsc(t) {
  return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// The field's raw text and cursor (an <input> / <textarea>, or a block that hands them over)
function sgAdapter(el) {
  if (!el) return null;
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
    return {
      get: () => el.value,
      sel: () => ({ start: el.selectionStart, end: el.selectionEnd }),
      apply: (raw, caret) => { el.value = raw; el.setSelectionRange(caret, caret); el.dispatchEvent(new Event('input', { bubbles: true })); },
    };
  }
  return el._suggestRaw || el._citeRaw || null;
}

// ---------- what can be suggested ----------

function sgNotes(q, forNote = null) {
  const l = q.toLowerCase();
  const here = forNote ? forNote.id : openNoteId();
  return (NotesState.notes || []).filter(n => n.id !== here && String(n.title || '').toLowerCase().includes(l))
    .sort((a, b) => (String(a.title).toLowerCase().startsWith(l) ? 0 : 1) - (String(b.title).toLowerCase().startsWith(l) ? 0 : 1))
    .slice(0, 30).map(n => ({ label: n.title || 'Untitled', hint: n.folder || '', put: n.title || 'Untitled' }));
}

function sgPapers(q) {
  const l = q.toLowerCase();
  return getLibraryEntries().filter(e => `${e.key} ${e.author || ''} ${e.title || ''} ${e.year || ''}`.toLowerCase().includes(l))
    .sort((a, b) => (String(a.key).toLowerCase().startsWith(l) ? 0 : 1) - (String(b.key).toLowerCase().startsWith(l) ? 0 : 1))
    .slice(0, 30).map(e => ({ label: e.key, hint: [String(e.author || '').split(/\s+and\s+/)[0], e.year, e.title].filter(Boolean).join(' · '), put: e.key }));
}

// Tags in the open note: kind 'fig' | 'eq' | 'table'
function sgTags(kind, q, forNote = null) {
  const note = forNote || (NotesState.notes || []).find(n => n.id === openNoteId());
  if (!note) return [];
  const out = [];
  const add = (tag, hint) => { const t = String(tag || '').trim(); if (t && !out.some(o => o.put === t)) out.push({ label: t, hint, put: t }); };
  (note.blocks || []).forEach((b) => {
    if (!b) return;
    const figs = ['image', 'tikz', 'svg', 'three', 'mermaid', 'desmos', 'media'];
    if ((kind === 'fig' || kind === 'ref') && figs.includes(b.type)) add(b.tag, `figure · ${b.type}${b.caption ? ` · ${b.caption}` : ''}`);
    if ((kind === 'eq' || kind === 'ref') && b.type === 'equation') {
      add(b.tag, `equation · ${String(b.tex || '').slice(0, 40)}`);
      (String(b.tex || '').match(/\\label\{([^}]+)\}/g) || []).forEach(m => add(m.slice(7, -1), `equation · ${String(b.tex || '').slice(0, 40)}`));
    }
    if ((kind === 'table' || kind === 'ref') && (b.type === 'table' || b.type === 'tables')) add(b.tag, 'table');
  });
  const l = q.toLowerCase();
  return out.filter(o => o.put.toLowerCase().includes(l)).slice(0, 30);
}

// Web links: bookmarks + links already written in notes
function sgUrls(q) {
  const l = q.toLowerCase();
  const seen = new Set();
  const out = [];
  ((BookmarkState && BookmarkState.bookmarks) || []).forEach((b) => {
    const url = String(b.url || '').trim();
    if (!url || seen.has(url)) return;
    seen.add(url);
    out.push({ label: b.title || url, hint: url, put: url });
  });
  (NotesState.notes || []).forEach(n => (n.blocks || []).forEach((b) => {
    const text = [b && b.content, b && b.title, b && b.caption].filter(x => typeof x === 'string').join(' ');
    (text.match(/https?:\/\/[^\s)<>"\]]+/g) || []).forEach((url) => { if (!seen.has(url)) { seen.add(url); out.push({ label: url, hint: `in “${n.title}”`, put: url }); } });
  }));
  return out.filter(o => `${o.label} ${o.put}`.toLowerCase().includes(l)).slice(0, 30);
}

// What is being typed just before the cursor → { kind, at, query } or null
function sgContext(raw, caret, skip) {
  const before = raw.slice(0, caret);
  let m;
  if (!skip.includes('wiki') && (m = /\[\[([^\]\n|^]*)$/.exec(before))) return { kind: 'wiki', at: caret - m[1].length, query: m[1] };
  if (!skip.includes('cite') && (m = /\\cite\{(?:[^{}\n]*,\s*)?([^{},\s]*)$/.exec(before))) return { kind: 'cite', at: caret - m[1].length, query: m[1] };
  if ((m = /\\(fig|eq|eqref|table|ref)\{([^{}\s]*)$/.exec(before))) return { kind: m[1] === 'eqref' ? 'eq' : m[1], at: caret - m[2].length, query: m[2] };
  if ((m = /\]\(([^\s)]*)$/.exec(before))) return { kind: 'url', at: caret - m[1].length, query: m[1] };
  return null;
}

const SG_HEADS = { wiki: 'Notes', cite: 'Papers (library)', fig: 'Figures in this note', eq: 'Equations in this note', table: 'Tables in this note', ref: 'Tags in this note', url: 'Links (bookmarks and notes)' };

// The same suggestions for scripts (window.TeXidianAPI.suggest): kind 'notes' | 'papers' | 'fig' | 'eq' | 'table' |
// 'tags' (all three) | 'links'; note = the note whose tags (and which is left out of 'notes'), else the open one
export function suggestionList(kind, query = '', note = null) {
  const k = { notes: 'wiki', wiki: 'wiki', papers: 'cite', cite: 'cite', links: 'url', url: 'url', tags: 'ref', ref: 'ref', fig: 'fig', eq: 'eq', eqref: 'eq', table: 'table' }[String(kind)];
  if (!k) throw new Error(`Unknown kind "${kind}": notes, papers, fig, eq, table, tags or links.`);
  const q = String(query || '');
  if (k === 'wiki') return sgNotes(q, note);
  if (k === 'cite') return sgPapers(q);
  if (k === 'url') return sgUrls(q);
  return sgTags(k, q, note);
}

function sgItems(kind, q) {
  if (kind === 'wiki') return sgNotes(q);
  if (kind === 'cite') return sgPapers(q);
  if (kind === 'url') return sgUrls(q);
  return sgTags(kind, q);
}

// ---------- the box ----------

export function hideSuggest() {
  if (sgEl) sgEl.style.display = 'none';
  sgCtx = null;
}

function sgDraw() {
  if (!sgCtx) return;
  sgStyle();
  if (!sgEl) {
    sgEl = document.createElement('div');
    sgEl.className = 'tx-suggest';
    sgEl.setAttribute('role', 'listbox');
    sgEl.addEventListener('mousedown', e => e.preventDefault()); // the cursor stays in the field
    sgEl.addEventListener('click', (e) => { const it = e.target.closest('[data-i]'); if (it && sgCtx) { sgCtx.active = Number(it.dataset.i); sgAccept(); } });
    document.body.appendChild(sgEl);
  }
  const { items, active, kind } = sgCtx;
  sgEl.innerHTML = `<div class="tx-suggest-head">${SG_HEADS[kind]}</div>${items.length
    ? items.map((it, i) => `<div class="tx-suggest-item${i === active ? ' is-on' : ''}" data-i="${i}" role="option"><b>${sgEsc(it.label)}</b>${it.hint ? `<small>${sgEsc(it.hint)}</small>` : ''}</div>`).join('')
    : `<div class="tx-suggest-none">${kind === 'url' ? 'No bookmarks or links yet' : (kind === 'cite' ? 'No paper matches' : 'Nothing matches')}</div>`}`;
  sgEl.style.display = 'block';
  // under the field (inputs) or under the cursor (blocks)
  let r = null;
  const el = sgCtx.el;
  if (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') {
    const s = window.getSelection();
    if (s && s.rangeCount) { const rr = s.getRangeAt(0).getBoundingClientRect(); if (rr.width || rr.height || rr.top) r = rr; }
  }
  if (!r) r = el.getBoundingClientRect();
  const h = sgEl.offsetHeight;
  const w = sgEl.offsetWidth;
  const top = r.bottom + 4 + h > window.innerHeight ? Math.max(4, r.top - h - 4) : r.bottom + 4;
  sgEl.style.top = `${top}px`;
  sgEl.style.left = `${Math.max(4, Math.min(window.innerWidth - w - 4, r.left))}px`;
  const on = sgEl.querySelector('.is-on');
  if (on) on.scrollIntoView({ block: 'nearest' });
}

function sgAccept() {
  if (!sgCtx || !sgCtx.items.length) return;
  const api = sgAdapter(sgCtx.el);
  if (!api) return;
  const raw = api.get();
  const sel = api.sel() || { start: raw.length };
  const it = sgCtx.items[sgCtx.active] || sgCtx.items[0];
  let after = raw.slice(sel.start).replace(/^[^\s\]}),]*/, ''); // the rest of the word typed in place is replaced
  let put = it.put;
  if (sgCtx.kind === 'wiki') { put += ']]'; if (after.startsWith(']]')) after = after.slice(2); }
  else if (sgCtx.kind === 'url') { put += ')'; if (after.startsWith(')')) after = after.slice(1); }
  else { put += '}'; if (after.startsWith('}')) after = after.slice(1); }
  let next = raw.slice(0, sgCtx.at) + put + after;
  let caret = sgCtx.at + put.length;
  if (sgCtx.kind !== 'wiki' && sgCtx.kind !== 'url') { // inside $…$: close the maths when no "$" follows on this line
    const line = raw.slice(raw.lastIndexOf('\n', sgCtx.at - 1) + 1, sgCtx.at);
    const open = (line.replace(/\\\$/g, '').match(/\$/g) || []).length % 2 === 1;
    const rest = after.split('\n')[0];
    if (open && !rest.includes('$')) { next = raw.slice(0, sgCtx.at) + put + '$' + after; caret += 1; }
    else if (open && rest.startsWith('$')) caret += 1; // step past the "$" that is there
  }
  hideSuggest();
  api.apply(next, caret);
}

// After typing in a field: show / update / hide the box. skip: kinds this field shows its own box for.
export function maybeShowSuggest(el, { skip = [] } = {}) {
  const api = sgAdapter(el);
  if (!api) return;
  const raw = api.get();
  const sel = api.sel();
  if (!sel || sel.start !== sel.end) { hideSuggest(); return; }
  const ctx = sgContext(raw, sel.start, skip);
  if (!ctx) { hideSuggest(); return; }
  const same = sgCtx && sgCtx.el === el && sgCtx.at === ctx.at && sgCtx.kind === ctx.kind;
  sgCtx = { el, kind: ctx.kind, at: ctx.at, items: sgItems(ctx.kind, ctx.query), active: same ? Math.min(sgCtx.active, 29) : 0 };
  if (sgCtx.active >= sgCtx.items.length) sgCtx.active = 0;
  sgDraw();
}

export function handleSuggestKeydown(e, el) {
  if (!sgCtx || sgCtx.el !== el || !sgEl || sgEl.style.display === 'none') return false;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hideSuggest(); return true; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    e.stopPropagation();
    const n = sgCtx.items.length;
    if (n) sgCtx.active = (sgCtx.active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
    sgDraw();
    return true;
  }
  if ((e.key === 'Enter' || e.key === 'Tab') && sgCtx.items.length) {
    e.preventDefault();
    e.stopPropagation();
    sgAccept();
    return true;
  }
  return false;
}

// ---------- text inputs and table code: found by themselves ----------
// In a note (or a panel beside it): captions, callout titles, the References title, table code … — not tag boxes,
// searches or the other code boxes (TikZ, SVG, 3D, Mermaid, code, equations).
function sgEligible(t) {
  if (!t || !t.closest) return false;
  if (!t.closest('.note-page, .blk-dock-panel')) return false;
  if (t.tagName === 'TEXTAREA') return Boolean(t.closest('.blk-table'));
  if (t.tagName !== 'INPUT' || (t.type && t.type !== 'text')) return false;
  if (/tag/i.test(t.placeholder || '') || /tag/i.test(t.getAttribute('aria-label') || '')) return false;
  return true;
}

document.addEventListener('input', (e) => { if (sgEligible(e.target)) maybeShowSuggest(e.target); }, true);
document.addEventListener('keydown', (e) => { if (sgEligible(e.target)) handleSuggestKeydown(e, e.target); }, true);
document.addEventListener('focusout', (e) => { if (sgCtx && sgCtx.el === e.target) setTimeout(() => { if (sgCtx && document.activeElement !== sgCtx.el) hideSuggest(); }, 120); }, true);
window.addEventListener('scroll', () => { if (sgCtx) sgDraw(); }, true);
