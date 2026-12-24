// cite_autocomplete.js — typing \cite{ in a text block suggests papers from your library (owner, 2026-12-24;
// library step 2; like the [[link]] suggestions). Search by key, title, author or year; ↑ ↓ choose, Enter /
// Tab put the key in, Esc closes. \cite{a, b} — after a comma it suggests again.
// Outside maths the citation is written $\cite{key}$ (citations are drawn inside $…$, like $\fig{tag}$);
// inside $…$ just the key goes in (and the closing } if missing).
// The text block gives its raw text through el._citeRaw = { get(), sel(), apply(raw, caret) }.
// maybeShowCiteAutocomplete(el) after each input · handleCiteAutocompleteKeydown(e, el) first in keydown

import { getLibraryEntries } from './library_store.js';

const CITE_AC_CSS = `
  #cite-ac { position: fixed; z-index: 230; width: min(380px, calc(100vw - 16px)); max-height: 300px; overflow-y: auto; padding: 4px; border-radius: 12px;
    border: 1px solid var(--border); background: var(--card); box-shadow: 0 12px 32px rgba(0,0,0,0.4); font-family: var(--font-ui); scrollbar-width: thin; }
  #cite-ac .cite-ac-head { padding: 4px 10px 2px; font: 700 10px var(--font-ui); letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-dim); }
  #cite-ac .cite-ac-item { display: flex; flex-direction: column; gap: 1px; padding: 6px 10px; border-radius: 8px; cursor: pointer; }
  #cite-ac .cite-ac-item.is-active { background: rgba(56, 189, 248, 0.18); }
  #cite-ac .cite-ac-item:hover { background: var(--card-hover); }
  #cite-ac .cite-ac-key { font: 700 11.5px var(--font-code); color: #38bdf8; }
  #cite-ac .cite-ac-title { font: 600 12px var(--font-ui); color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #cite-ac .cite-ac-who { font: 11px var(--font-ui); color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #cite-ac .cite-ac-none { padding: 8px 12px; font: italic 11.5px var(--font-ui); color: var(--text-secondary); }
`;
const CITE_AC_MAX = 8;
let citeAcEl = null;
let citeAcCtx = null; // { el, matchAt, partAt, caret, query }
let citeAcList = [];
let citeAcActive = 0;

function citeAcEscape(s) {
  return String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function citeAcPlain(s) {
  return String(s || '').replace(/\\["'`^~=.]\{?([A-Za-z])\}?/g, '$1').replace(/\\([A-Za-z]+)\s*/g, '$1').replace(/[{}]/g, '').trim();
}

function citeAcPopup() {
  if (citeAcEl) return citeAcEl;
  if (!document.getElementById('cite-ac-style')) {
    const style = document.createElement('style');
    style.id = 'cite-ac-style';
    style.textContent = CITE_AC_CSS;
    document.head.appendChild(style);
  }
  citeAcEl = document.createElement('div');
  citeAcEl.id = 'cite-ac';
  citeAcEl.style.display = 'none';
  document.body.appendChild(citeAcEl);
  citeAcEl.addEventListener('mousedown', (e) => {
    e.preventDefault(); // the cursor stays in the text
    const item = e.target.closest('[data-i]');
    if (item) { citeAcActive = Number(item.dataset.i); citeAcAccept(); }
  });
  document.addEventListener('mousedown', (e) => { if (citeAcEl.style.display !== 'none' && !citeAcEl.contains(e.target)) hideCiteAutocomplete(); });
  window.addEventListener('hashchange', hideCiteAutocomplete);
  document.addEventListener('scroll', hideCiteAutocomplete, true);
  return citeAcEl;
}

export function hideCiteAutocomplete() {
  if (citeAcEl) citeAcEl.style.display = 'none';
  citeAcCtx = null;
}

// Is raw[at] inside $…$ on its line? (an odd number of unescaped $ before it on that line)
function citeInMath(raw, at) {
  const line = raw.slice(raw.lastIndexOf('\n', at - 1) + 1, at);
  return ((line.replace(/\\\$/g, '').match(/\$/g) || []).length % 2) === 1;
}

function citeAcContext(el) {
  const api = el && el._citeRaw;
  if (!api) return null;
  const sel = api.sel();
  if (!sel || sel.start !== sel.end) return null;
  const raw = api.get();
  const before = raw.slice(0, sel.start);
  const m = before.match(/\\cite\{([^{}\n]*)$/);
  if (!m) return null;
  const matchAt = before.length - m[0].length;
  const inside = m[1];
  const comma = inside.lastIndexOf(',');
  let partAt = matchAt + 6 + comma + 1;
  while (raw[partAt] === ' ' && partAt < sel.start) partAt++;
  return { el, matchAt, partAt, caret: sel.start, query: raw.slice(partAt, sel.start).trim().toLowerCase() };
}

function citeAcDraw() {
  const pop = citeAcPopup();
  const q = citeAcCtx.query;
  const all = getLibraryEntries();
  // papers already in this \cite{…} are left out; keys starting with what you typed come first, then keys
  // containing it, then authors / year / title
  const api = citeAcCtx.el._citeRaw;
  const taken = new Set(api.get().slice(citeAcCtx.matchAt + 6, citeAcCtx.partAt).split(',').map(k => k.trim().toLowerCase()).filter(Boolean));
  const rank = (e) => {
    const k = String(e.key || '').toLowerCase();
    if (!q) return 0;
    if (k.startsWith(q)) return 0;
    if (k.includes(q)) return 1;
    if ([e.author, e.editor, e.year].some(v => String(v || '').toLowerCase().includes(q))) return 2;
    return String(e.title || '').toLowerCase().includes(q) ? 3 : 9;
  };
  citeAcList = all.filter(e => !taken.has(String(e.key || '').toLowerCase())).map(e => [rank(e), e]).filter(([r]) => r < 9)
    .sort((x, y) => x[0] - y[0]).map(([, e]) => e).slice(0, CITE_AC_MAX);
  if (citeAcActive >= citeAcList.length) citeAcActive = 0;
  pop.innerHTML = `<div class="cite-ac-head">Cite a paper</div>${citeAcList.length ? citeAcList.map((e, i) => `<div class="cite-ac-item${i === citeAcActive ? ' is-active' : ''}" data-i="${i}">
      <span class="cite-ac-key">${citeAcEscape(e.key)}</span>${e.title ? `<span class="cite-ac-title">${citeAcEscape(citeAcPlain(e.title))}</span>` : ''}
      <span class="cite-ac-who">${citeAcEscape([citeAcPlain(e.author || e.editor).split(/\s+and\s+/i)[0], e.year].filter(Boolean).join(' · '))}</span></div>`).join('')
    : `<div class="cite-ac-none">${all.length ? 'No paper matches' : 'Your library is empty — add papers in the Library (book button)'}</div>`}`;
}

function citeAcPlace() {
  const pop = citeAcPopup();
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  const r = sel.getRangeAt(0).getBoundingClientRect();
  pop.style.visibility = 'hidden';
  pop.style.display = 'block';
  const left = Math.max(8, Math.min(r.left, window.innerWidth - pop.offsetWidth - 8));
  const top = r.bottom + 6 + pop.offsetHeight > window.innerHeight - 8 ? Math.max(8, r.top - pop.offsetHeight - 6) : r.bottom + 6;
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
  pop.style.visibility = 'visible';
}

function citeAcAccept() {
  const ctx = citeAcCtx;
  const entry = citeAcList[citeAcActive];
  if (!ctx || !entry) return;
  const api = ctx.el._citeRaw;
  const raw = api.get();
  let after = raw.slice(ctx.caret);
  const earlier = raw.slice(ctx.matchAt + 6, ctx.partAt); // keys already typed before a comma
  let next;
  let caret;
  if (citeInMath(raw, ctx.matchAt)) {
    const closed = /^[^{}\n$]*\}/.test(after);
    const head = raw.slice(0, ctx.partAt) + entry.key;
    if (closed) after = after.replace(/^[^{}\n$]*\}/, '}'); // anything typed after the key in place is replaced
    next = head + (closed ? '' : '}') + after;
    caret = head.length + 1;
    if (next[caret] === '$') caret++; // the citation ends the maths (typing \ opens $…$ by itself): go on after it
  } else {
    if (after.startsWith('}')) after = after.slice(1);
    const cite = `$\\cite{${earlier}${entry.key}}$`;
    next = raw.slice(0, ctx.matchAt) + cite + after;
    caret = ctx.matchAt + cite.length;
  }
  hideCiteAutocomplete();
  api.apply(next, caret);
}

export function maybeShowCiteAutocomplete(el) {
  const ctx = citeAcContext(el);
  if (!ctx) { hideCiteAutocomplete(); return; }
  const fresh = !citeAcCtx || citeAcCtx.matchAt !== ctx.matchAt || citeAcCtx.partAt !== ctx.partAt;
  citeAcCtx = ctx;
  if (fresh) citeAcActive = 0;
  citeAcDraw();
  citeAcPlace();
}

export function handleCiteAutocompleteKeydown(e, el) {
  if (!citeAcEl || citeAcEl.style.display === 'none' || !citeAcCtx || citeAcCtx.el !== el) return false;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hideCiteAutocomplete(); return true; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    e.stopPropagation();
    if (citeAcList.length) citeAcActive = (citeAcActive + (e.key === 'ArrowDown' ? 1 : -1) + citeAcList.length) % citeAcList.length;
    citeAcDraw();
    return true;
  }
  if ((e.key === 'Enter' || e.key === 'Tab') && citeAcList.length) {
    e.preventDefault();
    e.stopPropagation();
    citeAcAccept();
    return true;
  }
  return false;
}
