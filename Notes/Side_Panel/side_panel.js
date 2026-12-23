// side_panel.js — the side panel on the LEFT of the note page (like the old app's outline drawer).
// It slides in over the note, under the header (and moves up when the header hides).
// Inside, from the top: the note's title, then "Outline" — the note's headings as a tree (from the old
// app's 02_Sidebar_TOC.js, owner 2026-12-24): each with its number (1. / 1.2. …, the note's heading
// numbering) and its title ($maths$ drawn); H1 bold with a line above, deeper levels indented with a line
// on the left (H1–H6). A click goes to that heading (and closes the panel unless it sits beside the note).
// It follows the note as you type. No headings: "No section headings in note". ▾ next to a heading folds
// the sections under it (remembered per note). Long titles wrap. At the top: the note's logo
// (note_logo.js: title letter / image / SVG, square or circle; ✎ to change it in editing mode) and title.
// - Width: 300 px at first; drag its right edge to make it 260–600 px wide (remembered);
//   double-click the edge to go back to 300. On phones it is never wider than the screen
//   minus a strip, so there is always somewhere to tap to close it.
// - Opens and closes with the floating toolbar's side panel button; a click outside it or Esc
//   closes it too.
// - Very large screens (≥ 1400 px wide): it stays open BESIDE the note (the note moves right; no dark
//   cover, no closing by clicking outside) — owner's choice. Closing it there is remembered.

import { headingNumbers } from '../Writing_Engine/numbering.js';
import { formatInline } from '../Writing_Engine/inline_format.js';
import { onNotesChange, SaveNotesState } from '../../src/Notes_Data/notes_state.js';
import { NOTE_LOGO_CSS, noteLogoHtml, openNoteLogoBox } from './note_logo.js';
import { isReadingMode, onReadingModeChange } from '../Note_Page/reading_mode.js';

const SIDE_WIDTH_KEY = 'texidian_side_panel_width';
const SIDE_CLOSED_KEY = 'texidian_side_panel_closed'; // on very large screens: closed on purpose
const SIDE_DOCK_MIN = 1400;
const SIDE_WIDTH = { start: 300, min: 260, max: 600 };

const SIDE_CSS = `
  .side-panel-backdrop {
    position: fixed; left: 0; right: 0; bottom: 0; top: var(--header-height); z-index: 64;
    background: rgba(0, 0, 0, 0.3); opacity: 0; pointer-events: none;
    transition: opacity 0.2s ease, top 0.25s ease;
  }
  .side-panel {
    position: fixed; left: 0; bottom: 0; top: var(--header-height); z-index: 65;
    width: min(var(--side-panel-width, ${SIDE_WIDTH.start}px), calc(100vw - 48px));
    display: flex; flex-direction: column;
    background: var(--surface); color: var(--text);
    border-right: 1px solid var(--border);
    transform: translateX(-105%); visibility: hidden; /* closed: no shadow peeking in at the left edge */
    transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), top 0.25s ease, visibility 0s linear 0.25s;
  }
  body.header-hidden .side-panel, body.header-collapsed .side-panel,
  body.header-hidden .side-panel-backdrop, body.header-collapsed .side-panel-backdrop { top: 0; }
  body.side-panel-open .side-panel { transform: none; visibility: visible; box-shadow: 18px 0 48px rgba(0, 0, 0, 0.3); transition-delay: 0s; }
  body.side-panel-open .side-panel-backdrop { opacity: 1; pointer-events: auto; }
  /* very large screens: beside the note */
  body.side-docked .side-panel-backdrop { display: none; }
  body.side-docked.side-panel-open .side-panel { box-shadow: none; }
  body.side-docked.side-panel-open .note-page { left: var(--side-panel-width, 300px); }
  .note-page { transition: top 0.25s ease, left 0.25s cubic-bezier(0.4, 0, 0.2, 1); }

  .side-panel-body {
    flex: 1; overflow-y: auto; overflow-x: hidden; padding: 20px 18px 40px;
    scrollbar-width: thin; scrollbar-color: var(--border) transparent;
  }
  .side-panel-title { margin: 0; font-size: 16px; font-weight: 800; line-height: 1.3; overflow-wrap: anywhere; }
  .side-panel-head {
    margin: 22px 0 8px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em;
    text-transform: uppercase; color: var(--text-dim);
  }
  .side-panel-outline { min-height: 40px; }
  .side-panel-headrow { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
  .side-panel-folder { font-size: 10.5px; font-weight: 600; color: var(--text-secondary); max-width: 55%;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap; letter-spacing: 0.04em; text-transform: uppercase; }
  /* the outline (old app's look) */
  .toc-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
  .toc-item { display: flex; align-items: baseline; gap: 0.4rem; cursor: pointer; line-height: 1.35; overflow-wrap: anywhere;
    border-radius: 5px; transition: color 0.15s, background-color 0.15s; user-select: none; }
  .toc-item:hover, .toc-item:focus-visible { color: var(--accent); background: var(--accent-soft); outline: none; }
  .toc-prefix { font-family: var(--font-note); font-weight: 700; flex-shrink: 0; color: var(--text-secondary); }
  .toc-title { flex: 1; min-width: 0; }
  .toc-h1 { font-size: 13px; font-weight: 700; color: var(--text); padding: 4px 6px; border-top: 1px solid var(--border); margin-top: 5px; }
  .toc-list > .toc-h1:first-child { border-top: none; margin-top: 0; }
  .toc-h2, .toc-h3, .toc-h4, .toc-h5, .toc-h6 { border-left: 1.5px solid var(--border); border-radius: 0 5px 5px 0; }
  .toc-h2 { font-size: 12px; font-weight: 600; color: var(--text-secondary); margin-left: 8px; padding: 3px 5px 3px 7px; }
  .toc-h3 { font-size: 11.5px; font-weight: 500; color: var(--text-dim); margin-left: 16px; padding: 2px 4px 2px 7px; }
  .toc-h4 { font-size: 11px; color: var(--text-dim); margin-left: 24px; padding: 2px 4px 2px 7px; }
  .toc-h5, .toc-h6 { font-size: 10.5px; color: var(--text-dim); margin-left: 32px; padding: 2px 4px 2px 7px; }
  .toc-fold, .toc-fold-space { flex: 0 0 14px; width: 14px; height: 14px; align-self: center; }
  .toc-fold { border: 0; padding: 0; background: none; cursor: pointer; color: var(--text-dim); border-radius: 4px; position: relative; }
  .toc-fold::before { content: ''; position: absolute; left: 4px; top: 3px; border: 4px solid transparent; border-top: 6px solid currentColor; border-bottom: 0; }
  .toc-fold.is-folded::before { transform: rotate(-90deg); transform-origin: 3px 3px; }
  .toc-fold:hover { color: var(--accent); background: var(--accent-soft); }
  .toc-empty { font-style: italic; font-size: 12px; color: var(--text-dim); text-align: center; padding: 8px 0; }

  /* the right edge: drag to resize, double-click to reset */
  .side-panel-resizer {
    position: absolute; top: 0; right: -3px; bottom: 0; width: 7px; cursor: col-resize; touch-action: none;
  }
  .side-panel-resizer:hover, .side-panel-resizer.is-dragging { background: var(--accent); opacity: 0.5; }
  .blk-item.toc-flash, [data-block-id].toc-flash { box-shadow: 0 0 0 2px var(--accent-soft); border-radius: 8px; transition: box-shadow 0.3s; }
`;

let sideEl = null;
let sideBackdrop = null;
const sideListeners = new Set();

function sideEscape(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function sideSetWidth(px, remember) {
  const w = Math.round(Math.min(SIDE_WIDTH.max, Math.max(SIDE_WIDTH.min, px)));
  document.documentElement.style.setProperty('--side-panel-width', `${w}px`);
  if (remember) { try { localStorage.setItem(SIDE_WIDTH_KEY, String(w)); } catch (_) {} }
}

function sideStartResize(resizer) {
  resizer.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    resizer.setPointerCapture(e.pointerId);
    resizer.classList.add('is-dragging');
    const move = (ev) => sideSetWidth(ev.clientX, false);
    const up = (ev) => {
      resizer.classList.remove('is-dragging');
      resizer.removeEventListener('pointermove', move);
      resizer.removeEventListener('pointerup', up);
      resizer.removeEventListener('pointercancel', up);
      sideSetWidth(ev.clientX, true);
    };
    resizer.addEventListener('pointermove', move);
    resizer.addEventListener('pointerup', up);
    resizer.addEventListener('pointercancel', up);
  });
  resizer.addEventListener('dblclick', () => {
    try { localStorage.removeItem(SIDE_WIDTH_KEY); } catch (_) {}
    sideSetWidth(SIDE_WIDTH.start, false);
  });
}

function sideBuild() {
  if (sideEl) return;
  if (!document.getElementById('side-panel-style')) {
    const style = document.createElement('style');
    style.id = 'side-panel-style';
    style.textContent = SIDE_CSS + NOTE_LOGO_CSS;
    document.head.appendChild(style);
  }
  let saved = 0;
  try { saved = Number(localStorage.getItem(SIDE_WIDTH_KEY)) || 0; } catch (_) {}
  sideSetWidth(saved || SIDE_WIDTH.start, false);

  sideBackdrop = document.createElement('div');
  sideBackdrop.className = 'side-panel-backdrop';
  sideBackdrop.addEventListener('click', () => closeSidePanel());

  sideEl = document.createElement('aside');
  sideEl.className = 'side-panel';
  sideEl.setAttribute('aria-label', 'Side panel');
  sideEl.innerHTML = `
    <div class="side-panel-body">
      <div class="nlogo-card"><button type="button" class="nlogo-edit" title="Change the note's logo" aria-label="Change the note's logo"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
        <div class="nlogo-view"></div><h2 class="side-panel-title"></h2></div>
      <div class="side-panel-head side-panel-headrow"><span>Outline</span><span class="side-panel-folder"></span></div>
      <nav class="side-panel-outline" aria-label="Outline"></nav>
    </div>
    <div class="side-panel-resizer" title="Drag to resize (double-click to reset)"></div>`;
  sideStartResize(sideEl.querySelector('.side-panel-resizer'));
  document.body.append(sideBackdrop, sideEl);
  const outline = sideEl.querySelector('.side-panel-outline');
  outline.addEventListener('click', (e) => {
    const fold = e.target.closest('[data-fold]');
    if (fold && sideNote) { // ▾ / ▸: fold or unfold the sections under this heading
      e.stopPropagation();
      const set = sideFolded(sideNote);
      if (set.has(fold.dataset.fold)) set.delete(fold.dataset.fold); else set.add(fold.dataset.fold);
      sideSaveFolded(sideNote, set);
      sideDrawOutline();
      return;
    }
    const it = e.target.closest('[data-goto]');
    if (it) sideGoTo(it.dataset.goto);
  });
  sideEl.querySelector('.nlogo-edit').addEventListener('click', () => {
    if (!sideNote) return;
    const note = sideNote;
    openNoteLogoBox(note, (logo) => { note.logo = logo; SaveNotesState(); setSidePanelNote(note); });
  });
  onReadingModeChange(() => { if (sideNote) setSidePanelNote(sideNote); });
  outline.addEventListener('keydown', (e) => { const it = e.target.closest('[data-goto]'); if (it && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sideGoTo(it.dataset.goto); } });
  // follow the note as you type (headings added, renamed, renumbered) — a moment after the change
  let timer = 0;
  onNotesChange(() => { clearTimeout(timer); timer = setTimeout(() => { if (sideNote) setSidePanelNote(sideNote); }, 250); });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isSidePanelOpen() && !sideDocked() && !document.querySelector('.tx-dialog, .tx-menu')) closeSidePanel();
  });
  window.addEventListener('resize', sideUpdateDocked);
  sideUpdateDocked();
}

function sideDocked() {
  return window.innerWidth >= SIDE_DOCK_MIN;
}

// Large ↔ small screen: beside the note, or sliding over it
function sideUpdateDocked() {
  const was = document.body.classList.contains('side-docked');
  const now = sideDocked();
  document.body.classList.toggle('side-docked', now);
  if (was && !now) closeSidePanel({ remember: false });
}

// When a note opens: on a very large screen the panel is open (unless you closed it there)
export function restoreSidePanel() {
  sideBuild();
  let closedOnPurpose = false;
  try { closedOnPurpose = localStorage.getItem(SIDE_CLOSED_KEY) === '1'; } catch (_) {}
  if (sideDocked() && !closedOnPurpose) openSidePanel({ remember: false });
}

// Fill the panel for this note (call when a note opens or changes)
let sideNote = null;
export function setSidePanelNote(note) {
  sideBuild();
  sideNote = note || null;
  sideEl.querySelector('.side-panel-title').innerHTML = sideEscape(note ? (note.title || 'Untitled Note') : '');
  sideEl.querySelector('.nlogo-view').innerHTML = note ? noteLogoHtml(note) : '';
  sideEl.querySelector('.nlogo-edit').hidden = !note || isReadingMode();
  sideEl.querySelector('.side-panel-folder').textContent = note ? (note.folder || 'General') : '';
  sideEl.querySelector('.side-panel-folder').title = note ? (note.folder || 'General') : '';
  sideDrawOutline();
}

// The outline: the note's headings, numbered like on the page. A heading with deeper headings under it
// has ▾ to fold them (owner, 2026-12-24; remembered per note in this browser).
const SIDE_FOLD_KEY = 'texidian_outline_folded::';
function sideFolded(note) {
  try { return new Set(JSON.parse(localStorage.getItem(SIDE_FOLD_KEY + note.id) || '[]')); } catch (_) { return new Set(); }
}
function sideSaveFolded(note, set) {
  try { if (set.size) localStorage.setItem(SIDE_FOLD_KEY + note.id, JSON.stringify([...set])); else localStorage.removeItem(SIDE_FOLD_KEY + note.id); } catch (_) {}
}
function sideDrawOutline() {
  const nav = sideEl && sideEl.querySelector('.side-panel-outline');
  if (!nav) return;
  const note = sideNote;
  const headings = note ? (note.blocks || []).filter(b => b && b.type === 'heading') : [];
  if (!headings.length) { nav.innerHTML = '<div class="toc-empty">No section headings in note</div>'; return; }
  const numbers = headingNumbers(note);
  const levelOf = h => Math.min(6, Math.max(1, parseInt(String(h.level || '').replace(/[^0-9]/g, ''), 10) || 1));
  const folded = sideFolded(note);
  let hideBelow = 0; // while > 0: headings deeper than this level are folded away
  nav.innerHTML = `<ul class="toc-list">${headings.map((h, i) => {
    const k = levelOf(h);
    if (hideBelow && k > hideBelow) return '';
    hideBelow = 0;
    const hasKids = headings[i + 1] && levelOf(headings[i + 1]) > k;
    const isFolded = hasKids && folded.has(h.id);
    if (isFolded) hideBelow = k;
    const prefix = String(numbers.get(h.id) || '').trim();
    const title = String(h.title || '').trim();
    const fold = hasKids ? `<button type="button" class="toc-fold${isFolded ? ' is-folded' : ''}" data-fold="${sideEscape(h.id || '')}" title="${isFolded ? 'Show' : 'Hide'} the sections under it" aria-label="${isFolded ? 'Unfold' : 'Fold'}"></button>` : '<span class="toc-fold-space"></span>';
    return `<li class="toc-item toc-h${k}" tabindex="0" data-goto="${sideEscape(h.id || '')}">${fold}${prefix ? `<span class="toc-prefix">${sideEscape(prefix)}</span>` : ''}<span class="toc-title">${title ? formatInline(title, 0) : 'Untitled Section'}</span></li>`;
  }).join('')}</ul>`;
}

// Scroll the note so that heading sits near the top
function sideGoTo(blockId) {
  const page = document.querySelector('.note-page');
  const target = page && page.querySelector(`[data-block-id="${CSS.escape(blockId)}"]`);
  if (!target) return;
  const item = target.closest('.blk-item') || target;
  const top = item.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop - 20;
  page.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  item.classList.add('toc-flash');
  setTimeout(() => item.classList.remove('toc-flash'), 1200);
  if (!sideDocked()) closeSidePanel({ remember: false }); // small screens: back to the note
}

export function isSidePanelOpen() {
  return document.body.classList.contains('side-panel-open');
}

// fn(isOpen) runs when the panel opens or closes
export function onSidePanelChange(fn) {
  sideListeners.add(fn);
  return () => sideListeners.delete(fn);
}

function sideNotify() {
  const open = isSidePanelOpen();
  sideListeners.forEach((fn) => { try { fn(open); } catch (e) { console.error(e); } });
}

export function openSidePanel({ remember = true } = {}) {
  sideBuild();
  document.body.classList.add('side-panel-open');
  if (remember && sideDocked()) { try { localStorage.setItem(SIDE_CLOSED_KEY, '0'); } catch (_) {} }
  sideNotify();
}

// remember = false when the app closes it (leaving the note, a smaller window), not you
export function closeSidePanel({ remember = true } = {}) {
  if (!isSidePanelOpen()) return;
  document.body.classList.remove('side-panel-open');
  if (remember && sideDocked()) { try { localStorage.setItem(SIDE_CLOSED_KEY, '1'); } catch (_) {} }
  sideNotify();
}

export function toggleSidePanel() {
  if (isSidePanelOpen()) closeSidePanel();
  else openSidePanel();
}
