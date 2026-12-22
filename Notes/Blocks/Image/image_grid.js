// image_grid.js — the picture grid inside a picture block (step 9d): several pictures as one figure.
// Same data as the old app (so old grids open):
//   block.gridOn = true, block.grid = { cols, rows (1…6), fit: 'cover' | 'contain',
//     colRatios: [..], rowRatios: [..] (relative sizes), cells: [ { src, caption, mw, mh, gone, fitPercent } ] }
//   cells go row by row; a merged cell spans mw columns × mh rows, the cells it covers are `gone`.
// Editing (the block selected, edit mode) — one tool row (owner, 2026-12-22; two full rows on phones):
//   col − n + · row − n + (images are never lost: it won't shrink below the images there are)
//   Same size: cells become squares, one column wide (the grid's width ÷ columns) · Auto: row by
//   row, each row as tall as its tallest image needs (tall merges share out the rest) · Fit: the whole image shows, its shape kept
//   (again: fills the cell) · Multi-select: choose several cells (Merge / Unmerge appear); Same size, Auto and
//   Fit then apply to the chosen cells' columns / rows / cells only (Multi-select off: the whole grid) ·
//   Replace: the chosen cell's image.
//   Backspace / Delete on a chosen cell empties it. Ctrl / Shift + click also chooses several.
//   Drag the thin lines between columns / rows to resize them; "+ Image" in an empty cell; drop or paste
//   images into cells; a small caption box under each cell.
// Sizes: grids made before 2026-12-22 keep their row heights (170 px × ratio) until Same size / Auto is used;
// then grid.sizing = 'unit' and a row is (column width × its ratio) tall. These heights are the IMAGE's:
// a cell's caption is added below it (the row grows), so captions never make the images smaller (owner).
import { imageUrl } from '../../Image_Store/image_store.js';
import { formatInline } from '../../Writing_Engine/inline_format.js';
import { icon } from '../../../src/Common/icons.js';
import { showToast } from '../../../src/Common/toast.js';

export const IMAGE_GRID_CSS = `
  .blk-img-grid { position: relative; display: grid; gap: 6px; width: 100%; --cell-h: 170px; }
  @media (max-width: 520px) { .blk-img-grid { --cell-h: 110px; gap: 4px; } }
  .blk-img-cell { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; margin: 0;
    border-radius: 7px; overflow: hidden; background: var(--surface); }
  .blk-img-cellpic { flex: none; min-height: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; }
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
  .blk-img-gridrow { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 6px; width: 100%; }
  @media (max-width: 640px) { /* phones: two full rows, the buttons stretch */
    .blk-img-gridrow > * { flex: 1 1 auto; justify-content: center; }
    .blk-img-gridrow .blk-img-width { justify-content: space-between; }
  }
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
      fit: prev.fit === 'contain' || prev.fit === 'cover' ? prev.fit : '',
    });
  }
  return {
    cols, rows, fit: raw && raw.fit === 'contain' ? 'contain' : 'cover', sizing: raw && raw.sizing === 'unit' ? 'unit' : '',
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
      ? `<img src="${gridEscape(url)}" alt="" loading="lazy" draggable="false" style="width:${pct}%;height:${pct}%;object-fit:${cell.fit || grid.fit}">`
      : (editable ? `<button type="button" class="blk-img-celladd" data-cell-add="${i}">${icon('plus', 12)} Image</button>` : '');
    const chosen = state && state.chosen.has(i) ? ' is-chosen' : '';
    html += `<figure class="blk-img-cell${url ? '' : ' is-empty'}${chosen}" data-cell="${i}" data-r="${r}" data-mh="${mh}" style="grid-column:${c + 1} / span ${mw};grid-row:${r + 1} / span ${mh}">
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

// Column widths / row heights from the ratios, and the drag lines on the borders between them.
// sizing 'unit': a row is (one column-ratio unit of width × its ratio) tall, so ratio 1 + 1 = a square;
// else (older grids) rows are 170 px (phones 110 px) × their ratio, as before.
export function sizeImageGrid(el, grid) {
  el._grid = grid;
  el.style.gridTemplateColumns = grid.colRatios.map(v => `${v}fr`).join(' ');
  const gap = parseFloat(getComputedStyle(el).rowGap) || 6;
  const width = el.clientWidth;
  if (!width) { requestAnimationFrame(() => { if (el.isConnected && el.clientWidth) sizeImageGrid(el, el._grid); }); }
  // the IMAGE part of each row (owner: captions must not take height from the images)
  let rowPx;
  if (grid.sizing === 'unit') {
    const unit = Math.max(20, (width - gap * (grid.cols - 1)) / grid.colRatios.reduce((a, b) => a + b, 0));
    rowPx = grid.rowRatios.map(v => Math.round(unit * v));
  } else {
    const cellH = parseFloat(getComputedStyle(el).getPropertyValue('--cell-h')) || 170;
    const rowMean = grid.rowRatios.reduce((a, b) => a + b, 0) / grid.rows;
    rowPx = grid.rowRatios.map(v => Math.round(cellH * (v / rowMean)));
  }
  // rows grow with their captions; each image area gets its own height (merged: the rows it spans + gaps)
  el.style.gridTemplateRows = rowPx.map(() => 'auto').join(' ');
  el.querySelectorAll('.blk-img-cell').forEach((cell) => {
    const r = Number(cell.dataset.r) || 0;
    const mh = Number(cell.dataset.mh) || 1;
    const pic = cell.querySelector('.blk-img-cellpic');
    if (!pic) return;
    const px = `${rowPx.slice(r, r + mh).reduce((a, b) => a + b, 0) + gap * (mh - 1)}px`;
    if (mh > 1) { // down several rows: at least that tall, and it grows to fill the room the other rows'
      pic.style.height = '';     // captions add, so there is no empty space above its own caption (owner)
      pic.style.minHeight = px;
      pic.style.flex = '1 1 auto';
    } else {
      pic.style.height = px;
      pic.style.minHeight = '';
      pic.style.flex = '';
    }
  });
  if (!el._sized && typeof ResizeObserver !== 'undefined') { // the note got wider / narrower: sizes follow
    el._sized = true;
    let last = width;
    new ResizeObserver(() => { if (el.clientWidth !== last) { last = el.clientWidth; sizeImageGrid(el, el._grid); } }).observe(el);
  }
  // the drag lines: on the borders between columns, and just above each row's first cell
  const colSum = grid.colRatios.reduce((a, b) => a + b, 0);
  el.querySelectorAll('[data-div-col]').forEach((line) => {
    const k = Number(line.dataset.divCol);
    line.style.left = `${(grid.colRatios.slice(0, k).reduce((a, b) => a + b, 0) / colSum) * 100}%`;
  });
  requestAnimationFrame(() => {
    el.querySelectorAll('[data-div-row]').forEach((line) => {
      const k = Number(line.dataset.divRow);
      const cell = el.querySelector(`.blk-img-cell[data-r="${k}"]`);
      line.style.top = cell ? `${cell.offsetTop - gap / 2}px` : `${(k / grid.rows) * 100}%`;
    });
  });
}

// The grid's tools (edit mode): one row (it wraps; on phones the buttons stretch to fill the rows)
export function drawGridTools(grid, state) {
  const chosen = [...state.chosen].filter(i => grid.cells[i] && !grid.cells[i].gone);
  const one = chosen.length === 1 ? grid.cells[chosen[0]] : null;
  const canMerge = Boolean(gridMergeRect(grid, state.chosen));
  const canUnmerge = chosen.some(i => grid.cells[i].mw > 1 || grid.cells[i].mh > 1);
  const scope = gridScope(grid, state);
  const multi = state.more && chosen.length > 0;
  const fitOn = scope.cells.length > 0 && scope.cells.every(i => (grid.cells[i].fit || grid.fit) === 'contain');
  const tools = document.createElement('div');
  tools.className = 'blk-img-gridtools';
  tools.innerHTML = `<div class="blk-img-gridrow">
      <span class="blk-img-width" title="Columns"><button type="button" data-grid="cols-">−</button><span>${grid.cols} col</span><button type="button" data-grid="cols+">+</button></span>
      <span class="blk-img-width" title="Rows"><button type="button" data-grid="rows-">−</button><span>${grid.rows} row</span><button type="button" data-grid="rows+">+</button></span>
      <button type="button" class="blk-img-btn is-small" data-grid="same" title="Square cells, one column wide${multi ? ' (the chosen cells)' : ''}">Same size</button>
      <button type="button" class="blk-img-btn is-small" data-grid="auto" title="Each row as tall as its images need (column widths stay)${multi ? ' — the chosen cells\' rows' : ''}">Auto</button>
      <button type="button" class="blk-img-btn is-small${fitOn ? ' is-on' : ''}" data-grid="fit" title="Show the whole image, its shape kept (again: fill the cell)${multi ? ' — the chosen cells' : ''}">Fit</button>
      <button type="button" class="blk-img-btn is-small${state.more ? ' is-on' : ''}" data-grid="more" title="Choose several cells (then Merge / Unmerge)">Multi-select</button>
      ${state.more ? `<button type="button" class="blk-img-btn is-small" data-grid="merge"${canMerge ? '' : ' disabled'}>Merge</button>
      <button type="button" class="blk-img-btn is-small" data-grid="unmerge"${canUnmerge ? '' : ' disabled'}>Unmerge</button>` : ''}
      <button type="button" class="blk-img-btn is-small" data-grid="upload"${one ? '' : ' disabled'} title="Replace the chosen cell's image">${icon('upload', 13)} Replace</button>
    </div>`;
  return tools;
}

// What Same size / Auto / Fit work on: with Multi-select on, the chosen cells (their columns and rows);
// otherwise the whole grid
function gridScope(grid, state) {
  const chosen = state.more ? [...state.chosen].filter(i => grid.cells[i] && !grid.cells[i].gone) : [];
  const cells = chosen.length ? chosen : grid.cells.map((c, i) => i).filter(i => !grid.cells[i].gone);
  const cols = new Set();
  const rows = new Set();
  cells.forEach((i) => {
    const cell = grid.cells[i];
    const r0 = Math.floor(i / grid.cols);
    const c0 = i % grid.cols;
    for (let c = c0; c < c0 + (cell.mw || 1) && c < grid.cols; c++) cols.add(c);
    for (let r = r0; r < r0 + (cell.mh || 1) && r < grid.rows; r++) rows.add(r);
  });
  return { cells, cols: [...cols], rows: [...rows] };
}

// A grid tool button was pressed. Returns 'upload' when the caller should open the file chooser,
// 'auto' when the caller should measure the images (gridAuto), true when the grid changed, false otherwise.
export function gridAction(grid, state, what) {
  if (what === 'cols-' || what === 'cols+' || what === 'rows-' || what === 'rows+') {
    const cols = Math.max(1, Math.min(GRID_MAX, grid.cols + (what === 'cols-' ? -1 : what === 'cols+' ? 1 : 0)));
    const rows = Math.max(1, Math.min(GRID_MAX, grid.rows + (what === 'rows-' ? -1 : what === 'rows+' ? 1 : 0)));
    if (cols === grid.cols && rows === grid.rows) return false;
    if (!gridResize(grid, cols, rows)) { showToast('Not enough cells for the images there are — empty some first (Backspace on a chosen cell)', 'error'); return false; }
    state.chosen.clear();
    return true;
  }
  const scope = gridScope(grid, state);
  if (what === 'same') { // squares: the scope's columns 1 unit wide, its rows 1 unit tall
    grid.sizing = 'unit';
    scope.cols.forEach((c) => { grid.colRatios[c] = 1; });
    scope.rows.forEach((r) => { grid.rowRatios[r] = 1; });
    return true;
  }
  if (what === 'auto') return 'auto';
  if (what === 'fit') {
    const allFit = scope.cells.every(i => (grid.cells[i].fit || grid.fit) === 'contain');
    scope.cells.forEach((i) => { grid.cells[i].fit = allFit ? 'cover' : 'contain'; });
    return true;
  }
  if (what === 'more') { state.more = !state.more; if (!state.more && state.chosen.size > 1) state.chosen = new Set([...state.chosen].slice(0, 1)); return 'redraw'; }
  if (what === 'merge') {
    const rect = gridMergeRect(grid, state.chosen);
    if (!rect) return false;
    let pictures = 0;
    for (let r = rect.rMin; r <= rect.rMax; r++) for (let c = rect.cMin; c <= rect.cMax; c++) if (grid.cells[r * grid.cols + c].src) pictures++;
    if (pictures > 1) { showToast('Only one of the cells to merge may have an image — empty the others first (Backspace on a chosen cell)', 'error'); return false; }
    gridMerge(grid, rect);
    state.chosen = new Set([rect.rMin * grid.cols + rect.cMin]);
    return true;
  }
  if (what === 'unmerge') { const done = gridUnmerge(grid, state.chosen); state.chosen.clear(); return done; }
  if (what === 'upload') return state.chosen.size === 1 ? 'upload' : false;
  return false;
}

// sizes: [{ w, h }] of the images (measured by the caller from the drawn grid)
// Auto, row by row (owner, 2026-12-22). sizes: { [cell index]: {w, h} } (the images' own sizes).
// Column widths stay as set. Each row gets the height its tallest image needs at its cell's width (a cell
// across columns counts that wider width), so nothing is cut. A cell down several rows (tall merge): if
// those rows together are too short for it, the missing height is shared out between them.
// Multi-select on: only the chosen cells' rows change.
export function gridAuto(grid, state, sizes) {
  const scope = gridScope(grid, state);
  const rowsIn = new Set(scope.rows);
  const items = [];
  grid.cells.forEach((cell, i) => {
    const s = sizes[i];
    if (!cell || cell.gone || !s || !(s.w > 0 && s.h > 0)) return;
    const r = Math.floor(i / grid.cols);
    const c = i % grid.cols;
    const mw = Math.min(cell.mw || 1, grid.cols - c);
    const mh = Math.min(cell.mh || 1, grid.rows - r);
    const width = grid.colRatios.slice(c, c + mw).reduce((a, b) => a + b, 0); // in column units
    items.push({ r, mh, need: (width * s.h) / s.w });
  });
  if (!items.some(it => [...Array(it.mh).keys()].some(k => rowsIn.has(it.r + k)))) { showToast('Add images first'); return false; }
  const next = grid.rowRatios.slice();
  const clamp = v => Math.round(Math.max(0.2, Math.min(5, v)) * 100) / 100;
  // 1. one-row cells: each row as tall as its tallest image needs
  scope.rows.forEach((r) => {
    const own = items.filter(it => it.mh === 1 && it.r === r).map(it => it.need);
    next[r] = own.length ? Math.max(...own) : 0;
  });
  // 2. tall merges: add the missing height to the chosen rows they cover
  items.filter(it => it.mh > 1).sort((a, b) => b.need - a.need).forEach((it) => {
    const span = [...Array(it.mh).keys()].map(k => it.r + k);
    const have = span.reduce((sum, r) => sum + next[r], 0);
    const free = span.filter(r => rowsIn.has(r));
    if (have < it.need && free.length) free.forEach((r) => { next[r] += (it.need - have) / free.length; });
  });
  scope.rows.forEach((r) => { grid.rowRatios[r] = clamp(next[r] || 1); });
  grid.sizing = 'unit';
  return true;
}

// Backspace / Delete on chosen cells: they become empty (their captions stay)
export function gridEmptyChosen(grid, state) {
  let done = false;
  state.chosen.forEach((i) => { const c = grid.cells[i]; if (c && !c.gone && c.src) { c.src = ''; c.fitPercent = 100; done = true; } });
  return done;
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
