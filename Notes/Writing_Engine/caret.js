// caret.js — where the cursor (caret) is inside an editable block, and putting it back.
// A text block holds one <div class="blk-line"> per line. Positions are counted in the
// block's raw text (lines joined with "\n"), so they survive redrawing the block.
// A FORMATTED line keeps its raw text in data-raw, and each visible piece in it is a <span data-r="N">
// (N = where it starts in the raw line), so positions work there too. The LIVE line (the one being typed
// on: drawn, the piece at the cursor shown as code) is read back from the screen: drawn pieces carry
// their code in data-src. Used by the blocks in /Notes/Blocks/.

// The raw text of an editable element, as a list of lines: one line per <div> (our .blk-line),
// a <br> inside text = a line break, a <br> at the end of a line = just keeps an empty line open.
// Also copes with what browsers leave behind while editing (loose text, nested <div>s, <span>s).
export function readLines(el) {
  const lines = [''];
  let started = false;   // anything seen yet?
  let needBreak = false; // a block (<div>) just ended: the next text starts a new line
  const startLine = () => { if (needBreak) { lines.push(''); needBreak = false; } };
  const isLastInLine = (node) => {
    let n = node.nextSibling;
    while (n && n.nodeType === Node.TEXT_NODE && n.nodeValue === '') n = n.nextSibling;
    return !n;
  };
  const walk = (node) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        startLine();
        lines[lines.length - 1] += child.nodeValue; // (a "\n" inside text stays: the equation's TeX uses them)
        started = true;
      } else if (child.nodeName === 'BR') {
        startLine();
        if (!isLastInLine(child)) lines.push('');
        started = true;
      } else if (child.nodeName === 'DIV' || child.nodeName === 'P') {
        if (started) lines.push('');
        needBreak = false;
        started = true;
        if (child.dataset && child.dataset.raw !== undefined) lines[lines.length - 1] += child.dataset.raw; // a formatted line
        else if (child.dataset && child.dataset.live !== undefined) lines[lines.length - 1] += liveRaw(child); // the line being typed on
        else walk(child);
        needBreak = true;
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
      }
    });
  };
  walk(el);
  return lines;
}

// Text length from the start of `root` to (node, offset), counting each line break as 1
function caretTextBefore(root, node, offset) {
  const range = document.createRange();
  range.setStart(root, 0);
  try { range.setEnd(node, offset); } catch (_) { return 0; }
  const frag = range.cloneContents();
  const holder = document.createElement('div');
  holder.appendChild(frag);
  return readLines(holder).join('\n').length;
}

// The raw text of one line element (formatted lines keep it in data-raw; the live line is read back)
export function lineRaw(lineEl) {
  if (lineEl.dataset && lineEl.dataset.live !== undefined) return liveRaw(lineEl);
  return lineEl.dataset && lineEl.dataset.raw !== undefined ? lineEl.dataset.raw : lineEl.textContent.replace(/\u00a0/g, ' ');
}

// ---------- the LIVE line (owner, 2026-12-24): drawn, but read back from what is on screen ----------
// Each drawn piece carries its code in data-src; plain text (and the piece at the cursor, shown as code)
// is read as it stands — so typing into the line is never lost.

// The pieces of a live line in order: text nodes, and elements with data-src (their inside is not read)
function liveUnits(lineEl) {
  const units = [];
  const walk = (node) => {
    node.childNodes.forEach((c) => {
      if (c.nodeType === Node.TEXT_NODE) units.push({ node: c, len: c.nodeValue.length, text: true });
      else if (c.nodeType === Node.ELEMENT_NODE && c.dataset && c.dataset.src !== undefined) units.push({ node: c, len: c.dataset.src.length, text: false });
      else if (c.nodeType === Node.ELEMENT_NODE && c.nodeName !== 'BR') walk(c);
    });
  };
  walk(lineEl);
  return units;
}

export function liveRaw(lineEl) {
  return liveUnits(lineEl).map(u => (u.text ? u.node.nodeValue : u.node.dataset.src)).join('').replace(/\u00a0/g, ' ');
}

// Raw position in a live line for the point (node, offset)
function liveCaretIn(lineEl, node, offset) {
  const point = document.createRange();
  try { point.setStart(node, offset); } catch (_) { return 0; }
  let pos = 0;
  for (const u of liveUnits(lineEl)) {
    if (u.node === node) return pos + Math.min(offset, u.len);                       // in this text
    if (!u.text && u.node.contains(node)) return pos + (offset > 0 ? u.len : 0);     // inside a drawn piece
    if (point.comparePoint(u.node, 0) > 0) return pos;                               // the point is before it
    pos += u.len;
  }
  return pos;
}

// The node + offset for raw position n in a live line
function livePointAt(lineEl, n) {
  let pos = 0;
  let last = null;
  for (const u of liveUnits(lineEl)) {
    if (u.text && n <= pos + u.len) return { node: u.node, offset: n - pos };
    if (!u.text && n <= pos) return { node: u.node.parentNode, offset: [...u.node.parentNode.childNodes].indexOf(u.node) };
    if (!u.text && n < pos + u.len) return { node: u.node.parentNode, offset: [...u.node.parentNode.childNodes].indexOf(u.node) + 1 };
    pos += u.len;
    last = u;
  }
  if (!last) return { node: lineEl, offset: 0 };
  return last.text ? { node: last.node, offset: last.len } : { node: last.node.parentNode, offset: [...last.node.parentNode.childNodes].indexOf(last.node) + 1 };
}

// The .blk-line of el that holds `node`, or null
function caretLineOf(el, node) {
  let n = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  while (n && n.parentElement !== el) n = n.parentElement;
  return n && n.classList && n.classList.contains('blk-line') ? n : null;
}

// Raw position inside a formatted line for the point (node, offset). isEnd: the END of a selection —
// a point inside or just after drawn maths counts the whole "$…$" (fix: copying lost or cut the maths)
function caretSpanEnd(sp) {
  return Number(sp.dataset.r) + (sp.dataset.len ? Number(sp.dataset.len) : sp.textContent.length);
}
function caretInFormatted(lineEl, node, offset, isEnd = false) {
  const holder = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  const math = holder && holder.closest('.fmt-math');
  if (math && lineEl.contains(math)) return isEnd ? caretSpanEnd(math) : Number(math.dataset.r); // the whole drawn maths
  const span = node.nodeType === Node.TEXT_NODE && node.parentElement.closest('[data-r]');
  if (span && lineEl.contains(span)) return Number(span.dataset.r) + Math.min(offset, span.textContent.length);
  const point = document.createRange();
  try { point.setStart(node, offset); } catch (_) { return 0; }
  let last = null;
  for (const sp of lineEl.querySelectorAll('[data-r]')) {
    if (sp.parentElement.closest('.fmt-math')) continue; // KaTeX's own pieces
    if (point.comparePoint(sp, 0) >= 0) return Number(sp.dataset.r);
    last = sp;
  }
  return last ? caretSpanEnd(last) : 0;
}

// Raw position of the point (node, offset) inside el
function caretOffsetOf(el, node, offset, isEnd = false) {
  const line = caretLineOf(el, node);
  if (line && line.dataset.live !== undefined) {
    let before = 0;
    for (const l of el.children) { if (l === line) break; before += lineRaw(l).length + 1; }
    return before + liveCaretIn(line, node, offset);
  }
  if (line && line.dataset.raw !== undefined) {
    let before = 0;
    for (const l of el.children) { if (l === line) break; before += lineRaw(l).length + 1; }
    return before + Math.min(caretInFormatted(line, node, offset, isEnd), line.dataset.raw.length);
  }
  return caretTextBefore(el, node, offset);
}

// The selection inside el as raw-text offsets { start, end }, or null if it isn't inside el
export function getSelectionOffsets(el) {
  if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) return { start: el.selectionStart, end: el.selectionEnd }; // code areas
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const r = sel.getRangeAt(0);
  if (!el.contains(r.startContainer) || !el.contains(r.endContainer)) return null;
  const start = caretOffsetOf(el, r.startContainer, r.startOffset);
  const end = r.collapsed ? start : caretOffsetOf(el, r.endContainer, r.endOffset, true);
  return { start: Math.min(start, end), end: Math.max(start, end) };
}

// Is the selection made backwards (its moving end before its fixed end)?
export function selectionBackward() {
  const s = window.getSelection();
  if (!s || !s.anchorNode || !s.focusNode || s.isCollapsed) return false;
  if (s.anchorNode === s.focusNode) return s.focusOffset < s.anchorOffset;
  return Boolean(s.anchorNode.compareDocumentPosition(s.focusNode) & Node.DOCUMENT_POSITION_PRECEDING);
}

// Put the cursor at raw-text offset `pos` in el (lines = its .blk-line children, if any).
// backward: keep a selection's direction (Shift+← keeps growing it to the left)
export function setCaret(el, pos, endPos = pos, backward = false) {
  if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) { // code areas
    const n = el.value.length;
    el.setSelectionRange(Math.min(Math.max(0, pos), n), Math.min(Math.max(0, endPos), n));
    return;
  }
  const place = (target) => {
    const lineEls = el.querySelectorAll(':scope > .blk-line');
    const parts = lineEls.length ? [...lineEls] : [el];
    let left = Math.max(0, target);
    for (let i = 0; i < parts.length; i++) {
      const len = parts[i] === el ? el.textContent.length : lineRaw(parts[i]).length;
      if (left <= len || i === parts.length - 1) {
        const n = Math.min(left, len);
        if (parts[i].dataset && parts[i].dataset.live !== undefined) return livePointAt(parts[i], n);
        return parts[i].dataset && parts[i].dataset.raw !== undefined ? caretPointInFormatted(parts[i], n) : caretPointIn(parts[i], n);
      }
      left -= len + 1; // the line break
    }
    return { node: el, offset: 0 };
  };
  const a = place(pos);
  const b = endPos === pos ? a : place(endPos);
  const sel = window.getSelection();
  if (backward && endPos !== pos) { sel.setBaseAndExtent(b.node, b.offset, a.node, a.offset); return; }
  const range = document.createRange();
  range.setStart(a.node, a.offset);
  range.setEnd(b.node, b.offset);
  sel.removeAllRanges();
  sel.addRange(range);
}

// The text node + offset for raw position `n` inside a formatted line (nearest visible text)
function caretPointInFormatted(lineEl, n) {
  let best = null;
  for (const sp of lineEl.querySelectorAll('[data-r]')) {
    if (sp.parentElement.closest('.fmt-math')) continue; // KaTeX's own pieces
    const r = Number(sp.dataset.r);
    if (r > n) break;
    best = sp;
  }
  if (!best || !best.firstChild) return { node: lineEl, offset: 0 };
  if (best.firstChild.nodeType !== Node.TEXT_NODE) { // drawn maths: before it — or after it when n is at / past its end
    const idx = [...best.parentNode.childNodes].indexOf(best);
    return { node: best.parentNode, offset: n >= caretSpanEnd(best) ? idx + 1 : idx };
  }
  const off = Math.min(n - Number(best.dataset.r), best.firstChild.nodeValue.length);
  return { node: best.firstChild, offset: Math.max(0, off) };
}

// The text node + offset for character `n` inside one line element
function caretPointIn(lineEl, n) {
  const walker = document.createTreeWalker(lineEl, NodeFilter.SHOW_TEXT);
  let left = n;
  let last = null;
  while (walker.nextNode()) {
    last = walker.currentNode;
    if (left <= last.nodeValue.length) return { node: last, offset: left };
    left -= last.nodeValue.length;
  }
  return last ? { node: last, offset: last.nodeValue.length } : { node: lineEl, offset: 0 };
}

// Is the cursor on the first / last visual row of el? (for moving to the block above / below)
export function caretOnEdgeRow(el, edge) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return false;
  const r = sel.getRangeAt(0).cloneRange();
  r.collapse(true);
  let rect = r.getClientRects()[0];
  if (!rect) {
    const holder = r.startContainer.nodeType === Node.ELEMENT_NODE ? r.startContainer : r.startContainer.parentElement;
    rect = holder.getBoundingClientRect();
  }
  const box = el.getBoundingClientRect();
  const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 24;
  return edge === 'top' ? rect.top - box.top < lineHeight * 0.9 : box.bottom - rect.bottom < lineHeight * 0.9;
}
