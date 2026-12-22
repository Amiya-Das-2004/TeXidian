// callout_block.js — the callout block (from the old app's Block_Block.js, rebuilt on the new blocks).
// Stored like the old app: { type: 'block', env (the type: Theorem, Lemma, Note …; old `blockType` read too),
//   title, content }. Old notes may also hold `members` / `rows` / `rowRatios` (blocks docked inside a
//   callout): they are kept untouched (shown again with the Columns step).
// Look: callout_render.js (soft box, accent bar, symbol, "Theorem 1 (Title)", Proof ends with ∎);
// types and their colours: callout_types.js (Customization.json); numbers: callout_numbering.js.
// The text inside is written like a text block's (**bold**, $maths$, lists, [[links]] …).
// Editing: click the callout → the writing box under it (lines wrap); the callout above follows your
// typing. The strip (a row inside the block) has its number, the type ("Theorem ▾"), the title box and
// the block buttons. Ends with Esc, Ctrl+Enter (→ next block), ✓ or a click away. Backspace in an
// empty callout removes it. Made by the picker's Callout or "> " + Space at the start of a text line.

import { GetCalloutTypes, GetCalloutType } from './callout_types.js';
import { CalloutBoxHTML } from './callout_render.js';
import { GetCalloutNumberLabel } from './callout_numbering.js';
import { calloutIcon } from './callout_icons.js';
import { formatLine } from '../../Writing_Engine/inline_format.js';
import { createCodeEditor } from '../../Writing_Engine/code_editor.js';
import { refreshEditFocus } from '../Block_Frame/edit_focus.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';

export const CALLOUT_BLOCK_CSS = `
  .blk-callout { margin: 0.6em 0; display: flex; flex-direction: column; gap: 6px; }
  .blk-callout-view { cursor: auto; }
  .blk-callout.can-edit .blk-callout-view { cursor: text; }
  .blk-callout.can-edit:not(.is-editing) .blk-callout-view:hover .tix-callout { filter: brightness(1.06); }
  .blk-callout .tix-callout-body .blk-line { min-height: 1.6em; }
  .blk-callout-empty { font: italic 12px var(--font-ui); color: var(--text-dim); }
  .blk-callout .cde { display: none; }
  .blk-callout.is-editing .cde { display: flex; }
  .blk-callout.is-editing .cde-body { max-height: 45vh; }
  .blk-callout .cde-ta, .blk-callout .cde-hl, .blk-callout .cde-mirror { font-family: var(--font-note); font-size: 14.5px; }
  .blk-callout-tools { display: none; }
  .blk-item:focus-within .blk-callout-tools, .blk-item.is-active .blk-callout-tools { display: contents; }
  .blk-callout-type { display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 8px; border-radius: 7px; cursor: pointer;
    border: 1px solid var(--border); background: var(--surface); color: var(--co-ac, var(--text)); font: 700 11px var(--font-ui); white-space: nowrap; }
  .blk-callout-type:hover { border-color: var(--accent); }
  .blk-callout-title { flex: 1 1 140px; min-width: 100px; height: 24px; padding: 0 8px; border-radius: 7px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 600 12px var(--font-ui); outline: none; }
  .blk-callout-title:focus { border-color: var(--accent); }
`;

function calloutEnv(block) {
  return block.env || block.blockType || 'Theorem';
}

function calloutEscape(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// The text inside, drawn like a text block's lines
function calloutContentHtml(raw, editable) {
  if (!raw || !raw.trim()) return editable ? '<div class="blk-callout-empty">Empty — click to write</div>' : '';
  return String(raw).split('\n').map((line) => {
    const f = formatLine(line);
    return `<div class="blk-line is-fmt ${f.classes.join(' ')}"${f.level ? ` style="--lvl:${f.level}"` : ''}>${f.html || '<br>'}</div>`;
  }).join('');
}

export function renderCalloutBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-callout';
  el.contentEditable = 'false';
  const editable = Boolean(ctx && ctx.editable);
  const view = document.createElement('div');
  view.className = 'blk-callout-view';
  const drawView = () => {
    view.innerHTML = CalloutBoxHTML({ env: calloutEnv(block), title: (block.title || '').trim(), label: GetCalloutNumberLabel(block.id), contentHtml: calloutContentHtml(block.content || '', editable) });
  };
  drawView();
  el.appendChild(view);
  if (!editable) return el;

  el.classList.add('can-edit');
  let timer = null;
  const changed = () => {
    if ('blockType' in block) block.blockType = calloutEnv(block); // old notes keep both names in step
    clearTimeout(timer);
    timer = setTimeout(() => { drawView(); refreshEditFocus(); }, 100);
    ctx.changed(block);
  };
  const editor = createCodeEditor({
    value: String(block.content || ''), label: 'CALLOUT', wrap: true,
    highlight: t => calloutEscape(t),
    onInput: (text) => { block.content = text; changed(); refreshEditFocus(); },
    onKeyDown: (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finish(); ctx.goNextOrNew(block); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(); }
      else if (e.key === 'Backspace' && !ta.value && ta.selectionStart === 0 && !block.title) { e.preventDefault(); finish(); ctx.removeBlock(block); }
    },
  });
  const ta = editor.textarea;
  ta.dataset.focusTarget = '1';
  ta.placeholder = 'Statement, **markdown**, maths ($a^2 + b^2 = c^2$) …';
  ta.setAttribute('aria-label', 'Callout text');
  el.appendChild(editor.el);

  // the strip's tools: the type and the title
  const tools = document.createElement('span');
  tools.className = 'blk-callout-tools';
  const drawTools = () => {
    const t = GetCalloutType(calloutEnv(block));
    tools.innerHTML = `<button type="button" class="blk-callout-type" title="Callout type" style="--co-ac:${calloutEscape(document.documentElement.dataset.theme === 'light' ? t.light.accent : t.dark.accent)}">${calloutIcon(t.icon, 13)}${calloutEscape(t.name)} ▾</button>
      <input type="text" class="blk-callout-title" placeholder="Title (optional, e.g. Pythagorean Theorem)" spellcheck="false" autocomplete="off" value="${calloutEscape(block.title || '')}">`;
  };
  drawTools();
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('.blk-callout-type');
    if (!b) return;
    const r = b.getBoundingClientRect();
    const light = document.documentElement.dataset.theme === 'light';
    const types = GetCalloutTypes();
    const env = calloutEnv(block);
    if (!types.some(t => t.name === env)) types.push(GetCalloutType(env)); // an unknown stored type stays choosable
    openPopupMenu({
      title: 'Callout type', x: r.left, y: r.bottom + 6, keepFocus: true,
      items: types.map(t => ({ key: t.name, svg: calloutIcon(t.icon, 15), glyphStyle: `color:${light ? t.light.accent : t.dark.accent}`, label: t.name, hint: t.name === env ? 'now' : '' })),
      onPick: (name) => { block.env = name; changed(); drawTools(); drawView(); },
    });
  });
  tools.addEventListener('input', (e) => {
    if (!e.target.classList.contains('blk-callout-title')) return;
    block.title = e.target.value;
    changed();
  });
  tools.addEventListener('keydown', (e) => {
    if (!e.target.classList.contains('blk-callout-title')) return;
    if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); el.classList.add('is-editing'); ta.focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); finish(); e.target.blur(); }
  });
  el._barTools = tools;

  // start / end editing (like the table)
  const start = () => { el.classList.add('is-editing'); editor.refresh(); refreshEditFocus(); };
  const finish = () => { el.classList.remove('is-editing'); drawView(); refreshEditFocus(); };
  el._finishEditing = finish;
  ta.addEventListener('focus', start);
  const maybeFinish = () => setTimeout(() => {
    if (!document.hasFocus() || !el.isConnected) return;
    const item = el.closest('.blk-item');
    if (item && item.contains(document.activeElement)) return; // e.g. typing the title in the strip
    finish();
  }, 0);
  ta.addEventListener('blur', maybeFinish);
  tools.addEventListener('focusout', maybeFinish);
  view.addEventListener('mousedown', (e) => {
    if (e.target.closest('a')) return;
    e.preventDefault();
    el.classList.add('is-editing'); // show it first: a hidden box can't take the cursor
    ta.focus();
  });
  return el;
}
