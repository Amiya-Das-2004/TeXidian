// heading_block.js — a heading block, levels 1 to 6 (like Obsidian; owner's choice).
// Stored as { type: 'heading', level: 'h1' … 'h6', title }. Older notes only use h1–h3;
// numbers ("2", 2, "H2") are read too.
// Editing (step 5), like Obsidian: while the cursor is in the heading its marks show in grey
// ("## Title"). Add or remove "#" to change the level (1–6); remove them all (or the space after
// them) and it turns back into text.
// Keys: Enter = split (the part after the cursor goes into a new text block below) ·
// Ctrl+Enter = go to the next block · Backspace at the very start / ↑ = block above · ↓ = block below.

import { getSelectionOffsets, setCaret } from '../../Writing_Engine/caret.js';

export const HEADING_CSS = `
  .blk-heading { margin: 1.1em 0 0.45em; font-family: var(--font-ui); font-weight: 800; line-height: 1.25;
    letter-spacing: -0.01em; color: var(--text); overflow-wrap: anywhere; white-space: pre-wrap; outline: none; }
  .blk-heading.h1 { font-size: 1.75em; }
  .blk-heading.h2 { font-size: 1.45em; }
  .blk-heading.h3 { font-size: 1.22em; }
  .blk-heading.h4 { font-size: 1.08em; }
  .blk-heading.h5 { font-size: 0.98em; }
  .blk-heading.h6 { font-size: 0.9em; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-secondary); }
  .blk-heading:first-child { margin-top: 0.2em; }
  .blk-heading:empty::before, .blk-heading .blk-htitle:empty::after { content: '\\200b'; } /* keeps its height when empty */
  .blk-hmark { display: none; color: var(--text-dim); font-weight: 600; }
  .blk-heading:focus .blk-hmark { display: inline; }
`;

// 'h1' … 'h6' from whatever is stored (anything unknown → h1)
export function headingLevel(level) {
  const n = parseInt(String(level == null ? '' : level).replace(/[^0-9]/g, ''), 10);
  return `h${Number.isFinite(n) ? Math.min(6, Math.max(1, n)) : 1}`;
}

// The heading as raw text: "## Title"
export function headingRaw(block) {
  return `${'#'.repeat(Number(headingLevel(block.level).slice(1)))} ${block.title || ''}`;
}

function headingDraw(el, block) {
  const level = headingLevel(block.level);
  el.className = `blk-heading ${level}`;
  el.setAttribute('aria-level', level.slice(1));
  el.innerHTML = '<span class="blk-hmark"></span><span class="blk-htitle"></span>';
  el.firstChild.textContent = `${'#'.repeat(Number(level.slice(1)))} `;
  el.lastChild.textContent = block.title || '';
}

export function renderHeadingBlock(block, ctx) {
  const el = document.createElement('div');
  el.setAttribute('role', 'heading');
  headingDraw(el, block);
  if (!ctx || !ctx.editable) return el;

  el.contentEditable = 'true';
  el.spellcheck = true;
  const markLength = () => el.firstChild.textContent.length;

  el.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const sel = getSelectionOffsets(el);
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      ctx.goNextOrNew(block);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const at = Math.max(0, (sel ? sel.start : el.textContent.length) - markLength());
      const end = Math.max(0, (sel ? sel.end : el.textContent.length) - markLength());
      const title = block.title || '';
      ctx.splitHeading(block, title.slice(0, at), title.slice(end));
    } else if (e.key === 'Backspace' && sel && sel.start === 0 && sel.end === 0) {
      e.preventDefault();
      ctx.goPrev(block);
    } else if (e.key === 'ArrowUp' && !e.shiftKey) {
      e.preventDefault();
      ctx.goPrev(block);
    } else if (e.key === 'ArrowDown' && !e.shiftKey) {
      e.preventDefault();
      ctx.goNext(block);
    }
  });

  el.addEventListener('input', () => {
    const sel = getSelectionOffsets(el);
    const raw = el.textContent.replace(/\u00a0/g, ' ').replace(/\n/g, ' ');
    const m = /^(#{1,6}) ([\s\S]*)$/.exec(raw);
    if (!m) { ctx.headingToText(block, raw, sel ? sel.start : raw.length); return; }
    block.level = `h${m[1].length}`;
    block.title = m[2];
    headingDraw(el, block);
    if (sel) setCaret(el, sel.start);
    ctx.changed(block);
  });

  el.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = ((e.clipboardData && e.clipboardData.getData('text/plain')) || '').replace(/\s*\r?\n\s*/g, ' ');
    const sel = getSelectionOffsets(el) || { start: el.textContent.length, end: el.textContent.length };
    const raw = el.textContent;
    el.textContent = raw.slice(0, sel.start) + text + raw.slice(sel.end);
    setCaret(el, sel.start + text.length);
    el.dispatchEvent(new Event('input'));
  });

  return el;
}
