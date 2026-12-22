/**
 * link_popup.js (from the old app's Text_Block/Wiki_Link_Popup.js)
 * Obsidian-style floating note reader opened by clicking a [[wiki-link]].
 * Reading mode: click a link → this panel; Ctrl/Cmd + click → the note in a new browser tab.
 * Editing: a click edits the text as usual; Ctrl/Cmd + click → this panel.
 *
 * - Renders the target note in reading (view) mode inside a draggable panel
 *   (blocks drawn by the note page's own block list, Notes/Blocks/block_list.js).
 * - `[[Note^blockRef]]` links scroll the panel to that block (by block id or
 *   1-based index) and pulse it.
 * - The panel header drags the window; buttons open the note in a new browser
 *   tab (same URL scheme the Ctrl+Click path uses) or close the panel.
 */

import { NotesState } from '../src/Notes_Data/notes_state.js';
import { renderBlockList } from '../Notes/Blocks/block_list.js';
import { headingNumbers } from '../Notes/Writing_Engine/numbering.js';
import { icon } from '../src/Common/icons.js';

const WIKI_POPUP_CSS = `
  .wiki-pop-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px;
    border-bottom: 1px solid var(--border); background: var(--surface); user-select: none; cursor: grab; }
  .wiki-pop-head:active { cursor: grabbing; }
  .wiki-pop-name { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .wiki-pop-name svg { color: #38bdf8; flex-shrink: 0; }
  #wiki-popup-title { font: 700 12px var(--font-ui); color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .wiki-pop-mode { font: 10px var(--font-ui); color: var(--text-secondary); opacity: 0.7; flex-shrink: 0; }
  .wiki-pop-btns { display: flex; gap: 4px; flex-shrink: 0; }
  .wiki-pop-btns button { height: 24px; min-width: 24px; padding: 0 8px; border-radius: 6px; border: 1px solid var(--border);
    background: none; color: var(--text-secondary); font: 500 10.5px var(--font-ui); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
  .wiki-pop-btns button:hover { color: #38bdf8; background: rgba(56, 189, 248, 0.1); }
  #wiki-popup-close:hover { color: #ef4444; background: rgba(239, 68, 68, 0.1); }
  #wiki-popup-body { flex: 1; overflow-y: auto; padding: 8px 16px; scrollbar-width: thin; }
  #wiki-popup-body .blk-list { font-size: 15px; }
  .wiki-pop-pulse { outline: 2px solid #38bdf8; outline-offset: 4px; border-radius: 6px; transition: outline-color 0.3s; }
  .wiki-pop-error { font: 11px var(--font-code); color: #f87171; padding: 8px; }
`;
function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

const WIKI_NOTE_POPUP_ID = 'wiki-note-popup-panel';
let wikiNotePanelEl = null;

/** URL that opens the note (optionally at a block) in a new browser tab. */
export function wikiLinkTabUrl(noteId, blockRef) {
  const base = window.location.href.split('#')[0];
  let hash = `#Notes?id=${encodeURIComponent(noteId)}`;
  if (blockRef) hash += `&goto=${encodeURIComponent(blockRef)}`;
  return base + hash;
}

function findWikiTargetNote(noteId) {
  return (NotesState.notes || []).find(n => n.id === noteId) || null;
}

// Resolves a block reference: block id first, then 1-based index.
function resolveWikiTargetBlock(note, ref) {
  const blocks = note.blocks || [];
  if (!ref) return { block: null, index: -1 };
  const byId = blocks.findIndex(b => b && b.id === ref);
  if (byId !== -1) return { block: blocks[byId], index: byId };
  if (/^\d+$/.test(String(ref))) {
    const idx = parseInt(ref, 10) - 1;
    if (idx >= 0 && idx < blocks.length) return { block: blocks[idx], index: idx };
  }
  return { block: null, index: -1 };
}

function ensureWikiNotePanel() {
  if (wikiNotePanelEl) return wikiNotePanelEl;
  if (!document.getElementById('wiki-popup-style')) {
    const style = document.createElement('style');
    style.id = 'wiki-popup-style';
    style.textContent = WIKI_POPUP_CSS;
    document.head.appendChild(style);
  }
  wikiNotePanelEl = document.createElement('div');
  wikiNotePanelEl.id = WIKI_NOTE_POPUP_ID;
  wikiNotePanelEl.style.cssText = `position: fixed; z-index: 120; top: 96px; right: 48px; width: 580px;
    max-width: calc(100vw - 32px); height: min(68vh, 620px); display: none;
    flex-direction: column; border-radius: 14px; overflow: hidden; resize: both;
    min-width: 380px; min-height: 240px; max-width: calc(100vw - 24px); max-height: calc(100vh - 24px);
    border: 1px solid var(--border, #2a2e40); background: var(--card, #1c1f2e);
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6);`;
  document.body.appendChild(wikiNotePanelEl);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && wikiNotePanelEl.style.display !== 'none') {
      closeWikiNotePopup();
    }
  });
  return wikiNotePanelEl;
}

function makeWikiNoteDraggable(panel, header) {
  header.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    const rect = panel.getBoundingClientRect();
    const offX = e.clientX - rect.left;
    const offY = e.clientY - rect.top;
    panel.style.right = 'auto';
    panel.style.left = `${rect.left}px`;
    panel.style.top = `${rect.top}px`;

    const move = (ev) => {
      const left = Math.max(8, Math.min(window.innerWidth - 120, ev.clientX - offX));
      const top = Math.max(8, Math.min(window.innerHeight - 60, ev.clientY - offY));
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
    };
    const up = () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
    };
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
  });
}

function renderWikiNoteBody(panel, note, blockRef) {
  const body = panel.querySelector('#wiki-popup-body');
  const titleEl = panel.querySelector('#wiki-popup-title');

  titleEl.textContent = note.title || 'Untitled';
  body.innerHTML = '';

  // the note's blocks in reading mode, with its heading numbers (the note page's own block list)
  const numbers = headingNumbers(note);
  try {
    body.appendChild(renderBlockList(note.blocks || [], { editable: false, headingNumber: blk => numbers.get(blk.id) || '' }));
    // each block's number (1-based) for [[Note^3]] links
    const shown = new Map((note.blocks || []).map((blk, i) => [blk && blk.id, i + 1]));
    body.querySelectorAll('[data-block-id]').forEach((el) => {
      const n = shown.get(el.getAttribute('data-block-id'));
      if (n) el.setAttribute('data-block-index', String(n));
    });
  } catch (err) {
    body.innerHTML = `<div class="wiki-pop-error">[note could not be drawn: ${escapeHtml(err.message)}]</div>`;
  }

  // Scroll to the referenced block (id or 1-based index) + pulse ring
  if (blockRef) {
    const { index } = resolveWikiTargetBlock(note, blockRef);
    if (index !== -1) {
      const target = body.querySelector(`[data-block-index="${index + 1}"]`);
      if (target) {
        setTimeout(() => {
          // Manual body scroll — scrollIntoView would also jump the main page behind the panel
          body.scrollTop = Math.max(0, target.offsetTop - 80);
          target.classList.add('wiki-pop-pulse');
          setTimeout(() => target.classList.remove('wiki-pop-pulse'), 1800);
        }, 80);
      }
    }
  } else {
    body.scrollTop = 0;
  }
}

/**
 * Opens (or refocuses) the floating reader panel with the given note in
 * reading mode. blockRef (block id or 1-based index) scrolls to that block.
 */
export function openWikiNotePopup(noteId, blockRef = '') {
  const note = findWikiTargetNote(noteId);
  if (!note) return;
  const panel = ensureWikiNotePanel();
  panel.innerHTML = `
    <div id="wiki-popup-header" class="wiki-pop-head">
      <div class="wiki-pop-name">${icon('file', 14)}<span id="wiki-popup-title"></span><span class="wiki-pop-mode">reading mode</span></div>
      <div class="wiki-pop-btns">
        <button type="button" id="wiki-popup-tab" title="Open this note in a new browser tab">↗ Tab</button>
        <button type="button" id="wiki-popup-close" title="Close (Esc)">${icon('close', 12)}</button>
      </div>
    </div>
    <div id="wiki-popup-body"></div>
  `;

  makeWikiNoteDraggable(panel, panel.querySelector('#wiki-popup-header'));
  panel.querySelector('#wiki-popup-close').addEventListener('click', closeWikiNotePopup);
  panel.querySelector('#wiki-popup-tab').addEventListener('click', () => {
    window.open(wikiLinkTabUrl(noteId, blockRef), '_blank');
  });

  renderWikiNoteBody(panel, note, blockRef);
  if (window.innerWidth < 640) { // phones: the panel fills the width (its 380 px minimum would not fit)
    Object.assign(panel.style, { left: '8px', right: 'auto', width: 'calc(100vw - 16px)', minWidth: '0', top: '72px' });
  }
  panel.style.display = 'flex';
  // Clamp the panel fully into the viewport on EVERY open (a previous drag/resize
  // could otherwise leave the header off-screen).
  requestAnimationFrame(() => {
    const vh = window.innerHeight, vw = window.innerWidth;
    const r = panel.getBoundingClientRect();
    let left = parseFloat(panel.style.left);
    let top = parseFloat(panel.style.top);
    if (!isNaN(left) || !isNaN(top)) {
      if (isNaN(left)) left = Math.max(8, vw - r.width - 48);
      if (isNaN(top)) top = 96;
      panel.style.right = 'auto';
      panel.style.left = `${Math.max(8, Math.min(vw - Math.min(r.width, vw - 16) - 8, left))}px`;
      panel.style.top = `${Math.max(8, Math.min(vh - 64, top))}px`;
      const h = Math.min(panel.getBoundingClientRect().height, vh - parseFloat(panel.style.top) - 8);
      panel.style.height = `${Math.max(240, h)}px`;
    }
  });
}

export function closeWikiNotePopup() {
  if (wikiNotePanelEl) wikiNotePanelEl.style.display = 'none';
}

// Delegated handler for the links inline_format.js draws (a.notes-wikilink): see the top of this file.
function onWikiAnchorClick(e) {
  const a = e.target && e.target.closest ? e.target.closest('a.notes-wikilink[data-note-id]') : null;
  if (!a || e.button !== 0 || e.shiftKey || e.altKey) return;
  const editing = Boolean(a.closest('[contenteditable="true"]'));
  const ctrl = e.ctrlKey || e.metaKey;
  if (editing && !ctrl) return;                 // editing: a plain click edits the text
  if (!editing && ctrl) return;                 // reading: Ctrl+click → the browser opens a new tab
  e.preventDefault();
  e.stopPropagation();
  openWikiNotePopup(a.getAttribute('data-note-id'), a.getAttribute('data-block-ref') || '');
}

// Window registration: text-block widgets call these through `window` so the
// click stays synchronous (keeps Ctrl+Click's user activation for window.open)
// and works in the flat standalone bundle, where dynamic import() of a module
// path cannot resolve. Registering here also avoids the static import cycle
// Text_Widgets → Wiki_Link_Popup → Block_Dispatcher → Text_Block → Text_Widgets.
if (typeof window !== 'undefined') {
  window.openWikiNotePopup = openWikiNotePopup;
  window.closeWikiNotePopup = closeWikiNotePopup;
  window.wikiLinkTabUrl = wikiLinkTabUrl;
  if (!window.__WIKI_ANCHOR_CLICK_BOUND__) {
    window.__WIKI_ANCHOR_CLICK_BOUND__ = true;
    document.addEventListener('click', onWikiAnchorClick, true);
  }
}
