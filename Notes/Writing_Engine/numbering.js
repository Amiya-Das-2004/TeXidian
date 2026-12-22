// numbering.js — heading numbers (owner: "like the old app"; rebuilt from its Numbering_Engine.js).
// Saved per note, in the notes file: note.autoNumbering = { h1: style, h2: style, … } (the old app's field).
// Styles: 'numeric' 1 2 3 · 'roman' i ii iii · 'roman_upper' I II III · 'alpha_upper' A B C ·
//         'alpha_lower' a b c · 'none' (no number). Old names 'roman_lower', 'upper_alphabetic',
//         'lower_alphabetic', 'off' are read too.
// No setting yet: H1–H3 numbered 1, 2, 3 (the old app's default), H4–H6 not numbered.
// Old app's rule, for every level: a heading's number joins the numbers of the levels above it while
// those levels are numbered with the SAME style, e.g. all numeric → 1. / 1.1. / 1.1.1. ;
// H1 roman + H2 numeric → I. then 1. ; levels with 'none' break the chain.
// Equations, figures and callouts are numbered in step 11 (plan.md); they will live here too.

export const NUMBER_STYLES_LIST = [
  ['numeric', '1.2.3'], ['roman', 'i.ii.iii'], ['roman_upper', 'I.II.III'],
  ['alpha_upper', 'A.B.C'], ['alpha_lower', 'a.b.c'], ['none', 'None'],
];

const NUMBERING_DEFAULT = { h1: 'numeric', h2: 'numeric', h3: 'numeric', h4: 'none', h5: 'none', h6: 'none' };

// The style's tidy name ('roman_lower' → 'roman', 'off' → 'none' …)
function numberingStyleName(style) {
  if (!style || style === 'off' || style === 'none') return 'none';
  if (style === 'roman_lower') return 'roman';
  if (style === 'upper_alphabetic') return 'alpha_upper';
  if (style === 'lower_alphabetic') return 'alpha_lower';
  return ['numeric', 'roman', 'roman_upper', 'alpha_upper', 'alpha_lower'].includes(style) ? style : 'numeric';
}

// The style a note uses for level 'h1' … 'h6'
export function headingNumberStyle(note, level) {
  const set = note && note.autoNumbering && typeof note.autoNumbering === 'object' ? note.autoNumbering : {};
  return numberingStyleName(set[level] !== undefined ? set[level] : NUMBERING_DEFAULT[level]);
}

function numberingRoman(n) {
  const map = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
  let out = '';
  map.forEach(([v, r]) => { while (n >= v) { out += r; n -= v; } });
  return out;
}

function numberingAlpha(n) {
  let out = '';
  while (n > 0) {
    out = String.fromCharCode(97 + ((n - 1) % 26)) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

// One number in a style: 3 → '3' | 'iii' | 'III' | 'C' | 'c'
export function formatNumber(n, style) {
  switch (numberingStyleName(style)) {
    case 'roman': return numberingRoman(n);
    case 'roman_upper': return numberingRoman(n).toUpperCase();
    case 'alpha_upper': return numberingAlpha(n).toUpperCase();
    case 'alpha_lower': return numberingAlpha(n);
    case 'none': return '';
    default: return String(n);
  }
}

// Map: heading block id → its number text ('1.2. ', or '' when not numbered)
export function headingNumbers(note) {
  const out = new Map();
  const counts = [0, 0, 0, 0, 0, 0, 0];
  const styles = [null, 1, 2, 3, 4, 5, 6].map(k => (k ? headingNumberStyle(note, `h${k}`) : null));
  ((note && note.blocks) || []).forEach((block) => {
    if (!block || block.type !== 'heading') return;
    const k = Math.min(6, Math.max(1, parseInt(String(block.level || '').replace(/[^0-9]/g, ''), 10) || 1));
    counts[k]++;
    for (let j = k + 1; j <= 6; j++) counts[j] = 0;
    if (styles[k] === 'none') { out.set(block.id, ''); return; }
    // walk up while the level above is numbered with the same style (and has started)
    let from = k;
    while (from > 1 && styles[from - 1] === styles[k] && counts[from - 1] > 0) from--;
    const parts = [];
    for (let j = from; j <= k; j++) parts.push(formatNumber(counts[j], styles[j]));
    out.set(block.id, `${parts.join('.')}. `);
  });
  return out;
}
