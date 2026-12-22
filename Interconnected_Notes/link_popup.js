/**
 * link_popup.js (from the old app's Text_Block/Wiki_Link_Popup.js)
 * Obsidian-style floating note reader opened by clicking a [[wiki-link]].
 * Reading mode: click a link → this panel; Ctrl/Cmd + click → the note in a new browser tab.
 * The panel (Notes/Blocks/Block_Frame/dock_panel.js) floats, or is attached left / right / bottom.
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
import { openDockPanel } from '../Notes/Blocks/Block_Frame/dock_panel.js';

const WIKI_POPUP_CSS = `
  #wiki-popup-body { flex: 1; overflow-y: auto; padding: 8px 18px 16px; scrollbar-width: thin; }
  #wiki-popup-body .blk-list { font-size: 15px; }
  .wiki-pop-pulse { outline: 2px solid #38bdf8; outline-offset: 4px; border-radius: 6px; transition: outline-color 0.3s; }
  .wiki-pop-error { font: 11px var(--font-code); color: #f87171; padding: 8px; }
`;
function wikiEscapeHtml(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

let wikiPanel = null; // the open reader panel ({ close, body, panel }) or null
function wikiStyle() {
  if (document.getElementById('wiki-popup-style')) return;
  const style = document.createElement('style');
  style.id = 'wiki-popup-style';
  style.textContent = WIKI_POPUP_CSS;
  document.head.appendChild(style);
}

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

function renderWikiNoteBody(body, note, blockRef) {
  wikiStyle();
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
    body.innerHTML = `<div class="wiki-pop-error">[note could not be drawn: ${wikiEscapeHtml(err.message)}]</div>`;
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
 * Opens the reader panel with the given note in reading mode (Block_Frame/dock_panel.js: it floats,
 * or is attached on the left / right / bottom with the note making room; remembered).
 * blockRef (block id or 1-based index) scrolls to that block.
 */
export function openWikiNotePopup(noteId, blockRef = '') {
  const note = findWikiTargetNote(noteId);
  if (!note) return;
  const body = document.createElement('div');
  body.id = 'wiki-popup-body';
  wikiPanel = openDockPanel({
    title: note.title || 'Untitled', content: body, kind: 'reader', defaultSide: 'float',
    buttons: [
      { label: '↗ Tab', title: 'Open this note in a new browser tab', onClick: () => window.open(wikiLinkTabUrl(noteId, blockRef), '_blank') },
      { label: '✕', title: 'Close (Esc)', onClick: done => done() },
    ],
    onClose: () => { wikiPanel = null; },
  });
  renderWikiNoteBody(body, note, blockRef);
}

export function closeWikiNotePopup() {
  if (wikiPanel) wikiPanel.close();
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
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && wikiPanel && !e.defaultPrevented) closeWikiNotePopup(); });
  window.openWikiNotePopup = openWikiNotePopup;
  window.closeWikiNotePopup = closeWikiNotePopup;
  window.wikiLinkTabUrl = wikiLinkTabUrl;
  if (!window.__WIKI_ANCHOR_CLICK_BOUND__) {
    window.__WIKI_ANCHOR_CLICK_BOUND__ = true;
    document.addEventListener('click', onWikiAnchorClick, true);
  }
}
