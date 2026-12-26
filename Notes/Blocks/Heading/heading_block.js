// heading_block.js — a heading block, levels 1 to 6 (like Obsidian; owner's choice).
// Stored as { type: 'heading', level: 'h1' … 'h6', title }. Older notes only use h1–h3;
// numbers ("2", 2, "H2") are read too.
// Editing: you type just the title (no "#" marks inside a heading). Typing "# " in a text block still
// makes a new heading. Backspace in an empty heading turns it back into an empty text block.
// The level (H1–H6) and the numbering (on/off, style 1.2.3 / i.ii.iii / I.II.III / A.B.C / a.b.c) are
// picked on the block's tool strip (Block_Frame/block_bar.js), like the old app's heading header.
// The number ("1.2. ", Writing_Engine/numbering.js) is shown in front of the title, in both modes.
// When the cursor is elsewhere the title is shown formatted (**bold**, `code` … — step 6).
// Keys: Enter = split (the part after the cursor goes into a new text block below) ·
// Ctrl+Enter = go to the next block · Backspace at the very start / ↑ = block above · ↓ = block below ·
// Ctrl+B / I / U, Ctrl+Shift+H / X = formatting (format_keys.js).

import { maybeShowSuggest, handleSuggestKeydown } from '../../Writing_Engine/suggest.js';
import { splitPastedText } from '../../Writing_Engine/paste_split.js';
import { getSelectionOffsets, setCaret } from '../../Writing_Engine/caret.js';
import { formatInline, inlineSpanAt } from '../../Writing_Engine/inline_format.js';
import { maybeShowWikiAutocomplete, handleWikiAutocompleteKeydown } from '../../../Interconnected_Notes/link_autocomplete.js';
import { showToast } from '../../../src/Common/toast.js';
import { formatForKey, toggleFormat, FORMAT_TOOLS } from '../../Writing_Engine/format_keys.js';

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
  .blk-hwrap { display: flex; align-items: baseline; margin: 1.1em 0 0.45em; }
  .blk-hwrap:first-child { margin-top: 0.2em; }
  .blk-item > .blk-hwrap { margin: 0.25em 0; }
  .blk-hwrap > .blk-heading { flex: 1; min-width: 0; margin: 0; }
  .blk-hwrap > .blk-hnum { flex: none; margin: 0; padding-right: 0.3em; white-space: pre; user-select: none; }
  .blk-heading:focus .blk-hmark { display: inline; }
  /* space above a heading: most above H1, a little less for each level after it (owner, 2026-12-24) */
  .blk-hwrap.is-h1 { margin-top: 2.1em; } .blk-hwrap.is-h2 { margin-top: 1.7em; } .blk-hwrap.is-h3 { margin-top: 1.4em; }
  .blk-hwrap.is-h4 { margin-top: 1.15em; } .blk-hwrap.is-h5, .blk-hwrap.is-h6 { margin-top: 0.95em; }
  .blk-hwrap:first-child { margin-top: 0.2em; }
  .blk-item:has(> .blk-hwrap.is-h1) { margin-top: 0.9em; } .blk-item:has(> .blk-hwrap.is-h2) { margin-top: 0.65em; }
  .blk-item:has(> .blk-hwrap.is-h3) { margin-top: 0.45em; } .blk-item:has(> .blk-hwrap.is-h4) { margin-top: 0.3em; }
  .blk-item:has(> .blk-hwrap.is-h5), .blk-item:has(> .blk-hwrap.is-h6) { margin-top: 0.2em; }
  .blk-list > .blk-item:first-child:has(> .blk-hwrap), .blk-list > .blk-gap:first-child + .blk-item:has(> .blk-hwrap) { margin-top: 0; }
`;

// 'h1' … 'h6' from whatever is stored (anything unknown → h1)
export function headingLevel(level) {
  const n = parseInt(String(level == null ? '' : level).replace(/[^0-9]/g, ''), 10);
  return `h${Number.isFinite(n) ? Math.min(6, Math.max(1, n)) : 1}`;
}

// The heading's raw text (what the cursor positions count in): just its title
export function headingRaw(block) {
  return String(block.title || '');
}

// Is position `pos` of the title inside $maths$ or `code`? (no formatting there; says so)
function headingLiteralAt(title, pos) {
  const span = inlineSpanAt(title, pos);
  if (span && (span.kind === 'maths' || span.kind === 'code')) {
    showToast(span.kind === 'maths' ? 'Formatting does not go inside maths' : 'Formatting does not go inside code');
    return true;
  }
  return false;
}

// raw = while typing in it (plain title); otherwise the title is shown formatted
function headingDraw(el, block, raw) {
  const level = headingLevel(block.level);
  const marks = ''; // (no marks shown: the level button picks the level)
  el.className = `blk-heading ${level}`;
  el.setAttribute('aria-level', level.slice(1));
  el.innerHTML = '<span class="blk-hmark"></span><span class="blk-htitle"></span>';
  el.firstChild.textContent = marks;
  if (raw) el.lastChild.textContent = block.title || '';
  else el.lastChild.innerHTML = formatInline(block.title || '', marks.length);
}

// The raw position (marks included) of a screen point inside the formatted heading
function headingPointToRaw(el, x, y) {
  let node = null;
  let offset = 0;
  if (document.caretPositionFromPoint) {
    const p = document.caretPositionFromPoint(x, y);
    if (p) { node = p.offsetNode; offset = p.offset; }
  } else if (document.caretRangeFromPoint) {
    const r = document.caretRangeFromPoint(x, y);
    if (r) { node = r.startContainer; offset = r.startOffset; }
  }
  const span = node && node.nodeType === Node.TEXT_NODE && node.parentElement.closest('[data-r]');
  if (span && el.contains(span)) return Number(span.dataset.r) + offset;
  return null;
}

export function renderHeadingBlock(block, ctx) {
  const el = document.createElement('div');
  el.setAttribute('role', 'heading');
  headingDraw(el, block, false);
  if (!ctx || !ctx.editable) return headingWrap(el, block, ctx);

  el.contentEditable = 'true';
  el.spellcheck = true;
  const markLength = () => el.firstChild.textContent.length;
  let isRaw = false;
  el.addEventListener('focus', () => { if (!isRaw) { isRaw = true; headingDraw(el, block, true); } });
  el.addEventListener('blur', () => { isRaw = false; headingDraw(el, block, false); });
  // a click on the formatted title: open it raw with the cursor where you clicked
  el.addEventListener('mousedown', (e) => {
    if (isRaw || e.button !== 0) return;
    const pos = headingPointToRaw(el, e.clientX, e.clientY);
    e.preventDefault();
    el.focus();
    setCaret(el, pos === null ? el.textContent.length : pos);
  });

  // the toolbar's B I U S buttons call this (lists don't apply to a heading)
  el._format = (name) => {
    const fmt = FORMAT_TOOLS[name];
    if (!fmt) return;
    const sel = getSelectionOffsets(el) || { start: el.textContent.length, end: el.textContent.length };
    const mark = markLength();
    if (headingLiteralAt(block.title || '', sel.start - mark)) return;
    const t = toggleFormat(block.title || '', Math.max(0, sel.start - mark), Math.max(0, sel.end - mark), fmt);
    block.title = t.raw;
    headingDraw(el, block, true);
    setCaret(el, t.start + mark, t.end + mark);
    ctx.changed(block);
  };

  el.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (handleWikiAutocompleteKeydown(e, el)) return; // the [[ link suggestions are open: arrows / Enter / Esc are theirs
    const sel = getSelectionOffsets(el);
    const fmt = formatForKey(e);
    if (fmt && sel) {
      e.preventDefault();
      const mark = markLength();
      if (headingLiteralAt(block.title || '', sel.start - mark)) return;
      const t = toggleFormat(block.title || '', Math.max(0, sel.start - mark), Math.max(0, sel.end - mark), fmt);
      block.title = t.raw;
      headingDraw(el, block, true);
      setCaret(el, t.start + mark, t.end + mark);
      ctx.changed(block);
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      ctx.goNextOrNew(block);
    } else if (e.key === 'Enter' && !e.shiftKey && sel && sel.start === sel.end && inlineSpanAt(block.title || '', sel.start)) {
      e.preventDefault(); // inside **…**, $…$ …: jump out past the closing mark first
      setCaret(el, inlineSpanAt(block.title || '', sel.start).end);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const at = Math.max(0, (sel ? sel.start : el.textContent.length) - markLength());
      const end = Math.max(0, (sel ? sel.end : el.textContent.length) - markLength());
      const title = block.title || '';
      ctx.splitHeading(block, title.slice(0, at), title.slice(end));
    } else if (e.key === 'Backspace' && sel && sel.start === 0 && sel.end === 0) {
      e.preventDefault();
      if (!block.title) ctx.headingToText(block, '', 0); // an empty heading becomes an empty text block
      else ctx.goPrev(block);
    } else if (e.key === 'ArrowUp' && !e.shiftKey) {
      e.preventDefault();
      ctx.goPrev(block);
    } else if (e.key === 'ArrowDown' && !e.shiftKey) {
      e.preventDefault();
      ctx.goNext(block);
    }
  });

  el.addEventListener('input', () => setTimeout(() => { maybeShowWikiAutocomplete(el); maybeShowSuggest(el, { skip: ['wiki'] }); }, 0)); // "[[" → notes; \cite{ \fig{ ]( … (suggest.js)
  // the raw title for the suggestions (suggest.js)
  el._suggestRaw = {
    get: () => block.title || '',
    sel: () => { const s = getSelectionOffsets(el); return s ? { start: Math.max(0, s.start - markLength()), end: Math.max(0, s.end - markLength()) } : null; },
    apply: (raw, caret) => { block.title = raw; headingDraw(el, block, true); setCaret(el, caret + markLength()); ctx.changed(block); },
  };
  el.addEventListener('keydown', (e) => { if (handleSuggestKeydown(e, el)) e.stopImmediatePropagation(); }, true); // (before the heading's own Enter / arrows)
  el.addEventListener('input', () => {
    const sel = getSelectionOffsets(el);
    const raw = el.textContent.replace(/\u00a0/g, ' ').replace(/\n/g, ' ');
    block.title = raw;
    headingDraw(el, block, true);
    if (sel) setCaret(el, sel.start);
    ctx.changed(block);
  });

  el.addEventListener('paste', (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
    if (/\n\s*\S/.test(pasted.trim()) && ctx.pasteAfter) { // several lines (e.g. a Markdown note): blocks after the heading
      const pieces = splitPastedText(pasted);
      if (pieces.length > 1 || pieces[0].type !== 'text') { ctx.pasteAfter(block, pieces); return; }
    }
    const text = pasted.replace(/\s*\r?\n\s*/g, ' ');
    const sel = getSelectionOffsets(el) || { start: el.textContent.length, end: el.textContent.length };
    const raw = el.textContent;
    el.textContent = raw.slice(0, sel.start) + text + raw.slice(sel.end);
    setCaret(el, sel.start + text.length);
    el.dispatchEvent(new Event('input'));
  });

  el.dataset.focusTarget = '1';
  return headingWrap(el, block, ctx);
}

// The heading with its number in front ("1.2. "; not part of the title, not typed)
function headingWrap(el, block, ctx) {
  const wrap = document.createElement('div');
  wrap.className = `blk-hwrap is-${headingLevel(block.level)}`;
  wrap.contentEditable = 'false';
  const number = ctx && typeof ctx.headingNumber === 'function' ? ctx.headingNumber(block) : '';
  if (number) {
    const num = document.createElement('span');
    num.className = `blk-heading ${headingLevel(block.level)} blk-hnum`;
    num.textContent = number;
    if (el.isContentEditable || el.contentEditable === 'true') { // editing: a click on the number = into the title, at its start
      num.addEventListener('mousedown', (e) => { e.preventDefault(); el.focus(); setCaret(el, 0); });
    }
    wrap.appendChild(num);
  }
  wrap.appendChild(el);
  return wrap;
}
