// math_preview.js — the inline maths preview strip (owner's design, step 8e).
// While the cursor is inside $…$ in a text or heading block (editing mode), a small strip floats
// just ABOVE that block and shows the drawn maths as you type. It goes away when the cursor
// leaves the maths (Enter jumps out of $…$, a click elsewhere, Esc …).
// - Not enough room above the block (e.g. it starts under the header)? Then it sits above the
//   cursor's line, or else just below that line.
// - A mistake while typing: the last good drawing stays, faded, with the amber
//   "⚠ LaTeX incomplete" badge (KaTeX's message on hover), like the equation block.
// - Empty maths ("$|$") shows a grey hint.
// Started once by the block editor; it watches the cursor itself, so the blocks need no changes.

import { readLines, getSelectionOffsets } from '../caret.js';
import { inlineSpanAt } from '../inline_format.js';
import { renderMathKeep, rememberGoodMath } from './math_engine.js';

const PREVIEW_CSS = `
  .math-preview { position: fixed; z-index: 60; display: none; padding: 6px 12px; border-radius: 10px;
    background: var(--card); border: 1px solid var(--accent); box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
    color: var(--text); overflow-x: auto; overflow-y: hidden; white-space: nowrap; pointer-events: none;
    max-height: 40vh; }
  .math-preview.is-on { display: block; }
  .math-preview .katex { font-size: 1.12em; }
  .math-preview-hint { font: 12.5px var(--font-ui); color: var(--text-dim); }
  .math-preview-warn { display: block; margin-top: 4px; font: 600 10.5px var(--font-code); color: #f59e0b;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  [data-theme="light"] .math-preview-warn { color: #b45309; }
`;

const PREVIEW_GAP = 6;        // px between the strip and the cursor's line
const PREVIEW_BLOCK_GAP = 16; // px above the block (clears the block's small button bar)

let previewStrip = null;
let previewLastGood = '';  // the last TeX that drew without a mistake (kept while you stay in the same maths)
let previewLastKey = '';   // which maths the strip is showing (block + where the maths starts)
let previewLastTex = null;

function previewEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// The text or heading block the cursor is in now (only while editing), or null
function previewBlockEl() {
  const el = document.activeElement;
  if (!el || el.isContentEditable !== true) return null;
  return el.matches('.blk-text, .blk-heading') ? el : null;
}

// Is the cursor inside $…$? → { el, line, tex, key } or null
function previewFind() {
  const el = previewBlockEl();
  if (!el) return null;
  const sel = getSelectionOffsets(el);
  if (!sel || sel.start !== sel.end) return null;
  const raw = readLines(el).join('\n').replace(/\u00a0/g, ' ');
  const lineStart = raw.lastIndexOf('\n', sel.start - 1) + 1;
  const lineEnd = raw.indexOf('\n', sel.start);
  const lineText = raw.slice(lineStart, lineEnd < 0 ? raw.length : lineEnd);
  const span = inlineSpanAt(lineText, sel.start - lineStart);
  if (!span || span.kind !== 'maths') return null;
  const lineIndex = raw.slice(0, lineStart).split('\n').length - 1;
  const line = el.classList.contains('blk-text') ? (el.children[lineIndex] || el) : el;
  return { el, line, tex: lineText.slice(span.innerStart, span.innerEnd), key: `${el.dataset.blockId || ''}:${lineIndex}:${span.innerStart}` };
}

function previewHide() {
  if (previewStrip) previewStrip.classList.remove('is-on');
  previewLastGood = '';
  previewLastKey = '';
  previewLastTex = null;
}

// Draw the maths into the strip (mistake → last good drawing, faded, + amber badge)
function previewDraw(tex) {
  if (!tex.trim()) { previewStrip.innerHTML = '<span class="math-preview-hint">Type maths…</span>'; return; }
  const { html, error } = renderMathKeep(tex, { display: false, lastGoodTex: previewLastGood });
  if (!error) { previewLastGood = tex; previewStrip.innerHTML = html; return; }
  rememberGoodMath(tex, previewLastGood); // the drawn line in the text keeps this good maths too
  const badge = `<span class="math-preview-warn" title="${previewEscape(error)}">⚠ LaTeX incomplete: ${previewEscape(error)}</span>`;
  previewStrip.innerHTML = `${html}${badge}`;
}

// The lowest point the header (if shown) covers: the strip must stay below it
function previewTopLimit() {
  const header = document.querySelector('.app-header');
  if (!header) return 4;
  const r = header.getBoundingClientRect();
  return Math.max(4, r.bottom > 0 ? r.bottom + 4 : 4);
}

function previewPlace(found) {
  const box = (found.el.closest('.blk-item') || found.el).getBoundingClientRect();
  const lineRect = found.line.getBoundingClientRect();
  const width = Math.min(box.width, window.innerWidth - 16);
  previewStrip.style.maxWidth = `${Math.max(120, width)}px`;
  previewStrip.style.left = `${Math.max(8, Math.min(box.left, window.innerWidth - 8 - previewStrip.offsetWidth))}px`;
  const h = previewStrip.offsetHeight;
  const minTop = previewTopLimit();
  let top = box.top - h - PREVIEW_BLOCK_GAP;                       // above the block (owner's choice)
  if (top < minTop) top = lineRect.top - h - PREVIEW_GAP;     // no room: above the cursor's line
  if (top < minTop) top = lineRect.bottom + PREVIEW_GAP;      // still none: below that line
  previewStrip.style.top = `${top}px`;
}

function previewUpdate() {
  const found = previewFind();
  if (!found) { previewHide(); return; }
  if (found.key !== previewLastKey) { previewLastKey = found.key; previewLastGood = ''; previewLastTex = null; }
  if (found.tex !== previewLastTex) { previewLastTex = found.tex; previewDraw(found.tex); }
  previewStrip.classList.add('is-on');
  previewPlace(found);
}

let previewQueued = false;
function previewQueue() {
  if (previewQueued) return;
  previewQueued = true;
  requestAnimationFrame(() => { previewQueued = false; previewUpdate(); });
}

// Start watching the cursor (safe to call more than once)
export function startMathPreview() {
  if (previewStrip) return;
  const style = document.createElement('style');
  style.id = 'math-preview-style';
  style.textContent = PREVIEW_CSS;
  document.head.appendChild(style);
  previewStrip = document.createElement('div');
  previewStrip.className = 'math-preview';
  previewStrip.setAttribute('aria-hidden', 'true');
  document.body.appendChild(previewStrip);
  document.addEventListener('selectionchange', previewQueue);
  document.addEventListener('input', previewQueue, true);
  document.addEventListener('focusout', previewQueue);
  document.addEventListener('scroll', previewQueue, true);
  window.addEventListener('resize', previewQueue);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', previewQueue);
}
