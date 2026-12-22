// block_bar.js — the tool strip of the block you are editing (owner's design, 2026-12-22).
// Shown only on the block being edited; it goes away with ✓, Ctrl+Enter, Esc or a click elsewhere.
// Starts with the block's number, faint (3 = third block of the note), as a reminder (owner).
// Every block: move up, move down, duplicate, delete, ✓. Then per kind:
//   Text: B I U S · highlight, code, $x$, bullet / numbered / task list (on the text you are in; the
//     selection stays). Floats just ABOVE the block, one line (two on narrow screens), nothing moves:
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

export const BLOCK_BAR_CSS = `
  .blk-actions { position: fixed; z-index: 64; display: none; box-sizing: border-box; }
  .blk-actions.is-inside { position: static; width: auto !important; margin: 4px 0 2px; }
  .blk-actions.is-inside .blk-bar-row { box-shadow: none; border-color: var(--border); background: var(--card); }
  .blk-list.is-editing .blk-item.is-active > .blk-actions { display: block; } /* only on the block being edited */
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
  .blk-bar-num { flex-shrink: 0; padding: 0 6px 0 4px; font: 700 11px var(--font-code); color: var(--text-dim); opacity: 0.7; user-select: none; }
  .blk-bar-sep { width: 1px; height: 16px; margin: 0 3px; flex-shrink: 0; background: var(--border); }
`;

// The formatting buttons: B I U S, then the rest
const BAR_FORMATS = [['bold', 'B', 'Bold (Ctrl+B)'], ['italic', 'I', 'Italic (Ctrl+I)'], ['underline', 'U', 'Underline (Ctrl+U)'], ['strike', 'S', 'Strike-through (Ctrl+Shift+X)']];
const BAR_MORE = [
  ['highlight', '==H==', 'Highlight (Ctrl+Shift+H)'], ['code', '</>', 'Code'], ['maths', '$x$', 'Inline maths'],
  ['bullet', '• List ▾', 'Bullet list'], ['number', '1. List ▾', 'Numbered list'], ['task', '☐ Task', 'Task list'],
];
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

// The list buttons open a small list of types first (like the old app's marks). The menu does not take
// the cursor, so the text stays in editing with its selection (owner's report: it used to vanish).
function barListTypes(kind, btn) {
  const target = document.activeElement;
  if (!target || typeof target._format !== 'function') { showToast('Click into some text first'); return; }
  const r = btn.getBoundingClientRect();
  const items = kind === 'bullet'
    ? BULLET_MARKS.map(m => ({ key: m, iconName: 'list', label: `${m}  ${m}  ${m}` }))
    : NUMBER_STYLES.map(st => ({ key: st, iconName: 'list', label: [1, 2, 3].map(n => `${numberLabel(st, n)}.`).join('  ') }));
  openPopupMenu({
    title: kind === 'bullet' ? 'Bullet list (unordered)' : 'Numbered list (ordered)',
    x: r.left, y: r.bottom + 6, items, keepFocus: true,
    onPick: (style) => target._format(kind, style),
  });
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
    ${BAR_MORE.map(([k, label, title]) => btn('data-fmt', k, title, 'txt', barEscape(label))).join('')}`
    : (block.type === 'heading' ? barHeadingTools(block, ctx, btn) : '');
  const actions = BAR_ACTIONS.map(([act, ic, title, cls]) => btn('data-act', act, title, cls, icon(ic, 13))).join('');
  bar.innerHTML = `<div class="blk-bar-row">${number ? `<span class="blk-bar-num" title="Block ${number}">${number}</span>` : ''}${own}<span class="blk-bar-fill"></span>${actions}</div>`;
  if (extra) bar.querySelector('.blk-bar-fill').before(extra);
  bar.addEventListener('mousedown', (e) => { if (!e.target.closest('input')) e.preventDefault(); }); // keep the cursor where it is
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || (extra && extra.contains(b))) return; // the block's own tools handle their clicks
    e.stopPropagation();
    if (b.dataset.act) ctx.blockAction(block, b.dataset.act);
    else if (b.dataset.head) barHeadingClick(block, ctx, b);
    else if (b.dataset.fmt === 'bullet' || b.dataset.fmt === 'number') barListTypes(b.dataset.fmt, b);
    else if (b.dataset.fmt) barFormat(b.dataset.fmt);
  });
  return bar;
}
