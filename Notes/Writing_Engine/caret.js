// caret.js — where the cursor (caret) is inside an editable block, and putting it back.
// A text block holds one <div class="blk-line"> per line. Positions are counted in the
// block's raw text (lines joined with "\n"), so they survive redrawing the block.
// Used by the blocks in /Notes/Blocks/.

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
        lines[lines.length - 1] += child.nodeValue.replace(/\n/g, '');
        started = true;
      } else if (child.nodeName === 'BR') {
        startLine();
        if (!isLastInLine(child)) lines.push('');
        started = true;
      } else if (child.nodeName === 'DIV' || child.nodeName === 'P') {
        if (started) lines.push('');
        needBreak = false;
        started = true;
        walk(child);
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

// The selection inside el as raw-text offsets { start, end }, or null if it isn't inside el
export function getSelectionOffsets(el) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const r = sel.getRangeAt(0);
  if (!el.contains(r.startContainer) || !el.contains(r.endContainer)) return null;
  const start = caretTextBefore(el, r.startContainer, r.startOffset);
  const end = r.collapsed ? start : caretTextBefore(el, r.endContainer, r.endOffset);
  return { start: Math.min(start, end), end: Math.max(start, end) };
}

// Put the cursor at raw-text offset `pos` in el (lines = its .blk-line children, if any)
export function setCaret(el, pos, endPos = pos) {
  const place = (target) => {
    const lineEls = el.querySelectorAll(':scope > .blk-line');
    const parts = lineEls.length ? [...lineEls] : [el];
    let left = Math.max(0, target);
    for (let i = 0; i < parts.length; i++) {
      const len = parts[i].textContent.length;
      if (left <= len || i === parts.length - 1) return caretPointIn(parts[i], Math.min(left, len));
      left -= len + 1; // the line break
    }
    return { node: el, offset: 0 };
  };
  const a = place(pos);
  const b = endPos === pos ? a : place(endPos);
  const range = document.createRange();
  range.setStart(a.node, a.offset);
  range.setEnd(b.node, b.offset);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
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
