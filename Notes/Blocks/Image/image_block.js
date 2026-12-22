// image_block.js — the picture block (step 9c). Same fields as the old app's image block:
//   { type: 'image', url: 'asset:<hash>', caption, width: 10…100 (% of the note's width),
//     hasBorder, allowNumbering, tag, gridOn, grid }   (old notes may use `content` for the picture)
// The picture itself lives once in the notes file (Image_Store/image_store.js).
// Edit mode:
//   - empty block: "Upload picture" button; or paste (Ctrl+V) or drop a picture on it
//   - click the picture to select the block; then: drag the round handle on its right edge to make it
//     narrower / wider (snaps to 5 %), or use − / + ; "Border" frame on/off; "Replace" picks another
//     picture; Ctrl+V / drop replaces it too
//   - caption under the picture ($maths$ and **bold** etc. work; shown formatted when not typing)
//   - keys while selected: Backspace / Delete = remove the block (Ctrl+Z brings it back),
//     Enter = text block below, ↑ / ↓ = block above / below
// Reading mode: just the picture, centred, and its caption.
// A picture grid (several pictures in one block, old notes: gridOn + grid) is shown; editing the
// grid comes in step 9d. Figure numbering (allowNumbering, tag) is kept for the numbering step.

import { imageUrl, imageBytes } from '../../Image_Store/image_store.js';
import { imagesFromFiles, imageFilesIn, chooseImageFiles } from '../../Image_Store/image_input.js';
import { formatInline } from '../../Writing_Engine/inline_format.js';
import { icon } from '../../../src/Common/icons.js';

export const IMAGE_CSS = `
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
  .blk-item:focus-within .blk-img-tools { display: flex; }
  .blk-item:focus-within .blk-img-capin { display: block; }
  .blk-item:focus-within .blk-img-handle { display: block; }
  .blk-item:focus-within .blk-img-cap { display: none; }
  .blk-img-tools { flex-wrap: wrap; justify-content: center; align-items: center; gap: 6px; }
  .blk-img-width { display: inline-flex; align-items: center; gap: 2px; height: 28px; padding: 0 3px; border-radius: 999px;
    border: 1px solid var(--border); background: var(--card); font: 600 11.5px var(--font-ui); color: var(--text-secondary); }
  .blk-img-width button { width: 22px; height: 22px; border: none; border-radius: 50%; background: none; color: var(--text); cursor: pointer; font: 700 14px var(--font-ui); }
  .blk-img-width button:hover { background: var(--card-hover); }
  .blk-img-width span { min-width: 40px; text-align: center; }
  .blk-img-size { font-size: 11px; color: var(--text-dim); }
  .blk-img-capin { width: min(100%, 560px); box-sizing: border-box; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--card); color: var(--text); font: 13.5px var(--font-note); text-align: center; outline: none; }
  .blk-img-capin:focus { border-color: var(--accent); }
  .blk-img-handle { position: absolute; top: 50%; right: -7px; width: 12px; height: 44px; margin-top: -22px; border-radius: 999px;
    background: var(--accent); border: 2px solid var(--surface); cursor: ew-resize; touch-action: none; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3); }
  /* picture grid (old notes; editing in step 9d) */
  .blk-img-grid { display: grid; gap: 6px; width: 100%; }
  .blk-img-cell { display: flex; flex-direction: column; min-width: 0; min-height: 0; border-radius: 7px; overflow: hidden; background: var(--surface); }
  .blk-img-cell .blk-img-cellpic { flex: 1; min-height: 60px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .blk-img-cell img { width: 100%; height: 100%; display: block; }
  .blk-img-cell figcaption { padding: 2px 6px; text-align: center; font: 11px var(--font-ui); color: var(--text-secondary); }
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
  if (!url) return '<div class="blk-img-missing">Picture not found in this notes file</div>';
  const img = document.createElement('img');
  img.src = url;
  img.alt = alt || 'Picture';
  img.loading = 'lazy';
  img.draggable = false;
  return img.outerHTML;
}

// The old app's grid: cols × rows cells (row-major), column / row size ratios, merged cells
// (mw × mh, the covered ones marked `gone`), cell fit 'cover' | 'contain', sub-captions
function imgGridHtml(grid) {
  const cols = Math.max(1, Math.min(6, Number(grid.cols) || 2));
  const rows = Math.max(1, Math.min(6, Number(grid.rows) || 2));
  const ratio = (arr, n) => Array.from({ length: n }, (_, i) => {
    const v = Number(Array.isArray(arr) ? arr[i] : 1);
    return Number.isFinite(v) && v > 0 ? v : 1;
  });
  const fit = grid.fit === 'contain' ? 'contain' : 'cover';
  const cells = Array.isArray(grid.cells) ? grid.cells : [];
  let html = '';
  for (let i = 0; i < cols * rows; i++) {
    const cell = cells[i] || {};
    if (cell.gone) continue;
    const r = Math.floor(i / cols);
    const c = i % cols;
    const mw = Math.max(1, Math.min(cols - c, Number(cell.mw) || 1));
    const mh = Math.max(1, Math.min(rows - r, Number(cell.mh) || 1));
    const pct = Math.max(10, Math.min(100, Number(cell.fitPercent) || 100));
    const url = cell.src ? imageUrl(cell.src) : '';
    const pic = url ? `<img src="${url}" alt="" loading="lazy" draggable="false" style="object-fit:${fit};width:${pct}%;height:${pct}%">` : '';
    const cap = cell.caption ? `<figcaption>${formatInline(String(cell.caption), 0)}</figcaption>` : '';
    html += `<figure class="blk-img-cell" style="margin:0;grid-column:${c + 1} / span ${mw};grid-row:${r + 1} / span ${mh}"><div class="blk-img-cellpic">${pic}</div>${cap}</figure>`;
  }
  const colT = ratio(grid.colRatios, cols).map(v => `${v}fr`).join(' ');
  const rowT = ratio(grid.rowRatios, rows).map(v => `minmax(80px, ${v}fr)`).join(' ');
  return `<div class="blk-img-grid" style="grid-template-columns:${colT};grid-template-rows:${rowT}">${html}</div>`;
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

  function draw() {
    const src = imgSrc(block);
    const isGrid = Boolean(block.gridOn && block.grid);
    stage.innerHTML = '';
    if (!src && !isGrid) {
      if (!editable) return; // reading mode: an empty picture block shows nothing
      stage.innerHTML = `<div class="blk-img-empty">${icon('image', 26)}
        <button type="button" class="blk-img-btn is-primary" data-do="upload">${icon('upload', 14)} Upload picture</button>
        <span>or paste (Ctrl+V) or drop a picture here</span></div>`;
      return;
    }
    const frame = document.createElement('div');
    frame.className = `blk-img-frame${block.hasBorder ? ' has-border' : ''}`;
    frame.style.width = `${imgWidth(block)}%`;
    frame.innerHTML = isGrid ? imgGridHtml(block.grid) : imgPicture(src, block.caption);
    if (editable) {
      const handle = document.createElement('div');
      handle.className = 'blk-img-handle';
      handle.title = 'Drag to make it narrower or wider';
      frame.appendChild(handle);
    }
    stage.appendChild(frame);
    const cap = document.createElement('figcaption');
    cap.className = 'blk-img-cap';
    cap.innerHTML = block.caption ? formatInline(String(block.caption), 0) : '';
    stage.appendChild(cap);
    if (!editable) return;
    const tools = document.createElement('div');
    tools.className = 'blk-img-tools';
    tools.innerHTML = `
      <span class="blk-img-width" title="Width (% of the note)"><button type="button" data-do="narrower" aria-label="Narrower">−</button>
        <span>${imgWidth(block)} %</span><button type="button" data-do="wider" aria-label="Wider">+</button></span>
      <button type="button" class="blk-img-btn is-small${block.hasBorder ? ' is-on' : ''}" data-do="border">Border</button>
      ${isGrid ? '' : `<button type="button" class="blk-img-btn is-small" data-do="upload">${icon('upload', 13)} Replace</button>
      <span class="blk-img-size">${imgSizeText(src)}</span>`}`;
    stage.appendChild(tools);
    const capIn = document.createElement('input');
    capIn.type = 'text';
    capIn.className = 'blk-img-capin';
    capIn.placeholder = 'Caption (optional — $maths$ works)';
    capIn.value = block.caption || '';
    stage.appendChild(capIn);
  }

  function setWidth(n, redraw = true) {
    const w = Math.max(IMAGE_MIN_WIDTH, Math.min(100, Math.round(n / 5) * 5));
    if (w === imgWidth(block)) return;
    block.width = w;
    changed();
    if (redraw) { draw(); stage.focus({ preventScroll: true }); }
  }

  // new pictures from files: fill / replace this block (more than one: the others go in new blocks below)
  async function takeFiles(files) {
    const refs = await imagesFromFiles(files);
    if (!refs.length) return;
    block.url = refs[0];
    delete block.content;
    changed();
    draw();
    stage.focus({ preventScroll: true });
    if (refs.length > 1 && ctx && ctx.addPicturesAfter) ctx.addPicturesAfter(block, refs.slice(1));
  }

  draw();
  if (!editable) return el;

  stage.addEventListener('click', async (e) => {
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
  });

  // caption typing
  stage.addEventListener('input', (e) => {
    if (!e.target.classList.contains('blk-img-capin')) return;
    block.caption = e.target.value;
    stage.querySelector('.blk-img-cap').innerHTML = block.caption ? formatInline(block.caption, 0) : '';
    changed();
  });

  // keys while the picture (not the caption box) is selected
  stage.addEventListener('keydown', (e) => {
    if (e.target.classList.contains('blk-img-capin')) {
      if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); stage.focus({ preventScroll: true }); }
      return;
    }
    if (e.target !== stage || !ctx) return;
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); ctx.blockAction(block, 'delete'); }
    else if (e.key === 'Enter') { e.preventDefault(); ctx.goNextOrNew(block); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); ctx.goPrev(block); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); ctx.goNext(block); }
  });

  // paste or drop a picture onto the block: fill / replace it
  stage.addEventListener('paste', (e) => {
    if (e.target.classList.contains('blk-img-capin')) return;
    const files = imageFilesIn(e.clipboardData);
    if (!files.length) return;
    e.preventDefault();
    takeFiles(files);
  });
  stage.addEventListener('dragover', (e) => {
    if (![...(e.dataTransfer.types || [])].includes('Files')) return;
    e.preventDefault();
    stage.classList.add('is-drop');
  });
  stage.addEventListener('dragleave', () => stage.classList.remove('is-drop'));
  stage.addEventListener('drop', (e) => {
    stage.classList.remove('is-drop');
    const files = imageFilesIn(e.dataTransfer);
    if (!files.length) return;
    e.preventDefault();
    takeFiles(files);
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
