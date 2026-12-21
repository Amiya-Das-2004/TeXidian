// equation_block.js — a displayed (centred) equation, drawn by the maths engine.
// Stored as { type: 'equation', tex } (very old notes: `content`). Other old fields (label numbers,
// alignment, border) are kept untouched; numbering comes in a later step (\label{} is hidden for now).
// Editing: click the equation (or arrive with ↑ ↓ / Ctrl+Enter / "$$" in text) → the raw TeX opens
// below it, and the equation on top follows as you type (owner: equation on top, code below). Leave it and only the equation shows.
// Keys in the TeX: Enter = new line · Ctrl+Enter = next block (or a new text block) ·
// Esc = done · ↑ on the first row / ↓ on the last row = block above / below ·
// Backspace in an empty equation = remove it.

import { renderMath } from '../../Writing_Engine/Math/math_engine.js';
import { readLines, getSelectionOffsets, setCaret, caretOnEdgeRow } from '../../Writing_Engine/caret.js';

export const EQUATION_CSS = `
  .blk-eq { margin: 0.5em 0; border-radius: 8px; }
  .blk-eq-view { text-align: center; overflow-x: auto; overflow-y: hidden; padding: 2px 4px; min-height: 1.8em; }
  .blk-eq-view.is-empty { font-family: var(--font-ui); font-size: 12.5px; color: var(--text-dim); padding: 8px; }
  .blk-eq.can-edit .blk-eq-view { cursor: text; }
  .blk-eq.can-edit:hover .blk-eq-view { background: var(--accent-soft); border-radius: 8px; }
  .blk-eq-src {
    display: none; margin-top: 6px; padding: 8px 10px; border-radius: 8px; outline: none;
    font-family: var(--font-code); font-size: 13.5px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere;
    background: var(--bg-secondary); border: 1px solid var(--border); color: var(--text);
  }
  .blk-eq.is-editing .blk-eq-src { display: block; }
  .blk-eq.is-editing .blk-eq-src:focus { border-color: var(--accent); }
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
  if (!ctx || !ctx.editable) { el.appendChild(view); return el; }

  el.classList.add('can-edit');
  const src = document.createElement('div');
  src.className = 'blk-eq-src';
  src.dataset.focusTarget = '1';
  src.spellcheck = false;
  src.setAttribute('aria-label', 'Equation (TeX)');
  try { src.contentEditable = 'plaintext-only'; } catch (_) { src.contentEditable = 'true'; }
  if (src.contentEditable !== 'plaintext-only') src.contentEditable = 'true';
  src.textContent = eqTex(block);
  el.append(view, src);

  const read = () => readLines(src).join('\n').replace(/\u00a0/g, ' ');  // the TeX as typed
  let timer = null;
  const redraw = () => { clearTimeout(timer); timer = setTimeout(() => eqDrawView(view, block), 120); };

  src.addEventListener('focus', () => el.classList.add('is-editing'));
  src.addEventListener('blur', () => { el.classList.remove('is-editing'); eqDrawView(view, block); });
  view.addEventListener('mousedown', (e) => {
    if (e.target.closest('a')) return;
    e.preventDefault();
    el.classList.add('is-editing'); // show it first: a hidden box can't take the cursor
    src.focus();
    setCaret(src, src.textContent.length);
  });

  src.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const sel = getSelectionOffsets(src);
    const text = read();
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      ctx.goNextOrNew(block);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const at = sel || { start: text.length, end: text.length };
      src.textContent = text.slice(0, at.start) + '\n' + text.slice(at.end) + (at.end === text.length ? '\n' : '');
      setCaret(src, at.start + 1);
      src.dispatchEvent(new Event('input'));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      src.blur();
    } else if (e.key === 'Backspace' && !text && sel && sel.end === 0) {
      e.preventDefault();
      ctx.removeBlock(block);
    } else if (e.key === 'ArrowUp' && !e.shiftKey && caretOnEdgeRow(src, 'top')) {
      e.preventDefault();
      ctx.goPrev(block);
    } else if (e.key === 'ArrowDown' && !e.shiftKey && caretOnEdgeRow(src, 'bottom')) {
      e.preventDefault();
      ctx.goNext(block);
    }
  });

  src.addEventListener('input', () => {
    block.tex = read().replace(/\n$/, '');
    if ('content' in block && block.type === 'equation') delete block.content; // the old name; tex is used now
    redraw();
    ctx.changed(block);
  });

  src.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = ((e.clipboardData && e.clipboardData.getData('text/plain')) || '').replace(/\r\n?/g, '\n');
    const all = read();
    const at = getSelectionOffsets(src) || { start: all.length, end: all.length };
    src.textContent = all.slice(0, at.start) + text + all.slice(at.end);
    setCaret(src, at.start + text.length);
    src.dispatchEvent(new Event('input'));
  });

  return el;
}
