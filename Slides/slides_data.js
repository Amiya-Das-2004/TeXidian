// slides_data.js — a slide deck (owner, 2026-12-31; plan.md "Idea 1 — Slides", step 1).
// A deck is a note with kind 'slides', kept in Notes.json like any note (folders, search, Save, Drive all work):
//   { …note fields, kind: 'slides', aspect: '16:9' | '4:3', style: { … its OWN copy of its look },
//     slides: [{ id, layout: 'title' | 'normal', title, subtitle, author, institute, date }],
//     blocks: [{ …a normal TeXidian block, slide: <slide id>, box: { x, y, w, h } (% of the slide), z }] }
// The blocks stay in note.blocks, so pictures / videos are saved, counted and exported like a note's.
// Templates of looks go in Customization.json (step 2); a deck never needs that file.
// isDeck · newDeck · deckSize · deckSlides · slideBlocks · addSlide · removeSlide · moveSlide · copySlideData ·
// pasteSlideData · newSlideBlock · DECK_DEFAULT_STYLE

import { makeBlockId } from '../src/Notes_Data/notes_format.js';

export const DECK_ASPECTS = { '16:9': [1280, 720], '4:3': [960, 720] };

// The plain look (step 2 brings themes and the style designer)
export const DECK_DEFAULT_STYLE = {
  name: 'Plain', background: '#ffffff', text: '#1a1d2e', accent: '#2f5aa8', font: 'lmodern',
  titleSize: 40, textSize: 26, footer: { page: true },
};

export const isDeck = note => Boolean(note && note.kind === 'slides');

export function makeSlideId() {
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function deckToday() {
  return new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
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
    slides: [{ id: makeSlideId(), layout: 'title', title, subtitle: '', author: '', institute: '', date: deckToday() }],
    blocks: [],
  };
}

// [width, height] of the deck's slides in slide pixels (everything on a slide is drawn at this size, then scaled)
export function deckSize(deck) {
  return DECK_ASPECTS[deck && deck.aspect] || DECK_ASPECTS['16:9'];
}

export function deckStyle(deck) {
  return { ...DECK_DEFAULT_STYLE, ...((deck && deck.style) || {}), footer: { ...DECK_DEFAULT_STYLE.footer, ...(((deck && deck.style) || {}).footer || {}) } };
}

// The deck's slides (made safe: always at least the title page)
export function deckSlides(deck) {
  if (!Array.isArray(deck.slides)) deck.slides = [];
  if (!deck.slides.length) deck.slides.push({ id: makeSlideId(), layout: 'title', title: deck.title || '', subtitle: '', author: '', institute: '', date: deckToday() });
  if (!Array.isArray(deck.blocks)) deck.blocks = [];
  return deck.slides;
}

// The blocks on one slide, back to front
export function slideBlocks(deck, slideId) {
  return (deck.blocks || []).filter(b => b && b.slide === slideId).sort((a, b) => (Number(a.z) || 0) - (Number(b.z) || 0));
}

// A new normal slide after index `after` → the slide
export function addSlide(deck, after = deckSlides(deck).length - 1) {
  const slide = { id: makeSlideId(), layout: 'normal', title: '' };
  deckSlides(deck).splice(Math.max(0, after + 1), 0, slide);
  return slide;
}

// Take a slide away, with its blocks (the last slide stays)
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

// A slide and its blocks as plain data (for Copy slide)
export function copySlideData(deck, slideId) {
  const slide = deckSlides(deck).find(s => s.id === slideId);
  if (!slide) return null;
  return JSON.parse(JSON.stringify({ kind: 'texidian-slide', slide, blocks: slideBlocks(deck, slideId) }));
}

// Paste copied slide data after index `after`: new ids for the slide and every block → the new slide
export function pasteSlideData(deck, data, after) {
  if (!data || data.kind !== 'texidian-slide' || !data.slide) return null;
  const slide = { ...JSON.parse(JSON.stringify(data.slide)), id: makeSlideId() };
  deckSlides(deck).splice(Math.max(0, after + 1), 0, slide);
  (data.blocks || []).forEach((b) => { deck.blocks.push({ ...JSON.parse(JSON.stringify(b)), id: makeBlockId(), slide: slide.id }); });
  return slide;
}

// A new block (from block_menu.js make()) on a slide, in the middle, in front of the others
export function newSlideBlock(deck, slideId, made) {
  const z = slideBlocks(deck, slideId).reduce((m, b) => Math.max(m, Number(b.z) || 0), 0) + 1;
  const big = ['image', 'media', 'desmos', 'three', 'tikz', 'svg', 'mermaid', 'table', 'code'].includes(made.type);
  const w = big ? 60 : 80;
  let h = big ? 56 : (made.type === 'equation' ? 16 : 20);
  // below what is already there (owner, 2026-12-31: new blocks landed on top of each other); no room → a small step
  const others = slideBlocks(deck, slideId).map(b => b.box).filter(Boolean);
  const bottom = others.reduce((m, b) => Math.max(m, b.y + b.h), 17);
  let x = (100 - w) / 2;
  let y = bottom + 2;
  if (y + h > 93) {
    if (93 - y >= 10) h = 93 - y; else { const k = others.length % 6; x = 8 + k * 3; y = 20 + k * 3; h = Math.min(h, 70 - k * 3); }
  }
  const box = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, w, h: Math.round(h * 10) / 10 };
  return { ...made, id: makeBlockId(), slide: slideId, box, z };
}
