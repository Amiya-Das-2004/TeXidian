// deck_editor.js — the slide deck editor (owner, 2026-12-31; plan.md Slides step 1).
//   Top:    + Add block · (the chosen block's own tools) · 16:9 / 4:3 · ▶ Present
//   Left:   small pictures of every slide — click to go there, drag to reorder, + New slide, right-click: copy / paste
//           after / delete. (Phones: a row on top.)
//   Middle: the slide at its true shape. Its title fields are typed in place. Blocks: click to choose one, drag to move,
//           pull its corners / sides to resize (it snaps to a 1 % grid, the slide's middle and margins, and other
//           blocks' edges), double-click to edit it with its own tools (the same editors as in notes), right-click:
//           front / back / duplicate / delete. Keys: Delete, arrows (Shift: bigger steps), Ctrl+D, Ctrl+Z / Ctrl+Y, Esc.
// Everything is saved into the deck (a note) like any edit: the Save button counts it.
// mountDeckEditor(host, deck) · unmountDeckEditor() · DECK_EDITOR_CSS

import { SaveNotesState } from '../src/Notes_Data/notes_state.js';
import { createBlockPicker } from '../Notes/Blocks/block_menu.js';
import { openPopupMenu } from '../src/Common/popup_menu.js';
import { showToast } from '../src/Common/toast.js';
import { renderSlide, fitSlide, slideViewCtx } from './slide_render.js';
import { presentDeck } from './deck_present.js';
import { deckSlides, slideBlocks, addSlide, removeSlide, moveSlide, copySlideData, pasteSlideData, newSlideBlock, deckSize, DECK_ASPECTS } from './slides_data.js';
import { makeBlockId } from '../src/Notes_Data/notes_format.js';
import { renderMath } from '../Notes/Writing_Engine/Math/math_engine.js';
import { ensurePdfFont } from '../src/Export/PDF/pdf_fonts.js';
import { deckStyle } from './slides_data.js';

export const DECK_EDITOR_CSS = `
  body.deck-open .note-dock, body.deck-open .note-side-panel { display: none !important; }
  /* the card label (02_Notes_Card.js): Note / Slides, beside the ⋯ (owner) */
  .note-card-kind { align-self: center; height: 18px; padding: 0 7px; border-radius: 999px; display: inline-flex; align-items: center;
    font: 700 9.5px var(--font-ui); letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-dim); border: 1px solid var(--border); }
  .note-card-kind.is-slides { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 55%, transparent); background: var(--accent-soft); }
  .deck-ed { display: flex; flex-direction: column; height: calc(100vh - 74px); min-height: 360px; color: var(--text); font-family: var(--font-ui); }
  .deck-top { display: flex; align-items: center; gap: 6px; padding: 8px 12px; border-bottom: 1px solid var(--border); flex-wrap: wrap; min-height: 34px; }
  .deck-top .deck-name { font: 700 14px var(--font-ui); margin-right: 8px; max-width: 30vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .deck-btn { height: 28px; padding: 0 11px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); color: var(--text);
    font: 600 12px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .deck-btn:hover { border-color: var(--accent); color: var(--accent); }
  .deck-btn.is-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .deck-tools { display: contents; }
  .deck-tools button { height: 26px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface); color: var(--text);
    font: 600 11px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .deck-tools button:hover, .deck-tools button.is-on { border-color: var(--accent); color: var(--accent); }
  .deck-tools input { height: 26px; width: 110px; box-sizing: border-box; padding: 0 8px; border-radius: 7px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 12px var(--font-code); }
  .deck-sp { flex: 1; }
  .deck-body { flex: 1; display: flex; min-height: 0; }
  .deck-strip { width: 176px; flex: none; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 10px; border-right: 1px solid var(--border); box-sizing: border-box; }
  .deck-thumb { position: relative; display: flex; gap: 6px; align-items: flex-start; cursor: pointer; }
  .deck-thumb-no { font: 600 11px var(--font-ui); color: var(--text-dim); width: 14px; text-align: right; padding-top: 2px; }
  .deck-thumb-hold { position: relative; overflow: hidden; border-radius: 4px; border: 2px solid transparent; box-shadow: 0 1px 4px rgba(0,0,0,0.3); pointer-events: none; }
  .deck-thumb.is-on .deck-thumb-hold { border-color: var(--accent); }
  .deck-thumb.is-drop::before { content: ''; position: absolute; left: 0; right: 0; top: -6px; height: 3px; border-radius: 2px; background: var(--accent); }
  .deck-stage { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: center; padding: 18px; box-sizing: border-box; overflow: hidden;
    background: color-mix(in srgb, var(--text) 4%, transparent); }
  .deck-hold { position: relative; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.35); }
  .deck-hold .deck-item { cursor: move; }
  .deck-hold .deck-item:hover { outline: 1px dashed color-mix(in srgb, var(--deck-accent) 60%, transparent); }
  .deck-hold .deck-item.is-picked { outline: 2px solid var(--deck-accent); }
  .deck-hold .deck-item.is-editing { cursor: auto; outline: 2px solid var(--deck-accent); box-shadow: 0 0 0 6px color-mix(in srgb, var(--deck-accent) 18%, transparent); }
  .deck-hold .deck-item.is-editing .deck-item-inner { overflow: auto; }
  .deck-h { position: absolute; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 3px; background: #fff; border: 2px solid var(--deck-accent); z-index: 99999; box-sizing: border-box; }
  .deck-h[data-h="nw"] { left: 0; top: 0; cursor: nwse-resize; } .deck-h[data-h="ne"] { left: 100%; top: 0; cursor: nesw-resize; }
  .deck-h[data-h="sw"] { left: 0; top: 100%; cursor: nesw-resize; } .deck-h[data-h="se"] { left: 100%; top: 100%; cursor: nwse-resize; }
  .deck-h[data-h="n"] { left: 50%; top: 0; cursor: ns-resize; } .deck-h[data-h="s"] { left: 50%; top: 100%; cursor: ns-resize; }
  .deck-h[data-h="w"] { left: 0; top: 50%; cursor: ew-resize; } .deck-h[data-h="e"] { left: 100%; top: 50%; cursor: ew-resize; }
  .deck-eq-ed { position: absolute; inset: 0; display: flex; flex-direction: column; gap: 6px; padding: 4px; box-sizing: border-box; }
  .deck-eq-prev { flex: 1 1 auto; min-height: 0; display: flex; align-items: center; justify-content: center; overflow: auto; }
  .deck-eq-tex { flex: none; height: 2.6em; min-height: 40px; resize: vertical; box-sizing: border-box; width: 100%; padding: 6px 10px; border-radius: 8px;
    border: 1px solid var(--deck-accent); background: #fff; color: #111; font: 18px var(--font-code, monospace); }
  .deck-guide { position: absolute; background: #ec4899; z-index: 99998; pointer-events: none; }
  .deck-picker { position: fixed; z-index: 9000; left: 50%; top: 120px; transform: translateX(-50%); width: min(640px, 94vw); }
  .deck-hint { font: 12px var(--font-ui); color: var(--text-dim); }
  @media (max-width: 720px) {
    .deck-ed { height: calc(100vh - 64px); }
    .deck-body { flex-direction: column; }
    .deck-strip { width: auto; flex-direction: row; overflow-x: auto; overflow-y: hidden; border-right: 0; border-bottom: 1px solid var(--border); padding: 8px; }
    .deck-thumb { flex-direction: column; flex: none; }
    .deck-thumb.is-drop::before { left: -6px; top: 0; bottom: 0; width: 3px; height: auto; right: auto; }
    .deck-stage { padding: 8px; }
    .deck-top .deck-name { display: none; }
  }
`;

const DECK_CLIP_KEY = 'texidian-slide-clipboard';
const DECK_SNAP = 1.2;     // % — how near an edge must be to snap to it
const DECK_NO_SLIDE_KINDS = ['heading', 'callout', 'columns']; // (a slide's title is its heading; callouts / columns on slides: a later step)

let ed = null; // the open editor: { host, deck, at, picked, editing, undo, redo, … }

function deckStyleTag() {
  if (document.getElementById('deck-editor-style')) return;
  const st = document.createElement('style');
  st.id = 'deck-editor-style';
  st.textContent = DECK_EDITOR_CSS;
  document.head.appendChild(st);
}

// ---------- saving and undo ----------

function deckState() {
  return JSON.stringify({ slides: ed.deck.slides, blocks: ed.deck.blocks, aspect: ed.deck.aspect });
}
function deckSnap() { // before a change: remember how it was (Ctrl+Z)
  ed.undo.push(deckState());
  if (ed.undo.length > 60) ed.undo.shift();
  ed.redo = [];
}
function deckRestore(text) {
  const s = JSON.parse(text);
  ed.deck.slides = s.slides;
  ed.deck.blocks = s.blocks;
  ed.deck.aspect = s.aspect;
  ed.at = Math.min(ed.at, ed.deck.slides.length - 1);
  ed.picked = null;
  ed.editing = null;
  deckChanged(true);
}
function deckUndo(redo = false) {
  const from = redo ? ed.redo : ed.undo;
  if (!from.length) return;
  (redo ? ed.undo : ed.redo).push(deckState());
  deckRestore(from.pop());
}
// something changed: save (a moment later) and draw again
function deckChanged(all = false, { stage = true } = {}) {
  clearTimeout(ed.saveTimer);
  ed.saveTimer = setTimeout(() => { if (ed) SaveNotesState(); }, 250);
  if (stage) deckDrawStage();
  clearTimeout(ed.stripTimer);
  ed.stripTimer = setTimeout(() => { if (ed) deckDrawStrip(all ? null : ed.at); }, all ? 0 : 400);
}

// ---------- the strip ----------

function deckThumb(i) {
  const slide = deckSlides(ed.deck)[i];
  const t = document.createElement('div');
  t.className = `deck-thumb${i === ed.at ? ' is-on' : ''}`;
  t.dataset.i = String(i);
  t.draggable = true;
  t.innerHTML = '<span class="deck-thumb-no"></span><div class="deck-thumb-hold"></div>';
  t.firstChild.textContent = String(i + 1);
  const hold = t.querySelector('.deck-thumb-hold');
  const el = renderSlide(ed.deck, slide, i, { thumb: true });
  hold.appendChild(el);
  const [W, H] = deckSize(ed.deck);
  fitSlide(el, hold, 136, 136 * H / W);
  return t;
}

function deckDrawStrip(only = null) {
  const strip = ed.host.querySelector('.deck-strip');
  const slides = deckSlides(ed.deck);
  if (only != null && strip.querySelectorAll('.deck-thumb').length === slides.length) {
    const old = strip.querySelector(`.deck-thumb[data-i="${only}"]`);
    if (old) { old.replaceWith(deckThumb(only)); return; }
  }
  strip.innerHTML = '';
  slides.forEach((_, i) => strip.appendChild(deckThumb(i)));
  strip.insertAdjacentHTML('beforeend', '<button type="button" class="deck-btn" data-a="newslide" title="A new slide after this one">+ New slide</button>');
}

function deckGo(i) {
  deckStopEditing(false);
  ed.at = Math.max(0, Math.min(deckSlides(ed.deck).length - 1, i));
  ed.picked = null;
  deckDrawStage();
  ed.host.querySelectorAll('.deck-thumb').forEach(t => t.classList.toggle('is-on', Number(t.dataset.i) === ed.at));
  const on = ed.host.querySelector('.deck-thumb.is-on');
  if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

// ---------- the slide ----------

function deckCurrent() { return deckSlides(ed.deck)[ed.at]; }
function deckBlock(id) { return (ed.deck.blocks || []).find(b => b.id === id); }

// the ctx a block is drawn with: the one being edited gets real save hooks
function deckCtxFor(b) {
  if (b.id !== ed.editing) return slideViewCtx();
  return slideViewCtx({
    editable: true,
    changed: () => deckChanged(false, { stage: false }),
    updateBlock: (blk, fn) => { deckSnap(); if (typeof fn === 'function') fn(); deckChanged(false, { stage: false }); },
    redrawAll: () => deckChanged(false),
    removeBlock: (blk) => { deckRemoveBlock(blk.id); },
    setFigureStyle: () => {},
  });
}

function deckDrawStage() {
  const stage = ed.host.querySelector('.deck-stage');
  const hold = ed.host.querySelector('.deck-hold');
  const slide = deckCurrent();
  hold.innerHTML = '';
  const el = renderSlide(ed.deck, slide, ed.at, { edit: true, ctxFor: deckCtxFor });
  hold.appendChild(el);
  ed.scale = fitSlide(el, hold, stage.clientWidth - 36, stage.clientHeight - 36);
  const tools = ed.host.querySelector('.deck-tools');
  tools.innerHTML = '';
  el.querySelectorAll('.deck-item').forEach((item) => {
    const id = item.dataset.blockId;
    if (id === ed.editing) {
      item.classList.add('is-editing');
      const inner = item.querySelector('.deck-item-inner');
      const blockEl = inner.firstChild;
      const wrap = document.createElement('div'); // (its caption box and tools show, as for the block being edited in a note)
      wrap.className = 'blk-item is-active';
      wrap.style.cssText = 'height:100%;margin:0';
      if (blockEl) { inner.insertBefore(wrap, blockEl); wrap.appendChild(blockEl); }
      if (blockEl && blockEl._barTools) tools.appendChild(blockEl._barTools);
      const b = deckBlock(id);
      if (b && b.type === 'equation') deckEquationEditor(inner, b); // (a note's equations are typed in its own panel: a slide gets this)
      tools.insertAdjacentHTML('beforeend', '<button type="button" data-a="done" title="Done (Esc)">✓ Done</button>');
    } else if (id === ed.picked) item.classList.add('is-picked');
    if (id === ed.picked || id === ed.editing) {
      ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach((h) => item.insertAdjacentHTML('beforeend', `<span class="deck-h" data-h="${h}"></span>`));
    }
  });
  if (!ed.editing && !ed.picked && !slideBlocks(ed.deck, slide.id).length) {
    tools.insertAdjacentHTML('beforeend', '<span class="deck-hint">Add blocks with “+ Add block”; double-click one to edit it.</span>');
  }
  // the title fields
  el.querySelectorAll('[data-field]').forEach((f) => {
    f.addEventListener('focus', () => { ed.fieldSnap = false; });
    f.addEventListener('input', () => {
      if (!ed.fieldSnap) { deckSnap(); ed.fieldSnap = true; }
      slide[f.dataset.field] = f.textContent;
      if (slide.layout === 'title' && f.dataset.field === 'title' && !String(ed.deck.title || '').trim()) ed.deck.title = f.textContent;
      deckChanged(false, { stage: false });
    });
    f.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.blur(); } });
  });
}

// An equation on a slide: its TeX in a box under a live picture of it
function deckEquationEditor(inner, b) {
  inner.innerHTML = '<div class="deck-eq-ed"><div class="deck-eq-prev"></div><textarea class="deck-eq-tex" spellcheck="false" placeholder="TeX, e.g. E = mc^2"></textarea></div>';
  const prev = inner.querySelector('.deck-eq-prev');
  const ta = inner.querySelector('.deck-eq-tex');
  const show = () => { try { prev.innerHTML = String(b.tex || '').trim() ? renderMath(b.tex, { display: true }) : '<span class="deck-hint">Type the equation below</span>'; } catch (_) { prev.textContent = b.tex; } };
  ta.value = b.tex || '';
  show();
  ta.addEventListener('input', () => {
    if (!ed.fieldSnap) { deckSnap(); ed.fieldSnap = true; }
    b.tex = ta.value;
    show();
    deckChanged(false, { stage: false });
  });
  ta.addEventListener('focus', () => { ed.fieldSnap = false; });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); deckStopEditing(); } });
}

function deckStartEditing(id) {
  if (ed.editing === id) return;
  ed.editing = id;
  ed.picked = id;
  deckDrawStage();
  const inner = ed.host.querySelector(`.deck-item[data-block-id="${CSS.escape(id)}"] [contenteditable="true"], .deck-item[data-block-id="${CSS.escape(id)}"] textarea`);
  if (inner) setTimeout(() => inner.focus(), 30);
}

function deckStopEditing(draw = true) {
  if (!ed.editing) return;
  const item = ed.host.querySelector(`.deck-item[data-block-id="${CSS.escape(ed.editing)}"]`);
  const blockEl = item && item.querySelector('.blk-item > *');
  if (blockEl && typeof blockEl._finishEditing === 'function') { try { blockEl._finishEditing(); } catch (_) { /* (gone) */ } }
  if (document.activeElement && item && item.contains(document.activeElement)) document.activeElement.blur();
  ed.editing = null;
  SaveNotesState();
  if (draw) { deckDrawStage(); deckDrawStrip(ed.at); }
}

function deckRemoveBlock(id) {
  deckSnap();
  ed.deck.blocks = ed.deck.blocks.filter(b => b.id !== id);
  if (ed.picked === id) ed.picked = null;
  if (ed.editing === id) ed.editing = null;
  deckChanged();
}

function deckDuplicate(id) {
  const b = deckBlock(id);
  if (!b) return;
  deckSnap();
  const copy = JSON.parse(JSON.stringify(b));
  copy.id = makeBlockId();
  copy.box = { ...copy.box, x: Math.min(95 - copy.box.w, copy.box.x + 3), y: Math.min(95 - copy.box.h, copy.box.y + 3) };
  copy.z = slideBlocks(ed.deck, b.slide).reduce((m, x) => Math.max(m, Number(x.z) || 0), 0) + 1;
  ed.deck.blocks.push(copy);
  ed.picked = copy.id;
  deckChanged();
}

function deckZ(id, front) {
  const b = deckBlock(id);
  if (!b) return;
  deckSnap();
  const list = slideBlocks(ed.deck, b.slide);
  const zs = list.map(x => Number(x.z) || 0);
  b.z = front ? Math.max(...zs) + 1 : Math.min(...zs) - 1;
  deckChanged();
}

// ---------- moving and resizing ----------

// snap one value (a left / right / middle edge) to the lines near it → [snapped value, the line or null]
function deckSnapTo(v, lines) {
  let best = null;
  lines.forEach((l) => { if (Math.abs(l - v) <= DECK_SNAP && (best === null || Math.abs(l - v) < Math.abs(best - v))) best = l; });
  return best === null ? [Math.round(v * 2) / 2, null] : [best, best];
}

function deckGuides(slideEl, xs, ys) {
  slideEl.querySelectorAll('.deck-guide').forEach(g => g.remove());
  xs.forEach((x) => slideEl.insertAdjacentHTML('beforeend', `<div class="deck-guide" style="left:${x}%;top:0;bottom:0;width:2px;margin-left:-1px"></div>`));
  ys.forEach((y) => slideEl.insertAdjacentHTML('beforeend', `<div class="deck-guide" style="top:${y}%;left:0;right:0;height:2px;margin-top:-1px"></div>`));
}

function deckStartDrag(e, item, handle) {
  const b = deckBlock(item.dataset.blockId);
  if (!b) return;
  const slideEl = item.closest('.deck-slide');
  const [W, H] = deckSize(ed.deck);
  const s = ed.scale || 1;
  const start = { x: e.clientX, y: e.clientY, box: { ...b.box } };
  const others = slideBlocks(ed.deck, b.slide).filter(x => x.id !== b.id && x.box);
  const vLines = [0, 5, 50, 95, 100, ...others.flatMap(o => [o.box.x, o.box.x + o.box.w, o.box.x + o.box.w / 2])];
  const hLines = [0, 5, 14, 50, 94, 100, ...others.flatMap(o => [o.box.y, o.box.y + o.box.h, o.box.y + o.box.h / 2])];
  let moved = false;
  let snapped = false;
  const onMove = (ev) => {
    const dx = (ev.clientX - start.x) / (W * s) * 100;
    const dy = (ev.clientY - start.y) / (H * s) * 100;
    if (!moved && Math.abs(ev.clientX - start.x) + Math.abs(ev.clientY - start.y) < 3) return;
    if (!moved) { moved = true; deckSnap(); snapped = true; }
    let { x, y, w, h } = start.box;
    const gx = [];
    const gy = [];
    if (!handle) { // move: snap the left, right or middle edge, whichever is nearest
      x += dx; y += dy;
      const cand = [[x, 0], [x + w, w], [x + w / 2, w / 2]].map(([v, off]) => { const [sv, line] = deckSnapTo(v, vLines); return { d: Math.abs(sv - v), x: sv - off, line }; }).sort((a, c) => (a.line === null) - (c.line === null) || a.d - c.d)[0];
      x = cand.x; if (cand.line !== null) gx.push(cand.line);
      const candY = [[y, 0], [y + h, h], [y + h / 2, h / 2]].map(([v, off]) => { const [sv, line] = deckSnapTo(v, hLines); return { d: Math.abs(sv - v), y: sv - off, line }; }).sort((a, c) => (a.line === null) - (c.line === null) || a.d - c.d)[0];
      y = candY.y; if (candY.line !== null) gy.push(candY.line);
      x = Math.max(-w + 3, Math.min(97, x)); y = Math.max(-h + 3, Math.min(97, y));
    } else { // resize from that handle
      let l = x; let r = x + w; let t = y; let bt = y + h;
      if (handle.includes('w')) { const [v, line] = deckSnapTo(l + dx, vLines); l = Math.min(v, r - 3); if (line !== null) gx.push(line); }
      if (handle.includes('e')) { const [v, line] = deckSnapTo(r + dx, vLines); r = Math.max(v, l + 3); if (line !== null) gx.push(line); }
      if (handle.includes('n')) { const [v, line] = deckSnapTo(t + dy, hLines); t = Math.min(v, bt - 3); if (line !== null) gy.push(line); }
      if (handle.includes('s')) { const [v, line] = deckSnapTo(bt + dy, hLines); bt = Math.max(v, t + 3); if (line !== null) gy.push(line); }
      x = l; y = t; w = r - l; h = bt - t;
    }
    const r2 = v => Math.round(v * 100) / 100;
    b.box = { x: r2(x), y: r2(y), w: r2(w), h: r2(h) };
    item.style.left = `${b.box.x}%`; item.style.top = `${b.box.y}%`; item.style.width = `${b.box.w}%`; item.style.height = `${b.box.h}%`;
    deckGuides(slideEl, gx, gy);
  };
  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    deckGuides(slideEl, [], []);
    if (moved && snapped) deckChanged(false, { stage: !handle ? false : true });
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
}

// ---------- the add-block picker ----------

function deckOpenPicker() {
  deckStopEditing();
  ed.host.querySelectorAll('.deck-picker').forEach(p => p.remove());
  const holder = document.createElement('div');
  holder.className = 'deck-picker';
  const row = createBlockPicker({
    title: 'Add a block to this slide',
    onPick: (made) => {
      deckSnap();
      const b = newSlideBlock(ed.deck, deckCurrent().id, made);
      ed.deck.blocks.push(b);
      ed.picked = b.id;
      ed.editing = null;
      deckChanged();
      deckStartEditing(b.id); // straight into it, like a new block in a note
    },
    onClose: () => holder.remove(),
  });
  row.querySelectorAll('.blk-pick').forEach((btn) => { if (DECK_NO_SLIDE_KINDS.includes(btn.dataset.kind)) btn.remove(); });
  holder.appendChild(row);
  ed.host.appendChild(holder);
  if (row._focusFirst) row._focusFirst();
}

// ---------- events ----------

function deckOnClick(e) {
  const a = e.target.closest('[data-a]');
  if (a) {
    const act = a.dataset.a;
    if (act === 'add') deckOpenPicker();
    else if (act === 'present') { deckStopEditing(); presentDeck(ed.deck, ed.at); }
    else if (act === 'newslide') { deckStopEditing(false); deckSnap(); addSlide(ed.deck, ed.at); ed.at += 1; ed.picked = null; deckChanged(true); }
    else if (act === 'done') deckStopEditing();
    else if (act === 'aspect') {
      const r = a.getBoundingClientRect();
      openPopupMenu({
        title: 'Slide shape', x: r.left, y: r.bottom + 6,
        items: Object.keys(DECK_ASPECTS).map(k => ({ key: k, glyph: '▭', label: k, hint: k === (ed.deck.aspect || '16:9') ? 'now' : '' })),
        onPick: (k) => { if (k === ed.deck.aspect) return; deckSnap(); ed.deck.aspect = k; a.textContent = `${k} ▾`; deckChanged(true); },
      });
    }
    return;
  }
  const thumb = e.target.closest('.deck-thumb');
  if (thumb) deckGo(Number(thumb.dataset.i));
}

function deckOnPointerDown(e) {
  if (e.button !== 0) return;
  const handle = e.target.closest('.deck-h');
  const item = e.target.closest('.deck-hold .deck-item');
  if (handle && item) { e.preventDefault(); deckStartDrag(e, item, handle.dataset.h); return; }
  if (item) {
    const id = item.dataset.blockId;
    if (id === ed.editing) return; // working inside it
    if (ed.editing) deckStopEditing(false);
    e.preventDefault();
    if (ed.picked !== id) { ed.picked = id; deckDrawStage(); }
    const again = ed.host.querySelector(`.deck-hold .deck-item[data-block-id="${CSS.escape(id)}"]`);
    if (again) deckStartDrag(e, again, null);
    return;
  }
  if (e.target.closest('.deck-hold')) { // the slide itself (or its title fields)
    if (e.target.closest('[data-field]')) { if (ed.editing) deckStopEditing(); return; }
    if (ed.editing || ed.picked) { deckStopEditing(false); ed.picked = null; deckDrawStage(); }
  }
}

function deckOnDblClick(e) {
  const item = e.target.closest('.deck-hold .deck-item');
  if (item) deckStartEditing(item.dataset.blockId);
}

function deckOnContextMenu(e) {
  const item = e.target.closest('.deck-hold .deck-item');
  const thumb = e.target.closest('.deck-thumb');
  if (item && item.dataset.blockId !== ed.editing) {
    e.preventDefault();
    const id = item.dataset.blockId;
    ed.picked = id;
    deckDrawStage();
    openPopupMenu({
      title: 'Block', x: e.clientX, y: e.clientY,
      items: [{ key: 'edit', glyph: '✎', label: 'Edit', hint: 'double-click' }, { key: 'front', glyph: '⬆', label: 'Bring to front' }, { key: 'back', glyph: '⬇', label: 'Send to back' },
        { key: 'dup', glyph: '⧉', label: 'Duplicate', hint: 'Ctrl+D' }, { key: 'del', glyph: '✕', label: 'Delete', hint: 'Delete' }],
      onPick: (k) => {
        if (k === 'edit') deckStartEditing(id); else if (k === 'front') deckZ(id, true); else if (k === 'back') deckZ(id, false);
        else if (k === 'dup') deckDuplicate(id); else if (k === 'del') deckRemoveBlock(id);
      },
    });
    return;
  }
  if (thumb) {
    e.preventDefault();
    const i = Number(thumb.dataset.i);
    const slide = deckSlides(ed.deck)[i];
    let clip = null;
    try { clip = JSON.parse(localStorage.getItem(DECK_CLIP_KEY) || 'null'); } catch (_) { clip = null; }
    openPopupMenu({
      title: `Slide ${i + 1}`, x: e.clientX, y: e.clientY,
      items: [{ key: 'copy', glyph: '⧉', label: 'Copy slide' }, ...(clip ? [{ key: 'paste', glyph: '📋', label: 'Paste slide after this one' }] : []),
        { key: 'new', glyph: '+', label: 'New slide after this one' }, ...(deckSlides(ed.deck).length > 1 ? [{ key: 'del', glyph: '✕', label: 'Delete slide' }] : [])],
      onPick: (k) => {
        if (k === 'copy') { try { localStorage.setItem(DECK_CLIP_KEY, JSON.stringify(copySlideData(ed.deck, slide.id))); showToast('Slide copied — paste it here or in another deck'); } catch (_) { showToast('Could not copy the slide (too big for the browser\'s clipboard store)', 'error'); } }
        else if (k === 'paste') { deckSnap(); const s = pasteSlideData(ed.deck, clip, i); if (s) { ed.at = i + 1; deckChanged(true); } }
        else if (k === 'new') { deckSnap(); addSlide(ed.deck, i); ed.at = i + 1; deckChanged(true); }
        else if (k === 'del') { if (!window.confirm(`Delete slide ${i + 1} and everything on it? (Ctrl+Z brings it back)`)) return; deckSnap(); removeSlide(ed.deck, slide.id); ed.at = Math.min(ed.at, deckSlides(ed.deck).length - 1); deckChanged(true); }
      },
    });
  }
}

function deckOnKey(e) {
  if (!ed || !ed.host.isConnected || document.querySelector('.deck-present')) return;
  const t = e.target;
  const typing = t && t.closest && (t.closest('[contenteditable="true"], [contenteditable="plaintext-only"], input, textarea, select, .dcg-container, .tx-dialog'));
  const mod = e.ctrlKey || e.metaKey;
  if (e.key === 'Escape') {
    if (ed.editing) { e.preventDefault(); deckStopEditing(); return; }
    if (ed.picked) { e.preventDefault(); ed.picked = null; deckDrawStage(); }
    return;
  }
  if (typing || ed.editing) return; // (inside a block or a title: its own keys)
  if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); deckUndo(false); return; }
  if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); deckUndo(true); return; }
  if (!ed.picked) {
    if (e.key === 'PageDown') { e.preventDefault(); deckGo(ed.at + 1); } else if (e.key === 'PageUp') { e.preventDefault(); deckGo(ed.at - 1); }
    return;
  }
  const b = deckBlock(ed.picked);
  if (!b) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deckRemoveBlock(b.id); return; }
  if (e.key === 'Enter') { e.preventDefault(); deckStartEditing(b.id); return; }
  if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); deckDuplicate(b.id); return; }
  const step = e.shiftKey ? 5 : 0.5;
  const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (move) {
    e.preventDefault();
    if (!ed.nudging) { deckSnap(); ed.nudging = true; setTimeout(() => { if (ed) ed.nudging = false; }, 800); }
    b.box = { ...b.box, x: Math.round((b.box.x + move[0]) * 100) / 100, y: Math.round((b.box.y + move[1]) * 100) / 100 };
    deckChanged();
  }
}

// strip: drag a slide to a new place
function deckStripDrag(strip) {
  let from = -1;
  strip.addEventListener('dragstart', (e) => { const t = e.target.closest('.deck-thumb'); if (!t) return; from = Number(t.dataset.i); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', 'slide'); } catch (_) {} });
  strip.addEventListener('dragover', (e) => {
    if (from < 0) return;
    e.preventDefault();
    strip.querySelectorAll('.is-drop').forEach(x => x.classList.remove('is-drop'));
    const t = e.target.closest('.deck-thumb');
    if (t) t.classList.add('is-drop');
  });
  strip.addEventListener('drop', (e) => {
    if (from < 0) return;
    e.preventDefault();
    const t = e.target.closest('.deck-thumb');
    strip.querySelectorAll('.is-drop').forEach(x => x.classList.remove('is-drop'));
    const to = t ? Number(t.dataset.i) : deckSlides(ed.deck).length - 1;
    if (to !== from) {
      deckSnap();
      const cur = deckSlides(ed.deck)[ed.at];
      moveSlide(ed.deck, from, to > from ? to - 1 : to);
      ed.at = deckSlides(ed.deck).indexOf(cur);
      deckChanged(true);
    }
    from = -1;
  });
  strip.addEventListener('dragend', () => { from = -1; strip.querySelectorAll('.is-drop').forEach(x => x.classList.remove('is-drop')); });
}

// ---------- mount ----------

export function mountDeckEditor(host, deck) {
  unmountDeckEditor();
  deckStyleTag();
  deckSlides(deck);
  host.innerHTML = `<div class="deck-ed">
    <div class="deck-top">
      <span class="deck-name"></span>
      <button type="button" class="deck-btn" data-a="add" title="Add a block to this slide">+ Add block</button>
      <span class="deck-tools"></span>
      <span class="deck-sp"></span>
      <button type="button" class="deck-btn" data-a="aspect" title="Slide shape">${deck.aspect || '16:9'} ▾</button>
      <button type="button" class="deck-btn is-primary" data-a="present" title="Present (full screen)">▶ Present</button>
    </div>
    <div class="deck-body"><div class="deck-strip"></div><div class="deck-stage"><div class="deck-hold"></div></div></div>
  </div>`;
  host.querySelector('.deck-name').textContent = deck.title || 'Slides';
  ed = { host, deck, at: 0, picked: null, editing: null, undo: [], redo: [], scale: 1 };
  document.body.classList.add('deck-open');
  host.addEventListener('click', deckOnClick);
  host.addEventListener('pointerdown', deckOnPointerDown);
  host.addEventListener('dblclick', deckOnDblClick);
  host.addEventListener('contextmenu', deckOnContextMenu);
  document.addEventListener('keydown', deckOnKey);
  deckStripDrag(host.querySelector('.deck-strip'));
  ed.onResize = () => { if (ed) deckDrawStage(); };
  window.addEventListener('resize', ed.onResize);
  deckDrawStrip();
  requestAnimationFrame(() => { if (ed && ed.host === host) deckDrawStage(); });
  // the slide's LaTeX font (the PDF export's fonts): draw again once it is loaded
  ensurePdfFont(deckStyle(deck).font).then(() => { if (ed && ed.host === host) { deckDrawStage(); deckDrawStrip(); } }).catch(() => {});
}

export function unmountDeckEditor() {
  if (!ed) return;
  deckStopEditing(false);
  clearTimeout(ed.saveTimer);
  SaveNotesState();
  document.removeEventListener('keydown', deckOnKey);
  window.removeEventListener('resize', ed.onResize);
  document.body.classList.remove('deck-open');
  ed = null;
}

export function isDeckEditorOpen() { return Boolean(ed); }

if (typeof document !== 'undefined') deckStyleTag(); // (the cards' Note / Slides label needs it from the start)
