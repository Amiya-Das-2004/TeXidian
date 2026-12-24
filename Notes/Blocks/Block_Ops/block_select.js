// block_select.js — select several blocks and work on them together (owner, 2026-12-24; the old app's
// E_Note_Ops/06 + 08 + 09). Editing mode only.
//   · Start: Ctrl (⌘) + click a block, or tap a block's number in its tool strip (phones). Then every block shows
//     a round box on its left: tap to add / remove; Shift + click picks everything from the last picked block.
//     A callout / Columns block brings the blocks inside it.
//   · The bar: "N selected · Copy · Cut · Duplicate · Move to note… · Delete · ✕".
//     Copy / Cut → paste in any note (Ctrl + V, in this tab or another): the blocks come back as blocks (with
//     their pictures); other apps get their text. Duplicate → copies right after them. Move to note… → they go to
//     the end (or start) of another note. Delete. Every change: Ctrl + Z.
//   · Keys while blocks are selected (and you are not typing): Ctrl + C / X, Delete / Backspace, Esc (clear).
//   · Paste: in a text block (Ctrl + V) the copied blocks go in after it; with no text being typed in, after the
//     last selected block (or at the end).

import { openNoteForOps, withMemberIds, removeBlocksFromOpenNote, insertBlocksIntoOpenNote } from '../block_editor.js';
import { copyBlocksToClipboard, clipboardBlocksFor } from './block_clipboard.js';
import { cloneBlocksFor } from './block_clone.js';
import { NotesState, SaveNotesState } from '../../../src/Notes_Data/notes_state.js';
import { openDialog } from '../../../src/Common/dialog.js';
import { showToast } from '../../../src/Common/toast.js';

const SEL_CSS = `
  body.blk-picking .note-page .blk-item { position: relative; }
  .blk-selbox { position: absolute; left: -26px; top: 8px; z-index: 5; width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--border);
    background: var(--surface); cursor: pointer; box-sizing: border-box; padding: 0; }
  .blk-selbox:hover { border-color: var(--accent); }
  .blk-item.is-picked > .blk-selbox { background: var(--accent); border-color: var(--accent); box-shadow: inset 0 0 0 3px var(--surface); }
  .blk-item.is-picked { background: color-mix(in srgb, var(--accent) 9%, transparent); border-radius: 10px; }
  @media (max-width: 700px) { .blk-selbox { left: -4px; top: -6px; } }
  .blk-selbar { position: fixed; left: 50%; transform: translateX(-50%); top: calc(var(--header-height, 64px) + 10px); z-index: 120; display: flex; align-items: center;
    gap: 4px; flex-wrap: wrap; justify-content: center; max-width: calc(100vw - 16px); padding: 6px 8px; border-radius: 14px; border: 1px solid var(--border);
    background: var(--card); box-shadow: 0 10px 28px rgba(0,0,0,0.3); font-family: var(--font-ui); }
  @media (max-width: 560px) { .blk-selbar { flex-wrap: nowrap; overflow-x: auto; justify-content: flex-start; scrollbar-width: none; width: calc(100vw - 16px); box-sizing: border-box; } }
  .blk-selbar b { padding: 0 8px 0 4px; font: 700 12.5px var(--font-ui); color: var(--text); white-space: nowrap; }
  .blk-selbar button { height: 28px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); color: var(--text);
    font: 600 12px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .blk-selbar button:hover { border-color: var(--accent); color: var(--accent); }
  .blk-selbar button.is-danger:hover { border-color: #ef4444; color: #ef4444; }
  .nkp-list { display: flex; flex-direction: column; gap: 4px; max-height: 46vh; overflow-y: auto; scrollbar-width: thin; }
  .nkp-item { display: flex; justify-content: space-between; gap: 10px; padding: 8px 10px; border-radius: 9px; border: 1px solid var(--border); background: var(--card);
    color: var(--text); font: 600 12.5px var(--font-ui); cursor: pointer; text-align: left; }
  .nkp-item:hover, .nkp-item.is-on { border-color: var(--accent); }
  .nkp-item.is-on { background: var(--accent-soft); }
  .nkp-item span { color: var(--text-dim); font-weight: 500; font-size: 11px; }
  .nkp-in { width: 100%; box-sizing: border-box; height: 32px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 13px var(--font-ui); outline: none; margin-bottom: 8px; }
  .nkp-pos { display: flex; gap: 14px; margin-top: 10px; font: 12.5px var(--font-ui); color: var(--text-secondary); }
`;

const selIds = new Set();
let selAnchor = '';
let selBar = null;

function selStyle() {
  if (document.getElementById('blk-sel-style')) return;
  const st = document.createElement('style');
  st.id = 'blk-sel-style';
  st.textContent = SEL_CSS;
  document.head.appendChild(st);
}

function selEditing() {
  const o = openNoteForOps();
  return o && o.editable ? o : null;
}

function selItemOf(id) {
  const el = document.querySelector(`.note-page [data-block-id="${CSS.escape(id)}"]`);
  return el ? el.closest('.blk-item') : null;
}

// Marks: a round box on every block, filled on the picked ones; the bar
function selDraw() {
  selStyle();
  const picking = selIds.size > 0 && Boolean(selEditing());
  document.body.classList.toggle('blk-picking', picking);
  document.querySelectorAll('.note-page .blk-selbox').forEach(n => n.remove());
  document.querySelectorAll('.note-page .blk-item.is-picked').forEach(n => n.classList.remove('is-picked'));
  if (!picking) { if (selBar) { selBar.remove(); selBar = null; } return; }
  document.querySelectorAll('.note-page .blk-item').forEach((item) => {
    const el = item.querySelector('[data-block-id]');
    if (!el) return;
    const id = el.getAttribute('data-block-id');
    const box = document.createElement('button');
    box.type = 'button';
    box.className = 'blk-selbox';
    box.dataset.pick = id;
    box.title = 'Select this block';
    box.setAttribute('aria-label', 'Select this block');
    item.prepend(box);
    if (selIds.has(id)) item.classList.add('is-picked');
  });
  if (!selBar) {
    selBar = document.createElement('div');
    selBar.className = 'blk-selbar';
    selBar.addEventListener('mousedown', e => e.preventDefault());
    selBar.addEventListener('click', e => { const b = e.target.closest('[data-sel]'); if (b) selDo(b.dataset.sel); });
    document.body.appendChild(selBar);
  }
  const n = selIds.size;
  selBar.innerHTML = `<b>${n} selected</b><button type="button" data-sel="copy" title="Copy (Ctrl+C) — paste in any note">Copy</button>
    <button type="button" data-sel="cut" title="Cut (Ctrl+X)">Cut</button><button type="button" data-sel="dup" title="Copies right after them">Duplicate</button>
    <button type="button" data-sel="move" title="Move them to another note">Move to note…</button><button type="button" class="is-danger" data-sel="delete" title="Delete (Delete key)">Delete</button>
    <button type="button" data-sel="clear" title="Clear the selection (Esc)" aria-label="Clear the selection">✕</button>`;
}

export function clearBlockSelection() {
  selIds.clear();
  selAnchor = '';
  selDraw();
}

function selToggle(id, range = false) {
  const o = selEditing();
  if (!o || !id) return;
  if (range && selAnchor) {
    const order = o.note.blocks.map(b => b.id);
    const a = order.indexOf(selAnchor);
    const z = order.indexOf(id);
    if (a >= 0 && z >= 0) order.slice(Math.min(a, z), Math.max(a, z) + 1).forEach(x => selIds.add(x));
  } else if (selIds.has(id)) selIds.delete(id);
  else selIds.add(id);
  selAnchor = id;
  if (document.activeElement && document.activeElement.blur && document.activeElement.closest && document.activeElement.closest('.note-page')) document.activeElement.blur();
  selDraw();
}

// The selected blocks (+ what is inside them), in note order
function selBlocks() {
  const o = selEditing();
  if (!o) return [];
  const ids = withMemberIds([...selIds]);
  return o.note.blocks.filter(b => ids.includes(b.id));
}

function selLastTopId() {
  const o = selEditing();
  if (!o) return '';
  const order = o.note.blocks.map(b => b.id);
  return [...selIds].sort((a, b) => order.indexOf(b) - order.indexOf(a))[0] || '';
}

// "Which note?" — search, pick one, end / start
function selPickNote(title) {
  return new Promise((resolve) => {
    const here = selEditing() && selEditing().note;
    const notes = (NotesState.notes || []).filter(n => n !== here);
    if (!notes.length) { showToast('There is no other note yet', 'error'); resolve(null); return; }
    let chosen = null;
    let box = null;
    const esc = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const draw = () => {
      const q = box.querySelector('.nkp-in').value.trim().toLowerCase();
      box.querySelector('.nkp-list').innerHTML = notes.filter(n => !q || `${n.title} ${n.folder}`.toLowerCase().includes(q)).slice(0, 200)
        .map(n => `<button type="button" class="nkp-item${chosen === n ? ' is-on' : ''}" data-note="${esc(n.id)}">${esc(n.title || 'Untitled')}<span>${esc(n.folder || '')}</span></button>`).join('')
        || '<div class="tx-note">No note matches</div>';
    };
    openDialog({
      title,
      body: `<input class="nkp-in" type="search" placeholder="Search notes…" spellcheck="false"><div class="nkp-list"></div>
        <div class="nkp-pos"><label><input type="radio" name="nkp-pos" value="end" checked> At the end</label><label><input type="radio" name="nkp-pos" value="start"> At the start</label></div>`,
      buttons: [{ label: 'Cancel', onClick: () => resolve(null) }, {
        label: 'Move', primary: true,
        onClick: () => resolve(chosen ? { note: chosen, start: box.querySelector('[name="nkp-pos"]:checked').value === 'start' } : null),
      }],
      onDismiss: () => resolve(null),
      onOpen: (b) => {
        box = b;
        b.querySelector('.nkp-in').addEventListener('input', draw);
        b.addEventListener('click', (e) => { const it = e.target.closest('[data-note]'); if (it) { chosen = notes.find(n => n.id === it.dataset.note); draw(); } });
        draw();
        b.querySelector('.nkp-in').focus();
      },
    });
  });
}

async function selDo(what) {
  const o = selEditing();
  if (!o) return;
  const blocks = selBlocks();
  if (what === 'clear') { clearBlockSelection(); return; }
  if (!blocks.length) return;
  const n = blocks.length;
  const word = `${n} block${n === 1 ? '' : 's'}`;
  if (what === 'copy' || what === 'cut') {
    await copyBlocksToClipboard(blocks);
    if (what === 'cut') { removeBlocksFromOpenNote(blocks.map(b => b.id)); clearBlockSelection(); }
    showToast(`${word} ${what === 'cut' ? 'cut' : 'copied'} — paste them in any note (Ctrl+V)`);
  } else if (what === 'dup') {
    const { blocks: copies, renamed } = cloneBlocksFor(blocks, o.note);
    insertBlocksIntoOpenNote(copies, selLastTopId());
    clearBlockSelection();
    showToast(`${word} duplicated${renamed.length ? ` (tags renamed: ${renamed.map(([a, b]) => `${a} → ${b}`).join(', ')})` : ''}`);
  } else if (what === 'delete') {
    removeBlocksFromOpenNote(blocks.map(b => b.id));
    clearBlockSelection();
    showToast(`${word} deleted — Ctrl+Z brings them back`);
  } else if (what === 'move') {
    const target = await selPickNote(`Move ${word} to…`);
    if (!target) return;
    const { blocks: moved, renamed } = cloneBlocksFor(blocks, target.note);
    if (!Array.isArray(target.note.blocks)) target.note.blocks = [];
    if (target.start) target.note.blocks.unshift(...moved); else target.note.blocks.push(...moved);
    SaveNotesState();
    removeBlocksFromOpenNote(blocks.map(b => b.id));
    clearBlockSelection();
    showToast(`${word} moved to “${target.note.title || 'Untitled'}”${renamed.length ? ` (tags renamed: ${renamed.map(([a, b]) => `${a} → ${b}`).join(', ')})` : ''}`, 'ok', 4500);
  }
}

// Paste copied blocks into the open note after afterId → true when it was a block paste
export function pasteCopiedBlocks(text, afterId = '') {
  const o = selEditing();
  if (!o) return false;
  const copied = clipboardBlocksFor(text);
  if (!copied) return false;
  const { blocks, renamed } = cloneBlocksFor(copied, o.note);
  insertBlocksIntoOpenNote(blocks, afterId || selLastTopId());
  clearBlockSelection();
  showToast(`${blocks.length} block${blocks.length === 1 ? '' : 's'} pasted${renamed.length ? ` (tags renamed: ${renamed.map(([a, b]) => `${a} → ${b}`).join(', ')})` : ''}`);
  return true;
}

function selTyping() {
  const a = document.activeElement;
  return Boolean(a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)));
}

// ---------- once for the whole page ----------
document.addEventListener('pointerdown', (e) => {
  if (!selEditing()) return;
  const pick = e.target.closest && e.target.closest('.blk-selbox');
  if (pick) { e.preventDefault(); e.stopPropagation(); selToggle(pick.dataset.pick, e.shiftKey); return; }
  const num = e.target.closest && e.target.closest('.note-page .blk-bar-num');
  if (num) {
    const item = num.closest('.blk-item');
    const el = item && item.querySelector('[data-block-id]');
    if (el) { e.preventDefault(); e.stopPropagation(); selToggle(el.getAttribute('data-block-id')); }
    return;
  }
  const item = e.target.closest && e.target.closest('.note-page .blk-item');
  if (!item) return;
  if (e.shiftKey || e.ctrlKey || e.metaKey) {
    if (e.target.closest('a, button, input, textarea, select, [data-cite-keys], [data-fig-target], [data-eq-target], [data-tab-target]')) return; // their own Ctrl + click
    if ((e.ctrlKey || e.metaKey) && !selIds.size && e.target.closest('[contenteditable="true"]') && !e.shiftKey && document.activeElement === e.target.closest('[contenteditable="true"]')) return;
    const el = e.target.closest('[data-block-id]');
    if (!el) return;
    if (e.shiftKey && !selIds.size) return; // Shift + click inside text selects text, until a selection exists
    e.preventDefault();
    e.stopPropagation();
    selToggle(el.getAttribute('data-block-id'), e.shiftKey);
  } else if (selIds.size && !e.target.closest('.blk-selbar')) clearBlockSelection(); // a plain click: back to writing
}, true);

document.addEventListener('keydown', (e) => {
  if (!selIds.size || selTyping()) return;
  if (e.key === 'Escape') { e.preventDefault(); clearBlockSelection(); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); selDo('delete'); }
});
document.addEventListener('copy', (e) => { if (selIds.size && !selTyping()) { e.preventDefault(); selDo('copy'); } });
document.addEventListener('cut', (e) => { if (selIds.size && !selTyping()) { e.preventDefault(); selDo('cut'); } });
document.addEventListener('paste', (e) => {
  if (selTyping() || !selEditing()) return;
  const text = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
  if (pasteCopiedBlocks(text)) e.preventDefault();
});
window.addEventListener('texidian-blocks-drawn', () => { if (selIds.size) { const o = selEditing(); if (!o) { clearBlockSelection(); return; } [...selIds].forEach((id) => { if (!o.note.blocks.some(b => b.id === id)) selIds.delete(id); }); selDraw(); } });
window.addEventListener('hashchange', () => { if (selIds.size) clearBlockSelection(); });
