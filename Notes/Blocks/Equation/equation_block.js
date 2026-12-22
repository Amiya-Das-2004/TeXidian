// equation_block.js — a displayed (centred) equation, drawn by the maths engine.
// Stored as { type: 'equation', tex } (very old notes: `content`). Other old fields (label numbers,
// alignment, border) are kept untouched. Numbering (owner, 2026-12-22): the strip has Eq No. · equation
// numbers style ▾ · line numbers style ▾ · Tag; "(2)" on the right, or (2a), (2b) … per line when a line of an
// aligned / gathered has \label{name} (\notag: no number). $\eq{tag}$ → "Eq. 2", $\eqref{tag}$ → "(2)".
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
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { equationRows, equationLabels, FIGURE_STYLES_LIST, EQUATION_LINE_STYLES_LIST } from '../../Writing_Engine/numbering.js';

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
  /* numbering tools in the strip (owner): [Eq No.] [1 ▾ equation numbers] [a ▾ line numbers] [Tag] */
  .blk-eq-tools { display: none; align-items: center; gap: 4px; }
  .blk-item:focus-within .blk-eq-tools, .blk-item.is-active .blk-eq-tools { display: contents; }
  .blk-eq-tools button { height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text-secondary); font: 600 11.5px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .blk-eq-tools button:hover, .blk-eq-tools button.is-on { border-color: var(--accent); color: var(--accent); }
  .blk-eq-tools button.is-on { background: var(--accent-soft); }
  .blk-eq-tools input { height: 24px; width: 130px; min-width: 80px; flex: 0 1 130px; box-sizing: border-box; padding: 0 8px; border-radius: 7px;
    border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 12px var(--font-code); outline: none; }
  .blk-eq-tools input:focus { border-color: var(--accent); }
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
// The TeX that is drawn: \label{} taken out; numbered (owner, 2026-12-22): "(2)" on the right, or each
// line its own "(2a)" when a line has a \label (KaTeX's \tag in align* / gather*).
function eqNumberedTex(block, ctx) {
  const raw = eqTex(block);
  const plain = raw.replace(/\\label\{[^}]*\}/g, '').trim();
  const base = ctx && ctx.equationNumber ? ctx.equationNumber(block).label : '';
  if (!base || !plain || /\\tag\b/.test(plain)) return plain;
  const info = equationLabels(block, base, ctx.equationStyles());
  const split = equationRows(raw);
  if (info.lines && split) {
    const rows = split.rows.map((r, i) => `${r.text.trim()} ${info.lines[i] ? `\\tag{${info.lines[i]}}` : '\\notag'}`);
    return `\\begin{${split.env}*}${rows.join(' \\\\ ')}\\end{${split.env}*}`;
  }
  // align / gather (not inside a formula) can't take an outside \tag: drawn as aligned / gathered
  const whole = plain.replace(/^\\begin\{(align|gather)\*?\}([\s\S]*)\\end\{\1\*?\}$/, (m, env, body) => `\\begin{${env}ed}${body}\\end{${env}ed}`);
  return `${whole} \\tag{${base}}`;
}

// The tags that lead here ($\eq{tag}): the block's own and its lines' \label{} names
function eqTagList(block) {
  const tags = [block.tag, ...(eqTex(block).match(/\\label\{[^}]*\}/g) || []).map(l => l.slice(7, -1))];
  return tags.map(t => String(t || '').trim().toLowerCase()).filter(Boolean).join(' ');
}

function eqDrawView(view, block, ctx) {
  view.setAttribute('data-eq-tags', eqTagList(block));
  const tex = eqNumberedTex(block, ctx);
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
  eqDrawView(view, block, ctx);
  el.appendChild(view);
  if (!ctx || !ctx.editable) return el;

  el.classList.add('can-edit');
  let timer = null;
  let pop = null; // the docked pop-out panel, if any
  const redraw = () => { clearTimeout(timer); timer = setTimeout(() => { eqDrawView(view, block, ctx); refreshEditFocus(); }, 120); };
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

  // Numbering tools in the strip (owner): Eq No. (on / off) · equation numbers style ▾ · line numbers style ▾ · Tag
  const tools = document.createElement('span');
  tools.className = 'blk-eq-tools';
  const styleName = (list, key) => (list.find(([k]) => k === key) || list[0])[1].split(',')[0];
  const drawTools = () => {
    const st = ctx.equationStyles ? ctx.equationStyles() : { level1: 'numeric', level2: 'alphabetic_small' };
    const on = Boolean(ctx.equationNumber && ctx.equationNumber(block).label);
    tools.innerHTML = `<button type="button" data-eqn="toggle" class="${on ? 'is-on' : ''}" title="Number this equation: (1), (2) …">Eq No.</button>
      <button type="button" data-eqn="level1" title="How equations are numbered in this note">${styleName(FIGURE_STYLES_LIST, st.level1)} ▾</button>
      <button type="button" data-eqn="level2" title="How lines are numbered (a line gets a number when one line has \\label{name} at its end)">${styleName(EQUATION_LINE_STYLES_LIST, st.level2)} ▾</button>
      <input type="text" placeholder="Tag (no spacing)" spellcheck="false" autocomplete="off" title="Write $\\eq{tag}$ in the note to link to this equation">`;
    tools.querySelector('input').value = block.tag || '';
  };
  drawTools();
  tools.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('[data-eqn]');
    if (!b) return;
    if (b.dataset.eqn === 'toggle') {
      block.allowNumbering = !(ctx.equationNumber && ctx.equationNumber(block).label);
      ctx.changed(block);
      ctx.redrawAll(block); // every equation's number may change
      return;
    }
    const level = b.dataset.eqn;
    const list = level === 'level1' ? FIGURE_STYLES_LIST : EQUATION_LINE_STYLES_LIST;
    const now = ctx.equationStyles()[level];
    const r = b.getBoundingClientRect();
    openPopupMenu({
      title: level === 'level1' ? 'Equation numbers (this note)' : 'Line numbers (this note)', x: r.left, y: r.bottom + 6, keepFocus: true,
      items: list.map(([k, label]) => ({ key: k, glyph: '#', label, hint: k === now ? 'now' : '' })),
      onPick: key => ctx.setEquationStyle(block, level, key),
    });
  });
  tools.addEventListener('input', (e) => {
    if (!e.target.matches('input')) return;
    const clean = e.target.value.replace(/\s+/g, '');
    if (clean !== e.target.value) e.target.value = clean;
    block.tag = clean;
    view.setAttribute('data-eq-tags', eqTagList(block));
    ctx.changed(block);
  });
  tools.addEventListener('change', (e) => { if (e.target.matches('input')) ctx.redrawAll(block); }); // $\eq{tag}$ everywhere
  tools.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ta.focus(); } });
  el._barTools = tools;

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
    if (ctx.refreshEquationTags) ctx.refreshEquationTags(); // a \label{} written: $\eq{name}$ finds it
    eqDrawView(view, block, ctx);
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
