// slide_render.js — one slide drawn at its true size (1280 × 720 for 16:9, 960 × 720 for 4:3), then scaled to fit.
// Used by the deck editor (the slide being edited and the small pictures in the strip) and by Present.
//   title page: title, subtitle, author, institute, date (the style places them)
//   normal page: a title bar (the slide's title), the free area, a footer (page number "3 / 12")
// Blocks sit where their box says (% of the slide), drawn by TeXidian's own block code (block_list.js).
// renderSlide(deck, slide, index, { edit, ctxFor(block) }) · fitSlide(el, width, height) · slideViewCtx · SLIDES_CSS

import { renderBlockAlone } from '../Notes/Blocks/block_list.js';
import { formatInline } from '../Notes/Writing_Engine/inline_format.js';
import { deckSize, deckSlides, deckStyle, slideBlocks } from './slides_data.js';
import { getPdfFont } from '../src/Export/PDF/pdf_fonts.js';

export const SLIDES_CSS = `
  .deck-slide { position: relative; overflow: hidden; box-sizing: border-box; flex: none; transform-origin: 0 0;
    background: var(--deck-bg); color: var(--deck-text); font-family: var(--deck-font); font-size: var(--deck-size);
    --text: var(--deck-text); --text-secondary: var(--deck-text); --text-dim: color-mix(in srgb, var(--deck-text) 60%, transparent);
    --accent: var(--deck-accent); --card: transparent; --surface: color-mix(in srgb, var(--deck-text) 5%, var(--deck-bg));
    --bg-secondary: color-mix(in srgb, var(--deck-text) 5%, var(--deck-bg)); --border: color-mix(in srgb, var(--deck-text) 22%, transparent);
    --font-note: var(--deck-font); }
  .deck-slide [contenteditable="plaintext-only"]:empty::before { content: attr(data-ph); color: color-mix(in srgb, var(--deck-text) 35%, transparent); }
  .deck-slide [contenteditable] { outline: none; cursor: text; }
  .deck-slide [contenteditable]:focus { box-shadow: 0 0 0 2px color-mix(in srgb, var(--deck-accent) 45%, transparent); border-radius: 6px; }
  /* title bar of a normal slide */
  .deck-titlebar { position: absolute; left: 0; right: 0; top: 0; height: 14%; display: flex; align-items: flex-end; padding: 0 5% 1.2%;
    box-sizing: border-box; border-bottom: 2px solid var(--deck-accent); }
  .deck-slide-title { font-size: var(--deck-title); font-weight: 700; line-height: 1.15; color: var(--deck-accent); min-width: 40%; white-space: pre-wrap; }
  /* title page */
  .deck-titlepage { position: absolute; left: 8%; right: 8%; top: 22%; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 0.5em; }
  .deck-tp-title { font-size: calc(var(--deck-title) * 1.35); font-weight: 700; line-height: 1.15; color: var(--deck-accent); min-width: 50%; white-space: pre-wrap; }
  .deck-tp-subtitle { font-size: calc(var(--deck-title) * 0.8); line-height: 1.2; min-width: 40%; white-space: pre-wrap; }
  .deck-tp-author { margin-top: 1.2em; font-size: 1.05em; min-width: 30%; white-space: pre-wrap; }
  .deck-tp-institute, .deck-tp-date { font-size: 0.85em; opacity: 0.85; min-width: 30%; white-space: pre-wrap; }
  .deck-footer { position: absolute; left: 0; right: 0; bottom: 0; height: 6%; display: flex; align-items: center; justify-content: flex-end; padding: 0 3%;
    box-sizing: border-box; font-size: 0.6em; opacity: 0.75; }
  /* blocks */
  .deck-item { position: absolute; box-sizing: border-box; }
  .deck-item-inner { position: absolute; inset: 0; overflow: hidden; }
  .deck-item-inner > * { margin: 0 !important; }
  .deck-slide .blk-text, .deck-slide .blk-line { font-size: 1em !important; line-height: 1.35; }
  .deck-slide .blk-line { text-align: left; }
  .deck-item .blk-img, .deck-item .blk-media, .deck-item .blk-dsm, .deck-item .blk-3d, .deck-item .blk-mmd, .deck-item .blk-svg, .deck-item .blk-tikz {
    height: 100%; width: 100%; box-sizing: border-box; }
  .deck-item .blk-media-stage { width: 100% !important; flex: 1 1 auto; min-height: 0; display: flex; }
  .deck-item .blk-media-stage video, .deck-item .blk-media-stage img.blk-media-gif { width: 100%; height: 100%; max-height: none; object-fit: contain; }
  .deck-item .blk-dsm-stage, .deck-item .blk-3d-stage { flex: 1 1 auto; height: auto !important; min-height: 0; }
  .deck-item .blk-img-stage { width: 100% !important; height: 100%; }
  .deck-item .blk-img img, .deck-item .blk-mmd-view svg, .deck-item .blk-svg-view svg, .deck-item .blk-tikz-view svg { max-width: 100%; max-height: 100%; object-fit: contain; }
  .deck-item .blk-media-where, .deck-item .blk-dsm-credit { display: none; }
`;

function slideEscape(t) {
  return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

let slidesStyled = false;
function slidesEnsureStyle() {
  if (slidesStyled || typeof document === 'undefined') return;
  slidesStyled = true;
  const st = document.createElement('style');
  st.id = 'deck-slide-styles';
  st.textContent = SLIDES_CSS;
  document.head.appendChild(st);
}

// What the block code needs from "its note" when drawn on a slide: real save hooks where given, safe no-ops elsewhere
export function slideViewCtx(extra = {}) {
  const base = {
    editable: false, figureLabel: () => '', figureStyle: () => 'numeric', equationNumber: () => '', tableLabel: () => '',
    theme: () => document.documentElement.dataset.theme || 'dark', noteBlocks: () => [], warn: () => {}, error: () => {},
    changed: () => {}, updateBlock: (b, fn) => { if (typeof fn === 'function') fn(); }, redrawAll: () => {}, removeBlock: () => {},
  };
  return new Proxy({ ...base, ...extra }, { get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? () => {} : undefined)) });
}

// A text field of the slide: editable (plain text) in the editor, formatted ($maths$, **bold**) elsewhere
function slideField(tag, cls, value, field, edit, placeholder) {
  if (edit) return `<${tag} class="${cls}" contenteditable="plaintext-only" spellcheck="true" data-field="${field}" data-ph="${slideEscape(placeholder)}">${slideEscape(value || '')}</${tag}>`;
  if (!String(value || '').trim()) return '';
  return `<${tag} class="${cls}">${formatInline(String(value), 0)}</${tag}>`;
}

// One slide at its true size. opts.edit: the title fields can be typed in; opts.ctxFor(block) → the ctx a block is
// drawn with (default: view only); opts.thumb: a small picture (no live parts)
export function renderSlide(deck, slide, index, opts = {}) {
  slidesEnsureStyle();
  const [W, H] = deckSize(deck);
  const st = deckStyle(deck);
  const total = deckSlides(deck).length;
  const el = document.createElement('div');
  el.className = `deck-slide is-${slide.layout === 'title' ? 'titlepage' : 'normal'}`;
  el.dataset.slideId = slide.id;
  const font = getPdfFont(st.font);
  el.style.cssText = `width:${W}px;height:${H}px;--deck-bg:${st.background};--deck-text:${st.text};--deck-accent:${st.accent};`
    + `--deck-font:'${font.family}', 'Latin Modern Roman', 'Times New Roman', serif;--deck-size:${st.textSize}px;--deck-title:${st.titleSize}px`;
  const edit = Boolean(opts.edit);
  if (slide.layout === 'title') {
    el.innerHTML = `<div class="deck-titlepage">
      ${slideField('div', 'deck-tp-title', slide.title, 'title', edit, 'Title')}
      ${slideField('div', 'deck-tp-subtitle', slide.subtitle, 'subtitle', edit, 'Subtitle')}
      ${slideField('div', 'deck-tp-author', slide.author, 'author', edit, 'Author')}
      ${slideField('div', 'deck-tp-institute', slide.institute, 'institute', edit, 'Institute')}
      ${slideField('div', 'deck-tp-date', slide.date, 'date', edit, 'Date')}</div>`;
  } else {
    el.innerHTML = `<div class="deck-titlebar">${slideField('div', 'deck-slide-title', slide.title, 'title', edit, 'Slide title') || '<div class="deck-slide-title"></div>'}</div>`;
  }
  if (st.footer.page && slide.layout !== 'title') el.insertAdjacentHTML('beforeend', `<div class="deck-footer"><span>${index + 1} / ${total}</span></div>`);
  const ctxFor = opts.ctxFor || (() => slideViewCtx());
  slideBlocks(deck, slide.id).forEach((b) => {
    const item = document.createElement('div');
    item.className = 'deck-item';
    item.dataset.blockId = b.id;
    const box = b.box || { x: 10, y: 20, w: 50, h: 30 };
    item.style.cssText = `left:${box.x}%;top:${box.y}%;width:${box.w}%;height:${box.h}%;z-index:${(Number(b.z) || 0) + 1}`;
    const inner = document.createElement('div');
    inner.className = 'deck-item-inner';
    try { inner.appendChild(renderBlockAlone(b, ctxFor(b))); } catch (e) { inner.textContent = `(${b.type} could not be drawn: ${e.message || e})`; }
    item.appendChild(inner);
    el.appendChild(item);
  });
  if (opts.thumb) el.querySelectorAll('video').forEach((v) => { v.removeAttribute('controls'); v.preload = 'metadata'; });
  return el;
}

// Put a slide (true size) into a box of width × height px: scaled, centred. Returns the scale.
export function fitSlide(slideEl, holder, width, height) {
  const W = parseFloat(slideEl.style.width) || 1280;
  const H = parseFloat(slideEl.style.height) || 720;
  const s = Math.max(0.05, Math.min(width / W, height / H));
  slideEl.style.transform = `scale(${s})`;
  holder.style.width = `${Math.round(W * s)}px`;
  holder.style.height = `${Math.round(H * s)}px`;
  return s;
}
