// callout_block.js — the callout block (from the old app's Block_Block.js, rebuilt on the new blocks).
// Stored like the old app: { type: 'block', env (the type: Theorem, Lemma, Note …; old `blockType` read too),
//   title, members (the ids of the blocks inside) }.
// Owner's design (2026-12-22): a callout has NO writing area of its own — it holds blocks of the note,
//   one under another (side by side: the Columns block). "Add blocks" in its strip opens a movable window
//   to choose them (callout_picker.js); they move right after the callout and are drawn inside it
//   (callout_members.js, block_list.js). Old callouts' text became a text block inside them.
// Header: no title → symbol + "Theorem 1"; a title → symbol + the title (callout_render.js).
// Strip: its number, the type ("Σ Theorem ▾", each type with its symbol), Title, Collapsible (on: a click on
// the header folds / unfolds — block.collapsible, block.collapsed), Add blocks, block buttons.
// Editing a block inside: click the callout (selects it), then click the block (two clicks).
// Selected callout: Backspace / Delete removes it when it holds nothing. Look: callout_render.js; types and
// colours: callout_types.js (Customization.json); numbers: callout_numbering.js.

import { GetCalloutTypes, GetCalloutType } from './callout_types.js';
import { CalloutBoxHTML } from './callout_render.js';
import { GetCalloutNumberLabel } from './callout_numbering.js';
import { calloutIcon } from './callout_icons.js';
import { calloutMembers } from './callout_members.js';
import { openCalloutPicker } from './callout_picker.js';
import { refreshEditFocus } from '../Block_Frame/edit_focus.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { calloutFoldIndex } from './callout_fold.js';

export const CALLOUT_BLOCK_CSS = `
  .blk-callout { margin: 0.6em 0; display: flex; flex-direction: column; gap: 6px; }
  .blk-callout-view { cursor: auto; }
  .blk-callout.can-edit .blk-callout-view { cursor: text; }
  /* hover: a soft outline (not a filter: a filter moves the floating tool strip of a block inside — owner's bug) */
  .blk-callout.can-edit:not(.is-editing) .blk-callout-view:hover .tix-callout { box-shadow: 0 0 0 1px var(--accent-soft); }
  .blk-callout-empty { font: italic 12px var(--font-ui); color: var(--text-dim); }
  .blk-callout-view { outline: none; border-radius: 10px; }
  .blk-callout-view:focus-visible { box-shadow: 0 0 0 2px var(--accent-soft); }
  .blk-callout-slot { display: flex; flex-direction: column; gap: 2px; }
  .blk-callout-slot:empty { display: none; }
  .blk-callout-slot .blk-item { margin: 0; }
  .blk-callout-add { height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface); color: var(--text);
    font: 600 11px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .blk-callout-add:hover, .blk-callout-add.is-on { border-color: var(--accent); color: var(--accent); }
  .blk-callout-add.is-on { background: var(--accent-soft); }
  .blk-callout-tools { display: none; }
  .blk-item:focus-within .blk-callout-tools, .blk-item.is-active .blk-callout-tools { display: contents; }
  .blk-callout-type { display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 8px; border-radius: 7px; cursor: pointer;
    border: 1px solid var(--border); background: var(--surface); color: var(--co-ac, var(--text)); font: 700 11px var(--font-ui); white-space: nowrap; }
  .blk-callout-type:hover { border-color: var(--accent); }
  .blk-callout-title { flex: 1 1 140px; min-width: 100px; height: 24px; padding: 0 8px; border-radius: 7px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 600 12px var(--font-ui); outline: none; }
  .blk-callout-title:focus { border-color: var(--accent); }
`;

function calloutEnv(block) {
  return block.env || block.blockType || 'Theorem';
}

function calloutEscape(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function renderCalloutBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-callout';
  el.contentEditable = 'false';
  const editable = Boolean(ctx && ctx.editable);
  const view = document.createElement('div');
  view.className = 'blk-callout-view';
  const slot = document.createElement('div'); // the blocks inside (block_list.js fills it)
  slot.className = 'blk-callout-slot';
  el._dockSlot = slot;
  const drawView = () => {
    const empty = editable && !calloutMembers(block).length ? '<div class="blk-callout-empty">Empty — use “Add blocks” to put blocks in it</div>' : '';
    view.innerHTML = CalloutBoxHTML({ env: calloutEnv(block), title: (block.title || '').trim(), label: GetCalloutNumberLabel(block.id), contentHtml: empty,
      collapsible: Boolean(block.collapsible), collapsed: Boolean(block.collapsed) });
    const body = view.querySelector('.tix-callout-body');
    if (body) body.prepend(slot);
    const box = view.querySelector('.tix-callout'); // a fold line: collapsed, the blocks above it stay (callout_fold.js)
    if (box && calloutFoldIndex(block, calloutMembers(block)) > 0) box.classList.add('has-fold');
  };
  drawView();
  el.appendChild(view);
  // collapsible: a click on the header folds / unfolds (reading: for now only; editing: saved in the note)
  view.addEventListener('click', (e) => {
    // its own header or "Show the rest ▾" (not those of a callout inside it)
    const hit = e.target.closest('.tix-callout-head, .blk-fold-more');
    if (!block.collapsible || !hit || hit.closest('.blk-callout-view') !== view) return;
    const box = view.querySelector('.tix-callout');
    const folded = !box.classList.contains('is-collapsed');
    box.classList.toggle('is-collapsed', folded);
    if (editable) { block.collapsed = folded; ctx.changed(block); refreshEditFocus(); }
  });
  if (!editable) return el;

  el.classList.add('can-edit');
  view.tabIndex = 0;
  view.dataset.focusTarget = 'plain'; // selecting it: no text cursor
  let timer = null;
  const changed = () => {
    if ('blockType' in block) block.blockType = calloutEnv(block); // old notes keep both names in step
    clearTimeout(timer);
    timer = setTimeout(() => { drawView(); refreshEditFocus(); }, 100);
    ctx.changed(block);
  };

  // the strip's tools: the type (with its symbol), the title, Add blocks
  const tools = document.createElement('span');
  tools.className = 'blk-callout-tools';
  const drawTools = () => {
    const t = GetCalloutType(calloutEnv(block));
    tools.innerHTML = `<button type="button" class="blk-callout-type" title="Callout type" style="--co-ac:${calloutEscape(document.documentElement.dataset.theme === 'light' ? t.light.accent : t.dark.accent)}">${calloutIcon(t.icon, 13)}${calloutEscape(t.name)} ▾</button>
      <input type="text" class="blk-callout-title" placeholder="Title" spellcheck="false" autocomplete="off" value="${calloutEscape(block.title || '')}">
      <button type="button" class="blk-callout-add${block.collapsible ? ' is-on' : ''}" data-co="fold" title="Collapsible: a click on its header folds / unfolds it. Between its blocks, “Fold here” keeps the blocks above visible when folded">Collapsible</button>
      <button type="button" class="blk-callout-add" data-co="add" title="Choose the blocks inside this callout">+ Add blocks</button>`;
  };
  drawTools();
  tools.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  tools.addEventListener('click', (e) => {
    if (e.target.closest('[data-co="add"]')) { openCalloutPicker(block, ctx); return; }
    if (e.target.closest('[data-co="fold"]')) {
      block.collapsible = !block.collapsible;
      if (!block.collapsible) delete block.collapsed;
      changed();
      drawTools();
      drawView();
      return;
    }
    const b = e.target.closest('.blk-callout-type');
    if (!b) return;
    const r = b.getBoundingClientRect();
    const light = document.documentElement.dataset.theme === 'light';
    const types = GetCalloutTypes();
    const env = calloutEnv(block);
    if (!types.some(t => t.name === env)) types.push(GetCalloutType(env)); // an unknown stored type stays choosable
    openPopupMenu({
      title: 'Callout type', x: r.left, y: r.bottom + 6, keepFocus: true,
      items: types.map(t => ({ key: t.name, svg: calloutIcon(t.icon, 15), glyphStyle: `color:${light ? t.light.accent : t.dark.accent}`, label: t.name, hint: t.name === env ? 'now' : '' })),
      onPick: (name) => { block.env = name; changed(); drawTools(); drawView(); },
    });
  });
  tools.addEventListener('input', (e) => {
    if (!e.target.classList.contains('blk-callout-title')) return;
    block.title = e.target.value;
    changed();
  });
  tools.addEventListener('keydown', (e) => {
    if (!e.target.classList.contains('blk-callout-title')) return;
    if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); view.focus({ preventScroll: true }); }
  });
  el._barTools = tools;

  // two clicks to edit a block inside (owner): the first only selects the callout
  let swallowClick = false;
  slot.addEventListener('mousedown', (e) => {
    swallowClick = false;
    if (e.target.closest('.blk-fold-gap, .blk-fold-more')) return; // "Fold here" / "Show the rest": one click is enough
    const item = el.closest('.blk-item');
    if (item && item.contains(document.activeElement)) return; // already selected: the block gets the click
    e.preventDefault();
    e.stopPropagation();
    swallowClick = true; // only the click of THIS press (fix: after a drag it stayed on and ate the next click)
    window.addEventListener('mouseup', () => setTimeout(() => { swallowClick = false; }, 0), { once: true, capture: true });
    view.focus({ preventScroll: true });
    refreshEditFocus();
  }, true);
  slot.addEventListener('click', (e) => {
    if (!swallowClick) return;
    swallowClick = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  view.addEventListener('mousedown', (e) => {
    if (slot.contains(e.target) || e.target.closest('a')) return;
    e.preventDefault();
    view.focus({ preventScroll: true });
    refreshEditFocus();
  });
  view.addEventListener('keydown', (e) => {
    if (e.target !== view) return;
    if ((e.key === 'Backspace' || e.key === 'Delete') && !calloutMembers(block).length) { e.preventDefault(); ctx.removeBlock(block); }
    else if (e.key === 'Escape') { e.preventDefault(); view.blur(); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ctx.goNextOrNew(block); }
  });
  el._finishEditing = () => { if (el.contains(document.activeElement)) document.activeElement.blur(); };
  return el;
}
