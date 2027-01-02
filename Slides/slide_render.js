// slide_render.js — one slide drawn at its true size (1280 × 720 for 16:9, 960 × 720 for 4:3), then scaled to fit.
// Used by the deck editor (the slide and the small pictures in the strip) and by Present.
//   title page: title, subtitle, author, institute, date — from the slide's code
//   normal page: a title bar (\title{…}), then the slide's blocks top to bottom (like a note page), a footer ("3 / 12")
// Too much on a slide → the content shrinks to fit (like Beamer's [shrink]); below half size the slide says "overfull".
// renderSlide(deck, slide, index, { ctxFor, step, thumb }) · fitSlide(el, holder, w, h) · shrinkSlideToFit(el) · slideViewCtx

import { renderBlockAlone } from '../Notes/Blocks/block_list.js';
import { formatInline } from '../Notes/Writing_Engine/inline_format.js';
import { CalloutBoxHTML } from '../Notes/Blocks/Callout/callout_render.js';
import { GetCalloutTypes } from '../Notes/Blocks/Callout/callout_types.js';
import { deckSize, deckSlides, deckStyle, slideParsed, deckNumbers } from './slides_data.js';
import { setActiveFigureTags, setActiveEquationTags, setActiveTableTags, setActiveCitations } from '../Notes/Writing_Engine/Math/math_engine.js';
import { makeCiteLabeler } from '../Library/cite_render.js';
import { figureNumberStyle, equationNumberStyles, tableNumberStyle } from '../Notes/Writing_Engine/numbering.js';
import { getPdfFont } from '../src/Export/PDF/pdf_fonts.js';
import { scCites } from './slide_code.js';
import { imageUrl } from '../Notes/Image_Store/image_store.js';

export const SLIDES_CSS = `
  .deck-slide { position: relative; overflow: hidden; box-sizing: border-box; flex: none; transform-origin: 0 0;
    background: var(--deck-bg); color: var(--deck-text); font-family: var(--deck-font); font-size: var(--deck-size); line-height: 1.3;
    --text: var(--deck-text); --text-secondary: var(--deck-text); --text-dim: color-mix(in srgb, var(--deck-text) 60%, transparent);
    --accent: var(--deck-accent); --card: transparent; --surface: color-mix(in srgb, var(--deck-text) 5%, var(--deck-bg));
    --bg-secondary: color-mix(in srgb, var(--deck-text) 5%, var(--deck-bg)); --border: color-mix(in srgb, var(--deck-text) 22%, transparent);
    --font-note: var(--deck-font); }
  .deck-titlebar { position: absolute; left: 0; right: 0; top: 0; height: 14%; display: flex; align-items: flex-end; padding: 0 5% 1.1%;
    box-sizing: border-box; border-bottom: 2px solid var(--deck-accent); }
  .deck-slide-title { font-size: var(--deck-title); font-weight: 700; line-height: 1.15; color: var(--deck-accent); }
  .deck-titlepage { position: absolute; left: 8%; right: 8%; top: 0; bottom: 0; display: flex; flex-direction: column; align-items: center;
    justify-content: center; text-align: center; gap: 0.45em; }
  .deck-tp-title { font-size: calc(var(--deck-title) * 1.3); font-weight: 700; line-height: 1.15; color: var(--deck-accent); }
  .deck-tp-subtitle { font-size: calc(var(--deck-title) * 0.78); line-height: 1.2; }
  .deck-tp-author { margin-top: 1em; font-size: 1em; }
  .deck-tp-institute, .deck-tp-date { font-size: 0.82em; opacity: 0.85; }
  .deck-tp-empty { opacity: 0.35; font-style: italic; }
  .deck-footer, .deck-header { position: absolute; left: 0; right: 0; display: flex; align-items: center; padding: 0 3%; gap: 2%;
    box-sizing: border-box; font-size: 0.55em; }
  .deck-footer { bottom: 0; height: 6%; opacity: 0.8; }
  .deck-header { top: 0; height: 5.5%; background: color-mix(in srgb, var(--deck-accent) 12%, var(--deck-bg)); color: var(--deck-accent); }
  .deck-footer > span, .deck-header > span { flex: 1 1 0; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .deck-footer > span:nth-child(2), .deck-header > span:nth-child(2) { text-align: center; }
  .deck-footer > span:nth-child(3), .deck-header > span:nth-child(3) { text-align: right; }
  .deck-slide.has-header .deck-titlebar { top: 5.5%; }
  .deck-slide.has-header .deck-flow { top: 22%; }
  .deck-slide.no-title .deck-flow { top: 8%; }
  .deck-slide.no-title.has-header .deck-flow { top: 12%; }
  /* \titlestyle[align, bar, color, size] (title page code) */
  .deck-titlebar.t-center { justify-content: center; text-align: center; } .deck-titlebar.t-right { justify-content: flex-end; text-align: right; }
  .deck-titlebar.b-none { border-bottom: 0; }
  .deck-titlebar.b-fill { border-bottom: 0; background: var(--deck-title-colour, var(--deck-accent)); align-items: center; padding-bottom: 0; }
  .deck-titlebar.b-fill .deck-slide-title { color: #fff; }
  .deck-titlebar { border-bottom-color: var(--deck-title-colour, var(--deck-accent)); }
  .deck-slide-title { color: var(--deck-title-colour, var(--deck-accent)); font-size: var(--deck-title-size, var(--deck-title)); }
  /* Beamer boxes (block / alertblock / exampleblock) */
  .deck-bblock { border-radius: 0.3em; overflow: hidden; border: 1px solid var(--bb); background: var(--bb-bg); font-size: 0.92em; }
  .deck-bblock.v-block { --bb: var(--deck-accent); --bb-bg: color-mix(in srgb, var(--deck-accent) 7%, #fff); }
  .deck-bblock.v-alert { --bb: #a91e1e; --bb-bg: #fdf3f3; }
  .deck-bblock.v-example { --bb: #2f6b1f; --bb-bg: #f4faf2; }
  .deck-bblock-t { background: var(--bb); color: #fff; font-weight: 700; padding: 0.18em 0.5em; }
  .deck-bblock-b { padding: 0.3em 0.55em; display: flex; flex-direction: column; gap: 0.25em; color: var(--deck-text); }
  /* the outline (\tableofcontents) */
  .deck-toc { display: flex; flex-direction: column; gap: 0.55em; font-size: 1.05em; margin-top: 0.4em; }
  .deck-toc-row { display: flex; gap: 0.5em; } .deck-toc-no { min-width: 1.4em; color: var(--deck-accent); font-weight: 700; }
  /* the section divider (\sectionpages): the name and a thin progress bar */
  .deck-secpage { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.8em; }
  .deck-secpage-name { font-size: calc(var(--deck-title) * 1.05); font-weight: 700; color: var(--deck-accent); }
  .deck-secpage-bar { width: 84%; height: 0.2em; background: color-mix(in srgb, var(--deck-accent) 22%, #fff); border-radius: 1px; overflow: hidden; }
  .deck-secpage-bar > div { height: 100%; background: var(--deck-accent); }
  /* logos */
  .deck-titlebar .deck-logo { height: 70%; max-width: 18%; object-fit: contain; flex: none; }
  .deck-titlebar.has-logo { align-items: center; padding-bottom: 0; gap: 2.5%; }
  .deck-titlebar.has-logo .deck-slide-title { flex: 1 1 auto; }
  .deck-tp-graphic { position: absolute; top: 4%; object-fit: contain; }
  /* \centering and \begin{center} / flushright */
  .deck-slide.is-centred .deck-flow, .deck-align.a-center { align-items: center; text-align: center; }
  .deck-slide.is-centred .deck-flow .blk-line, .deck-align.a-center .blk-line { text-align: center; }
  .deck-align { display: flex; flex-direction: column; gap: 0.35em; }
  .deck-align.a-right { align-items: flex-end; text-align: right; } .deck-align.a-right .blk-line { text-align: right; }
  /* the blocks, top to bottom */
  .deck-flow { position: absolute; left: 5%; right: 5%; top: 17%; bottom: 7%; display: flex; flex-direction: column; gap: 0.35em; overflow: hidden; }
  .deck-slide.is-titlepage .deck-flow { top: auto; bottom: 8%; height: 30%; }
  .deck-flow > *, .deck-col > *, .deck-flow .tix-callout-body > * { flex: none; }
  .deck-flow .blk-text, .deck-flow .blk-line { font-size: 1em !important; line-height: 1.32; }
  .deck-flow .blk-line { text-align: left; }
  .deck-flow .blk-eq, .deck-flow .blk-img, .deck-flow .blk-media, .deck-flow .blk-dsm, .deck-flow .blk-3d, .deck-flow .blk-mmd, .deck-flow .blk-svg,
    .deck-flow .blk-tikz, .deck-flow .blk-code, .deck-flow .blk-table { margin: 0.15em 0 !important; }
  .deck-flow img, .deck-flow video { max-height: var(--deck-media-max); object-fit: contain; }
  .deck-flow .blk-media-where, .deck-flow .blk-dsm-credit { display: none; }
  .deck-flow .blk-dsm-capin, .deck-flow .blk-media-capin { display: none !important; } /* (notes' boxes: a slide's code has these) */
  .deck-flow th { background: color-mix(in srgb, var(--deck-accent) 10%, transparent) !important; color: var(--deck-text) !important;
    text-transform: none !important; letter-spacing: 0 !important; }
  .deck-flow td, .deck-flow th { color: var(--deck-text); }
  .deck-flow .tix-callout { font-size: 0.92em; }
  .deck-cols { display: flex; gap: 3%; align-items: flex-start; }
  .deck-col { display: flex; flex-direction: column; gap: 0.35em; min-width: 0; }
  .deck-step-later { visibility: hidden; }
  .deck-overfull { position: absolute; right: 8px; top: 8px; z-index: 5; padding: 2px 8px; border-radius: 6px; background: #dc2626; color: #fff;
    font: 700 14px var(--font-ui, system-ui); }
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

// What the block code needs from "its note" on a slide: real save hooks where given, safe no-ops elsewhere
// A TikZ / Mermaid drawing made on a slide is kept in its block (like a note's saved picture; not counted as an edit:
// notes_state.js leaves svg / svgKey out), so the slide, the strip and Present show it without drawing again
let slidePictureHook = () => {};
export function onSlidePicture(fn) { slidePictureHook = typeof fn === 'function' ? fn : () => {}; }

export function slideViewCtx(extra = {}) {
  const base = {
    keepPicture: (b, svg, key) => { if (!b || !svg) return; b.svg = svg; b.svgKey = key; try { slidePictureHook(b); } catch (_) { /* (nothing) */ } },
    editable: false, figureLabel: () => '', figureStyle: () => 'numeric', equationNumber: () => '', tableLabel: () => '',
    theme: () => document.documentElement.dataset.theme || 'dark', noteBlocks: () => [], warn: () => {}, error: () => {},
    changed: () => {}, updateBlock: (b, fn) => { if (typeof fn === 'function') fn(); }, redrawAll: () => {}, removeBlock: () => {},
  };
  return new Proxy({ ...base, ...extra }, { get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? () => {} : undefined)) });
}

function slideText(value, cls, placeholder) {
  const v = scCites(String(value || '').trim());
  if (!v) return placeholder ? `<div class="${cls} deck-tp-empty">${slideEscape(placeholder)}</div>` : '';
  return `<div class="${cls}">${formatInline(v, 0)}</div>`;
}

// the parsed items → elements
function slideItems(items, host, ctxFor, step, nums) {
  items.forEach((it) => {
    let el;
    if (it.kind === 'block') {
      try { el = renderBlockAlone(it.block, ctxFor(it.block)); } catch (e) { el = document.createElement('div'); el.textContent = `(${it.block.type}: ${e.message || e})`; }
    } else if (it.kind === 'columns') {
      el = document.createElement('div');
      el.className = 'deck-cols';
      it.cols.forEach((c) => {
        const col = document.createElement('div');
        col.className = 'deck-col';
        col.style.flex = `0 1 ${c.w}%`; // (shrinks with the gaps: 3 × 0.33 fits)
        slideItems(c.items, col, ctxFor, step, nums);
        el.appendChild(col);
      });
    } else if (it.kind === 'bblock') {
      el = document.createElement('div');
      el.className = `deck-bblock v-${it.variant}`;
      if (String(it.title || '').trim()) el.insertAdjacentHTML('beforeend', `<div class="deck-bblock-t">${formatInline(it.title, 0)}</div>`);
      const body = document.createElement('div');
      body.className = 'deck-bblock-b';
      slideItems(it.items, body, ctxFor, step, nums);
      el.appendChild(body);
    } else if (it.kind === 'toc') {
      el = document.createElement('div');
      el.className = 'deck-toc';
      el.innerHTML = (nums && nums.sections ? nums.sections : []).map((sec, k) => `<div class="deck-toc-row"><span class="deck-toc-no">${k + 1}.</span><span>${formatInline(sec, 0)}</span></div>`).join('')
        || '<div class="deck-tp-empty">No \\section{…} in this deck yet</div>';
    } else if (it.kind === 'align') {
      el = document.createElement('div');
      el.className = `deck-align a-${it.align}`;
      slideItems(it.items, el, ctxFor, step, nums);
    } else if (it.kind === 'callout') {
      const type = GetCalloutTypes().find(t => t.name.toLowerCase() === String(it.env).toLowerCase());
      const wrap = document.createElement('div');
      wrap.innerHTML = CalloutBoxHTML({ env: type ? type.name : it.env, title: it.title || '', label: (nums && nums.callout.get(it)) || '', contentHtml: '', forceMode: 'light' });
      el = wrap.firstElementChild || wrap;
      const body = el.querySelector('.tix-callout-body') || el;
      slideItems(it.items, body, ctxFor, step, nums);
    }
    if (!el) return;
    if (step != null && it.step > step) el.classList.add('deck-step-later');
    el.dataset.step = String(it.step || 0);
    host.appendChild(el);
  });
}

// One slide at its true size. opts.ctxFor(block) → the ctx a block is drawn with (default: view only);
// opts.step: show only what appears up to that click (Present); opts.thumb: a small picture
export function renderSlide(deck, slide, index, opts = {}) {
  slidesEnsureStyle();
  const [W, H] = deckSize(deck);
  const st = deckStyle(deck);
  const total = deckSlides(deck).length;
  const parsed = slideParsed(deck, slide);
  const f = parsed.fields;
  const el = document.createElement('div');
  el.className = `deck-slide is-${slide.layout === 'title' ? 'titlepage' : 'normal'}`;
  el.dataset.slideId = slide.id;
  const font = getPdfFont(st.font);
  const lookEarly = deckLook(deck);
  const col = lookEarly.colors || {};
  const bg = col.background || st.background;
  el.style.cssText = `width:${W}px;height:${H}px;--deck-bg:${bg};--deck-text:${col.text || st.text};--deck-accent:${col.accent || st.accent};`
    + `--deck-font:'${font.family}', 'Latin Modern Roman', 'Times New Roman', serif;--deck-size:${st.textSize}px;--deck-title:${st.titleSize}px;`
    + `--deck-media-max:${Math.round(H * 0.62)}px`;
  if (col.bgtop || col.bgbottom) el.style.background = `linear-gradient(${col.bgtop || bg}, ${col.bgbottom || bg})`;
  if (slide.layout === 'title') {
    el.innerHTML = `<div class="deck-titlepage">${slideText(f.title, 'deck-tp-title', opts.placeholders ? 'Title' : '')}${slideText(f.subtitle, 'deck-tp-subtitle')}
      ${slideText(f.author, 'deck-tp-author')}${slideText(f.institute, 'deck-tp-institute')}${slideText(f.date, 'deck-tp-date')}</div>`;
  } else {
    // no title: no title bar (e.g. a "Thank you" slide); the editor shows where it would go
    if (String(f.title || '').trim() || opts.placeholders) el.innerHTML = `<div class="deck-titlebar">${slideText(f.title, 'deck-slide-title', opts.placeholders ? 'Slide title' : '')}</div>`;
    else el.classList.add('no-title');
  }
  // the look of every slide, from the title page's code: header, footer, title style
  const look = deckLook(deck);
  const fn = deckFrameNumbers(deck);
  const fill = t => slideFillIns(t, deck, look, slide, index, total, f, fn);
  if (slide.layout !== 'title') {
    const bar = el.querySelector('.deck-titlebar');
    const ts = look.titlestyle || {};
    if (bar) {
      if (ts.align === 'center' || ts.align === 'right') bar.classList.add(`t-${ts.align}`);
      if (ts.bar === 'none' || ts.bar === 'fill') bar.classList.add(`b-${ts.bar}`);
      if (ts.color) el.style.setProperty('--deck-title-colour', String(ts.color));
      if (ts.size) el.style.setProperty('--deck-title-size', slideSize(ts.size, st.titleSize));
      if (ts.from || ts.to) { bar.classList.add('b-fill'); bar.style.background = `linear-gradient(90deg, ${ts.from || ts.to}, ${ts.to || ts.from})`; }
      if (ts.textcolor) bar.querySelectorAll('.deck-slide-title').forEach((t) => { t.style.color = String(ts.textcolor); });
      const logo = (n, right) => {
        const fl = deck.files && deck.files[String(n).trim()];
        const url = fl ? imageUrl(fl.url || fl.src || '') : '';
        if (!url) return;
        bar.classList.add('has-logo');
        const im = document.createElement('img');
        im.className = 'deck-logo'; im.src = url; im.alt = '';
        if (right) bar.appendChild(im); else bar.prepend(im);
      };
      if (ts.logo) logo(ts.logo, false);
      if (ts.logoright) logo(ts.logoright, true);
    }
    if (!f.plain && look.header && look.header.some(x => String(x).trim())) {
      el.classList.add('has-header');
      el.insertAdjacentHTML('afterbegin', `<div class="deck-header">${look.header.map(x => `<span>${fill(x)}</span>`).join('')}</div>`);
    }
    const foot = f.plain ? null : (look.footer || (st.footer.page ? ['', '', '\\insertframenumber / \\inserttotalframenumber'] : null));
    if (foot && foot.some(x => String(x).trim())) {
      el.insertAdjacentHTML('beforeend', `<div class="deck-footer">${foot.map(x => `<span>${fill(x)}</span>`).join('')}</div>`);
      const fs = look.footerstyle;
      const fe = el.querySelector('.deck-footer');
      if (fs && fe) {
        if (fs.fill || fs.to) fe.style.background = `linear-gradient(${fs.fill || fs.to}, ${fs.to || fs.fill})`;
        if (fs.color) fe.style.color = String(fs.color);
        if (fs.bold) fe.style.fontWeight = '700';
        fe.style.opacity = '1';
      }
    }
  } else {
    (look.titlegraphics || []).forEach((g) => { // logos in the title page's corners
      const url = imageUrl(g.url);
      if (!url) return;
      el.insertAdjacentHTML('beforeend', `<img class="deck-tp-graphic" src="${slideEscape(url)}" alt="" style="height:${Math.max(20, Math.min(300, g.height))}px;${g.side === 'right' ? 'right' : 'left'}:3.5%">`);
    });
    const fs = look.footerstyle; // the title page gets the strip too (its middle part only)
    if (fs && (fs.fill || fs.to)) el.insertAdjacentHTML('beforeend', `<div class="deck-footer" style="background:linear-gradient(${fs.fill || fs.to}, ${fs.to || fs.fill});color:${slideEscape(fs.color || 'inherit')};font-weight:${fs.bold ? 700 : 400};opacity:1"><span></span><span>${fill(look.footer ? look.footer[1] : '')}</span><span></span></div>`);
  }
  if (f.centering) el.classList.add('is-centred');
  // numbers over the whole deck: each block gets its own ("Fig. 2", "(3)"), $\fig{…}$ / $\eq{…}$ / \cite{} in text point right
  const nums = deckNumbers(deck);
  setActiveFigureTags(nums.fig.byTag);
  setActiveEquationTags(nums.eq.byTag);
  setActiveTableTags(nums.tab.byTag);
  try { setActiveCitations(makeCiteLabeler(deck)); } catch (_) { /* (no library) */ }
  const numCtx = {
    figureLabel: b => nums.fig.byBlock.get(b.id) || '', figureStyle: () => figureNumberStyle(deck),
    equationNumber: b => nums.eq.byBlock.get(b.id) || { label: '', lines: null }, equationStyles: () => equationNumberStyles(deck),
    tableLabel: b => nums.tab.byBlock.get(b.id) || '', tableStyle: () => tableNumberStyle(deck),
  };
  if (parsed.items.length) {
    const flow = document.createElement('div');
    flow.className = 'deck-flow';
    slideItems(parsed.items, flow, b => (opts.ctxFor ? opts.ctxFor(b, numCtx) : slideViewCtx(numCtx)), opts.step, nums);
    el.appendChild(flow);
  }
  if (opts.thumb) el.querySelectorAll('video').forEach((v) => { v.removeAttribute('controls'); v.preload = 'metadata'; });
  return el;
}

// The look of every slide: what the title page's code says (\header, \footer, \titlestyle) + its details
export function deckLook(deck) {
  const first = deckSlides(deck).find(s => s.layout === 'title');
  const f = first ? slideParsed(deck, first).fields : {};
  return { header: f.header || null, footer: f.footer || null, titlestyle: f.titlestyle || null, colors: f.colors || null,
    footerstyle: f.footerstyle || null, titlegraphics: f.titlegraphics || [], sectionpages: Boolean(f.sectionpages),
    title: f.title || deck.title || '', shorttitle: f.shorttitle || '', author: f.author || '', institute: f.institute || '', date: f.date || '' };
}

// \Large / 1.2 / 48 / 48px → a CSS size (relative to `base` px)
const SLIDE_SIZE_STEPS = { tiny: 0.5, scriptsize: 0.7, footnotesize: 0.8, small: 0.9, normalsize: 1, large: 1.2, Large: 1.44, LARGE: 1.728, huge: 2.074, Huge: 2.488 };
function slideSize(v, base) {
  const t = String(v).trim().replace(/^\\/, '');
  if (SLIDE_SIZE_STEPS[t]) return `${Math.round(base * SLIDE_SIZE_STEPS[t])}px`;
  const n = parseFloat(t);
  if (!Number.isFinite(n)) return `${base}px`;
  return n < 5 ? `${Math.round(base * n)}px` : `${Math.round(n)}px`;
}

// \insertauthor … in a header / footer part → formatted HTML
function slideFillIns(text, deck, look, slide, index, total, fields, fn = null) {
  let section = '';
  const slides = deckSlides(deck);
  for (let i = 0; i <= index && i < slides.length; i++) { const sec = slideParsed(deck, slides[i]).fields.section; if (sec) section = sec; }
  const map = {
    insertauthor: look.author, inserttitle: look.title, insertshorttitle: look.shorttitle || look.title, insertdate: look.date, insertinstitute: look.institute,
    insertsection: section, insertslidetitle: fields.title || '', insertframetitle: fields.title || '', insertframenumber: fn ? (fn.bySlide.get(slide.id) || '') : String(index + 1),
    insertpagenumber: fn ? (fn.bySlide.get(slide.id) || '') : String(index + 1), inserttotalframenumber: String(fn ? fn.total : total),
  };
  if (fn && fn.bySlide.get(slide.id) === '' && /\\insert(frame|page)number/.test(String(text || ''))) return ''; // (\noframenumbering)
  const raw = String(text || '').replace(/\\(insert[a-z]+)(\{\})?/g, (m, k) => (k in map ? map[k] : m));
  return raw.trim() ? formatInline(raw, 0) : '';
}

// A section divider (\sectionpages): the section's name and a thin bar filled to `progress` (0…1), plain (no header /
// footer), like Beamer's \AtBeginSection with a progress rule
export function renderSectionPage(deck, name, progress) {
  slidesEnsureStyle();
  const [W, H] = deckSize(deck);
  const st = deckStyle(deck);
  const col = deckLook(deck).colors || {};
  const font = getPdfFont(st.font);
  const el = document.createElement('div');
  el.className = 'deck-slide is-secpage';
  const bg = col.background || st.background;
  el.style.cssText = `width:${W}px;height:${H}px;--deck-bg:${bg};--deck-text:${col.text || st.text};--deck-accent:${col.accent || st.accent};`
    + `--deck-font:'${font.family}', 'Latin Modern Roman', 'Times New Roman', serif;--deck-size:${st.textSize}px;--deck-title:${st.titleSize}px`;
  if (col.bgtop || col.bgbottom) el.style.background = `linear-gradient(${col.bgtop || bg}, ${col.bgbottom || bg})`;
  el.innerHTML = `<div class="deck-secpage"><div class="deck-secpage-name">${formatInline(String(name || ''), 0)}</div>
    <div class="deck-secpage-bar"><div style="width:${Math.round(Math.max(0, Math.min(1, progress)) * 1000) / 10}%"></div></div></div>`;
  return el;
}

// What Present shows, in order: each slide, and (with \sectionpages) a divider before every slide starting a section
export function presentSequence(deck) {
  const slides = deckSlides(deck);
  const look = deckLook(deck);
  const out = [];
  slides.forEach((s, i) => {
    const sec = slideParsed(deck, s).fields.section;
    if (look.sectionpages && sec && s.layout !== 'title') out.push({ divider: sec, progress: (i + 1) / slides.length, slide: i });
    out.push({ slide: i });
  });
  return out;
}

// The highest \pause step on a slide (0: none)
export function slideSteps(deck, slide) {
  let max = 0;
  const walk = items => items.forEach((it) => { max = Math.max(max, it.step || 0); if (it.cols) it.cols.forEach(c => walk(c.items)); if (it.kind === 'callout' || it.kind === 'align' || it.kind === 'bblock') walk(it.items); });
  walk(slideParsed(deck, slide).items);
  return max;
}

// After the slide is on the page: too much content → smaller (down to half), then an "overfull" mark
// Frame numbers (Beamer's): a \noframenumbering slide is not counted → { bySlide: Map(id → '3' | ''), total }
export function deckFrameNumbers(deck) {
  const bySlide = new Map();
  let n = 0;
  deckSlides(deck).forEach((s) => { const f = slideParsed(deck, s).fields; if (f.noframenumbering) bySlide.set(s.id, ''); else bySlide.set(s.id, String(++n)); });
  return { bySlide, total: n };
}

// An equation wider than its box (its number drawn over it: owner, 2027-01-02) → a smaller size, so it fits with its number
function slideFitEquations(slideEl) {
  slideEl.querySelectorAll('.katex-display').forEach((d) => {
    d.style.fontSize = '';
    const box = d.parentElement;
    const room = (box ? box.clientWidth : d.clientWidth) - 6;
    const html = d.querySelector('.katex-html');
    if (!html || room < 40) return;
    // the maths is centred and its number sits at the right: it fits when maths + 2 × number ≤ the room
    const maths = [...html.children].filter(c => c.classList.contains('base') || c.classList.contains('katex-base')).reduce((w, c) => w + c.getBoundingClientRect().width, 0);
    const tag = html.querySelector(':scope > .tag, :scope > .katex-tag'); // (this KaTeX names them katex-base / katex-tag)
    const tagW = tag ? tag.getBoundingClientRect().width : 0;
    const scale = slideEl.getBoundingClientRect().width / (parseFloat(slideEl.style.width) || 1280) || 1; // (measured on screen: scaled)
    const em = parseFloat(getComputedStyle(d).fontSize) || 30; // (slide px) — a clear gap of about one letter on each side of the maths
    const need = maths / scale + 2 * (tagW / scale) + (tag ? 2.2 * em : 0);
    if (need > room) d.style.fontSize = `${Math.max(0.45, Math.floor((room / need) * 100) / 100)}em`;
  });
}

export function shrinkSlideToFit(slideEl) {
  const flow = slideEl.querySelector('.deck-flow');
  if (!flow) return 1;
  slideFitEquations(slideEl);
  let f = 1;
  flow.style.fontSize = '';
  while (flow.scrollHeight > flow.clientHeight + 2 && f > 0.5) { f = Math.round((f - 0.05) * 100) / 100; flow.style.fontSize = `${f}em`; }
  slideFitEquations(slideEl);
  slideEl.querySelectorAll('.deck-overfull').forEach(x => x.remove());
  if (flow.scrollHeight > flow.clientHeight + 2) slideEl.insertAdjacentHTML('beforeend', '<div class="deck-overfull" title="Too much for one slide: split it, or make things smaller">overfull</div>');
  return f;
}

// Put a slide (true size) into a box of width × height px: scaled. Returns the scale.
export function fitSlide(slideEl, holder, width, height) {
  const W = parseFloat(slideEl.style.width) || 1280;
  const H = parseFloat(slideEl.style.height) || 720;
  const s = Math.max(0.05, Math.min(width / W, height / H));
  slideEl.style.transform = `scale(${s})`;
  holder.style.width = `${Math.round(W * s)}px`;
  holder.style.height = `${Math.round(H * s)}px`;
  return s;
}
