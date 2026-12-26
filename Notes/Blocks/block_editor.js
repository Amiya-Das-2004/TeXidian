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
//   - Backspace in an empty heading → it becomes an empty text block
//   - "$$" in a text block → an equation block there; the text splits around it and an (empty)
//     text block follows the equation (owner's design)
// An empty note gets one empty text block with the grey hint "Type here"; it is only added to
// the note once you type in it.
// Typing is saved into the notes (and counted on the Save button) a moment after you stop;
// changes to the blocks' order or number are saved at once.
// Block actions (the bar on each block in edit mode): move up / down, duplicate, delete;
// Ctrl+Shift+↑ / ↓ moves the block you are in.
// Undo / redo: Ctrl+Z, Ctrl+Y (or Ctrl+Shift+Z) — Writing_Engine/note_history.js keeps the steps.

import { splitPastedText } from '../Writing_Engine/paste_split.js';
import { SaveNotesState } from '../../src/Notes_Data/notes_state.js';
import { makeBlockId } from '../../src/Notes_Data/notes_format.js';
import { calloutTidy, calloutHolders, calloutMembers, calloutCanHold } from './Callout/callout_members.js';
import { columnsTidy, columnsHolders, blockUnits } from './Columns/columns_members.js';
import { setCaret, getSelectionOffsets } from '../Writing_Engine/caret.js';
import { createNoteHistory } from '../Writing_Engine/note_history.js';
import { showToast } from '../../src/Common/toast.js';
import { renderBlockList, renderBlockPreview, isTypingBlock } from './block_list.js';
import { headingRaw } from './Heading/heading_block.js';
import { createBlockPicker } from './block_menu.js';
import { startEditFocus, refreshEditFocus } from './Block_Frame/edit_focus.js';
import { headingNumbers, headingNumberStyle, figureNumbers, figureNumberStyle, equationNumbers, equationNumberStyles, tableNumbers, tableNumberStyle } from '../Writing_Engine/numbering.js';
import { setActiveFigureTags, setActiveEquationTags, setActiveTableTags, setActiveCitations } from '../Writing_Engine/Math/math_engine.js';
import { makeCiteLabeler } from '../../Library/cite_render.js';
import { drawReferences } from '../../Library/references_section.js';
import '../../Library/cite_card.js'; // a click on a citation opens a card about the paper
import '../../Library/pdf_links.js'; // a [link](pdf:key#id) copied in the PDF reader opens the paper at that spot
import { ComputeCalloutNumbers, SetActiveCalloutNumbers, GetCalloutNumbering } from './Callout/callout_numbering.js';
import { startMathPreview } from '../Writing_Engine/Math/math_preview.js';
import { blocksFromFiles } from '../Image_Store/image_input.js';

const EDITOR_SAVE_DELAY_MS = 300;

let edNote = null;        // the open note (the object inside NotesState)
let edHolder = null;      // where the blocks are drawn
let edBlocks = [];        // the blocks shown (the note's own list, or one waiting empty block)
let edEditable = false;
let edWriting = false;    // true while this file saves (so the page doesn't redraw itself)
let edTimer = null;
const edHistory = createNoteHistory();
let edStable = '[]';      // the blocks as they were after the last finished step (JSON)
let edBurst = false;      // a burst of typing is going on (it is one undo step)
let edBurstTimer = null;
const ED_BURST_MS = 800;

// ---------- undo / redo ----------

// Where the cursor is: { id, pos } (block id + raw position), or null
function edCaretNow() {
  const active = document.activeElement;
  const box = active && edHolder && edHolder.contains(active) ? active.closest('[data-block-id]') : null;
  if (!box) return null;
  const sel = getSelectionOffsets(active);
  return { id: box.dataset.blockId, pos: sel ? sel.start : 0 };
}

function edEndBurst() {
  clearTimeout(edBurstTimer);
  if (edBurst && edNote) edStable = JSON.stringify(edNote.blocks);
  edBurst = false;
}

// Call BEFORE a block change (new, move, join, delete …): it becomes one undo step
function edBefore() {
  if (!edNote) return;
  edEndBurst();
  edHistory.record({ blocks: JSON.stringify(edNote.blocks), focus: edCaretNow() });
}

function edApplySnapshot(snap) {
  const blocks = JSON.parse(snap.blocks);
  edNote.blocks.splice(0, edNote.blocks.length, ...blocks);
  edStable = snap.blocks;
  edCommit();
  edDraw();
  const target = snap.focus && edNote.blocks.find(b => b.id === snap.focus.id);
  if (target) edFocus(target, snap.focus.pos);
}

export function undoNote() {
  if (!edNote || !edEditable) return;
  edEndBurst();
  const back = edHistory.undo({ blocks: JSON.stringify(edNote.blocks), focus: edCaretNow() });
  if (back) edApplySnapshot(back);
}

export function redoNote() {
  if (!edNote || !edEditable) return;
  edEndBurst();
  const again = edHistory.redo({ blocks: JSON.stringify(edNote.blocks), focus: edCaretNow() });
  if (again) edApplySnapshot(again);
}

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

// Pieces from paste_split.js → blocks (an Obsidian callout → a callout block + the blocks inside it; a callout
// inside a callout: its title as a bold line, then its blocks)
function edPiecesToBlocks(pieces) {
  const one = p => (p.type === 'heading' ? { id: makeBlockId(), type: 'heading', level: `h${p.level}`, title: p.title }
    : p.type === 'equation' ? { id: makeBlockId(), type: 'equation', tex: p.tex }
    : p.type === 'code' ? { id: makeBlockId(), type: 'code', title: 'Code', language: p.language, code: p.code }
    : p.type === 'table' ? { id: makeBlockId(), type: 'table', content: p.content, hasBorder: false }
    : p.type === 'image' ? { id: makeBlockId(), type: 'image', url: p.url, caption: p.caption || '', width: 100, hasBorder: false }
    : p.type === 'mermaid' ? { id: makeBlockId(), type: 'mermaid', code: p.code, caption: '', allowNumbering: true }
      : { id: makeBlockId(), type: 'text', content: p.content });
  // an Obsidian callout (paste_split.js) → a callout block + the blocks inside it (a callout inside a callout:
  // its title as a bold line, then its blocks)
  const flat = kids => kids.flatMap(k => (k.type === 'callout' ? [...(k.title ? [{ type: 'text', content: `**${k.title}**` }] : []), ...flat(k.children || [])]
    : k.type === 'heading' ? [{ type: 'text', content: `**${k.title}**` }] : [k])); // (no headings inside a callout)
  const made = pieces.flatMap((p) => {
    if (p.type !== 'callout') return [one(p)];
    const inside = flat(p.children || []).map(one).filter(calloutCanHold);
    const box = { id: makeBlockId(), type: 'block', env: p.env || 'Note', title: p.title || '', members: inside.map(x => x.id), rows: inside.map(x => [x.id]) };
    if (p.collapsible) box.collapsible = true;
    if (p.collapsed) box.collapsed = true;
    return [box, ...inside];
  });
  return made;
}

// Pasted Markdown / LaTeX → a whole note's blocks (the "+" box's Paste: a new note from Obsidian text …)
export function blocksFromPastedText(text) {
  const blocks = edPiecesToBlocks(splitPastedText(text)).filter(b => b.type !== 'text' || String(b.content || '').trim());
  calloutTidy(blocks);
  return blocks;
}

function edElementOf(block) {
  return edHolder ? edHolder.querySelector(`[data-block-id="${CSS.escape(block.id || '')}"]`) : null;
}

let edRefsTimer = null;
let edNumbers = null; // heading numbers of the open note (made again at every redraw)
let edFigures = { byBlock: new Map(), byTag: new Map() }; // figure numbers / tags of the open note
let edTables = { byBlock: new Map(), byTag: new Map() }; // table numbers / tags ($\table{tag}$)
let edEquations = { byBlock: new Map(), byTag: new Map() }; // equation numbers / tags (\eq{tag})

function edDraw() {
  if (!edHolder) return;
  edNumbers = null;
  SetActiveCalloutNumbers(ComputeCalloutNumbers(edNote.blocks, GetCalloutNumbering(edNote))); // "Theorem 1" …
  edFigures = figureNumbers(edNote);                                // "Fig: 3", and $\fig{tag}$ → "[Fig. 3]"
  setActiveFigureTags(edFigures.byTag);
  edEquations = equationNumbers(edNote);                            // "(2)", "(2a)", and $\eq{tag}$ → "Eq. 2"
  setActiveEquationTags(edEquations.byTag);
  edTables = tableNumbers(edNote);                                  // "Table 2: …", and $\table{tag}$ → "Table 2"
  setActiveTableTags(edTables.byTag);
  setActiveCitations(makeCiteLabeler(edNote));                      // $\cite{key}$ → [1] / (Einstein et al., 1935) (Library step 2)
  const tidied = calloutTidy(edNote.blocks);
  if (columnsTidy(edNote.blocks) || tidied) edCommit(); // blocks of callouts / Columns kept in place // blocks inside callouts in place, old callout text kept (callout_members.js)
  edHolder.innerHTML = '';
  if (!edNote.blocks.length) {
    edBlocks = [{ id: makeBlockId(), type: 'text', content: '' }]; // waiting: not in the note yet
  } else {
    edBlocks = edNote.blocks;
  }
  edHolder.appendChild(renderBlockList(edBlocks, edContext));
  drawReferences(edHolder, edNote); // the References list after the last block (Library step 3)
  window.dispatchEvent(new Event('texidian-blocks-drawn')); // (the block selection is marked again)
  edHint();
  refreshEditFocus();
}

// Put the cursor in a block: where = 'start' | 'end' | a raw-text position
const edFocusInside = new WeakSet(); // new callouts whose text block gets the cursor
function edFocus(block, where) {
  if (block && edFocusInside.has(block) && calloutMembers(block).length) { // "> " made it: type in its text block
    edFocusInside.delete(block);
    const first = edNote.blocks.find(b => b.id === calloutMembers(block)[0]);
    if (first) { edFocus(first, 'end'); return; }
  }
  const box = edElementOf(block);
  if (!box) return;
  const el = box.contentEditable === 'true' ? box : box.querySelector('[data-focus-target]'); // equations: their TeX
  if (!el) return;
  if (el.dataset.focusTarget === 'plain') { // e.g. a picture: select it, no text cursor
    el.focus({ preventScroll: true });
    box.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (el !== box) box.classList.add('is-editing'); // show it first: a hidden box can't take the cursor
  el.focus({ preventScroll: true });
  const raw = block.type === 'heading' ? headingRaw(block)
    : block.type === 'equation' ? String(block.tex != null ? block.tex : (block.content || ''))
      : block.type === 'code' ? String(block.code != null ? block.code : (block.content || ''))
        : (block.type === 'table' || block.type === 'tables') ? String(block.content != null ? block.content : (block.table || '')) : String(block.content || '');
  const markLen = block.type === 'heading' ? headingRaw({ ...block, title: '' }).length : 0;
  const pos = where === 'end' ? raw.length : (where === 'start' ? markLen : Math.min(where, raw.length));
  setCaret(el, pos);
  box.scrollIntoView({ block: 'nearest' });
}

// After the blocks' order or number changed: save, redraw, put the cursor back
function edRestructure(focusBlock, where) {
  edCommit();
  edStable = JSON.stringify(edNote.blocks); // the step is finished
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

function edNewPicture(url) {
  return { type: 'image', url, caption: '', width: 100, hasBorder: false };
}

// ---------- what the blocks ask for ----------

const edContext = {
  get editable() { return edEditable; },

  // Heading numbers (Writing_Engine/numbering.js): '1.2. ' or ''
  headingNumber(block) {
    if (!edNote) return '';
    if (!edNumbers) edNumbers = headingNumbers(edNote);
    return edNumbers.get(block.id) || '';
  },
  // Text colours used in this note ("light|dark"), newest first — saved in the note (Notes.json)
  noteColours() {
    return edNote && Array.isArray(edNote.textColors) ? edNote.textColors.slice() : [];
  },
  addNoteColour(pair) {
    if (!edNote || !pair) return;
    const list = Array.isArray(edNote.textColors) ? edNote.textColors.filter(c => c !== pair) : [];
    edNote.textColors = [pair, ...list].slice(0, 24);
    edCommit();
  },
  // Figures (images …): the block's number label ('' when not numbered), the note's style (Notes.json)
  figureLabel(block) {
    return edFigures.byBlock.get(block.id) || '';
  },
  figureStyle() {
    return figureNumberStyle(edNote);
  },
  setFigureStyle(block, style) {
    if (!edNote) return;
    edEnsureInNote(block);
    edNote.figureNumbering = style;
    edRestructure(block, 'end');
  },
  // Equations: the block's numbers { label, lines } and the note's two styles { level1, level2 }
  equationNumber(block) {
    return edEquations.byBlock.get(block.id) || { label: '', lines: null };
  },
  equationStyles() {
    return equationNumberStyles(edNote);
  },
  // Tables: the block's number label ('' when not numbered), the note's style (Notes.json)
  tableLabel(block) {
    return edTables.byBlock.get(block.id) || '';
  },
  tableStyle() {
    return tableNumberStyle(edNote);
  },
  setTableStyle(block, style) {
    if (!edNote) return;
    edEnsureInNote(block);
    edNote.tableNumbering = style;
    edRestructure(block, 'end');
  },
  // Callouts (owner, 2026-12-22): the note's blocks, a block drawn for reading, the blocks inside a callout
  noteBlocks() {
    return edNote ? edNote.blocks : [];
  },
  previewBlock(block) {
    return renderBlockPreview(block, edContext);
  },
  setCalloutMembers(callout, ids) {
    if (!edNote) return;
    edBefore();
    edEnsureInNote(callout);
    const list = edNote.blocks;
    const chosen = ids.map(id => list.find(b => b.id === id)).filter(b => b && b !== callout && calloutCanHold(b));
    chosen.forEach((b) => list.splice(list.indexOf(b), 1));
    list.splice(list.indexOf(callout) + 1, 0, ...chosen); // right after the callout, in the note's order
    callout.members = chosen.map(b => b.id);
    edRestructure(null);
    const box = edElementOf(callout);
    const view = box && box.querySelector('[data-focus-target]');
    if (view) view.focus({ preventScroll: true });
  },
  // Columns (owner, 2026-12-24): these blocks are its columns — they move right after it, in this order
  setColumnsMembers(cols, ids) {
    if (!edNote) return;
    edBefore();
    edEnsureInNote(cols);
    const old = Array.isArray(cols.members) ? cols.members.length : 0;
    cols.members = ids.filter(id => id !== cols.id);
    cols.rows = [cols.members.slice()];
    if (cols.members.length !== old) cols.rowRatios = [cols.members.map(() => 1)]; // new count: equal widths
    if ('layout' in cols) delete cols.layout;
    columnsTidy(edNote.blocks);
    edRestructure(null);
    const box = edElementOf(cols);
    const card = box && box.querySelector('[data-focus-target]');
    if (card) card.focus({ preventScroll: true });
  },
  focusBlock(block) {
    edFocus(block, 'end');
  },
  // after a \label{} was written: the tag list again (text drawn from now on links to it)
  refreshEquationTags() {
    if (!edNote) return;
    edEquations = equationNumbers(edNote);
    setActiveEquationTags(edEquations.byTag);
  },
  setEquationStyle(block, level, style) {
    if (!edNote) return;
    edEnsureInNote(block);
    edNote.equationNumbering = { ...equationNumberStyles(edNote), [level]: style };
    edRestructure(block, 'end');
  },
  // Draw the whole note again (numbers changed), keeping this block selected
  redrawAll(block) {
    if (!edNote) return;
    edEnsureInNote(block);
    edRestructure(block, 'end');
  },
  numberStyle(level) {
    return headingNumberStyle(edNote, level);
  },
  // The heading strip's numbering controls: the style of one level, saved in the note (notes file)
  setNumberStyle(block, level, style) {
    if (!edNote) return;
    edEnsureInNote(block);
    edNote.autoNumbering = { ...(edNote.autoNumbering || {}), [level]: style };
    edRestructure(block, 'end'); // saves (counts as a change to the note) and draws the numbers again
  },

  changed(block) {
    if (!edNote) return; // (a late change after the note closed — e.g. a Desmos picture still being made: its data is already in the note)
    if (!edBurst) { // the first change of a burst of typing: remember the state before it
      edHistory.record({ blocks: edStable, focus: edCaretNow() });
      edBurst = true;
    }
    clearTimeout(edBurstTimer);
    edBurstTimer = setTimeout(edEndBurst, ED_BURST_MS);
    edEnsureInNote(block);
    edHint();
    clearTimeout(edTimer);
    edTimer = setTimeout(edCommit, EDITOR_SAVE_DELAY_MS);
    clearTimeout(edRefsTimer); // the References list follows the typing (a moment later)
    edRefsTimer = setTimeout(() => { if (edHolder && edNote) drawReferences(edHolder, edNote); }, 500);
  },

  // A small change to one block's settings (e.g. its PDF "Breakable" switch): one undo step, saved
  updateBlock(block, apply) {
    edBefore();
    edEnsureInNote(block);
    apply();
    edStable = JSON.stringify(edNote.blocks);
    edCommit();
  },

  newBlockAfter(block) {
    edBefore();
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
    edBefore();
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
    } else if (['equation', 'code', 'table', 'tables', 'block', 'theorem'].includes(prev.type)) {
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
    edBefore();
    const next = edBlocks[edBlocks.indexOf(block) + 1];
    if (!next || !(next.type === 'text' || !next.type)) return;
    const at = String(block.content || '').length;
    block.content = String(block.content || '') + String(next.content || '');
    edNote.blocks.splice(edNote.blocks.indexOf(next), 1);
    edRestructure(block, at);
  },

  // "#…" + Space at the start of line `lineIndex` of a text block
  lineToHeading(block, lineIndex, level, rest) {
    edBefore();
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
  // `fresh` may be a list of blocks (e.g. several pasted pictures); the cursor goes to the first
  insertInText(block, pos, fresh) {
    edBefore();
    edEnsureInNote(block);
    const list = Array.isArray(fresh) ? fresh : [fresh];
    list.forEach((b) => { if (!b.id) b.id = makeBlockId(); if (calloutCanHold(b) === false && 'withText' in b) edFocusInside.add(b); });
    fresh = list[list.length - 1];
    const raw = String(block.content || '');
    const pieces = [];
    if (raw.slice(0, pos).trim()) { block.content = raw.slice(0, pos).replace(/\n$/, ''); pieces.push(block); }
    pieces.push(...list);
    if (fresh.type !== 'text') pieces.push(edNewText(raw.slice(pos).replace(/^\n/, '')));
    else if (raw.slice(pos)) fresh.content = raw.slice(pos).replace(/^\n/, '');
    edNote.blocks.splice(edNote.blocks.indexOf(block), 1, ...pieces);
    edRestructure(list[0], 'start');
  },

  // Pictures pasted into a text block (files from the clipboard): the selected text goes, and one
  // picture block per picture goes in at the cursor (the text splits around them)
  // An SVG asks first: "Editable SVG" → an SVG block, "Plain picture" → a picture block (owner, 2026-12-24)
  async pastePictures(block, start, end, files) {
    const made = await blocksFromFiles(files);
    if (!made.length) return;
    const raw = String(block.content || '');
    block.content = raw.slice(0, start) + raw.slice(end);
    this.insertInText(block, start, made.map(m => (m.type === 'svg' ? { type: 'svg', code: m.code, caption: '', allowNumbering: true } : edNewPicture(m.url))));
  },

  // More pictures for a picture block (e.g. three files dropped on it): new picture blocks after it
  addPicturesAfter(block, refs) {
    edBefore();
    edEnsureInNote(block);
    const made = refs.map(url => ({ id: makeBlockId(), ...edNewPicture(url) }));
    edNote.blocks.splice(edNote.blocks.indexOf(block) + 1, 0, ...made);
    edRestructure(made[made.length - 1], 'start');
  },

  // Pasted Markdown / LaTeX split into pieces (paste_split.js) replacing raw[start…end] of a text block:
  // the text before the cursor joins the first piece, the text after joins the last (or follows it)
  pasteBlocks(block, start, end, pieces) {
    edBefore();
    edEnsureInNote(block);
    const raw = String(block.content || '');
    const before = raw.slice(0, start);
    const after = raw.slice(end);
    const made = edPiecesToBlocks(pieces);
    const out = [];
    if (made[0].type === 'text') made[0].content = before + made[0].content;
    else if (before.trim()) out.push(edNewText(before.replace(/\n$/, '')));
    out.push(...made);
    const last = made[made.length - 1];
    let focus = last;
    let where = 'end';
    if (last.type === 'text' && pieces[pieces.length - 1].type !== 'callout') { where = last.content.length; last.content += after; }
    else { focus = edNewText(after.replace(/^\n/, '')); where = 'start'; out.push(focus); }
    block.content = out[0].type === 'text' ? out[0].content : block.content;
    if (out[0].type === 'text') out[0] = Object.assign(block, { content: out[0].content }); // keep the block's id
    const holder = calloutHolders(edNote.blocks).get(block.id);
    if (holder) { // pasted inside a callout: everything stays inside it (headings / callouts → bold lines)
      for (let k = out.length - 1; k >= 0; k--) {
        const x = out[k];
        if (x.type === 'heading') out[k] = { id: x.id, type: 'text', content: `**${x.title || ''}**` };
        else if (x.type === 'block' || x.type === 'theorem') { if (x.title) out[k] = { id: x.id, type: 'text', content: `**${x.title}**` }; else out.splice(k, 1); }
        else if (!calloutCanHold(x)) out.splice(k, 1);
      }
      if (!out.includes(focus)) { focus = out[out.length - 1]; where = 'end'; }
      const m = holder.members || [];
      const at = m.indexOf(block.id);
      holder.members = [...m.slice(0, at), ...out.map(x => x.id), ...m.slice(at + 1)];
      holder.rows = holder.members.map(x => [x]);
    }
    edNote.blocks.splice(edNote.blocks.indexOf(block), 1, ...out);
    edRestructure(focus === made[0] && out[0] === block ? block : focus, where);
  },

  // Several lines pasted into a heading: the blocks go in after it (the heading stays as it is)
  pasteAfter(block, pieces) {
    insertBlocksIntoOpenNote(edPiecesToBlocks(pieces), block.id);
  },

  // "+ Add block" in the gap before block number `index`: the picker row opens in that gap
  openMenuAt(index, gapEl) {
    const picker = createBlockPicker({ onPick: (fresh) => {
      edBefore();
      fresh.id = makeBlockId();
      const shown = edBlocks[index];
      const at = shown && edNote.blocks.includes(shown) ? edNote.blocks.indexOf(shown) : edNote.blocks.length;
      const add = [fresh];
      if (fresh.type !== 'text' && !(edNote.blocks[at] && edNote.blocks[at].type === 'text')) add.push(edNewText());
      edNote.blocks.splice(at, 0, ...add);
      if (fresh.withText) edFocusInside.add(fresh); // a new callout: the cursor goes into its text line
      edRestructure(fresh, 'start');
    }, onClose: (picked) => { if (!picked) edDraw(); } });
    gapEl.replaceWith(picker);
    picker._focusFirst();
  },

  // Remove a block (e.g. Backspace in an empty equation); the cursor goes to the block above
  removeBlock(block) {
    if (!edNote.blocks.includes(block)) return;
    edBefore();
    const above = edNeighbour(block, -1);
    const target = above || edNeighbour(block, 1);
    edNote.blocks.splice(edNote.blocks.indexOf(block), 1);
    edRestructure(target, above ? 'end' : 'start');
  },

  // Enter in a heading: keep `keep`, move `rest` into a new text block below
  splitHeading(block, keep, rest) {
    edBefore();
    block.title = keep;
    const next = edNote.blocks[edNote.blocks.indexOf(block) + 1];
    if (!rest && next && next.type === 'text' && !next.content) { edRestructure(next, 'start'); return; } // the empty one below
    const fresh = edNewText(rest);
    edNote.blocks.splice(edNote.blocks.indexOf(block) + 1, 0, fresh);
    edRestructure(fresh, 'start');
  },

  // A heading becomes a text block with this text (e.g. Backspace in an empty heading)
  // The "H1 ▾" button on a heading
  setHeadingLevel(block, n) {
    edBefore();
    block.level = `h${Math.min(6, Math.max(1, n))}`;
    edRestructure(block, 'end');
  },

  // The block's action bar (edit mode): 'up' | 'down' | 'duplicate' | 'delete' | 'done'
  blockAction(block, act) {
    if (act === 'done') { // ✓: stop editing this block
      edEndBurst();
      const box = edElementOf(block);
      if (box && typeof box._finishEditing === 'function') box._finishEditing(); // e.g. an equation: close its TeX
      if (document.activeElement && edHolder.contains(document.activeElement)) document.activeElement.blur();
      return;
    }
    edBefore();
    edEnsureInNote(block);
    const list = edNote.blocks;
    const i = list.indexOf(block);
    if (act === 'up' || act === 'down') { // a callout moves with its blocks; a block inside moves within it
      const holder = calloutHolders(list).get(block.id) || columnsHolders(list).get(block.id);
      if (holder) { // a callout's block / a column: moves among its group
        const m = holder.members;
        const k = m.indexOf(block.id);
        const j = act === 'up' ? k - 1 : k + 1;
        if (j >= 0 && j < m.length) {
          [m[k], m[j]] = [m[j], m[k]];
          if (Array.isArray(holder.rows) && holder.rows.length === 1) holder.rows = [m.slice()];
          calloutTidy(list); columnsTidy(list); edRestructure(block, 'end');
        }
        return;
      }
      const units = blockUnits(list);
      const u = units.findIndex(x => x[0] === block);
      const v = act === 'up' ? u - 1 : u + 1;
      if (u < 0 || v < 0 || v >= units.length) return;
      [units[u], units[v]] = [units[v], units[u]];
      list.splice(0, list.length, ...units.flat());
      edRestructure(block, 'end');
    } else if (act === 'duplicate') {
      const copy = { ...JSON.parse(JSON.stringify(block)), id: makeBlockId() };
      delete copy.members; // a copied callout starts empty (a block is in one callout only)
      delete copy.rows;
      list.splice(i + 1, 0, copy);
      edRestructure(copy, 'end');
    } else if (act === 'delete') {
      const above = edNeighbour(block, -1);
      const target = above || edNeighbour(block, 1);
      list.splice(i, 1);
      edRestructure(target, above ? 'end' : 'start');
      showToast('Block deleted — Ctrl+Z brings it back');
    }
  },

  headingToText(block, raw, caret) {
    edBefore();
    const text = edNewText(raw);
    edNote.blocks.splice(edNote.blocks.indexOf(block), 1, text);
    edRestructure(text, caret);
  },
};

// ---------- start / stop ----------

// Show (and edit, if `editable`) the blocks of `note` inside `holder`
export function mountBlockEditor(holder, note, { editable }) {
  flushBlockEditor();
  if (edNote !== note) { edHistory.clear(); edBurst = false; } // a different note: its own history
  edHolder = holder;
  edNote = note;
  edEditable = Boolean(editable);
  if (!Array.isArray(edNote.blocks)) edNote.blocks = [];
  edStable = JSON.stringify(edNote.blocks);
  startMathPreview(); // the maths preview strip above a block while typing in $…$
  startEditFocus();   // the edited block's tool strip, kept on screen
  edDraw();
}

// Reading ↔ editing changed: draw again (typing is saved first)
export function setBlockEditorEditable(editable) {
  flushBlockEditor();
  edEditable = Boolean(editable);
  edDraw();
}

// The block last clicked or typed in (per note) — where a picture snipped from a PDF goes
let edLastBlockId = '';
document.addEventListener('focusin', (e) => {
  const el = e.target.closest && e.target.closest('.note-page [data-block-id]');
  if (el && edNote) edLastBlockId = el.getAttribute('data-block-id');
});
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest && e.target.closest('.note-page [data-block-id]');
  if (el && edNote) edLastBlockId = el.getAttribute('data-block-id');
});

// Put a new block into the open note: after the block last clicked there (else at the end); undo takes it
// back. → the block, or null when no note is open in editing. (Library step 5: a snip from a PDF.)
export function insertIntoOpenNote(fields) {
  if (!edNote || !edHolder) return null;
  edBefore();
  const after = edNote.blocks.find(b => b && b.id === edLastBlockId);
  const block = { id: makeBlockId(), ...fields };
  // after a callout's / Columns' last block when the one clicked holds others
  let at = after ? edNote.blocks.indexOf(after) + 1 : edNote.blocks.length;
  while (at < edNote.blocks.length && after && (calloutHolders(edNote.blocks).get(edNote.blocks[at].id) === after || columnsHolders(edNote.blocks).get(edNote.blocks[at].id) === after)) at++;
  edNote.blocks.splice(at, 0, block);
  edRestructure(block, 'start');
  return block;
}

// ---------- several blocks at once (Block_Ops/: selection, copy / cut / paste, duplicate, move, delete; owner,
// 2026-12-24; the old app's E_Note_Ops). Every change here is one step for Ctrl+Z. ----------

// The open note and its blocks (null when no note is open)
export function openNoteForOps() {
  return edNote && edHolder ? { note: edNote, editable: edEditable } : null;
}

// These ids + the blocks inside any callout / Columns block among them, in the note's order
export function withMemberIds(ids) {
  if (!edNote) return [];
  const set = new Set(ids);
  const list = edNote.blocks;
  let grew = true;
  while (grew) {
    grew = false;
    list.forEach((b) => {
      if (!set.has(b.id)) return;
      [...calloutMembers(b), ...(Array.isArray(b.members) && !calloutMembers(b).length ? b.members : [])].forEach((m) => { if (!set.has(m)) { set.add(m); grew = true; } });
    });
  }
  return list.filter(b => set.has(b.id)).map(b => b.id);
}

export function removeBlocksFromOpenNote(ids) {
  if (!edNote || !ids.length) return;
  edBefore();
  const gone = new Set(ids);
  const list = edNote.blocks;
  const first = list.findIndex(b => gone.has(b.id));
  const keep = list.filter(b => !gone.has(b.id));
  keep.forEach((b) => { // callouts / Columns forget members that went
    if (Array.isArray(b.members)) b.members = b.members.filter(m => !gone.has(m));
    if (Array.isArray(b.rows)) b.rows = b.rows.map(r => (Array.isArray(r) ? r.filter(m => !gone.has(m)) : r));
  });
  list.splice(0, list.length, ...keep);
  calloutTidy(list); columnsTidy(list);
  const target = list[Math.min(Math.max(0, first), list.length - 1)] || null;
  edRestructure(target, 'start');
}

// Put blocks in after the block with afterId (its group, when it holds others), else at the end
export function insertBlocksIntoOpenNote(blocks, afterId = '') {
  if (!edNote || !blocks.length) return;
  edBefore();
  const list = edNote.blocks;
  const after = list.find(b => b && b.id === afterId);
  let at = after ? list.indexOf(after) + 1 : list.length;
  while (at < list.length && after && (calloutHolders(list).get(list[at].id) === after || columnsHolders(list).get(list[at].id) === after)) at++;
  list.splice(at, 0, ...blocks);
  calloutTidy(list); columnsTidy(list);
  edRestructure(blocks[blocks.length - 1], 'end');
}

// Draw the open note again (e.g. its citation style changed from the floating toolbar)
export function redrawOpenNote() {
  if (!edHolder || !edNote) return;
  flushBlockEditor();
  edDraw();
}

export function unmountBlockEditor() {
  flushBlockEditor();
  edHolder = null;
  edNote = null;
  edBlocks = [];
}

window.addEventListener('pagehide', flushBlockEditor);
document.addEventListener('focusout', () => { if (edTimer) edCommit(); edEndBurst(); }); // leaving a block saves at once

// Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z and Ctrl+Shift+↑ ↓ while a note is open for editing
// (not in other boxes, e.g. a dialog)
document.addEventListener('keydown', (e) => {
  if (!edNote || !edEditable || !edHolder || !document.body.classList.contains('note-open')) return;
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const active = document.activeElement;
  if (active && (active.closest('.tx-dialog, .tx-menu') || (/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)))) return;
  // a block with its own undo (a Desmos graph) is selected / has the focus: Ctrl+Z is its own, never the note's
  // (owner, 2026-12-26: Ctrl+Z on a Desmos graph undid the note and removed the block with its work)
  if ((active && active.closest && active.closest('.blk-dsm')) || document.querySelector('.blk-list.is-editing .blk-dsm.is-editing')) return;
  const key = e.key.toLowerCase();
  if (key === 'z' && !e.shiftKey) { e.preventDefault(); undoNote(); }
  else if (key === 'y' || (key === 'z' && e.shiftKey)) { e.preventDefault(); redoNote(); }
  else if (e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
    const box = active && edHolder.contains(active) ? active.closest('[data-block-id]') : null;
    const block = box && edBlocks.find(b => b.id === box.dataset.blockId);
    if (block) { e.preventDefault(); edContext.blockAction(block, e.key === 'ArrowUp' ? 'up' : 'down'); }
  }
}, true);
window.addEventListener('beforeunload', flushBlockEditor);
