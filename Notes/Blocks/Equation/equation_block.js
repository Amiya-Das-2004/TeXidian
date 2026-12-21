// equation_block.js — a displayed (centred) equation, drawn by the maths engine.
// Stored as { type: 'equation', tex } (very old notes: `content`). Other old fields (label numbers,
// alignment, border) are kept untouched; numbering comes in a later step (\label{} is hidden for now).
// Editing (owner's design, step 8c), like the old app's but pinned:
//   click the equation (or arrive with Ctrl+Enter / "$$" / the picker) → the block is FIXED just under
//   the header and the note stops scrolling (Block_Frame/pinned_editor.js). Inside: the equation on top,
//   the TeX below (Writing_Engine/code_editor.js: line numbers, LaTeX colours, grows until the space is
//   full, then scrolls). "Pop out" writes in a separate window (Block_Frame/pop_out.js), "Reattach" brings
//   it back. Editing ends ONLY with Ctrl+Enter (then the next block), Esc, or the ✓ button.
//   Backspace in an empty equation removes it.

import { renderMath } from '../../Writing_Engine/Math/math_engine.js';
import { createCodeEditor } from '../../Writing_Engine/code_editor.js';
import { highlightLatex, LATEX_HIGHLIGHT_CSS } from '../../Writing_Engine/Highlight/latex.js';
import { pinBlockItem, unpinBlockItem, pinnedItem, refreshPinnedPlace } from '../Block_Frame/pinned_editor.js';
import { openPopOut } from '../Block_Frame/pop_out.js';
import { showToast } from '../../../src/Common/toast.js';

export const EQUATION_CSS = `
  .blk-eq { margin: 0.5em 0; border-radius: 8px; display: flex; flex-direction: column; min-height: 0; }
  .blk-eq-view { text-align: center; overflow-x: auto; overflow-y: hidden; padding: 2px 4px; min-height: 1.8em; flex-shrink: 0; }
  .blk-eq-view.is-empty { font-family: var(--font-ui); font-size: 12.5px; color: var(--text-dim); padding: 8px; }
  .blk-eq.can-edit .blk-eq-view { cursor: text; }
  .blk-eq.can-edit:not(.is-editing):hover .blk-eq-view { background: var(--accent-soft); border-radius: 8px; }
  .blk-eq.is-editing .blk-eq-view { max-height: 40vh; overflow-y: auto; padding: 6px 4px 8px; }
  .blk-eq .cde { display: none; margin-top: 6px; }
  .blk-eq.is-editing .cde { display: flex; flex: 0 1 auto; }
  .blk-eq.is-editing .cde:focus-within { border-color: var(--accent); }
${LATEX_HIGHLIGHT_CSS}
`;

function eqTex(block) {
  return String(block.tex != null ? block.tex : (block.content || ''));
}

function eqDrawView(view, block) {
  const tex = eqTex(block).replace(/\\label\{[^}]*\}/g, '').trim();
  view.classList.toggle('is-empty', !tex);
  view.innerHTML = tex ? renderMath(tex, { display: true }) : 'Empty equation';
}

export function renderEquationBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-eq';
  el.contentEditable = 'false';
  const view = document.createElement('div');
  view.className = 'blk-eq-view';
  eqDrawView(view, block);
  el.appendChild(view);
  if (!ctx || !ctx.editable) return el;

  el.classList.add('can-edit');
  let timer = null;
  let pop = null; // the popped-out window, if any
  const redraw = () => { clearTimeout(timer); timer = setTimeout(() => { eqDrawView(view, block); refreshPinnedPlace(); }, 120); };
  const store = (text) => {
    block.tex = text;
    if ('content' in block) delete block.content; // the old name; tex is used now
    redraw();
    ctx.changed(block);
  };

  const editor = createCodeEditor({
    value: eqTex(block), label: 'LATEX', highlight: highlightLatex,
    onInput: (text) => { store(text); refreshPinnedPlace(); },
    onKeyDown: (e) => {
      const ta = editor.textarea;
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        finish();
        ctx.goNextOrNew(block);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        finish();
      } else if (e.key === 'Backspace' && !ta.value && ta.selectionStart === 0) {
        e.preventDefault();
        finish();
        ctx.removeBlock(block);
      }
    },
  });
  const ta = editor.textarea;
  ta.dataset.focusTarget = '1';
  ta.setAttribute('aria-label', 'Equation (TeX)');
  el.appendChild(editor.el);

  // Pop out / Reattach
  const popBtn = document.createElement('button');
  popBtn.type = 'button';
  popBtn.textContent = 'Pop out';
  popBtn.title = 'Write in a separate window (typing still goes into this equation)';
  popBtn.addEventListener('mousedown', e => e.preventDefault());
  popBtn.addEventListener('click', () => {
    if (pop) { pop.close(); return; }
    pop = openPopOut({
      title: 'Equation — TeXidian', text: ta.value,
      onInput: (text) => { editor.setValue(text); store(text); },
      onClose: () => { pop = null; ta.readOnly = false; popBtn.textContent = 'Pop out'; if (el.isConnected) ta.focus(); },
    });
    if (!pop) { showToast('The browser blocked the new window — allow pop-ups for this page', 'error', 4000); return; }
    ta.readOnly = true;
    popBtn.textContent = 'Reattach';
  });
  editor.tools.appendChild(popBtn);

  // Start / end editing
  const start = () => {
    el.classList.add('is-editing');
    const item = el.closest('.blk-item');
    if (item && pinnedItem() !== item) pinBlockItem(item, { onCoverClick: () => ta.focus() });
    editor.refresh();
    refreshPinnedPlace();
  };
  const finish = () => {
    if (pop) pop.close();
    el.classList.remove('is-editing');
    if (pinnedItem() === el.closest('.blk-item')) unpinBlockItem();
    eqDrawView(view, block);
  };
  el._finishEditing = finish;

  ta.addEventListener('focus', start);
  ta.addEventListener('blur', () => setTimeout(() => {
    // editing ends only with Ctrl+Enter, Esc or ✓ — but not when the whole window lost focus
    // (another app, or the popped-out window)
    if (!document.hasFocus() || pop) return;
    if (document.activeElement === ta || !el.isConnected) return;
    finish();
  }, 0));
  view.addEventListener('mousedown', (e) => {
    if (e.target.closest('a')) return;
    e.preventDefault();
    el.classList.add('is-editing'); // show it first: a hidden box can't take the cursor
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  });

  return el;
}
