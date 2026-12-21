// block_editor.js — typing in a note: connects the blocks to each other and to the notes data.
// The page should feel like one long text (owner's design), so this file handles everything
// that crosses from one block to another:
//   - Ctrl+Enter in a text block → a new text block below (cursor goes there);
//     in a heading → the next block (or a new text block if there is none)
//   - Backspace at the start of a block → joins it to the end of the block above
//   - Delete at the end of a text block → joins the text block below
//   - ↑ / ↓ at the edge of a block → the block above / below
//   - "#"…"######" + Space at the start of a line → that line becomes a heading
//   - Enter in a heading → what follows the cursor goes into a new text block below
//   - removing a heading's "#" marks → it becomes text again
//   - "$$" in a text block → an equation block there; the text splits around it and an (empty)
//     text block follows the equation (owner's design)
// An empty note gets one empty text block with the grey hint "Type here"; it is only added to
// the note once you type in it.
// Typing is saved into the notes (and counted on the Save button) a moment after you stop;
// changes to the blocks' order or number are saved at once.

import { SaveNotesState } from '../../src/Notes_Data/notes_state.js';
import { makeBlockId } from '../../src/Notes_Data/notes_format.js';
import { setCaret } from '../Writing_Engine/caret.js';
import { renderBlockList, isTypingBlock } from './block_list.js';
import { headingRaw } from './Heading/heading_block.js';
import { openBlockMenu } from './block_menu.js';

const EDITOR_SAVE_DELAY_MS = 300;

let edNote = null;        // the open note (the object inside NotesState)
let edHolder = null;      // where the blocks are drawn
let edBlocks = [];        // the blocks shown (the note's own list, or one waiting empty block)
let edEditable = false;
let edWriting = false;    // true while this file saves (so the page doesn't redraw itself)
let edTimer = null;

// ---------- saving ----------

function edCommit() {
  clearTimeout(edTimer);
  edTimer = null;
  edWriting = true;
  try { SaveNotesState(); } finally { edWriting = false; }
}

// Save typing now (e.g. before leaving the note)
export function flushBlockEditor() {
  if (edTimer) edCommit();
}

// True while the editor itself is saving (note_page.js then skips redrawing)
export function isEditorWriting() {
  return edWriting;
}

// The waiting empty block becomes part of the note when it is first typed in
function edEnsureInNote(block) {
  if (!edNote.blocks.includes(block)) {
    if (!block.id) block.id = makeBlockId();
    edNote.blocks.push(block);
    edBlocks = edNote.blocks;
  }
}

// ---------- drawing ----------

function edHint() {
  if (!edHolder) return;
  const only = edBlocks.length === 1 && edBlocks[0].type === 'text' && !edBlocks[0].content;
  const first = edHolder.querySelector('.blk-text');
  if (first) first.classList.toggle('show-hint', only);
}

function edElementOf(block) {
  return edHolder ? edHolder.querySelector(`[data-block-id="${CSS.escape(block.id || '')}"]`) : null;
}

function edDraw() {
  if (!edHolder) return;
  edHolder.innerHTML = '';
  if (!edNote.blocks.length) {
    edBlocks = [{ id: makeBlockId(), type: 'text', content: '' }]; // waiting: not in the note yet
  } else {
    edBlocks = edNote.blocks;
  }
  edHolder.appendChild(renderBlockList(edBlocks, edContext));
  edHint();
}

// Put the cursor in a block: where = 'start' | 'end' | a raw-text position
function edFocus(block, where) {
  const box = edElementOf(block);
  if (!box) return;
  const el = box.contentEditable === 'true' ? box : box.querySelector('[data-focus-target]'); // equations: their TeX
  if (!el) return;
  if (el !== box) box.classList.add('is-editing'); // show it first: a hidden box can't take the cursor
  el.focus({ preventScroll: true });
  const raw = block.type === 'heading' ? headingRaw(block)
    : (block.type === 'equation' ? String(block.tex != null ? block.tex : (block.content || '')) : String(block.content || ''));
  const markLen = block.type === 'heading' ? headingRaw({ ...block, title: '' }).length : 0;
  const pos = where === 'end' ? raw.length : (where === 'start' ? markLen : Math.min(where, raw.length));
  setCaret(el, pos);
  box.scrollIntoView({ block: 'nearest' });
}

// After the blocks' order or number changed: save, redraw, put the cursor back
function edRestructure(focusBlock, where) {
  edCommit();
  edDraw();
  if (focusBlock) edFocus(focusBlock, where);
}

function edNeighbour(block, step) {
  const list = edBlocks;
  for (let i = list.indexOf(block) + step; i >= 0 && i < list.length; i += step) {
    if (isTypingBlock(list[i])) return list[i];
  }
  return null;
}

function edNewText(content = '') {
  return { id: makeBlockId(), type: 'text', content };
}

// ---------- what the blocks ask for ----------

const edContext = {
  get editable() { return edEditable; },

  changed(block) {
    edEnsureInNote(block);
    edHint();
    clearTimeout(edTimer);
    edTimer = setTimeout(edCommit, EDITOR_SAVE_DELAY_MS);
  },

  newBlockAfter(block) {
    edEnsureInNote(block);
    const fresh = edNewText();
    edNote.blocks.splice(edNote.blocks.indexOf(block) + 1, 0, fresh);
    edRestructure(fresh, 'start');
  },

  goNextOrNew(block) {
    edEnsureInNote(block);
    const next = edNote.blocks[edNote.blocks.indexOf(block) + 1];
    if (next && isTypingBlock(next)) { edFocus(next, 'start'); return; }
    this.newBlockAfter(block);
  },

  goPrev(block) {
    const prev = edNeighbour(block, -1);
    if (prev) edFocus(prev, 'end');
  },

  goNext(block) {
    const next = edNeighbour(block, 1);
    if (next) edFocus(next, 'start');
  },

  // Backspace at the start of a text block
  joinPrevious(block) {
    const list = edBlocks;
    const prev = list[list.indexOf(block) - 1];
    if (!prev) return;
    if (prev.type === 'text' || !prev.type) {
      const at = String(prev.content || '').length;
      prev.content = String(prev.content || '') + String(block.content || '');
      edNote.blocks.splice(edNote.blocks.indexOf(block), 1);
      edRestructure(prev, at);
    } else if (prev.type === 'heading') {
      const lines = String(block.content || '').split('\n');
      const at = headingRaw(prev).length;
      prev.title = (prev.title || '') + lines.shift();
      if (lines.length) block.content = lines.join('\n');
      else edNote.blocks.splice(edNote.blocks.indexOf(block), 1);
      edRestructure(prev, at);
    } else if (prev.type === 'equation') {
      // after an equation: an empty text block goes away; otherwise just go into the equation
      if (!block.content && edNote.blocks.includes(block)) {
        edNote.blocks.splice(edNote.blocks.indexOf(block), 1);
        edRestructure(prev, 'end');
      } else {
        edFocus(prev, 'end');
      }
    } else if (!block.content && edNote.blocks.includes(block)) {
      // an empty text block after a block that can't be typed in yet: remove it
      const before = edNeighbour(block, -1);
      edNote.blocks.splice(edNote.blocks.indexOf(block), 1);
      edRestructure(before, 'end');
    }
  },

  // Delete at the end of a text block
  joinNext(block) {
    const next = edBlocks[edBlocks.indexOf(block) + 1];
    if (!next || !(next.type === 'text' || !next.type)) return;
    const at = String(block.content || '').length;
    block.content = String(block.content || '') + String(next.content || '');
    edNote.blocks.splice(edNote.blocks.indexOf(next), 1);
    edRestructure(block, at);
  },

  // "#…" + Space at the start of line `lineIndex` of a text block
  lineToHeading(block, lineIndex, level, rest) {
    edEnsureInNote(block);
    const lines = String(block.content || '').split('\n');
    const before = lines.slice(0, lineIndex);
    const after = lines.slice(lineIndex + 1);
    const heading = { id: makeBlockId(), type: 'heading', level: `h${level}`, title: rest };
    const pieces = [];
    if (before.length) { block.content = before.join('\n'); pieces.push(block); }
    pieces.push(heading);
    const next = edNote.blocks[edNote.blocks.indexOf(block) + 1];
    if (after.length) pieces.push(edNewText(after.join('\n')));
    else if (!next || next.type !== 'text') pieces.push(edNewText()); // an empty text block below (owner)
    edNote.blocks.splice(edNote.blocks.indexOf(block), 1, ...pieces);
    edRestructure(heading, 'start');
  },

  // "$$" typed at raw position `pos` of a text block (the two "$" already taken out)
  textToEquation(block, pos) {
    this.insertInText(block, pos, { type: 'equation', tex: '' });
  },

  // Put `fresh` into a text block at raw position `pos`: the text splits around it, and a text block
  // (maybe empty) follows it (owner's design: no need to pick blocks each time)
  insertInText(block, pos, fresh) {
    edEnsureInNote(block);
    if (!fresh.id) fresh.id = makeBlockId();
    const raw = String(block.content || '');
    const pieces = [];
    if (raw.slice(0, pos).trim()) { block.content = raw.slice(0, pos).replace(/\n$/, ''); pieces.push(block); }
    pieces.push(fresh);
    if (fresh.type !== 'text') pieces.push(edNewText(raw.slice(pos).replace(/^\n/, '')));
    else if (raw.slice(pos)) fresh.content = raw.slice(pos).replace(/^\n/, '');
    edNote.blocks.splice(edNote.blocks.indexOf(block), 1, ...pieces);
    edRestructure(fresh, 'start');
  },

  // "+ Add block" in the gap before block number `index`
  openMenuAt(index, x, y) {
    openBlockMenu(x, y, (fresh) => {
      fresh.id = makeBlockId();
      const shown = edBlocks[index];
      const at = shown && edNote.blocks.includes(shown) ? edNote.blocks.indexOf(shown) : edNote.blocks.length;
      const add = [fresh];
      if (fresh.type !== 'text' && !(edNote.blocks[at] && edNote.blocks[at].type === 'text')) add.push(edNewText());
      edNote.blocks.splice(at, 0, ...add);
      edRestructure(fresh, 'start');
    });
  },

  // "//" typed in a text block at raw position `pos` (the first "/" is there, the second was not typed)
  slashMenu(block, pos, x, y) {
    openBlockMenu(x, y, (fresh) => {
      block.content = String(block.content || '').slice(0, pos - 1) + String(block.content || '').slice(pos);
      this.insertInText(block, pos - 1, fresh);
    }, (picked) => {
      if (picked) return;
      // closed without choosing: "//" stays as text
      block.content = String(block.content || '').slice(0, pos) + '/' + String(block.content || '').slice(pos);
      edEnsureInNote(block);
      edRestructure(block, pos + 1);
    });
  },

  // Remove a block (e.g. Backspace in an empty equation); the cursor goes to the block above
  removeBlock(block) {
    if (!edNote.blocks.includes(block)) return;
    const above = edNeighbour(block, -1);
    const target = above || edNeighbour(block, 1);
    edNote.blocks.splice(edNote.blocks.indexOf(block), 1);
    edRestructure(target, above ? 'end' : 'start');
  },

  // Enter in a heading: keep `keep`, move `rest` into a new text block below
  splitHeading(block, keep, rest) {
    block.title = keep;
    const next = edNote.blocks[edNote.blocks.indexOf(block) + 1];
    if (!rest && next && next.type === 'text' && !next.content) { edRestructure(next, 'start'); return; } // the empty one below
    const fresh = edNewText(rest);
    edNote.blocks.splice(edNote.blocks.indexOf(block) + 1, 0, fresh);
    edRestructure(fresh, 'start');
  },

  // The "#" marks were removed: the heading becomes a text block with this text
  headingToText(block, raw, caret) {
    const text = edNewText(raw);
    edNote.blocks.splice(edNote.blocks.indexOf(block), 1, text);
    edRestructure(text, caret);
  },
};

// ---------- start / stop ----------

// Show (and edit, if `editable`) the blocks of `note` inside `holder`
export function mountBlockEditor(holder, note, { editable }) {
  flushBlockEditor();
  edHolder = holder;
  edNote = note;
  edEditable = Boolean(editable);
  if (!Array.isArray(edNote.blocks)) edNote.blocks = [];
  edDraw();
}

// Reading ↔ editing changed: draw again (typing is saved first)
export function setBlockEditorEditable(editable) {
  flushBlockEditor();
  edEditable = Boolean(editable);
  edDraw();
}

export function unmountBlockEditor() {
  flushBlockEditor();
  edHolder = null;
  edNote = null;
  edBlocks = [];
}

window.addEventListener('pagehide', flushBlockEditor);
document.addEventListener('focusout', () => { if (edTimer) edCommit(); }); // leaving a block saves at once
window.addEventListener('beforeunload', flushBlockEditor);
