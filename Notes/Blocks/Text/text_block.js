// text_block.js — a text block: the note's normal writing (step 5: you can type in it).
// Stored as { type: 'text', content } — the raw text, lines joined with "\n".
// On the page: one <div class="blk-line"> per line, so later (step 6) only the line you are on
// shows raw markdown and the others show formatted, like Obsidian.
// Keys handled here (the rest goes to the block editor through `ctx`):
//   Enter / Shift+Enter = new line · Ctrl+Enter = new text block below
//   Backspace at the very start = join with the block above · Delete at the very end = join the block below
//   ↑ on the first row / ↓ on the last row = go to the block above / below
//   "#" … "######" + Space at the start of a line = that line becomes a heading
// Paste puts in plain text only. For now the text is shown as typed (formatting comes in step 6).

import { readLines, getSelectionOffsets, setCaret, caretOnEdgeRow } from '../../Writing_Engine/caret.js';

export const TEXT_CSS = `
  .blk-text { margin: 0.35em 0; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--text); outline: none; border-radius: 4px; }
  .blk-line { position: relative; min-height: 1.7em; }
  /* the grey hint in an empty note (owner's design) */
  .blk-text.show-hint > .blk-line:first-child::before {
    content: 'Type here'; position: absolute; left: 0; top: 0; color: var(--text-dim); pointer-events: none;
  }
`;

// Draw the raw text as one .blk-line per line (an empty line holds a <br> so it keeps its height)
function textDrawLines(el, raw) {
  el.innerHTML = '';
  String(raw).split('\n').forEach((line) => {
    const div = document.createElement('div');
    div.className = 'blk-line';
    if (line) div.textContent = line; else div.appendChild(document.createElement('br'));
    el.appendChild(div);
  });
}

// Is the block still made only of our .blk-line rows (each: text, or one <br>)?
function textIsTidy(el) {
  return [...el.childNodes].every(n => n.nodeName === 'DIV' && n.classList.contains('blk-line')
    && [...n.childNodes].every(c => c.nodeType === Node.TEXT_NODE || (c.nodeName === 'BR' && n.childNodes.length === 1)));
}

// The raw text as it is on the page now
function textRead(el) {
  return readLines(el).join('\n').replace(/\u00a0/g, ' ');
}

// Replace the selected part with `text` (plain), keep the cursor after it
function textInsert(el, block, text, ctx) {
  const sel = getSelectionOffsets(el) || { start: block.content.length, end: block.content.length };
  const raw = textRead(el);
  block.content = raw.slice(0, sel.start) + text + raw.slice(sel.end);
  textDrawLines(el, block.content);
  setCaret(el, sel.start + text.length);
  ctx.changed(block);
}

export function renderTextBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-text';
  textDrawLines(el, block.content || '');
  if (!ctx || !ctx.editable) return el;

  el.contentEditable = 'true';
  el.spellcheck = true;

  el.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const sel = getSelectionOffsets(el);
    const raw = textRead(el);
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      ctx.newBlockAfter(block);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      textInsert(el, block, '\n', ctx);
    } else if (e.key === 'Backspace' && sel && sel.start === 0 && sel.end === 0) {
      e.preventDefault();
      block.content = raw;
      ctx.joinPrevious(block);
    } else if (e.key === 'Delete' && sel && sel.start === raw.length && sel.end === raw.length) {
      e.preventDefault();
      block.content = raw;
      ctx.joinNext(block);
    } else if (e.key === 'ArrowUp' && !e.shiftKey && caretOnEdgeRow(el, 'top')) {
      e.preventDefault();
      ctx.goPrev(block);
    } else if (e.key === 'ArrowDown' && !e.shiftKey && caretOnEdgeRow(el, 'bottom')) {
      e.preventDefault();
      ctx.goNext(block);
    }
  });

  el.addEventListener('input', (e) => {
    const sel = getSelectionOffsets(el);
    block.content = textRead(el);
    if (!textIsTidy(el)) { // the browser left odd pieces (after a cut, a drop…): redraw tidy
      textDrawLines(el, block.content);
      if (sel) setCaret(el, sel.start);
    }
    // "#"…"######" + Space at the start of a line → that line becomes a heading
    if (e.inputType === 'insertText' && e.data === ' ' && sel) {
      const before = block.content.slice(0, sel.start);
      const lineIndex = before.split('\n').length - 1;
      const lineStart = before.lastIndexOf('\n') + 1;
      const line = block.content.split('\n')[lineIndex];
      const m = /^(#{1,6}) /.exec(line);
      if (m && sel.start - lineStart === m[0].length) {
        ctx.lineToHeading(block, lineIndex, m[1].length, line.slice(m[0].length));
        return;
      }
    }
    ctx.changed(block);
  });

  el.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
    textInsert(el, block, text.replace(/\r\n?/g, '\n'), ctx);
  });

  return el;
}
