// image_grid.js — the picture grid inside a picture block (step 9d): several pictures as one figure.
// Same data as the old app (so old grids open):
//   block.gridOn = true, block.grid = { cols, rows (1…6), fit: 'cover' | 'contain',
//     colRatios: [..], rowRatios: [..] (relative sizes), cells: [ { src, caption, mw, mh, gone, fitPercent } ] }
//   cells go row by row; a merged cell spans mw columns × mh rows, the cells it covers are `gone`.
// Editing (the block selected, edit mode):
//   - Columns / Rows − n + (pictures are never lost: it won't shrink below the pictures there are)
//   - Fill (pictures fill their cell, edges cut) / Fit (whole picture shown) · Same sizes (ratios back to 1:1)
//   - drag the thin lines between columns / rows to make them wider / taller
//   - click a cell to choose it; Ctrl / Shift + click (or "Select more" on phones) chooses several;
//     Merge joins a rectangle of chosen cells into one, Unmerge splits it again
//   - chosen cell: Upload, Clear, picture size − % + inside the cell; "+ Picture" in an empty cell;
//     drop pictures on a cell, or paste with the block selected (they fill the chosen / empty cells)
//   - a small caption under each picture, e.g. "(a) …" ($maths$ works)

import { imageUrl } from '../../Image_Store/image_store.js';
import { formatInline } from '../../Writing_Engine/inline_format.js';
import { icon } from '../../../src/Common/icons.js';
import { showToast } from '../../../src/Common/toast.js';

export const IMAGE_GRID_CSS = `
  .blk-img-grid { position: relative; display: grid; gap: 6px; width: 100%; --cell-h: 170px; }
  @media (max-width: 520px) { .blk-img-grid { --cell-h: 110px; gap: 4px; } }
  .blk-img-cell { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; margin: 0;
    border-radius: 7px; overflow: hidden; background: var(--surface); }
  .blk-img-cellpic { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .blk-img-cell img { display: block; max-width: 100%; max-height: 100%; }
  .blk-img-cell figcaption { padding: 2px 6px; text-align: center; font: 11.5px var(--font-note); color: var(--text-secondary); }
  .blk-img-cell figcaption:empty { display: none; }
  .blk-img-cellcap { display: none; width: 100%; box-sizing: border-box; padding: 3px 6px; border: none; border-top: 1px solid var(--border);
    background: var(--card); color: var(--text); font: 11.5px var(--font-note); text-align: center; outline: none; }
  .blk-img-cellcap:focus { background: var(--accent-soft); }
  .blk-img-celladd { display: none; align-items: center; gap: 4px; height: 26px; padding: 0 10px; border-radius: 999px; cursor: pointer;
    border: 1px dashed var(--accent); background: none; color: var(--accent); font: 600 11.5px var(--font-ui); }
  .blk-img-celladd:hover { background: var(--accent-soft); }
  .blk-img-cell.is-empty .blk-img-cellpic { border: 1.5px dashed var(--border); border-radius: 7px; }
  .blk-item:focus-within .blk-img-cell.is-chosen { box-shadow: 0 0 0 2.5px var(--accent); }
  .blk-img-cell.is-drop { box-shadow: 0 0 0 2.5px var(--accent); background: var(--accent-soft); }
  .blk-img-div { display: none; position: absolute; z-index: 2; touch-action: none; }
  .blk-img-div::after { content: ''; position: absolute; border-radius: 999px; background: var(--accent); opacity: 0.55; }
  .blk-img-div:hover::after { opacity: 1; }
  .blk-img-div.is-col { top: 0; bottom: 0; width: 14px; margin-left: -7px; cursor: col-resize; }
  .blk-img-div.is-col::after { top: 20%; bottom: 20%; left: 5px; width: 4px; }
  .blk-img-div.is-row { left: 0; right: 0; height: 14px; margin-top: -7px; cursor: row-resize; }
  .blk-img-div.is-row::after { left: 20%; right: 20%; top: 5px; height: 4px; }
  .blk-item:focus-within .blk-img-div { display: block; }
  .blk-item:focus-within .blk-img-cellcap { display: block; }
  .blk-item:focus-within .blk-img-cell figcaption { display: none; }
  .blk-item:focus-within .blk-img-cell.is-empty .blk-img-celladd { display: inline-flex; }
  .blk-img-gridtools { display: none; flex-direction: column; align-items: center; gap: 6px; width: 100%; }
  .blk-item:focus-within .blk-img-gridtools { display: flex; }
  .blk-img-gridrow { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 6px; }
  .blk-img-hint { font-size: 11px; color: var(--text-dim); text-align: center; }
  .blk-img-btn:disabled { opacity: 0.4; cursor: default; }
  .blk-img-btn:disabled:hover { border-color: var(--border); color: var(--text); }
`;

const GRID_MAX = 6;

function gridRatios(arr, n) {
  return Array.from({ length: n }, (_, i) => {
    const v = Number(Array.isArray(arr) ? arr[i] : 1);
    return Number.isFinite(v) && v > 0 ? v : 1;
  });
}

// A tidy grid from whatever is stored (the old app's normalizeGrid)
export function normalizeImageGrid(raw) {
  const cols = Math.max(1, Math.min(GRID_MAX, Number(raw && raw.cols) || 2));
  const rows = Math.max(1, Math.min(GRID_MAX, Number(raw && raw.rows) || 2));
  const old = raw && Array.isArray(raw.cells) ? raw.cells : [];
  const cells = [];
  for (let i = 0; i < cols * rows; i++) {
    const prev = old[i] || {};
    const fit = Number(prev.fitPercent);
    cells.push({
      src: prev.src || '',
      caption: prev.caption ? String(prev.caption) : '',
      mw: prev.gone ? 1 : Math.max(1, Number(prev.mw) || 1),
      mh: prev.gone ? 1 : Math.max(1, Number(prev.mh) || 1),
      gone: Boolean(prev.gone),
      fitPercent: Number.isFinite(fit) ? Math.max(10, Math.min(100, fit)) : 100,
    });
  }
  return {
    cols, rows, fit: raw && raw.fit === 'contain' ? 'contain' : 'cover',
    colRatios: gridRatios(raw && raw.colRatios, cols), rowRatios: gridRatios(raw && raw.rowRatios, rows), cells,
  };
}

// ---------- changing the grid ----------

// Every grid square (r, c) the chosen cells cover → the rectangle they make, or null
function gridMergeRect(grid, chosen) {
  if (chosen.size < 2) return null;
  const seen = new Set();
  let rMin = Infinity, rMax = -Infinity, cMin = Infinity, cMax = -Infinity;
  for (const i of chosen) {
    const cell = grid.cells[i];
    if (!cell || cell.gone) continue;
    const r0 = Math.floor(i / grid.cols);
    const c0 = i % grid.cols;
    for (let r = r0; r < r0 + cell.mh; r++) {
      for (let c = c0; c < c0 + cell.mw; c++) {
        seen.add(`${r},${c}`);
        rMin = Math.min(rMin, r); rMax = Math.max(rMax, r); cMin = Math.min(cMin, c); cMax = Math.max(cMax, c);
      }
    }
  }
  if (seen.size !== (rMax - rMin + 1) * (cMax - cMin + 1)) return null; // not a full rectangle
  return { rMin, rMax, cMin, cMax };
}

// Join a rectangle into its top-left cell (it keeps the picture — at most one, see gridAction — and the first caption)
function gridMerge(grid, rect) {
  const origin = grid.cells[rect.rMin * grid.cols + rect.cMin];
  let src = origin.src;
  let caption = origin.caption;
  for (let r = rect.rMin; r <= rect.rMax; r++) {
    for (let c = rect.cMin; c <= rect.cMax; c++) {
      const cell = grid.cells[r * grid.cols + c];
      if (!src && cell.src) src = cell.src;
      if (!caption && cell.caption) caption = cell.caption;
      if (cell !== origin) Object.assign(cell, { src: '', caption: '', mw: 1, mh: 1, gone: true, fitPercent: 100 });
    }
  }
  Object.assign(origin, { src, caption, mw: rect.cMax - rect.cMin + 1, mh: rect.rMax - rect.rMin + 1, gone: false });
}

function gridUnmerge(grid, chosen) {
  let done = false;
  chosen.forEach((i) => {
    const cell = grid.cells[i];
    if (!cell || cell.gone || (cell.mw === 1 && cell.mh === 1)) return;
    const r0 = Math.floor(i / grid.cols);
    const c0 = i % grid.cols;
    for (let r = r0; r < r0 + cell.mh; r++) {
      for (let c = c0; c < c0 + cell.mw; c++) grid.cells[r * grid.cols + c].gone = false;
    }
    cell.mw = 1; cell.mh = 1;
    done = true;
  });
  return done;
}

// New size: pictures and captions keep their reading order (merges are undone). false if they wouldn't fit.
function gridResize(grid, cols, rows) {
  const filled = grid.cells.filter(c => !c.gone && (c.src || c.caption));
  if (filled.length > cols * rows) return false;
  const old = grid.cells;
  grid.cells = Array.from({ length: cols * rows }, (_, i) => {
    const keep = filled[i];
    return { src: keep ? keep.src : '', caption: keep ? keep.caption : '', mw: 1, mh: 1, gone: false, fitPercent: keep ? keep.fitPercent : 100 };
  });
  grid.colRatios = Array.from({ length: cols }, (_, i) => (cols === grid.cols ? grid.colRatios[i] : 1));
  grid.rowRatios = Array.from({ length: rows }, (_, i) => (rows === grid.rows ? grid.rowRatios[i] : 1));
  grid.cols = cols;
  grid.rows = rows;
  return old !== grid.cells;
}

// Put pictures into the grid: the chosen cell first (if any), then the empty cells after it.
// Returns how many didn't fit.
export function gridPutPictures(grid, refs, startAt = -1) {
  const open = grid.cells.map((c, i) => i).filter(i => !grid.cells[i].gone);
  const order = startAt >= 0 ? [startAt, ...open.filter(i => i > startAt && !grid.cells[i].src), ...open.filter(i => i < startAt && !grid.cells[i].src)]
    : open.filter(i => !grid.cells[i].src);
  let n = 0;
  order.forEach((i) => { if (n < refs.length) grid.cells[i].src = refs[n++]; });
  return refs.length - n;
}

// ---------- drawing ----------

function gridEscape(text) {
  return String(text).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}

// The grid itself. state = { chosen: Set of cell indexes } (edit mode only)
export function drawImageGrid(grid, { editable = false, state = null } = {}) {
  const el = document.createElement('div');
  el.className = 'blk-img-grid';
  let html = '';
  grid.cells.forEach((cell, i) => {
    if (cell.gone) return;
    const r = Math.floor(i / grid.cols);
    const c = i % grid.cols;
    const mw = Math.min(cell.mw, grid.cols - c);
    const mh = Math.min(cell.mh, grid.rows - r);
    const url = cell.src ? imageUrl(cell.src) : '';
    const pct = cell.fitPercent || 100;
    const pic = url
      ? `<img src="${gridEscape(url)}" alt="" loading="lazy" draggable="false" style="width:${pct}%;height:${pct}%;object-fit:${grid.fit}">`
      : (editable ? `<button type="button" class="blk-img-celladd" data-cell-add="${i}">${icon('plus', 12)} Picture</button>` : '');
    const chosen = state && state.chosen.has(i) ? ' is-chosen' : '';
    html += `<figure class="blk-img-cell${url ? '' : ' is-empty'}${chosen}" data-cell="${i}" style="grid-column:${c + 1} / span ${mw};grid-row:${r + 1} / span ${mh}">
      <div class="blk-img-cellpic">${pic}</div>
      <figcaption>${cell.caption ? formatInline(cell.caption, 0) : ''}</figcaption>
      ${editable ? `<input type="text" class="blk-img-cellcap" data-cell-cap="${i}" placeholder="(${String.fromCharCode(97 + Math.min(25, i))}) caption" value="${gridEscape(cell.caption || '')}">` : ''}
    </figure>`;
  });
  if (editable) { // the lines between columns / rows, to drag
    for (let k = 1; k < grid.cols; k++) html += `<div class="blk-img-div is-col" data-div-col="${k}" title="Drag: column width"></div>`;
    for (let k = 1; k < grid.rows; k++) html += `<div class="blk-img-div is-row" data-div-row="${k}" title="Drag: row height"></div>`;
  }
  el.innerHTML = html;
  sizeImageGrid(el, grid);
  return el;
}

// Column widths / row heights from the ratios, and the drag lines on the borders between them
export function sizeImageGrid(el, grid) {
  const rowMean = grid.rowRatios.reduce((a, b) => a + b, 0) / grid.rows;
  el.style.gridTemplateColumns = grid.colRatios.map(v => `${v}fr`).join(' ');
  el.style.gridTemplateRows = grid.rowRatios.map(v => `calc(var(--cell-h) * ${(v / rowMean).toFixed(3)})`).join(' ');
  const colSum = grid.colRatios.reduce((a, b) => a + b, 0);
  const rowSum = grid.rowRatios.reduce((a, b) => a + b, 0);
  el.querySelectorAll('[data-div-col]').forEach((line) => {
    const k = Number(line.dataset.divCol);
    line.style.left = `${(grid.colRatios.slice(0, k).reduce((a, b) => a + b, 0) / colSum) * 100}%`;
  });
  el.querySelectorAll('[data-div-row]').forEach((line) => {
    const k = Number(line.dataset.divRow);
    line.style.top = `${(grid.rowRatios.slice(0, k).reduce((a, b) => a + b, 0) / rowSum) * 100}%`;
  });
}

// The grid's tool rows (edit mode)
export function drawGridTools(grid, state) {
  const chosen = [...state.chosen].filter(i => grid.cells[i] && !grid.cells[i].gone);
  const one = chosen.length === 1 ? grid.cells[chosen[0]] : null;
  const canMerge = Boolean(gridMergeRect(grid, state.chosen));
  const canUnmerge = chosen.some(i => grid.cells[i].mw > 1 || grid.cells[i].mh > 1);
  const tools = document.createElement('div');
  tools.className = 'blk-img-gridtools';
  tools.innerHTML = `
    <div class="blk-img-gridrow">
      <span class="blk-img-width" title="Columns"><button type="button" data-grid="cols-">−</button><span>${grid.cols} col</span><button type="button" data-grid="cols+">+</button></span>
      <span class="blk-img-width" title="Rows"><button type="button" data-grid="rows-">−</button><span>${grid.rows} row</span><button type="button" data-grid="rows+">+</button></span>
      <button type="button" class="blk-img-btn is-small" data-grid="fit" title="Fill: pictures fill their cell (edges cut) · Fit: the whole picture shows">${grid.fit === 'cover' ? 'Fill' : 'Fit'}</button>
      <button type="button" class="blk-img-btn is-small" data-grid="same" title="All columns and rows the same size">Same sizes</button>
    </div>
    <div class="blk-img-gridrow">
      <button type="button" class="blk-img-btn is-small${state.more ? ' is-on' : ''}" data-grid="more" title="Choose several cells by tapping them">Select more</button>
      <button type="button" class="blk-img-btn is-small" data-grid="merge"${canMerge ? '' : ' disabled'}>Merge</button>
      <button type="button" class="blk-img-btn is-small" data-grid="unmerge"${canUnmerge ? '' : ' disabled'}>Unmerge</button>
      ${one ? `<button type="button" class="blk-img-btn is-small" data-grid="upload">${icon('upload', 13)} Upload</button>
      ${one.src ? `<button type="button" class="blk-img-btn is-small" data-grid="clear">Clear</button>
      <span class="blk-img-width" title="Picture size inside the cell"><button type="button" data-grid="size-">−</button><span>${one.fitPercent || 100} %</span><button type="button" data-grid="size+">+</button></span>` : ''}` : ''}
    </div>
    <div class="blk-img-hint">${chosen.length ? `${chosen.length} cell${chosen.length > 1 ? 's' : ''} chosen` : 'Click a cell to choose it'} · Ctrl / Shift + click chooses several · drop or paste pictures into cells</div>`;
  return tools;
}

// A grid tool button was pressed. Returns 'upload' when the caller should open the file chooser,
// true when the grid changed, false otherwise.
export function gridAction(grid, state, what) {
  const chosen = [...state.chosen].filter(i => grid.cells[i] && !grid.cells[i].gone);
  const one = chosen.length === 1 ? grid.cells[chosen[0]] : null;
  if (what === 'cols-' || what === 'cols+' || what === 'rows-' || what === 'rows+') {
    const cols = Math.max(1, Math.min(GRID_MAX, grid.cols + (what === 'cols-' ? -1 : what === 'cols+' ? 1 : 0)));
    const rows = Math.max(1, Math.min(GRID_MAX, grid.rows + (what === 'rows-' ? -1 : what === 'rows+' ? 1 : 0)));
    if (cols === grid.cols && rows === grid.rows) return false;
    if (!gridResize(grid, cols, rows)) { showToast('Not enough cells for the pictures there are — clear some first', 'error'); return false; }
    state.chosen.clear();
    return true;
  }
  if (what === 'fit') { grid.fit = grid.fit === 'cover' ? 'contain' : 'cover'; return true; }
  if (what === 'same') { grid.colRatios = grid.colRatios.map(() => 1); grid.rowRatios = grid.rowRatios.map(() => 1); return true; }
  if (what === 'more') { state.more = !state.more; return 'redraw'; }
  if (what === 'merge') {
    const rect = gridMergeRect(grid, state.chosen);
    if (!rect) return false;
    let pictures = 0;
    for (let r = rect.rMin; r <= rect.rMax; r++) for (let c = rect.cMin; c <= rect.cMax; c++) if (grid.cells[r * grid.cols + c].src) pictures++;
    if (pictures > 1) { showToast('Only one of the cells to merge may have a picture — clear the others first', 'error'); return false; }
    gridMerge(grid, rect);
    state.chosen = new Set([rect.rMin * grid.cols + rect.cMin]);
    return true;
  }
  if (what === 'unmerge') { const done = gridUnmerge(grid, state.chosen); state.chosen.clear(); return done; }
  if (what === 'upload') return 'upload';
  if (!one) return false;
  if (what === 'clear') { one.src = ''; one.fitPercent = 100; return true; }
  if (what === 'size-' || what === 'size+') {
    one.fitPercent = Math.max(10, Math.min(100, (one.fitPercent || 100) + (what === 'size-' ? -10 : 10)));
    return true;
  }
  return false;
}

// Choosing cells: plain click = just this one; Ctrl / Shift / "Select more" = add or remove it
export function gridChoose(state, index, add) {
  if (add || state.more) {
    if (state.chosen.has(index)) state.chosen.delete(index); else state.chosen.add(index);
  } else {
    state.chosen = new Set([index]);
  }
}

// Dragging a line between columns (kind 'col') or rows ('row'): k = the line's number (1…).
// Moves only the two neighbours' sizes; calls onMove() while dragging and onEnd() at the end.
export function gridDragLine(grid, gridEl, kind, k, startEvent, { onMove, onEnd }) {
  const ratios = kind === 'col' ? grid.colRatios : grid.rowRatios;
  const box = gridEl.getBoundingClientRect();
  const sum = ratios.reduce((a, b) => a + b, 0);
  const before = ratios.slice(0, k - 1).reduce((a, b) => a + b, 0);
  const pair = ratios[k - 1] + ratios[k];
  const line = startEvent.target;
  line.setPointerCapture(startEvent.pointerId);
  const move = (ev) => {
    const frac = kind === 'col' ? (ev.clientX - box.left) / box.width : (ev.clientY - box.top) / box.height;
    const inPair = (frac * sum - before) / pair;
    const left = Math.max(0.15, Math.min(0.85, inPair));
    ratios[k - 1] = Math.round(left * pair * 100) / 100;
    ratios[k] = Math.round((pair - ratios[k - 1]) * 100) / 100;
    onMove();
  };
  const end = () => {
    line.removeEventListener('pointermove', move);
    line.removeEventListener('pointerup', end);
    line.removeEventListener('pointercancel', end);
    onEnd();
  };
  line.addEventListener('pointermove', move);
  line.addEventListener('pointerup', end);
  line.addEventListener('pointercancel', end);
}
