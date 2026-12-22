// block_bar.js — the small floating bar of the block you are editing (owner's design, 2026-12-22).
// It floats in the gap ABOVE the block (not on its text, so it never covers what you type) and shows
// only while you are in that block (edit mode).
//   Text and headings: B I U S and "^" (more formatting: highlight, code, $x$, bullet / numbered / task
//   list; the extra row opens above the bar). They act on the text you are in and keep your selection.
//   Every block: move up, move down, duplicate, delete, ✓ done.
// Moved here from the bottom toolbar (floating_toolbar.js), which keeps only the note's own buttons.

import { icon } from '../../../src/Common/icons.js';
import { showToast } from '../../../src/Common/toast.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { getSelectionOffsets, setCaret } from '../../Writing_Engine/caret.js';
import { BULLET_MARKS, NUMBER_STYLES, numberLabel } from '../../Writing_Engine/inline_format.js';

export const BLOCK_BAR_CSS = `
  .blk-actions { position: absolute; right: 10px; bottom: calc(100% - 4px); z-index: 5; display: none;
    flex-direction: column; align-items: flex-end; gap: 4px; }
  .blk-list.is-editing .blk-item:focus-within > .blk-actions, .blk-item.is-pinned > .blk-actions { display: flex; } /* only while editing */
  .blk-item.is-pinned > .blk-actions { bottom: auto; top: 4px; flex-direction: column-reverse; } /* pinned under the header: inside */
  .blk-bar-row { display: flex; align-items: center; gap: 2px; padding: 2px; border-radius: 999px; max-width: calc(100vw - 24px);
    overflow-x: auto; scrollbar-width: none; border: 1px solid var(--border); background: var(--surface); box-shadow: 0 6px 16px rgba(0, 0, 0, 0.25); }
  .blk-bar-row::-webkit-scrollbar { display: none; }
  .blk-bar-more[hidden] { display: none; }
  .blk-act { height: 22px; min-width: 24px; padding: 0 4px; border: none; border-radius: 999px; background: none; color: var(--text-secondary);
    display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; cursor: pointer; }
  .blk-act:hover, .blk-act.is-on { background: var(--card-hover); color: var(--text); }
  .blk-act.is-up svg { transform: rotate(180deg); }
  .blk-act.is-more svg { transform: rotate(180deg); }     /* points up: the extra row opens above */
  .blk-act.is-more.is-on svg { transform: none; }
  .blk-act.is-danger:hover { color: #ef4444; }
  .blk-act.is-done { color: #fff; background: #16a34a; margin-left: 2px; width: 24px; }
  .blk-act.is-done:hover { background: #22c55e; color: #fff; }
  .blk-act.fmt { font: 800 12.5px var(--font-note); color: var(--text); }
  .blk-act.fmt[data-fmt="italic"] { font-style: italic; }
  .blk-act.fmt[data-fmt="underline"] { text-decoration: underline; }
  .blk-act.fmt[data-fmt="strike"] { text-decoration: line-through; }
  .blk-act.txt { padding: 0 8px; font: 700 11px var(--font-ui); color: var(--text); white-space: nowrap; }
  .blk-bar-sep { width: 1px; height: 16px; margin: 0 3px; flex-shrink: 0; background: var(--border); }
`;

// The formatting buttons: B I U S in the bar, the rest in the extra row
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

// The list buttons open a small list of types first (like the old app's marks)
function barListTypes(kind, btn) {
  const target = document.activeElement; // the menu takes the focus: remember the text and selection
  if (!target || typeof target._format !== 'function') { showToast('Click into some text first'); return; }
  const sel = getSelectionOffsets(target);
  const r = btn.getBoundingClientRect();
  const items = kind === 'bullet'
    ? BULLET_MARKS.map(m => ({ key: m, iconName: 'list', label: `${m}  ${m}  ${m}` }))
    : NUMBER_STYLES.map(st => ({ key: st, iconName: 'list', label: [1, 2, 3].map(n => `${numberLabel(st, n)}.`).join('  ') }));
  openPopupMenu({
    title: kind === 'bullet' ? 'Bullet list (unordered)' : 'Numbered list (ordered)',
    x: r.left, y: r.bottom + 6,
    items,
    onPick: (style) => {
      target.focus({ preventScroll: true });
      if (sel) setCaret(target, sel.start, sel.end);
      target._format(kind, style);
    },
  });
}

// The bar for one block. ctx.blockAction(block, 'up' | 'down' | 'duplicate' | 'delete' | 'done')
export function makeBlockBar(block, ctx) {
  const typing = !block.type || block.type === 'text' || block.type === 'heading';
  const bar = document.createElement('div');
  bar.className = 'blk-actions';
  bar.contentEditable = 'false';
  const btn = (attr, value, title, cls, inner) => `<button type="button" class="blk-act ${cls}" ${attr}="${value}" title="${barEscape(title)}" aria-label="${barEscape(title)}">${inner}</button>`;
  const more = typing ? `<div class="blk-bar-row blk-bar-more" hidden>${BAR_MORE.map(([k, label, title]) => btn('data-fmt', k, title, 'txt', barEscape(label))).join('')}</div>` : '';
  const formats = typing ? `${BAR_FORMATS.map(([k, label, title]) => btn('data-fmt', k, title, 'fmt', label)).join('')}
    ${btn('data-more', '1', 'More formatting', 'is-more', icon('chevronDown', 13))}<span class="blk-bar-sep" aria-hidden="true"></span>` : '';
  const actions = BAR_ACTIONS.map(([act, ic, title, cls]) => btn('data-act', act, title, cls, icon(ic, 13))).join('');
  bar.innerHTML = `${more}<div class="blk-bar-row">${formats}${actions}</div>`;
  bar.addEventListener('mousedown', e => e.preventDefault()); // keep the cursor where it is
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.act) { ctx.blockAction(block, b.dataset.act); return; }
    if (b.dataset.more) {
      const row = bar.querySelector('.blk-bar-more');
      row.hidden = !row.hidden;
      b.classList.toggle('is-on', !row.hidden);
      return;
    }
    if (b.dataset.fmt === 'bullet' || b.dataset.fmt === 'number') barListTypes(b.dataset.fmt, b);
    else if (b.dataset.fmt) barFormat(b.dataset.fmt);
  });
  return bar;
}
