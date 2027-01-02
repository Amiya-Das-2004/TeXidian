// slides_data.js — a slide deck (owner, 2026-12-31 / 2027-01-01; plan.md "Idea 1 — Slides").
// A deck is a note with kind 'slides', kept in Notes.json like any note (folders, search, Save, Drive all work):
//   { …note fields, kind: 'slides', aspect: '16:9' | '4:3', style: { … its OWN copy of its look },
//     slides: [{ id, layout: 'title' | 'normal', code }]       — each slide's own code (slide_code.js)
//     files: { 'wave.mp4': { src | url | file, name, mime } }  — pictures / videos added with + File or dropped
//     blocks: [ … ] }                                           — the blocks the code makes (compileDeck), kept in
//       note.blocks so pictures / videos are saved, counted, searched and exported like a note's
// Templates of looks go in Customization.json (step 2); a deck never needs that file.

import { parseSlideCode, slideItemBlocks, starterSlideCode } from './slide_code.js';
import { GetCalloutTypes, GetCalloutType } from '../Notes/Blocks/Callout/callout_types.js';
import { figureNumbers, equationNumbers, tableNumbers } from '../Notes/Writing_Engine/numbering.js';

export const DECK_ASPECTS = { '16:9': [1280, 720], '4:3': [960, 720] };

// The plain look (step 2 brings themes and the style designer). Sizes in slide pixels (a 1280 px wide slide).
export const DECK_DEFAULT_STYLE = {
  name: 'Plain', background: '#ffffff', text: '#1a1d2e', accent: '#2f5aa8', font: 'lmodern',
  titleSize: 46, textSize: 31, footer: { page: true },
};

export const isDeck = note => Boolean(note && note.kind === 'slides');

export function makeSlideId() {
  return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

// A new deck (the note object; not yet in the notes)
export function newDeck({ title = 'Untitled slides', folder = 'General', tags = [], properties = [], aspect = '16:9' } = {}) {
  return {
    id: `note_${Date.now()}`,
    kind: 'slides',
    slug: String(title).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    title, folder, tags, description: '', properties,
    meta: { created: new Date().toISOString().slice(0, 10), author: 'User' },
    aspect: DECK_ASPECTS[aspect] ? aspect : '16:9',
    style: JSON.parse(JSON.stringify(DECK_DEFAULT_STYLE)),
    slides: [{ id: makeSlideId(), layout: 'title', code: starterSlideCode('title', title) }],
    files: {},
    blocks: [],
  };
}

export function deckSize(deck) {
  return DECK_ASPECTS[deck && deck.aspect] || DECK_ASPECTS['16:9'];
}

export function deckStyle(deck) {
  const s = (deck && deck.style) || {};
  return { ...DECK_DEFAULT_STYLE, ...s, footer: { ...DECK_DEFAULT_STYLE.footer, ...(s.footer || {}) } };
}

// The deck's slides (made safe: always at least the title page; a slide without code gets its starter code)
export function deckSlides(deck) {
  if (!Array.isArray(deck.slides)) deck.slides = [];
  if (!deck.slides.length) deck.slides.push({ id: makeSlideId(), layout: 'title', code: starterSlideCode('title', deck.title || '') });
  deck.slides.forEach((s) => { if (typeof s.code !== 'string') s.code = starterSlideCode(s.layout, s.title || ''); });
  if (!Array.isArray(deck.blocks)) deck.blocks = [];
  if (!deck.files || typeof deck.files !== 'object') deck.files = {};
  return deck.slides;
}

export function addSlide(deck, after = deckSlides(deck).length - 1) {
  const slide = { id: makeSlideId(), layout: 'normal', code: starterSlideCode('normal') };
  deckSlides(deck).splice(Math.max(0, after + 1), 0, slide);
  return slide;
}

export function removeSlide(deck, slideId) {
  const list = deckSlides(deck);
  if (list.length <= 1) return false;
  const i = list.findIndex(s => s.id === slideId);
  if (i < 0) return false;
  list.splice(i, 1);
  deck.blocks = deck.blocks.filter(b => b.slide !== slideId);
  return true;
}

export function moveSlide(deck, from, to) {
  const list = deckSlides(deck);
  if (from < 0 || from >= list.length) return;
  const [s] = list.splice(from, 1);
  list.splice(Math.max(0, Math.min(list.length, to)), 0, s);
}

// A slide as plain data (Copy slide): its code and the files its code names
export function copySlideData(deck, slideId) {
  const slide = deckSlides(deck).find(s => s.id === slideId);
  if (!slide) return null;
  const files = {};
  Object.keys(deck.files || {}).forEach((n) => { if (slide.code.includes(n)) files[n] = deck.files[n]; });
  return JSON.parse(JSON.stringify({ kind: 'texidian-slide', layout: slide.layout, code: slide.code, files }));
}

export function pasteSlideData(deck, data, after) {
  if (!data || data.kind !== 'texidian-slide') return null;
  deckSlides(deck);
  Object.entries(data.files || {}).forEach(([n, f]) => { if (!deck.files[n]) deck.files[n] = f; });
  const slide = { id: makeSlideId(), layout: data.layout === 'title' ? 'title' : 'normal', code: String(data.code || '') };
  deck.slides.splice(Math.max(0, after + 1), 0, slide);
  return slide;
}

// ---------- code → blocks ----------

const deckParsed = new Map(); // slide id → { code, parsed } (this visit)

function deckCalloutNames() {
  try { return GetCalloutTypes().map(t => t.name); } catch (_) { return ['Theorem', 'Lemma', 'Definition', 'Example', 'Note', 'Proof', 'Remark']; }
}

// what a block's look comes from (its code); extras it saved itself (a Desmos picture …) are kept while this stays
function deckSourceKey(b) {
  const { id, slide, srcKey, state, picture, pictureFixed, svg, svgKey, poster, posterTime, snapshot, ...src } = b;
  return JSON.stringify(src);
}

// One slide's code → its parsed items, with blocks that are the deck's own objects (kept when their code is the same)
export function slideParsed(deck, slide) {
  const hit = deckParsed.get(slide.id);
  const filesKey = JSON.stringify(deckSlides(deck) && deck.files);
  if (hit && hit.code === slide.code && hit.filesKey === filesKey && hit.blocksRef === deck.blocks) return hit.parsed;
  const parsed = parseSlideCode(slide.code, slide.id, deckSlides(deck) && deck.files, deckCalloutNames());
  const old = new Map((deck.blocks || []).map(b => [b.id, b]));
  const swap = (items) => items.forEach((it) => {
    if (it.kind === 'block') {
      const nb = { ...it.block, slide: slide.id };
      nb.srcKey = deckSourceKey(nb);
      const ob = old.get(nb.id);
      if (ob && ob.type === nb.type && ob.srcKey === nb.srcKey) it.block = ob;
      else {
        if (ob && ob.type === nb.type && (nb.type === 'tikz' || nb.type === 'mermaid')) { if (ob.svg) nb.svg = ob.svg; if (ob.svgKey) nb.svgKey = ob.svgKey; }
        if (ob && ob.type === 'media' && nb.type === 'media' && ob.src === nb.src && ob.poster) { nb.poster = ob.poster; nb.posterTime = ob.posterTime; }
        it.block = nb;
      }
    } else if (it.kind === 'columns') it.cols.forEach(c => swap(c.items));
    else if (it.kind === 'callout' || it.kind === 'align' || it.kind === 'bblock') swap(it.items);
  });
  swap(parsed.items);
  // the deck's blocks: this slide's new set in place of its old one
  const mine = slideItemBlocks(parsed.items);
  const others = (deck.blocks || []).filter(b => b.slide !== slide.id);
  const same = mine.length === (deck.blocks || []).filter(b => b.slide === slide.id).length
    && mine.every(b => old.get(b.id) === b);
  if (!same) deck.blocks = [...others, ...mine];
  deckParsed.set(slide.id, { code: slide.code, filesKey, blocksRef: deck.blocks, parsed });
  return parsed;
}

// The deck's numbers, counted over all slides in order (like Beamer): figures, equations, tables (the notes' own
// counting, numbering.js — the deck is a note whose blocks are the compiled ones) and callouts ("Theorem 2").
// → { fig, eq, tab, callout: WeakMap(callout item → label) }
let deckNumbersMemo = null;
export function deckNumbers(deck) {
  compileDeck(deck);
  const key = deck.blocks;
  if (deckNumbersMemo && deckNumbersMemo.deck === deck && deckNumbersMemo.key === key && deckNumbersMemo.codes === deck.slides.map(s => s.code).join('\u0000')) return deckNumbersMemo.value;
  const callout = new WeakMap();
  const counts = {};
  const walk = items => items.forEach((it) => {
    if (it.kind === 'callout') {
      const t = GetCalloutType(it.env);
      if (t && t.numbered !== false && !it.title) { const k = t.name.toLowerCase(); counts[k] = (counts[k] || 0) + 1; callout.set(it, String(counts[k])); }
      walk(it.items);
    } else if (it.kind === 'columns') it.cols.forEach(c => walk(c.items));
    else if (it.kind === 'align' || it.kind === 'bblock') walk(it.items);
  });
  deck.slides.forEach(s => walk(slideParsed(deck, s).items));
  const sections = deck.slides.map(s => slideParsed(deck, s).fields.section).filter(Boolean); // the outline (\tableofcontents)
  const value = { fig: figureNumbers(deck), eq: equationNumbers(deck), tab: tableNumbers(deck), callout, sections };
  deckNumbersMemo = { deck, key, codes: deck.slides.map(s => s.code).join('\u0000'), value };
  return value;
}

// All slides compiled (e.g. on opening a deck); drops blocks of slides that are gone
export function compileDeck(deck) {
  const slides = deckSlides(deck);
  slides.forEach(s => slideParsed(deck, s));
  const ids = new Set(slides.map(s => s.id));
  const kept = deck.blocks.filter(b => ids.has(b.slide));
  if (kept.length !== deck.blocks.length) deck.blocks = kept;
  // keep them in slide order (search, exports)
  const order = new Map(slides.map((s, i) => [s.id, i]));
  const sorted = [...deck.blocks].sort((a, b) => order.get(a.slide) - order.get(b.slide));
  if (sorted.some((b, i) => b !== deck.blocks[i])) deck.blocks = sorted;
}
