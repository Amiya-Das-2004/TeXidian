// equation_block.js — a displayed (centred) equation, drawn by the maths engine.
// Stored as { type: 'equation', tex } (very old notes: `content`). Other old fields (label numbers,
// alignment, border) are kept untouched; numbering comes in a later step (\label{} is hidden for now).
// Editing (owner's design, 2026-12-22): in its own place in the note (no more pinning under the header),
//   with the block's tool strip above it and the note kept from scrolling it off screen
//   (Block_Frame/edit_focus.js). Click the equation (or arrive with Ctrl+Enter / "$$" / the picker):
//   the equation on top, the TeX below (Writing_Engine/code_editor.js: line numbers, LaTeX colours, grows
//   to half the screen, then scrolls). "Pop out" moves the TeX into a panel (Block_Frame/dock_panel.js) that
//   floats or is attached on the left / right / bottom (the note makes room) — the block then shows only
//   the equation; "Reattach" brings it back.
//   Editing ends with Ctrl+Enter (then the next block), Esc, ✓, or a click elsewhere.
//   Backspace in an empty equation removes it.

import { renderMathKeep, rememberGoodMath } from '../../Writing_Engine/Math/math_engine.js';
import { createCodeEditor } from '../../Writing_Engine/code_editor.js';
import { highlightLatex, LATEX_HIGHLIGHT_CSS } from '../../Writing_Engine/Highlight/latex.js';
import { refreshEditFocus } from '../Block_Frame/edit_focus.js';
import { attachLatexMenu } from '../../Writing_Engine/latex_menu.js';
import { openDockPanel } from '../Block_Frame/dock_panel.js';

export const EQUATION_CSS = `
  .blk-eq { margin: 0.5em 0; border-radius: 8px; display: flex; flex-direction: column; min-height: 0; }
  .blk-eq-view { text-align: center; overflow-x: auto; overflow-y: hidden; padding: 2px 4px; min-height: 1.8em; flex-shrink: 0; }
  .blk-eq-view.is-empty { font-family: var(--font-ui); font-size: 12.5px; color: var(--text-dim); padding: 8px; }
  .blk-eq.can-edit .blk-eq-view { cursor: text; }
  .blk-eq.can-edit:not(.is-editing):hover .blk-eq-view { background: var(--accent-soft); border-radius: 8px; }
  .blk-eq.is-editing .blk-eq-view { max-height: 40vh; overflow-y: auto; padding: 6px 4px 8px; }
  /* a mistake: the last good equation stays, faded, with an amber badge under it (math_engine.js renderMathKeep) */
  .blk-eq-view { position: relative; }
  .blk-eq-warn { display: table; margin: 4px auto 0; padding: 1px 6px; /* its own line under the equation */
    border-radius: 5px; font: 600 10.5px var(--font-code); color: #f59e0b; background: rgba(245, 158, 11, 0.14);
    border: 1px solid rgba(245, 158, 11, 0.35); max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: help; }
  [data-theme="light"] .blk-eq-warn { color: #b45309; }
  .blk-eq .cde { display: none; margin-top: 6px; }
  .blk-eq.is-editing .cde { display: flex; flex: 0 1 auto; }
  .blk-eq.is-editing .cde:focus-within { border-color: var(--accent); }
  .blk-eq.is-editing .cde-body { max-height: 50vh; } /* longer TeX scrolls inside */
${LATEX_HIGHLIGHT_CSS}
`;

function eqTex(block) {
  return String(block.tex != null ? block.tex : (block.content || ''));
}

// Draw the equation. A mistake: the last good drawing stays (faded) with a warning badge whose
// tooltip is KaTeX's message — also after editing ends (math_engine.js remembers it). A many-row
// equation with no good drawing known is drawn row by row: only the broken row is marked (amber).
function eqDrawView(view, block) {
  const tex = eqTex(block).replace(/\\label\{[^}]*\}/g, '').trim();
  view.classList.toggle('is-empty', !tex);
  if (!tex) { view.innerHTML = 'Empty equation'; return; }
  const { html, error } = renderMathKeep(tex, { display: true, lastGoodTex: view._lastGoodTex || '' });
  if (!error) { view._lastGoodTex = tex; view.innerHTML = html; return; }
  if (view._lastGoodTex) rememberGoodMath(tex, view._lastGoodTex);
  const badge = `<span class="blk-eq-warn" title="${error.replace(/"/g, '&quot;')}">⚠ LaTeX incomplete: ${error.replace(/</g, '&lt;')}</span>`;
  view.innerHTML = `${html}${badge}`;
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
  let pop = null; // the docked pop-out panel, if any
  const redraw = () => { clearTimeout(timer); timer = setTimeout(() => { eqDrawView(view, block); refreshEditFocus(); }, 120); };
  const store = (text) => {
    block.tex = text;
    if ('content' in block) delete block.content; // the old name; tex is used now
    redraw();
    ctx.changed(block);
  };

  const editor = createCodeEditor({
    value: eqTex(block), label: 'LATEX', highlight: highlightLatex, wrap: true, // long TeX lines wrap (owner)
    onInput: (text) => { store(text); refreshEditFocus(); },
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
  attachLatexMenu(ta, { kind: 'equation' }); // right-click: Format code, wrap the selection
  ta.setAttribute('aria-label', 'Equation (TeX)');
  el.appendChild(editor.el);

  // Pop out / Reattach
  const popBtn = document.createElement('button');
  popBtn.type = 'button';
  popBtn.textContent = 'Pop out';
  popBtn.title = 'Write in a panel: floating, or attached on the left / right / bottom (the block shows only the equation)';
  popBtn.addEventListener('mousedown', e => e.preventDefault());
  popBtn.addEventListener('click', () => {
    if (pop) { pop.close(); return; }
    pop = openDockPanel({
      title: 'Equation (TeX)', content: editor.el, kind: 'equation', defaultSide: 'bottom',
      buttons: [{ label: 'Reattach', title: 'Put the TeX back into the block', onClick: done => done() }],
      onClose: () => {
        pop = null;
        popBtn.style.display = '';
        el.appendChild(editor.el); // back into the block, under the equation
        editor.refresh();
        if (el.isConnected && el.classList.contains('is-editing')) ta.focus();
      },
    });
    popBtn.style.display = 'none'; // the panel has its own "Reattach"
    editor.refresh();
    ta.focus();
  });
  editor.tools.appendChild(popBtn);

  // Start / end editing
  const start = () => {
    el.classList.add('is-editing');
    editor.refresh();
    refreshEditFocus();
  };
  const finish = () => {
    el.classList.remove('is-editing'); // first, so the returning writing area doesn't take the cursor back
    if (pop) pop.close();
    refreshEditFocus();
    eqDrawView(view, block);
  };
  el._finishEditing = finish;

  ta.addEventListener('focus', start);
  ta.addEventListener('blur', () => setTimeout(() => {
    // editing ends only with Ctrl+Enter, Esc or ✓ — not when the whole window lost focus (another app)
    if (!document.hasFocus()) return;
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
