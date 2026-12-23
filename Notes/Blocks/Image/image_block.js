// image_block.js — the picture block (step 9c). Same fields as the old app's image block:
//   { type: 'image', url: 'asset:<hash>', caption, width: 10…100 (% of the note's width),
//     hasBorder, allowNumbering, tag, gridOn, grid }   (old notes may use `content` for the picture)
// The picture itself lives once in the notes file (Image_Store/image_store.js).
// Edit mode:
//   - empty block: "Upload picture" button; or paste (Ctrl+V) or drop a picture on it
//   - click the picture to select the block; then: drag the round handle on its right edge to make it
//     narrower / wider (snaps to 5 %), or use − / + ; "Border" frame on/off; "Replace" picks another
//     picture; Ctrl+V / drop replaces it too. These tools sit in the block's strip row (el._barTools).
//   - under one image (owner): [Fig No.] numbering on/off · [1, 2, 3 ▾] the note's figure numbering style
//     (note.figureNumbering, Notes.json) · [Tag (no spacing)] (block.tag; $\fig{tag}$ in the note → "[Fig. 3]",
//     a click goes to the image) · [Caption]. Shown: "Fig. 3: caption" (or "Fig. 3"). Grids too.
//   - keys while selected: Backspace / Delete = remove the block (Ctrl+Z brings it back),
//     Enter = text block below, ↑ / ↓ = block above / below
// Reading mode: just the picture, centred, and its caption.
// "Grid" turns the block into a picture grid (several pictures as one figure; image_grid.js) and back.
// Figure numbering (allowNumbering, tag) is kept for the numbering step.

import { imageUrl, imageBytes, imageData } from '../../Image_Store/image_store.js';
import { imagesFromFiles, imageFilesIn, chooseImageFiles, blocksFromFiles, imageIsSvgFile, imageSvgText } from '../../Image_Store/image_input.js';
import { formatInline } from '../../Writing_Engine/inline_format.js';
import { icon } from '../../../src/Common/icons.js';
import { showToast } from '../../../src/Common/toast.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { FIGURE_STYLES_LIST } from '../../Writing_Engine/numbering.js';
import { IMAGE_GRID_CSS, normalizeImageGrid, drawImageGrid, drawGridTools, gridAction, gridChoose, gridPutPictures, gridDragLine, sizeImageGrid, gridAuto, gridEmptyChosen } from './image_grid.js';

export const IMAGE_CSS = IMAGE_GRID_CSS + `
  .blk-img { margin: 0.5em 0; font-family: var(--font-ui); }
  .blk-img-stage { outline: none; display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .blk-img-frame { position: relative; max-width: 100%; border-radius: 10px; border: 1px solid transparent; padding: 4px; box-sizing: border-box; }
  .blk-img-frame.has-border { border-color: var(--border); background: var(--surface); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }
  .blk-img-frame img { display: block; width: 100%; height: auto; border-radius: 7px; }
  .blk-img-missing { padding: 18px; text-align: center; font-size: 12.5px; color: var(--text-dim); border: 1px dashed var(--border); border-radius: 8px; }
  .blk-img-cap { max-width: 100%; text-align: center; font-family: var(--font-note); font-size: 0.86em; color: var(--text-secondary); line-height: 1.5; }
  .blk-img-cap:empty { display: none; }
  /* the empty block: a drop zone */
  .blk-img-empty { width: 100%; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; gap: 8px;
    padding: 22px 12px; border: 1.5px dashed var(--border); border-radius: 12px; color: var(--text-secondary); font-size: 12.5px; text-align: center; }
  .blk-img-empty > svg { color: var(--accent); }
  .blk-img-stage.is-drop .blk-img-empty, .blk-img-stage.is-drop .blk-img-frame { border-color: var(--accent); background: var(--accent-soft); }
  .blk-img-btn { display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 12px; border-radius: 999px; cursor: pointer;
    border: 1px solid var(--border); background: var(--card); color: var(--text); font: 600 12px var(--font-ui); white-space: nowrap; }
  .blk-img-btn:hover { border-color: var(--accent); color: var(--accent); }
  .blk-img-btn.is-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .blk-img-btn.is-primary:hover { filter: brightness(1.08); color: #fff; }
  .blk-img-btn.is-on { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
  .blk-img-btn.is-small { height: 26px; padding: 0 9px; font-size: 11.5px; }
  /* tools and caption box: only while the block is selected (edit mode) */
  .blk-img-tools, .blk-img-capin, .blk-img-handle { display: none; }
  .blk-item:focus-within .blk-img-tools { display: contents; } /* its buttons flow in the block's strip row */
  .blk-item:focus-within .blk-img-capin { display: block; }
  .blk-item:focus-within .blk-img-handle { display: block; }
  .blk-item:focus-within .blk-img-cap { display: none; }
  .blk-img-tools { flex-wrap: wrap; align-items: center; gap: 4px; margin-left: 4px; }
  .blk-img-tools .blk-img-btn.is-small { height: 24px; }
  .blk-img-tools .blk-img-width { height: 24px; }
  .blk-img-width { display: inline-flex; align-items: center; gap: 2px; height: 28px; padding: 0 3px; border-radius: 999px;
    border: 1px solid var(--border); background: var(--card); font: 600 11.5px var(--font-ui); color: var(--text-secondary); }
  .blk-img-width button { width: 22px; height: 22px; border: none; border-radius: 50%; background: none; color: var(--text); cursor: pointer; font: 700 14px var(--font-ui); }
  .blk-img-width button:hover { background: var(--card-hover); }
  .blk-img-width span { min-width: 40px; text-align: center; }
  .blk-img-size { font-size: 11px; color: var(--text-dim); }
  .blk-img-capin { width: min(100%, 560px); box-sizing: border-box; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--card); color: var(--text); font: 13.5px var(--font-note); text-align: center; outline: none; }
  .blk-img-capin:focus { border-color: var(--accent); }
  .blk-img-figrow { display: none; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px; width: min(100%, 760px); }
  .blk-item:focus-within .blk-img-figrow { display: flex; }
  .blk-img-figrow .blk-img-capin { display: block; flex: 1 1 220px; width: auto; text-align: left; }
  .blk-img-tag { flex: 0 1 150px; min-width: 110px; box-sizing: border-box; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--card); color: var(--text); font: 12.5px var(--font-code); outline: none; }
  .blk-img-tag:focus { border-color: var(--accent); }
  .blk-img-fignum { font-weight: 700; color: var(--text); }
  .blk-img-handle { position: absolute; top: 50%; right: -7px; width: 12px; height: 44px; margin-top: -22px; border-radius: 999px;
    background: var(--accent); border: 2px solid var(--surface); cursor: ew-resize; touch-action: none; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3); }
`;

const IMAGE_MIN_WIDTH = 10;

function imgWidth(block) {
  const n = parseInt(block.width, 10);
  return Number.isFinite(n) && n >= IMAGE_MIN_WIDTH && n <= 100 ? n : 100;
}

function imgSrc(block) {
  return block.url || block.content || '';
}

function imgSizeText(ref) {
  const bytes = imageBytes(ref);
  if (!bytes) return '';
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function imgPicture(src, alt) {
  const url = imageUrl(src);
  if (!url) return '<div class="blk-img-missing">Image not found in this notes file</div>';
  const img = document.createElement('img');
  img.src = url;
  img.alt = alt || 'Image';
  img.loading = 'lazy';
  img.draggable = false;
  return img.outerHTML;
}

export function renderImageBlock(block, ctx) {
  const el = document.createElement('figure');
  el.className = 'blk-img';
  el.contentEditable = 'false';
  const editable = Boolean(ctx && ctx.editable);
  const stage = document.createElement('div');
  stage.className = 'blk-img-stage';
  el.appendChild(stage);
  if (editable) {
    stage.tabIndex = 0;
    stage.dataset.focusTarget = 'plain'; // block_editor: focus it, no text cursor
  }

  const changed = () => { if (ctx) ctx.changed(block); };
  const gridState = { chosen: new Set(), more: false }; // chosen grid cells (edit mode)
  // the grid made tidy before a change (only then: just looking at an old grid changes nothing)
  const gridLive = () => { block.grid = normalizeImageGrid(block.grid); return block.grid; };
  const refocus = () => stage.focus({ preventScroll: true });
  const gridFrame = () => stage.querySelector('.blk-img-frame') || stage;
  // the picture's own tools (width, border, grid, replace) go into the block's tool strip
  const tools = document.createElement('div');
  tools.className = 'blk-img-tools';
  el._barTools = editable ? tools : null;

  function draw() {
    const src = imgSrc(block);
    const isGrid = Boolean(block.gridOn && block.grid);
    stage.innerHTML = '';
    tools.innerHTML = '';
    if (!src && !isGrid) {
      if (!editable) return; // reading mode: an empty picture block shows nothing
      stage.innerHTML = `<div class="blk-img-empty">${icon('image', 26)}
        <button type="button" class="blk-img-btn is-primary" data-do="upload">${icon('upload', 14)} Upload image</button>
        <span>or paste (Ctrl+V) or drop an image here</span></div>`;
      return;
    }
    const frame = document.createElement('div');
    frame.className = `blk-img-frame${block.hasBorder ? ' has-border' : ''}`;
    frame.style.width = `${imgWidth(block)}%`;
    if (isGrid) frame.appendChild(drawImageGrid(normalizeImageGrid(block.grid), { editable, state: gridState }));
    else frame.innerHTML = imgPicture(src, block.caption);
    if (editable) {
      const handle = document.createElement('div');
      handle.className = 'blk-img-handle';
      handle.title = 'Drag to make it narrower or wider';
      frame.appendChild(handle);
    }
    stage.appendChild(frame);
    const cap = document.createElement('figcaption');
    cap.className = 'blk-img-cap';
    cap.innerHTML = imgCaptionHtml();
    stage.appendChild(cap);
    el.toggleAttribute('data-fig-tag', Boolean(String(block.tag || '').trim()));
    if (String(block.tag || '').trim()) el.setAttribute('data-fig-tag', String(block.tag).trim().toLowerCase()); // for $\fig{tag}$ links
    if (!editable) return;
    tools.innerHTML = `
      <span class="blk-img-width" title="Width (% of the note)"><button type="button" data-do="narrower" aria-label="Narrower">−</button>
        <span>${imgWidth(block)} %</span><button type="button" data-do="wider" aria-label="Wider">+</button></span>
      <button type="button" class="blk-img-btn is-small${block.hasBorder ? ' is-on' : ''}" data-do="border">Border</button>
      <button type="button" class="blk-img-btn is-small${isGrid ? ' is-on' : ''}" data-do="grid" title="Several images side by side in this block">${icon('grid', 13)} Grid</button>
      ${isGrid ? '' : `<button type="button" class="blk-img-btn is-small" data-do="upload">${icon('upload', 13)} Replace</button>
      <span class="blk-img-size">${imgSizeText(src)}</span>
      ${imageSvgText(imageData(src)) ? '<button type="button" class="blk-img-btn is-small" data-do="svgcode" title="Turn this into an SVG block: see and edit its code">Edit SVG code</button>' : ''}`}`;
    if (isGrid) stage.appendChild(drawGridTools(normalizeImageGrid(block.grid), gridState));
    // under one image or a grid (owner): [Fig No.] [style ▾] [Tag (no spacing)] [Caption] — the caption
    // goes to the next row on a narrow screen
    const numbered = block.allowNumbering !== false;
    const styleLabel = (FIGURE_STYLES_LIST.find(([k]) => k === (ctx.figureStyle ? ctx.figureStyle() : 'numeric')) || FIGURE_STYLES_LIST[0])[1];
    const row = document.createElement('div');
    row.className = 'blk-img-figrow';
    row.innerHTML = `<button type="button" class="blk-img-btn is-small${numbered ? ' is-on' : ''}" data-fig="toggle" title="Number this figure (Fig. 1, Fig. 2 …)">Fig No.</button>
      <button type="button" class="blk-img-btn is-small" data-fig="style" title="How figures are numbered in this note">${styleLabel} ▾</button>
      <input type="text" class="blk-img-tag" placeholder="Tag (no spacing)" spellcheck="false" autocomplete="off" title="Write $\\fig{tag}$ in the note to link to this figure">
      <input type="text" class="blk-img-capin" placeholder="Caption" autocomplete="off">`;
    row.querySelector('.blk-img-tag').value = block.tag || '';
    row.querySelector('.blk-img-capin').value = block.caption || '';
    stage.appendChild(row);
  }

  // "Fig. 3: caption" (owner, 2026-12-22; just "Fig. 3" without a caption) when the figure is numbered
  function imgCaptionHtml() {
    const label = ctx && typeof ctx.figureLabel === 'function' && block.allowNumbering !== false ? ctx.figureLabel(block) : '';
    const caption = String(block.caption || '').trim();
    const text = caption ? formatInline(caption, 0) : '';
    if (!label) return text;
    return `<span class="blk-img-fignum">Fig. ${label}${caption ? ':' : ''}</span>${caption ? ' ' : ''}${text}`;
  }

  function setWidth(n, redraw = true) {
    const w = Math.max(IMAGE_MIN_WIDTH, Math.min(100, Math.round(n / 5) * 5));
    if (w === imgWidth(block)) return;
    block.width = w;
    changed();
    if (redraw) { draw(); stage.focus({ preventScroll: true }); }
  }

  // new pictures from files: fill / replace this block (more than one: the others go in new blocks below);
  // a grid: they fill cell `cell` (or the chosen one) and then the empty cells
  async function takeFiles(files, cell = -1) {
    // an SVG asks "Editable SVG" or "Plain picture" (owner, 2026-12-24): editable → this block becomes an SVG block
    if (!(block.gridOn && block.grid) && files.some(f => imageIsSvgFile(f))) {
      const made = await blocksFromFiles(files);
      if (!made.length) return;
      if (made[0].type === 'svg') { becomeSvg(made[0].code); return; }
      const urls = made.filter(m => m.type === 'image').map(m => m.url);
      block.url = urls[0];
      delete block.content;
      changed();
      draw();
      if (urls.length > 1 && ctx && ctx.addPicturesAfter) ctx.addPicturesAfter(block, urls.slice(1));
      return;
    }
    const refs = await imagesFromFiles(files);
    if (!refs.length) return;
    if (block.gridOn && block.grid) {
      const start = cell >= 0 ? cell : (gridState.chosen.size === 1 ? [...gridState.chosen][0] : -1);
      const left = gridPutPictures(gridLive(), refs, start);
      if (left) showToast(`${left} image${left > 1 ? 's' : ''} didn't fit — add a row or column first`, 'error');
      changed();
      draw();
      refocus();
      return;
    }
    block.url = refs[0];
    delete block.content;
    changed();
    draw();
    stage.focus({ preventScroll: true });
    if (refs.length > 1 && ctx && ctx.addPicturesAfter) ctx.addPicturesAfter(block, refs.slice(1));
  }

  // this picture block → an SVG block with this code (the caption, tag, number and width stay)
  function becomeSvg(svgCode) {
    block.type = 'svg';
    block.code = String(svgCode || '').trim();
    delete block.url;
    delete block.content;
    delete block.grid;
    delete block.gridOn;
    if (Number(block.width) >= 100) delete block.width;
    changed();
    ctx.redrawAll(block);
  }

  draw();
  if (!editable) return el;

  const onTool = async (e) => {
    const fig = e.target.closest('[data-fig]');
    if (fig) { // Fig No. on / off · the note's figure numbering style
      e.preventDefault();
      if (fig.dataset.fig === 'toggle') {
        block.allowNumbering = block.allowNumbering === false;
        changed();
        ctx.redrawAll(block); // every figure's number may change
      } else {
        const r = fig.getBoundingClientRect();
        const now = ctx.figureStyle ? ctx.figureStyle() : 'numeric';
        openPopupMenu({
          title: 'Figure numbers (this note)', x: r.left, y: r.bottom + 6, keepFocus: true,
          items: FIGURE_STYLES_LIST.map(([k, label]) => ({ key: k, glyph: '#', label, hint: k === now ? 'now' : '' })),
          onPick: key => ctx.setFigureStyle(block, key),
        });
      }
      return;
    }
    const btn = e.target.closest('[data-do]');
    if (!btn) return;
    e.preventDefault();
    const what = btn.dataset.do;
    if (what === 'upload') {
      const files = await chooseImageFiles();
      if (files.length) takeFiles(files);
    } else if (what === 'border') {
      block.hasBorder = !block.hasBorder;
      changed();
      draw();
      stage.focus({ preventScroll: true });
    } else if (what === 'narrower') setWidth(imgWidth(block) - 5);
    else if (what === 'wider') setWidth(imgWidth(block) + 5);
    else if (what === 'grid') gridToggle();
    else if (what === 'svgcode') becomeSvg(imageSvgText(imageData(imgSrc(block))));
  };
  stage.addEventListener('click', onTool); // "Upload picture" in the empty block
  tools.addEventListener('click', onTool); // the tools in the strip

  // Grid on: the picture goes into the first cell. Grid off: the first grid picture shows alone (the
  // grid is kept, so turning it on again brings it back, like the old app)
  function gridToggle() {
    if (!block.gridOn) {
      const grid = normalizeImageGrid(block.grid || { cols: 2, rows: 1 });
      const src = imgSrc(block);
      if (src && !grid.cells.some(c => c.src)) grid.cells[0].src = src;
      block.grid = grid;
      block.gridOn = true;
    } else {
      block.gridOn = false;
      const first = (block.grid.cells || []).find(c => c && !c.gone && c.src);
      if (!imgSrc(block) && first) block.url = first.src;
    }
    gridState.chosen.clear();
    changed();
    draw();
    refocus();
  }

  // the grid's buttons and cells
  stage.addEventListener('click', async (e) => {
    if (!block.gridOn || !block.grid || e.target.closest('[data-do]') || e.target.closest('input')) return;
    const tool = e.target.closest('[data-grid]');
    const add = e.target.closest('[data-cell-add]');
    const cell = e.target.closest('[data-cell]');
    if (tool) {
      e.preventDefault();
      const result = gridAction(gridLive(), gridState, tool.dataset.grid);
      if (result === 'upload') { // Replace: the chosen cell's image
        const files = await chooseImageFiles();
        if (files.length) takeFiles(files);
        return;
      }
      if (result === 'auto') { // the images' own sizes decide the cells' shape
        const sizes = {};
        gridFrame().querySelectorAll('.blk-img-cell').forEach((cell) => {
          const img = cell.querySelector('img');
          if (img && img.naturalWidth) sizes[Number(cell.dataset.cell)] = { w: img.naturalWidth, h: img.naturalHeight };
        });
        if (gridAuto(gridLive(), gridState, sizes)) { changed(); draw(); refocus(); }
        return;
      }
      if (result === true) changed();
      if (result) { draw(); refocus(); }
    } else if (add) {
      e.preventDefault();
      const i = Number(add.dataset.cellAdd);
      gridState.chosen = new Set([i]);
      const files = await chooseImageFiles({ multiple: true });
      if (files.length) takeFiles(files, i);
      else { draw(); refocus(); }
    } else if (cell) {
      gridChoose(gridState, Number(cell.dataset.cell), e.ctrlKey || e.metaKey || e.shiftKey);
      draw();
      refocus();
    }
  });

  // caption typing (the block's caption, or a grid cell's)
  stage.addEventListener('input', (e) => {
    if (e.target.dataset.cellCap !== undefined) {
      const i = Number(e.target.dataset.cellCap);
      const grid = gridLive();
      grid.cells[i].caption = e.target.value;
      const shown = e.target.parentElement.querySelector('figcaption');
      if (shown) shown.innerHTML = e.target.value ? formatInline(e.target.value, 0) : '';
      changed();
      return;
    }
    if (e.target.classList.contains('blk-img-tag')) { // a tag has no spaces
      const clean = e.target.value.replace(/\s+/g, '');
      if (clean !== e.target.value) e.target.value = clean;
      block.tag = clean;
      changed();
      return;
    }
    if (!e.target.classList.contains('blk-img-capin')) return;
    block.caption = e.target.value;
    stage.querySelector('.blk-img-cap').innerHTML = imgCaptionHtml();
    changed();
  });

  // keys while the picture (not the caption box) is selected
  stage.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') { // a caption box
      if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); stage.focus({ preventScroll: true }); }
      return;
    }
    if (e.target !== stage || !ctx) return;
    if ((e.key === 'Backspace' || e.key === 'Delete') && block.gridOn && block.grid && gridState.chosen.size) {
      e.preventDefault(); // chosen grid cells: empty them (not the whole block)
      if (gridEmptyChosen(gridLive(), gridState)) { changed(); draw(); refocus(); }
      return;
    }
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); ctx.blockAction(block, 'delete'); }
    else if (e.key === 'Enter') { e.preventDefault(); ctx.goNextOrNew(block); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); ctx.goPrev(block); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); ctx.goNext(block); }
  });

  // paste or drop a picture onto the block: fill / replace it
  stage.addEventListener('paste', (e) => {
    if (e.target.tagName === 'INPUT') return; // pasting text into a caption box
    const files = imageFilesIn(e.clipboardData);
    if (!files.length) return;
    e.preventDefault();
    takeFiles(files);
  });
  const dropCell = (e) => (block.gridOn ? e.target.closest('[data-cell]') : null);
  const clearDrop = () => stage.querySelectorAll('.is-drop').forEach(n => n.classList.remove('is-drop'));
  stage.addEventListener('dragover', (e) => {
    if (![...(e.dataTransfer.types || [])].includes('Files')) return;
    e.preventDefault();
    clearDrop();
    (dropCell(e) || stage).classList.add('is-drop');
  });
  stage.addEventListener('dragleave', clearDrop);
  stage.addEventListener('drop', (e) => {
    clearDrop();
    const files = imageFilesIn(e.dataTransfer);
    if (!files.length) return;
    e.preventDefault();
    const cell = dropCell(e);
    takeFiles(files, cell ? Number(cell.dataset.cell) : -1);
  });

  // drag a line between grid columns / rows
  stage.addEventListener('pointerdown', (e) => {
    const line = e.target.closest('[data-div-col], [data-div-row]');
    if (!line) return;
    e.preventDefault();
    const gridEl = line.parentElement;
    const kind = line.dataset.divCol ? 'col' : 'row';
    gridDragLine(gridLive(), gridEl, kind, Number(line.dataset.divCol || line.dataset.divRow), e, {
      onMove: () => sizeImageGrid(gridEl, block.grid),
      onEnd: () => changed(),
    });
  });

  // drag the handle: the picture stays centred, so its width = 2 × (pointer − centre)
  stage.addEventListener('pointerdown', (e) => {
    if (!e.target.classList.contains('blk-img-handle')) return;
    e.preventDefault();
    const frame = e.target.parentElement;
    const full = stage.getBoundingClientRect();
    const handle = e.target;
    handle.setPointerCapture(e.pointerId);
    let pct = imgWidth(block);
    const move = (ev) => {
      const centre = full.left + full.width / 2;
      pct = Math.max(IMAGE_MIN_WIDTH, Math.min(100, (2 * (ev.clientX - centre) / full.width) * 100));
      frame.style.width = `${Math.round(pct / 5) * 5}%`;
      const label = stage.querySelector('.blk-img-width span');
      if (label) label.textContent = `${Math.round(pct / 5) * 5} %`;
    };
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      setWidth(pct);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  });

  return el;
}
