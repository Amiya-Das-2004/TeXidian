// block_bar.js — the tool strip of the block you are editing (owner's design, 2026-12-22).
// One line (two on narrow screens), as wide as the block, floating just ABOVE it (nothing moves down for it). edit_focus.js
// places it (it follows the block while scrolling and sticks to the top of the screen) and shows it
// only on the block being edited. It goes away with ✓, Ctrl+Enter, Esc or a click elsewhere.
//   Starts with the block's number, faint (#3 = third block of the note), as a reminder (owner).
//   Text and headings: B I U S · highlight, code, $x$, bullet / numbered / task list (they act on the
//   text you are in and keep your selection). Every block: move up, move down, duplicate, delete, ✓.
//   Equations get the strip too (only the block buttons); they are edited in their own place now (no pinning).
//   On a laptop, pointing at the strip's empty middle makes it almost see-through, to read the line under it.
// Too long for one line (phones): it wraps onto a second row (owner). (These buttons moved here from the bottom toolbar.)

import { icon } from '../../../src/Common/icons.js';
import { showToast } from '../../../src/Common/toast.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { BULLET_MARKS, NUMBER_STYLES, numberLabel } from '../../Writing_Engine/inline_format.js';

export const BLOCK_BAR_CSS = `
  .blk-actions { position: fixed; z-index: 64; display: none; box-sizing: border-box; }
  .blk-list.is-editing .blk-item.is-active > .blk-actions { display: block; } /* only on the block being edited */
  .blk-bar-row { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; padding: 3px 4px; border-radius: 10px; width: 100%; box-sizing: border-box;
    border: 1px solid var(--accent); background: var(--surface); /* too long for one line: a second row (owner) */
    box-shadow: 0 8px 22px -8px rgba(0, 0, 0, 0.45); transition: opacity 0.15s; }
  @media (hover: hover) { .blk-bar-row:hover:not(:has(button:hover)) { opacity: 0.18; } } /* peek at the line under it */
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

// The strip for one block; `number` = its place in the note (1, 2, …), shown faintly at the start.
// ctx.blockAction(block, 'up' | 'down' | 'duplicate' | 'delete' | 'done')
export function makeBlockBar(block, ctx, number = 0) {
  const typing = !block.type || block.type === 'text' || block.type === 'heading';
  const bar = document.createElement('div');
  bar.className = 'blk-actions';
  bar.contentEditable = 'false';
  bar.setAttribute('role', 'toolbar');
  const btn = (attr, value, title, cls, inner) => `<button type="button" class="blk-act ${cls}" ${attr}="${value}" title="${barEscape(title)}" aria-label="${barEscape(title)}">${inner}</button>`;
  const sep = '<span class="blk-bar-sep" aria-hidden="true"></span>';
  const formats = typing ? `${BAR_FORMATS.map(([k, label, title]) => btn('data-fmt', k, title, 'fmt', label)).join('')}${sep}
    ${BAR_MORE.map(([k, label, title]) => btn('data-fmt', k, title, 'txt', barEscape(label))).join('')}` : '';
  const actions = BAR_ACTIONS.map(([act, ic, title, cls]) => btn('data-act', act, title, cls, icon(ic, 13))).join('');
  bar.innerHTML = `<div class="blk-bar-row">${number ? `<span class="blk-bar-num" title="Block ${number}">#${number}</span>` : ''}${formats}<span class="blk-bar-fill"></span>${actions}</div>`;
  bar.addEventListener('mousedown', e => e.preventDefault()); // keep the cursor where it is
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.act) ctx.blockAction(block, b.dataset.act);
    else if (b.dataset.fmt === 'bullet' || b.dataset.fmt === 'number') barListTypes(b.dataset.fmt, b);
    else if (b.dataset.fmt) barFormat(b.dataset.fmt);
  });
  return bar;
}
