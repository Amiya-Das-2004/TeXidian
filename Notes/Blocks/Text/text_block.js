// text_block.js — a text block: the note's normal writing.
// Stored as { type: 'text', content } — the raw text, lines joined with "\n".
// On the page: one <div class="blk-line"> per line, all drawn (Writing_Engine/inline_format.js). Owner
// (2026-12-24): only the piece the cursor touches shows its code — "$\omega$|" stays code until a space,
// then ω; **bold**, ==highlight==, \textcolor, `code`, links … the same. A selection stays drawn; cut /
// copy / typing over it use the raw text. List marks, "# " lines, "---" and ``` lines show raw while the
// cursor is on their mark. In reading mode every line is drawn.
// Keys (the rest goes to the block editor through `ctx`):
//   Enter = new line (in a list: the next item; on an empty item: ends the list). Inside **…**, $…$,
//     `…` and the other formats, the first Enter jumps out past the closing mark (owner).
//   No formatting inside $maths$ or `code`; in `code`, "$" and "\" stay plain text.
//   Shift+Enter = new line · Ctrl+Enter = new text block below
//   Tab / Shift+Tab = indent / outdent (list lines)
//   Ctrl+B / I / U, Ctrl+Shift+H / X = bold, italic, underline, highlight, strike (format_keys.js)
//   Backspace at the very start = join with the block above · Delete at the very end = join the block below
//   ↑ on the first row / ↓ on the last row = go to the block above / below
//   "#" … "######" + Space at the start of a line = that line becomes a heading
//   "> " at the start of a line = a callout (type Note) there
//   "-o " ○ · "-# " ■ · "-> " ➔ · "-- " – · "-* " ✦ · "-+ " ◆ · "-v " ▸ at the start of a line = that list mark
//   "```" (or "```python" …) alone on a line + Enter = a code block there (the text splits around it); "```mermaid" = a Mermaid block
//   "$" = "$|$" inline maths ready · "\" (outside maths) = "$\|$" · "$" again in an empty "$$" = an
//   equation block (the text splits around it) · "$" just before a closing "$" steps over it
// Paste puts in plain text; a copied picture becomes a picture block (quality box first); pasted Markdown / LaTeX with headings or equations is split into blocks
// (Writing_Engine/paste_split.js). A task's checkbox ("- [ ] ") can be clicked to tick it.

import { maybeShowSuggest, handleSuggestKeydown } from '../../Writing_Engine/suggest.js';
import { readLines, getSelectionOffsets, setCaret, caretOnEdgeRow, selectionBackward } from '../../Writing_Engine/caret.js';
import { showToast } from '../../../src/Common/toast.js';
import { splitPastedText } from '../../Writing_Engine/paste_split.js';
import { imageFilesIn } from '../../Image_Store/image_input.js';
import { maybeShowWikiAutocomplete, handleWikiAutocompleteKeydown } from '../../../Interconnected_Notes/link_autocomplete.js';
import { maybeShowCiteAutocomplete, handleCiteAutocompleteKeydown } from '../../../Library/cite_autocomplete.js';
import { pasteCopiedBlocks } from '../Block_Ops/block_select.js';
import { formatLine, formatCodeLine, lineShape, inlineSpanAt, numberLabel, inlineTokens } from '../../Writing_Engine/inline_format.js';
import { formatForKey, toggleFormat, toggleLineFormat, FORMAT_TOOLS } from '../../Writing_Engine/format_keys.js';

export const TEXT_CSS = `
  .blk-text { margin: 0.35em 0; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--text); outline: none; border-radius: 4px; tab-size: 4; }
  .blk-line { position: relative; min-height: 1.7em; }
  /* the grey hint in an empty note (owner's design) */
  .blk-text.show-hint > .blk-line:first-child::before {
    content: 'Type here'; position: absolute; left: 0; top: 0; color: var(--text-dim); pointer-events: none;
  }
`;

// The list-mark shortcuts: "-o " → "○ " … (owner, 2026-12-24)
const TEXT_MARK_KEYS = { o: '○', '#': '■', '>': '➔', '-': '–', '*': '✦', '+': '◆', v: '▸' };

// ---------- drawing ----------

// One line. live = null (formatted, like every other line) or { from, to } (drawn; the pieces touching
// from…to — the cursor, or a finished selection — shown as their code; owner, 2026-12-24).
// A line inside ``` fences, or a live line whose cursor is on a list mark / "# " / "---", is shown raw.
function textLineEl(line, live = null, code = false) {
  const div = document.createElement('div');
  div.className = 'blk-line';
  let f = null;
  if (live && !code) f = formatLine(line, { live: true, rawFrom: live.from, rawTo: live.to });
  if (live && (code || (f && f.fullRaw))) { // raw
    if (line) div.textContent = line; else div.appendChild(document.createElement('br'));
    return div;
  }
  if (!f) f = code ? formatCodeLine(line) : formatLine(line);
  div.classList.add('is-fmt', ...f.classes);
  if (live) { div.classList.add('is-live'); div.dataset.live = ''; } else div.dataset.raw = line;
  if (f.level) div.style.setProperty('--lvl', f.level);
  div.innerHTML = f.html || '<br>';
  return div;
}

// Which lines are live and what shows as code, for a cursor (start === end) or a finished selection:
// { lines: Map(line index → { from, to }), key } — key changes only when the screen must change
function textLiveState(raw, start, end = start) {
  const lines = String(raw).split('\n');
  const code = textCodeLines(lines);
  const first = textLineAt(raw, start);
  const last = textLineAt(raw, end);
  const map = new Map();
  const keys = [];
  let ls = 0;
  for (let i = 0; i < lines.length; i++) {
    if (i >= first && i <= last) {
      const from = Math.max(0, start - ls);
      const to = Math.min(lines[i].length, end - ls);
      map.set(i, { from, to });
      if (code[i]) keys.push(`${i}:code`);
      else {
        const f = formatLine(lines[i], { live: true, rawFrom: from, rawTo: to });
        keys.push(`${i}:${f.fullRaw ? 'raw' : (f.rawToks ? f.rawToks.map(t => t.join('-')).join(',') : 'none')}`);
      }
    }
    ls += lines[i].length + 1;
  }
  return { lines: map, key: keys.join('|') };
}

// Which lines are inside ``` fences (the fence lines too)
function textCodeLines(lines) {
  const inCode = [];
  let open = false;
  lines.forEach((l, i) => {
    const fence = l.trim().startsWith('```');
    inCode[i] = open || fence;
    if (fence) open = !open;
  });
  return inCode;
}

// live: null, or a textLiveState
function textDrawLines(el, raw, live = null) {
  el.innerHTML = '';
  const lines = String(raw).split('\n');
  const code = textCodeLines(lines);
  lines.forEach((line, i) => el.appendChild(textLineEl(line, live ? live.lines.get(i) || null : null, code[i])));
}

// Redraw only the lines whose state changed from `was` to `now`
function textRedrawLines(el, raw, was, now) {
  const lines = String(raw).split('\n');
  const code = textCodeLines(lines);
  const touched = new Set([...(was ? was.lines.keys() : []), ...(now ? now.lines.keys() : [])]);
  touched.forEach((i) => { if (el.children[i] && i < lines.length) el.replaceChild(textLineEl(lines[i], now ? now.lines.get(i) || null : null, code[i]), el.children[i]); });
}

// Is the block still made only of our .blk-line rows (raw rows: text, or one <br>)?
function textIsTidy(el) {
  return [...el.childNodes].every(n => n.nodeName === 'DIV' && n.classList.contains('blk-line')
    && (n.dataset.raw !== undefined || n.dataset.live !== undefined || [...n.childNodes].every(c => c.nodeType === Node.TEXT_NODE || (c.nodeName === 'BR' && n.childNodes.length === 1))));
}

// The raw text as it is on the page now
function textRead(el) {
  return readLines(el).join('\n').replace(/\u00a0/g, ' ');
}

// Is the cursor inside $…$? (an odd number of "$" before it on the line; \$ doesn't count)
function textInsideMaths(lineBefore) {
  let count = 0;
  for (let i = 0; i < lineBefore.length; i++) {
    if (lineBefore[i] === '\\') { i++; continue; }
    if (lineBefore[i] === '$') count++;
  }
  return count % 2 === 1;
}

// Is raw position `pos` inside $maths$ or `code`? (formatting isn't added there; says so)
function textLiteralAt(raw, pos) {
  const lineStart = raw.lastIndexOf('\n', pos - 1) + 1;
  const lineEnd = raw.indexOf('\n', pos);
  const span = inlineSpanAt(raw.slice(lineStart, lineEnd < 0 ? raw.length : lineEnd), pos - lineStart);
  if (span && (span.kind === 'maths' || span.kind === 'code')) {
    showToast(span.kind === 'maths' ? 'Formatting does not go inside maths' : 'Formatting does not go inside code');
    return true;
  }
  return false;
}

// Widen a selection so formatted pieces whose whole visible part is selected come with their marks:
// "**tag**" not "**tag", "`tags`" not "`tags", "$\omega$" not "$\omega" (owner: copy the exact code)
function textWholePieces(raw, start, end) {
  let a = start;
  let b = end;
  const lineAt = p => raw.lastIndexOf('\n', p - 1) + 1;
  for (const [pos, side] of [[start, 'start'], [end, 'end']]) {
    const ls = lineAt(pos);
    const le = raw.indexOf('\n', ls) < 0 ? raw.length : raw.indexOf('\n', ls);
    inlineTokens(raw.slice(ls, le)).forEach((t) => {
      if (side === 'start' && pos - ls <= t.innerStart && pos - ls >= t.start && (end - ls >= t.innerEnd || end > le)) a = Math.min(a, ls + t.start);
      if (side === 'end' && pos - ls >= t.innerEnd && pos - ls <= t.end && (start - ls <= t.innerStart || start < ls)) b = Math.max(b, ls + t.end);
    });
  }
  return { start: a, end: b };
}

// The line number for a raw position
function textLineAt(raw, pos) {
  return raw.slice(0, pos).split('\n').length - 1;
}

// ---------- the block ----------

export function renderTextBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-text';
  const editable = Boolean(ctx && ctx.editable);
  let live = null; // textLiveState: the cursor's line / a finished selection's lines (null: all drawn)
  textDrawLines(el, block.content || '', live);

  // a task's checkbox: tick / untick (also in reading mode)
  el.addEventListener('mousedown', (e) => { if (e.target.classList.contains('fmt-task')) e.preventDefault(); });
  el.addEventListener('click', (e) => {
    const box = e.target.closest('.fmt-task');
    if (box) {
      e.preventDefault();
      const lineEl = box.closest('.blk-line');
      const index = [...el.children].indexOf(lineEl);
      const lines = String(block.content || '').split('\n');
      const at = Number(box.dataset.box);
      const line = lines[index] || '';
      lines[index] = line.slice(0, at) + (line[at] === ' ' ? 'x' : ' ') + line.slice(at + 1);
      block.content = lines.join('\n');
      textDrawLines(el, block.content, live);
      if (ctx) ctx.changed(block);
      return;
    }
    const link = e.target.closest('.fmt-link, .katex a');
    if (link && (!editable || e.ctrlKey || e.metaKey)) { // links open in reading mode, or with Ctrl+click
      e.preventDefault();
      window.open(link.getAttribute('href'), '_blank', 'noopener');
    }
  });
  if (!editable) return el;

  el.contentEditable = 'true';
  el.spellcheck = true;

  // The cursor's line is live (drawn; only the piece the cursor touches shows its code). A selection stays
  // drawn while it is being made; once the mouse / finger is let go (or Shift released), every piece it
  // touches shows its code, and a fully selected piece is selected with its marks — so a plain Copy takes
  // the exact code (owner, 2026-12-24).
  const sync = (force = false) => {
    if (document.activeElement !== el) {
      if (live) { live = null; textDrawLines(el, block.content || '', null); }
      return;
    }
    const sel0 = getSelectionOffsets(el);
    if (!sel0) return;
    if ((textPointerDown || textShiftSelecting) && sel0.start !== sel0.end && !force) return; // still choosing
    if (textPointerDown && !force) return; // (a click: wait until the mouse is let go)
    const raw = String(block.content || '');
    const sel = sel0.start === sel0.end ? sel0 : textWholePieces(raw, sel0.start, sel0.end);
    const want = textLiveState(raw, sel.start, sel.end);
    const same = (want.key === (live ? live.key : '')) && el.children.length === raw.split('\n').length;
    if (same && sel.start === sel0.start && sel.end === sel0.end) return;
    const backward = selectionBackward();
    if (el.children.length !== raw.split('\n').length) textDrawLines(el, raw, want);
    else if (!same) textRedrawLines(el, raw, live, want);
    live = want;
    setCaret(el, sel.start, sel.end, backward);
  };
  el._textSync = sync;
  el.addEventListener('focus', () => setTimeout(sync, 0));
  el.addEventListener('blur', () => setTimeout(sync, 0));

  // Change the raw text and put the selection at (start, end)
  const apply = (raw, start, end = start) => {
    block.content = raw;
    live = textLiveState(raw, start, end);
    textDrawLines(el, raw, live);
    setCaret(el, start, end);
    ctx.changed(block);
  };

  // \cite{ suggestions (Library/cite_autocomplete.js) read and change the raw text through this
  el._citeRaw = { get: () => String(block.content || ''), sel: () => getSelectionOffsets(el), apply };

  // the toolbar's B I U S and pop-up formatting buttons call this (name: bold, code, bullet …)
  el._format = (name, style) => {
    sync(true);
    const sel = getSelectionOffsets(el) || { start: String(block.content || '').length, end: String(block.content || '').length };
    const raw = String(block.content || '');
    if (FORMAT_TOOLS[name] && textLiteralAt(raw, sel.start)) return;
    const fmt = name === 'color' ? { open: `\\textcolor{${style}}{`, close: '}', name: 'Colour' }
      : name === 'size' ? { open: `{\\${style} `, close: '}', name: 'Size' } // a text size: {\Large …} (block_bar.js)
        : FORMAT_TOOLS[name]; // colour: "light|dark"
    if ((name === 'color' || name === 'size') && textLiteralAt(raw, sel.start)) return;
    const t = fmt ? toggleFormat(raw, sel.start, sel.end, fmt) : toggleLineFormat(raw, sel.start, sel.end, name, style);
    apply(t.raw, t.start, t.end);
  };

  el.addEventListener('compositionstart', () => sync(true));
  el.addEventListener('compositionend', () => setTimeout(() => {
    const sel = getSelectionOffsets(el);
    if (!sel) return;
    live = null; // draw the live line again after the word is finished
    sync(true);
  }, 0));

  // A selection stays drawn (owner): typing over it, deleting it, cutting and copying use the raw text,
  // so drawn maths / bold … inside it never break.
  el.addEventListener('beforeinput', (e) => {
    const sel = getSelectionOffsets(el);
    if (!sel || sel.start === sel.end || e.isComposing) return;
    const raw = String(block.content || '');
    const t = e.inputType || '';
    if (t === 'insertText' || t === 'insertReplacementText') {
      e.preventDefault();
      const text = e.data || (e.dataTransfer && e.dataTransfer.getData('text/plain')) || '';
      apply(raw.slice(0, sel.start) + text + raw.slice(sel.end), sel.start + text.length);
    } else if (t.startsWith('delete')) {
      e.preventDefault();
      apply(raw.slice(0, sel.start) + raw.slice(sel.end), sel.start);
    }
  });
  const textClip = (e, cut) => {
    const found = getSelectionOffsets(el);
    if (!found || found.start === found.end || !e.clipboardData) return;
    e.preventDefault();
    const raw = String(block.content || '');
    const sel = textWholePieces(raw, found.start, found.end); // a fully selected **bold** / `code` / $x$ … takes its marks
    e.clipboardData.setData('text/plain', raw.slice(sel.start, sel.end));
    if (cut) apply(raw.slice(0, sel.start) + raw.slice(sel.end), sel.start);
  };
  el.addEventListener('copy', e => textClip(e, false));
  el.addEventListener('cut', e => textClip(e, true));
  el.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.shiftKey && /^(Arrow|Home|End|Page)/.test(e.key)) { textShiftSelecting = true; return; } // choosing: shown when Shift is let go
    if (handleWikiAutocompleteKeydown(e, el)) return; // the [[ link suggestions are open: arrows / Enter / Esc are theirs
    if (handleCiteAutocompleteKeydown(e, el)) return; // the \cite{ paper suggestions are open (Library step 2)
    if (handleSuggestKeydown(e, el)) return; // \fig{ \eq{ \table{ tags, ]( links (Writing_Engine/suggest.js)
    sync(true); // a key right after a click: make the cursor's line raw first, so nothing typed is lost
    const sel = getSelectionOffsets(el);
    const raw = String(block.content || '');
    if (!sel) return;
    const lineIndex = textLineAt(raw, sel.start);
    const lineStart = raw.lastIndexOf('\n', sel.start - 1) + 1;
    const lines = raw.split('\n');
    const fmt = formatForKey(e);

    const inMaths = textInsideMaths(raw.slice(lineStart, sel.start));
    const span = inlineSpanAt(lines[lineIndex], sel.start - lineStart);
    const inCode = Boolean(span && span.kind === 'code');
    if (fmt) {
      e.preventDefault();
      if (textLiteralAt(raw, sel.start)) return;
      const t = toggleFormat(raw, sel.start, sel.end, fmt);
      apply(t.raw, t.start, t.end);
    } else if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && sel.start === sel.end && span) {
      e.preventDefault();                                             // jump out past the closing mark
      setCaret(el, lineStart + span.end);
    } else if (inCode && (e.key === '$' || e.key === '\\')) {
      // inside `code` these stay plain text (the browser types them)
    } else if (e.key === '$' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (sel.start !== sel.end) {                                   // around the selection
        apply(raw.slice(0, sel.start) + '$' + raw.slice(sel.start, sel.end) + '$' + raw.slice(sel.end), sel.start + 1, sel.end + 1);
      } else if (inMaths && raw[sel.start - 1] === '$' && raw[sel.start] === '$') {   // "$$" → equation block
        block.content = raw.slice(0, sel.start - 1) + raw.slice(sel.start + 1);
        ctx.textToEquation(block, sel.start - 1);
      } else if (inMaths && raw[sel.start] === '$') {                 // step over the closing "$"
        setCaret(el, sel.start + 1);
      } else if (inMaths) {
        apply(raw.slice(0, sel.start) + '$' + raw.slice(sel.end), sel.start + 1);
      } else {                                                        // "$|$" ready
        apply(raw.slice(0, sel.start) + '$$' + raw.slice(sel.end), sel.start + 1);
      }
    } else if (e.key === '\\' && !inMaths && !e.ctrlKey && !e.metaKey && !e.altKey && sel.start === sel.end) {
      e.preventDefault();                                             // "$\|$" ready
      apply(raw.slice(0, sel.start) + '$\\$' + raw.slice(sel.end), sel.start + 2);
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      ctx.newBlockAfter(block);
    } else if (e.key === 'Enter' && !e.shiftKey && sel.start === sel.end && /^```[\w+#.-]*$/.test(lines[lineIndex].trim())) {
      e.preventDefault();                                             // "```python" + Enter → a code block
      const language = lines[lineIndex].trim().slice(3) || 'plain';
      block.content = raw.slice(0, lineStart) + raw.slice(lineStart + lines[lineIndex].length + (lineIndex < lines.length - 1 ? 1 : 0));
      ctx.insertInText(block, lineStart, language.toLowerCase() === 'mermaid' ? { type: 'mermaid', code: '', caption: '', allowNumbering: true } // "```mermaid" → a Mermaid block
        : { type: 'code', title: 'Code', language, code: '' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const shape = lineShape(lines[lineIndex]);
      if (!e.shiftKey && shape.kind && shape.kind !== 'rule' && sel.start === sel.end && !shape.rest.trim()) {
        // Enter on an empty list item: end the list (the marks go away)
        const cut = lineStart + lines[lineIndex].length;
        apply(raw.slice(0, lineStart) + raw.slice(cut), lineStart);
      } else if (!e.shiftKey && shape.kind && shape.kind !== 'rule' && sel.start > lineStart + shape.indent.length + shape.marker.length - 1) {
        let marker = shape.marker;
        if (shape.kind === 'number') marker = `${numberLabel(shape.style, shape.number + 1)}${shape.sep} `;
        if (shape.kind === 'task') marker = shape.marker.startsWith('[') ? '[ ] ' : `${shape.marker[0]} [ ] `;
        const insert = `\n${shape.indent}${marker}`;
        apply(raw.slice(0, sel.start) + insert + raw.slice(sel.end), sel.start + insert.length);
      } else {
        apply(raw.slice(0, sel.start) + '\n' + raw.slice(sel.end), sel.start + 1);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const first = lineIndex;
      const last = textLineAt(raw, sel.end);
      const isList = lines.slice(first, last + 1).some(l => lineShape(l).kind);
      if (!isList && !e.shiftKey && first === last) { // plain text: a tab character
        apply(raw.slice(0, sel.start) + '\t' + raw.slice(sel.end), sel.start + 1);
        return;
      }
      let start = sel.start;
      let end = sel.end;
      for (let i = first; i <= last; i++) {
        const l = lines[i];
        if (!e.shiftKey) { lines[i] = `\t${l}`; if (i === first) start += 1; end += 1; continue; }
        const cut = l.startsWith('\t') ? 1 : (l.match(/^ {1,2}/) || [''])[0].length;
        lines[i] = l.slice(cut);
        if (i === first) start = Math.max(lineStart, start - cut);
        end -= cut;
      }
      apply(lines.join('\n'), start, Math.max(start, end));
    } else if (e.key === 'Backspace' && sel.start === sel.end && sel.start === 0) {
      e.preventDefault();
      ctx.joinPrevious(block);
    } else if (e.key === 'Backspace' && sel.start === sel.end && sel.start === lineStart) {
      e.preventDefault(); // join this line to the one above ourselves (the browser would mix up a formatted line)
      apply(raw.slice(0, sel.start - 1) + raw.slice(sel.start), sel.start - 1);
    } else if (e.key === 'Delete' && sel.start === sel.end && sel.start === raw.length) {
      e.preventDefault();
      ctx.joinNext(block);
    } else if (e.key === 'Delete' && sel.start === sel.end && raw[sel.start] === '\n') {
      e.preventDefault();
      apply(raw.slice(0, sel.start) + raw.slice(sel.start + 1), sel.start);
    } else if (e.key === 'ArrowUp' && !e.shiftKey && caretOnEdgeRow(el, 'top')) {
      e.preventDefault();
      ctx.goPrev(block);
    } else if (e.key === 'ArrowDown' && !e.shiftKey && caretOnEdgeRow(el, 'bottom')) {
      e.preventDefault();
      ctx.goNext(block);
    }
  });

  el.addEventListener('input', () => setTimeout(() => { maybeShowWikiAutocomplete(el); maybeShowCiteAutocomplete(el); maybeShowSuggest(el, { skip: ['wiki', 'cite'] }); }, 0)); // (after the line is drawn again) typing "[[" suggests notes (then "^" blocks)
  // Ctrl+click on a drawn [[link]] while editing opens it (the line must not turn raw first)
  el.addEventListener('mousedown', (e) => { if ((e.ctrlKey || e.metaKey) && e.target.closest('.notes-wikilink')) e.preventDefault(); });
  el.addEventListener('input', (e) => {
    const sel = getSelectionOffsets(el);
    block.content = textRead(el);
    const at = sel ? sel.start : block.content.length;
    if (!textIsTidy(el) || el.children.length !== block.content.split('\n').length) {
      // the browser left odd pieces (after a cut, a drop…): redraw tidy
      live = textLiveState(block.content, at);
      textDrawLines(el, block.content, live);
      setCaret(el, at);
    } else if (!e.isComposing && sel && sel.start === sel.end) {
      // the live line again for what was typed (e.g. a space after "$\omega$" → ω drawn)
      const want = textLiveState(block.content, at);
      const lines = block.content.split('\n');
      const code = textCodeLines(lines);
      textRedrawLines(el, block.content, live, null);
      [...want.lines.keys()].forEach((i) => { if (el.children[i]) el.replaceChild(textLineEl(lines[i], want.lines.get(i), code[i]), el.children[i]); });
      live = want;
      setCaret(el, at);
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
      // list-mark shortcuts at the start of a line (owner, 2026-12-24): "-o " ○ · "-# " ■ · "-> " ➔ · "-- " – ·
      // "-* " ✦ · "-+ " ◆ · "-v " ▸ — the mark itself is stored ("- " stays the round bullet •)
      const mk = /^(\s*)-([o#>*+v-]) $/.exec(line.slice(0, sel.start - lineStart));
      if (mk && TEXT_MARK_KEYS[mk[2]]) {
        const from = lineStart + mk[1].length;
        apply(block.content.slice(0, from) + TEXT_MARK_KEYS[mk[2]] + ' ' + block.content.slice(sel.start), from + 2);
        return;
      }
      // "> " at the start of a line → a callout there (the rest of the line becomes its text)
      if (line.startsWith('> ') && sel.start - lineStart === 2) {
        const rest = line.slice(2);
        block.content = block.content.slice(0, lineStart) + block.content.slice(lineStart + line.length + (lineIndex < block.content.split('\n').length - 1 ? 1 : 0));
        ctx.insertInText(block, lineStart, { type: 'block', env: 'Note', title: '', content: rest, withText: true }); // its text: a text block inside (callout_members.js)
        return;
      }
    }
    ctx.changed(block);
  });

  el.addEventListener('paste', (e) => {
    e.preventDefault();
    const sel = getSelectionOffsets(el);
    const raw = String(block.content || '');
    const text = ((e.clipboardData && e.clipboardData.getData('text/plain')) || '').replace(/\r\n?/g, '\n');
    const at = sel || { start: raw.length, end: raw.length };
    if (pasteCopiedBlocks(text, block.id)) return; // blocks copied in TeXidian (Block_Ops/): they go in after this block
    const pictures = imageFilesIn(e.clipboardData); // a copied picture (or SVG code) → picture block(s)
    if (pictures.length && (!text.trim() || pictures[0].name === 'pasted.svg')) { ctx.pastePictures(block, at.start, at.end, pictures); return; }
    const pieces = splitPastedText(text);
    if (pieces.length > 1 || pieces[0].type !== 'text') { ctx.pasteBlocks(block, at.start, at.end, pieces); return; }
    const plain = pieces[0].content;
    apply(raw.slice(0, at.start) + plain + raw.slice(at.end), at.start + plain.length);
  });

  return el;
}

// ---------- once for the whole page ----------

let textPointerDown = false;
let textShiftSelecting = false; // Shift + arrows: the selection is still being chosen
document.addEventListener('keyup', (e) => {
  if (e.key !== 'Shift' || !textShiftSelecting) return;
  textShiftSelecting = false;
  const el = document.activeElement;
  if (el && el._textSync) setTimeout(el._textSync, 0);
}, true);
document.addEventListener('pointerdown', () => { textPointerDown = true; }, true);
document.addEventListener('pointerup', () => {
  textPointerDown = false;
  const el = document.activeElement;
  if (el && el._textSync) setTimeout(el._textSync, 0);
}, true);
document.addEventListener('selectionchange', () => {
  const el = document.activeElement;
  if (el && el._textSync) el._textSync();
});
