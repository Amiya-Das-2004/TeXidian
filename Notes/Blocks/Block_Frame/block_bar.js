// block_bar.js — the tool strip of the block you are editing (owner's design, 2026-12-22).
// Shown only on the block being edited; it goes away with ✓, Ctrl+Enter, Esc or a click elsewhere.
// Starts with the block's number, faint (3 = third block of the note), as a reminder (owner).
// Every block: move up, move down, duplicate, delete, ✓. Then per kind:
//   Text: B I U S · highlight (yellow H), code, $x$, one List menu (bullets by name, numbered, task),
//     the colour capsule ( + | ● | ▾ ) — all on the text you are in; the selection stays. Floats just ABOVE the block, one line (two on narrow screens), nothing moves:
//     edit_focus.js places it (follows scrolling, sticks to the top of the screen).
//   Heading: numbering like the old app's heading header — on/off, style (1.2.3 / i.ii.iii / I.II.III /
//     A.B.C / a.b.c, for this heading's level, saved in the note) and the level H1–H6.
//   Heading, equation, picture: the strip is a row INSIDE the top of the block (owner); a picture puts
//     its own tools in it (width, border, grid, replace: `extra`).
//   On a laptop, pointing at a floating strip's empty middle makes it almost see-through.

import { icon } from '../../../src/Common/icons.js';
import { showToast } from '../../../src/Common/toast.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { BULLET_MARKS, NUMBER_STYLES, numberLabel } from '../../Writing_Engine/inline_format.js';
import { NUMBER_STYLES_LIST } from '../../Writing_Engine/numbering.js';
import { openHalfColourPicker, mirrorColour, colourForTheme } from '../../../src/Common/half_colour_picker.js';
import { getTheme } from '../../../src/Theme/theme.js';

export const BLOCK_BAR_CSS = `
  .blk-actions { position: fixed; z-index: 64; display: none; box-sizing: border-box; }
  .blk-actions.is-inside { position: static; width: auto !important; margin: 4px 0 2px; }
  .blk-actions.is-inside .blk-bar-row { box-shadow: none; border-color: var(--border); background: var(--card); }
  .blk-list.is-editing .blk-item.is-active > .blk-actions { display: block; } /* only on the block being edited */
  /* a callout keeps its own row while a block inside it is edited (else everything jumps up mid-drag) */
  .blk-list.is-editing .blk-item:has(.blk-item.is-active) > .blk-actions.is-inside { display: block; }
  .blk-bar-row { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; padding: 3px 4px; border-radius: 10px; width: 100%; box-sizing: border-box;
    border: 1px solid var(--accent); background: var(--surface); /* too long for one line: a second row (owner) */
    box-shadow: 0 8px 22px -8px rgba(0, 0, 0, 0.45); transition: opacity 0.15s; }
  @media (hover: hover) { .blk-actions:not(.is-inside) .blk-bar-row:hover:not(:has(button:hover)) { opacity: 0.18; } } /* peek at the line under it */
  .blk-bar-fill { flex: 1 0 6px; align-self: stretch; }
  .blk-act { height: 24px; min-width: 26px; padding: 0 5px; border: none; border-radius: 7px; background: none; color: var(--text-secondary);
    display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; cursor: pointer; }
  .blk-act:hover { background: var(--card-hover); color: var(--text); }
  .blk-act.is-up svg { transform: rotate(180deg); }
  .blk-act.is-danger:hover { color: #ef4444; }
  .blk-act.is-done { color: #fff; background: #16a34a; margin-left: 2px; }
  .blk-act.is-done:hover { background: #22c55e; color: #fff; }
  .blk-act.fmt { font: 800 13px var(--font-note); color: var(--text); }
  .blk-act.fmt[data-fmt="italic"] { font-style: italic; }
  .blk-act.fmt[data-fmt="underline"] { text-decoration: underline; }
  .blk-act.fmt[data-fmt="strike"] { text-decoration: line-through; }
  .blk-act.txt { padding: 0 7px; font: 700 11px var(--font-ui); color: var(--text); white-space: nowrap; }
  .blk-act.is-numtoggle.is-on { color: var(--accent); background: var(--accent-soft); }
  .blk-hl-h { display: inline-block; padding: 0 4px; border-radius: 3px; background: #fde047; color: #1f2937; font-weight: 800; }
  .blk-cap { display: inline-flex; align-items: stretch; margin-left: 2px; border: 1px solid var(--border); border-radius: 999px; overflow: hidden; flex-shrink: 0; }
  .blk-cap .blk-act { border-radius: 0; min-width: 24px; font-weight: 800; color: var(--text); }
  .blk-cap .cap-m { border-left: 1px solid var(--border); border-right: 1px solid var(--border); }
  .blk-cap-dot { width: 13px; height: 13px; border-radius: 50%; box-shadow: 0 0 0 1px rgba(127, 127, 127, 0.5); }
  .blk-bar-acts { display: inline-flex; align-items: center; gap: 2px; flex-shrink: 0; margin-left: auto; }
  .blk-bar-num { flex-shrink: 0; padding: 0 6px 0 4px; font: 700 11px var(--font-code); color: var(--text-dim); opacity: 0.7; user-select: none; }
  .blk-bar-sep { width: 1px; height: 16px; margin: 0 3px; flex-shrink: 0; background: var(--border); }
`;

// The formatting buttons: B I U S, then the rest
const BAR_FORMATS = [['bold', 'B', 'Bold (Ctrl+B)'], ['italic', 'I', 'Italic (Ctrl+I)'], ['underline', 'U', 'Underline (Ctrl+U)'], ['strike', 'S', 'Strike-through (Ctrl+Shift+X)']];
const BAR_MORE = [['code', '</>', 'Code'], ['maths', '$x$', 'Inline maths']];
// the List menu (owner): bullets by name, then numbered styles, then task — one drop-down
const BAR_BULLET_NAMES = { '•': 'Dot', '○': 'Circle', '■': 'Square', '▸': 'Triangle', '–': 'Dash', '➔': 'Arrow', '✦': 'Star', '◆': 'Diamond' };
// a new random colour for the colour button: the same clear set as the code highlighters
const BAR_COLOURS = ['#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4',
  '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e'];
const BAR_ACTIONS = [
  ['up', 'chevronDown', 'Move up (Ctrl+Shift+↑)', 'is-up'], ['down', 'chevronDown', 'Move down (Ctrl+Shift+↓)', ''],
  ['duplicate', 'copy', 'Duplicate', ''], ['delete', 'trash', 'Delete (Ctrl+Z brings it back)', 'is-danger'],
  ['done', 'check', 'Done editing', 'is-done'],
];

function barEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// Apply a format to the text / heading you are in (the cursor stays there: the buttons don't take it)
function barFormat(name, style) {
  const el = document.activeElement;
  if (el && typeof el._format === 'function') el._format(name, style);
  else showToast('Click into some text first');
}

// Text size (owner, 2027-01-01): LaTeX's sizes around the selection — {\Large …} (inline_format.js draws it)
const BAR_SIZES = [['tiny', '0.5'], ['scriptsize', '0.7'], ['footnotesize', '0.8'], ['small', '0.9'], ['normalsize', '1'], ['large', '1.2'], ['Large', '1.44'], ['LARGE', '1.73'], ['huge', '2.07'], ['Huge', '2.49']];
function barSizeMenu(btn) {
  const target = document.activeElement;
  if (!target || typeof target._format !== 'function') { showToast('Click into some text first'); return; }
  const r = btn.getBoundingClientRect();
  openPopupMenu({
    title: 'Text size (selected text)', x: r.left, y: r.bottom + 6, keepFocus: true,
    items: BAR_SIZES.map(([k, em]) => ({ key: k, glyph: 'A', glyphStyle: `font-size:${Math.min(20, 11 * Number(em))}px`, label: `\\${k}`, hint: `×${em}` })),
    onPick: (k) => { if (typeof target._format === 'function') target._format('size', k); },
  });
}

// The List button: one menu — bullets (mark + name), numbered styles, task (owner, 2026-12-22).
// The menu does not take the cursor, so the text stays in editing with its selection.
function barListMenu(btn) {
  const target = document.activeElement;
  if (!target || typeof target._format !== 'function') { showToast('Click into some text first'); return; }
  const r = btn.getBoundingClientRect();
  const items = [
    ...BULLET_MARKS.map(m => ({ key: `bullet:${m}`, glyph: m, glyphStyle: m === '▸' ? 'font-size:1.35em;line-height:1' : '', label: BULLET_NAMES_OR(m) })),
    'sep',
    ...NUMBER_STYLES.map(st => ({ key: `number:${st}`, glyph: '', label: [1, 2, 3].map(n => `${numberLabel(st, n)}.`).join('  ') })),
    'sep',
    { key: 'task:', glyph: '☐', label: 'Task' },
  ];
  openPopupMenu({
    x: r.left, y: r.bottom + 6, items, keepFocus: true,
    onPick: (key) => { const [kind, style] = key.split(/:(.*)/s); target._format(kind, style || undefined); },
  });
}
function BULLET_NAMES_OR(m) { return BAR_BULLET_NAMES[m] || m; }

// ---------- the colour capsule ( + | ● | ▾ ) ----------
// + colours the selection (or what you type next) with the current colour; ● picks it (half-shade
// picker: the shades that read well in this theme; the other theme gets the mirror shade); ▾ the
// colours this note already uses (saved in the note, Notes.json: note.textColors). The current colour
// is a new random one each time you start editing a text block. Stored as \textcolor{light|dark}{…}.
function barRandomColour() {
  const dark = colourForTheme(BAR_COLOURS[Math.floor(Math.random() * BAR_COLOURS.length)], 'dark');
  return { dark, light: mirrorColour(dark) };
}
function barColourPair(c) { return `${c.light}|${c.dark}`; }
function barShowColour(bar) {
  const sw = bar.querySelector('[data-col="pick"] .blk-cap-dot');
  if (sw) sw.style.background = getTheme() === 'light' ? bar._colour.light : bar._colour.dark;
}
function barApplyColour(bar, ctx) {
  const el = document.activeElement;
  if (!el || typeof el._format !== 'function') { showToast('Click into some text first'); return; }
  const pair = barColourPair(bar._colour);
  el._format('color', pair);
  if (ctx.addNoteColour) ctx.addNoteColour(pair);
}
function barColourClick(bar, ctx, b) {
  const what = b.dataset.col;
  if (what === 'apply') { barApplyColour(bar, ctx); return; }
  if (what === 'pick') {
    const theme = getTheme();
    openHalfColourPicker({
      anchor: b, color: theme === 'light' ? bar._colour.light : bar._colour.dark,
      onPick: (hex) => {
        bar._colour = theme === 'light' ? { light: hex, dark: mirrorColour(hex) } : { dark: hex, light: mirrorColour(hex) };
        barShowColour(bar);
      },
    });
    return;
  }
  if (what === 'used') {
    const used = ctx.noteColours ? ctx.noteColours() : [];
    const r = b.getBoundingClientRect();
    if (!used.length) { showToast('No colours used in this note yet — pick one with ●, then +'); return; }
    const light = getTheme() === 'light';
    openPopupMenu({
      title: 'Colours in this note', x: r.left, y: r.bottom + 6, keepFocus: true,
      items: used.map((pair) => {
        const [l, d] = pair.split('|');
        const shown = light ? l : (d || l);
        return { key: pair, glyph: '●', glyphStyle: `color:${shown};font-size:1.2em`, label: shown };
      }),
      onPick: (pair) => {
        const [l, d] = pair.split('|');
        bar._colour = { light: l, dark: d || l };
        barShowColour(bar);
        barApplyColour(bar, ctx);
      },
    });
  }
}

// The heading's part of the strip: numbering on/off, its style, the level
const barLastStyle = {}; // level → the style it had before numbering was switched off (this visit)
function barHeadingTools(block, ctx, btn) {
  const level = `h${Math.min(6, Math.max(1, parseInt(String(block.level || '').replace(/[^0-9]/g, ''), 10) || 1))}`;
  const style = ctx.numberStyle ? ctx.numberStyle(level) : 'none';
  const on = style !== 'none';
  const label = (NUMBER_STYLES_LIST.find(([k]) => k === style) || NUMBER_STYLES_LIST[0])[1];
  return `${btn('data-head', 'toggle', on ? 'Numbering on — click to switch it off' : 'Numbering off — click to switch it on', `is-numtoggle${on ? ' is-on' : ''}`, icon('listNumbered', 14))}
    ${btn('data-head', 'style', 'Numbering style for this level', 'txt', `${barEscape(on ? label : 'None')} ▾`)}
    ${btn('data-head', 'level', 'Heading level', 'txt', `${level.toUpperCase()} ▾`)}`;
}

function barHeadingClick(block, ctx, b) {
  const level = `h${Math.min(6, Math.max(1, parseInt(String(block.level || '').replace(/[^0-9]/g, ''), 10) || 1))}`;
  const r = b.getBoundingClientRect();
  if (b.dataset.head === 'toggle') {
    const now = ctx.numberStyle(level);
    if (now !== 'none') barLastStyle[level] = now;
    ctx.setNumberStyle(block, level, now !== 'none' ? 'none' : (barLastStyle[level] || 'numeric'));
  } else if (b.dataset.head === 'style') {
    openPopupMenu({
      title: `Numbering of ${level.toUpperCase()} headings`, x: r.left, y: r.bottom + 6, keepFocus: true,
      items: NUMBER_STYLES_LIST.map(([k, label]) => ({ key: k, iconName: 'listNumbered', label, hint: k === ctx.numberStyle(level) ? 'now' : '' })),
      onPick: key => ctx.setNumberStyle(block, level, key),
    });
  } else if (b.dataset.head === 'level') {
    const n = Number(level.slice(1));
    openPopupMenu({
      title: 'Heading level', x: r.left, y: r.bottom + 6, keepFocus: true,
      items: [1, 2, 3, 4, 5, 6].map(k => ({ key: String(k), iconName: 'heading', label: `Heading ${k}`, hint: k === n ? 'now' : '' })),
      onPick: key => ctx.setHeadingLevel(block, Number(key)),
    });
  }
}

// The strip for one block; `number` = its place in the note (1, 2, …), shown faintly at the start.
// inside: a row inside the top of the block (equation, picture) instead of floating above it.
// extra: an element with the block's own tools (a picture's), put after the number.
// ctx.blockAction(block, 'up' | 'down' | 'duplicate' | 'delete' | 'done')
export function makeBlockBar(block, ctx, number = 0, { inside = false, extra = null } = {}) {
  const isText = !block.type || block.type === 'text';
  const bar = document.createElement('div');
  bar.className = `blk-actions${inside ? ' is-inside' : ''}`;
  bar.contentEditable = 'false';
  bar.setAttribute('role', 'toolbar');
  const btn = (attr, value, title, cls, inner) => `<button type="button" class="blk-act ${cls}" ${attr}="${value}" title="${barEscape(title)}" aria-label="${barEscape(title)}">${inner}</button>`;
  const sep = '<span class="blk-bar-sep" aria-hidden="true"></span>';
  const own = isText ? `${BAR_FORMATS.map(([k, label, title]) => btn('data-fmt', k, title, 'fmt', label)).join('')}${sep}
    ${btn('data-fmt', 'highlight', 'Highlight (Ctrl+Shift+H)', 'txt', '<span class="blk-hl-h">H</span>')}
    ${BAR_MORE.map(([k, label, title]) => btn('data-fmt', k, title, 'txt', barEscape(label))).join('')}
    ${btn('data-list', '1', 'List: bullets, numbered, task', 'txt', '☰ List ▾')}
    ${btn('data-size', '1', 'Text size of the selected text (\\small, \\Large …)', 'txt', '<span style="font-size:10px">A</span>A ▾')}
    <span class="blk-cap" role="group" aria-label="Text colour">${btn('data-col', 'apply', 'Colour the text', 'cap-l', '+')}${btn('data-col', 'pick', 'Choose the colour', 'cap-m', '<span class="blk-cap-dot"></span>')}${btn('data-col', 'used', 'Colours used in this note', 'cap-r', '▾')}</span>`
    : (block.type === 'heading' ? barHeadingTools(block, ctx, btn) : '');
  // ↑ ↓ duplicate delete ✓ stay together on one row, at the right (also when the strip wraps: owner)
  const actions = `<span class="blk-bar-acts">${BAR_ACTIONS.map(([act, ic, title, cls]) => btn('data-act', act, title, cls, icon(ic, 13))).join('')}</span>`;
  bar.innerHTML = `<div class="blk-bar-row">${number ? `<span class="blk-bar-num" title="Block ${number}">${number}</span>` : ''}${own}<span class="blk-bar-fill"></span>${actions}</div>`;
  if (extra) bar.querySelector('.blk-bar-fill').before(extra);
  if (isText) { // the colour button: a new random colour each time the block starts being edited
    bar._colour = barRandomColour();
    bar._onActivate = () => { bar._colour = barRandomColour(); barShowColour(bar); };
    barShowColour(bar);
  }
  bar.addEventListener('mousedown', (e) => { if (!e.target.closest('input')) e.preventDefault(); }); // keep the cursor where it is
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || (extra && extra.contains(b))) return; // the block's own tools handle their clicks
    e.stopPropagation();
    if (b.dataset.act) ctx.blockAction(block, b.dataset.act);
    else if (b.dataset.head) barHeadingClick(block, ctx, b);
    else if (b.dataset.list) barListMenu(b);
    else if (b.dataset.size) barSizeMenu(b);
    else if (b.dataset.col) barColourClick(bar, ctx, b);
    else if (b.dataset.fmt) barFormat(b.dataset.fmt);
  });
  return bar;
}
