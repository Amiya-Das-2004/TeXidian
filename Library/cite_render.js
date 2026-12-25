// cite_render.js — citations in a note (owner, 2026-12-24; library step 2; from the old app's K_References).
// A citation is written $\cite{key}$ or $\cite{key1,key2}$ (inside maths, like $\fig{tag}$; typing \cite{
// in a text block suggests your papers — cite_autocomplete.js).
// Each note has its own style (note.citationStyle; set with the floating toolbar's # button):
//   numeric     → [1], [1, 3], [2–4]   numbers in the order papers are first cited in THIS note
//   authoryear  → (Einstein et al., 1935; Knuth, 1984)
//   authortitle → (Einstein et al., Can Quantum…)
// A key that isn't in the library shows "?" (in red).
// citeKeysIn(text) · noteCitations(note) → { order: [keys], numbers: Map key → n } ·
// noteCitationStyle(note) · makeCiteLabeler(note) → (keys) → { text, missing }

import { findLibraryEntry, citeLabel, citeAuthors } from './library_store.js';

export const NOTE_CITATION_STYLES = [['numeric', 'Numbered', '[1], [2–4]'], ['authoryear', 'Author, year', '(Einstein et al., 1935)'], ['authortitle', 'Author, title', '(Einstein et al., Can Quantum…)']];

// The keys cited in a text, in order (\cite{a, b} → a, b)
export function citeKeysIn(text) {
  const out = [];
  const re = /\\cite\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(String(text || ''))) !== null) m[1].split(',').map(k => k.trim()).filter(Boolean).forEach(k => out.push(k));
  return out;
}

// The texts of a block where citations can be (not code, TikZ, 3D or SVG code)
function citeBlockTexts(b) {
  if (!b || typeof b !== 'object') return [];
  const out = [b.content, b.title, b.caption, b.tex, b.table];
  if (b.grid && Array.isArray(b.grid.cells)) b.grid.cells.forEach(c => out.push(c && c.caption));
  if (['code', 'tikz', 'three', 'svg', 'mermaid'].includes(b.type)) return [b.caption, b.title];
  return out.filter(v => typeof v === 'string');
}

// The note's cited papers (only ones in the library), in the order they are first cited (block order)
export function noteCitations(note) {
  const order = [];
  const seen = new Set();
  ((note && note.blocks) || []).forEach(b => citeBlockTexts(b).forEach(t => citeKeysIn(t).forEach((k) => {
    const low = k.toLowerCase();
    if (!seen.has(low) && findLibraryEntry(k)) { seen.add(low); order.push(k); }
  })));
  const numbers = new Map(order.map((k, i) => [k.toLowerCase(), i + 1]));
  return { order, numbers };
}

export function noteCitationStyle(note) {
  const s = note && note.citationStyle;
  return NOTE_CITATION_STYLES.some(([k]) => k === s) ? s : 'numeric';
}

// [1, 2, 3, 5] → "1–3, 5"
function citeRanges(nums) {
  const n = [...new Set(nums)].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < n.length; i++) {
    let j = i;
    while (j + 1 < n.length && n[j + 1] === n[j] + 1) j++;
    out.push(j - i >= 2 ? `${n[i]}–${n[j]}` : (j > i ? `${n[i]}, ${n[j]}` : `${n[i]}`));
    i = j;
  }
  return out.join(', ');
}

// For the open note: keys → the text shown. Numbers are counted again at most once per moment (typing a
// new citation moves the numbers after it).
export function makeCiteLabeler(note) {
  let memo = null;
  const numbersNow = () => {
    if (!memo) { memo = noteCitations(note).numbers; setTimeout(() => { memo = null; }, 0); }
    return memo;
  };
  return (keys) => {
    const style = noteCitationStyle(note);
    const list = keys.map(k => String(k).trim()).filter(Boolean);
    const entries = list.map(k => findLibraryEntry(k));
    const missing = entries.some(e => !e);
    if (style === 'numeric') {
      const nums = numbersNow();
      const known = list.filter((k, i) => entries[i]).map(k => nums.get(k.toLowerCase())).filter(Boolean);
      const unknown = list.length - known.length;
      const text = [known.length ? citeRanges(known) : '', unknown ? '?' : ''].filter(Boolean).join(', ');
      return { text: `[${text || '?'}]`, missing };
    }
    const parts = entries.map((e, i) => (e ? citeLabel(e, style).slice(1, -1) : `${list[i]}?`));
    return { text: `(${parts.join('; ')})`, missing };
  };
}

// One paper's short line for lists: "Einstein et al. (1935)"
export function citeShortLine(entry) {
  return `${citeAuthors(entry) || entry.key}${entry.year ? ` (${entry.year})` : ''}`;
}
