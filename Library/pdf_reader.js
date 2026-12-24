// pdf_reader.js — TeXidian's own PDF reader (owner, 2026-12-24; library step 4a; the old app's N_PDF_Reader/05).
// PDF.js (Library/pdfjs/, Mozilla, Apache-2.0) is loaded the first time a PDF opens. The reader sits in the dock
// panel: attached beside the note (right by default; the note makes room and stays editable), or floating
// (drag it, resize it from its corner) — the panel's own buttons choose.
//   · Fast on big papers: pages are empty boxes until they come near, then drawn one at a time (nearest
//     first); pages far away are freed again. Reading the text runs in PDF.js's background worker.
//   · − / + / Fit width (Ctrl + wheel zooms too), page n / N (type a number to jump), select and copy text,
//     New tab (the browser's own viewer), Download.
//   · Step 5 (owner, 2026-12-24; the old app's N_PDF_Reader/06–07): select text → a small bar: Copy link (paste
//     it into a note: [“quote” — Sigmund 2001, p. 3](pdf:key#id) — clicking it opens the PDF at that spot) and
//     four colours (a lasting highlight; the link is copied too). Click a highlight → Copy link / colour / Remove.
//     ▾ next to Copy link chooses how links read. Marks live in Library.json (pdf_marks.js), never in the PDF.
//   · ✂ Snip (owner, 2026-12-24; the old app's snip): drag a box over a page → Insert into note (a picture block
//     after the block you last clicked in the open note; its caption is a link back to that spot) or Copy (the
//     picture; paste it anywhere). The picture is drawn sharp (3× the page's size), not the screen's copy.
// openPdfReader({ file (a File / Blob), title, key (the paper's key: marks), target (a mark: scroll there and light it) })
//   → closes any reader already open

import { openDockPanel } from '../Notes/Blocks/Block_Frame/dock_panel.js';
import { showToast } from '../src/Common/toast.js';
import { openPopupMenu } from '../src/Common/popup_menu.js';
import { onLibraryChange } from './library_store.js';
import { insertIntoOpenNote } from '../Notes/Blocks/block_editor.js';
import { putImage } from '../Notes/Image_Store/image_store.js';
import { pdfMarksFor, addPdfMark, setPdfMarkColor, removePdfMark, pdfLinkText, pdfLinkStyle, setPdfLinkStyle, PDF_MARK_COLORS, PDF_LINK_STYLES } from './pdf_marks.js';

const PDFR_DIR = 'Library/pdfjs/';
let pdfrLib = null;

const PDFR_CSS = `
  .pdfr { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--bg-secondary, #1a1d29); }
  .pdfr-bar { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; padding: 6px 8px; border-bottom: 1px solid var(--border); background: var(--surface);
    font: 600 11.5px var(--font-ui); color: var(--text-secondary); flex-shrink: 0; }
  .pdfr-bar button { height: 26px; min-width: 26px; padding: 0 8px; border-radius: 7px; border: 1px solid var(--border); background: var(--card); color: var(--text);
    font: 600 11.5px var(--font-ui); cursor: pointer; }
  .pdfr-bar button:hover { border-color: var(--accent); color: var(--accent); }
  .pdfr-bar input { width: 38px; height: 24px; box-sizing: border-box; text-align: center; border-radius: 6px; border: 1px solid var(--border);
    background: var(--card); color: var(--text); font: 600 11.5px var(--font-ui); }
  .pdfr-bar .pdfr-gap { flex: 1; }
  .pdfr-scroll { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 12px; display: flex; flex-direction: column; align-items: center; gap: 12px;
    scrollbar-width: thin; }
  .pdfr-page { position: relative; flex-shrink: 0; background: #fff; box-shadow: 0 1px 6px rgba(0,0,0,0.25); --user-unit: 1;
    --total-scale-factor: calc(var(--scale-factor) * var(--user-unit)); --scale-round-x: 1px; --scale-round-y: 1px; }
  .pdfr-page canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  .pdfr-marks { position: absolute; inset: 0; pointer-events: none; z-index: 0; }
  .pdfr-marks span { position: absolute; border-radius: 2px; mix-blend-mode: multiply; }
  .pdfr-marks span.is-lit { outline: 2px solid #0ea5e9; outline-offset: 1px; animation: pdfr-lit 2.6s ease-out forwards; }
  @keyframes pdfr-lit { 0%, 70% { outline-color: #0ea5e9; } 100% { outline-color: transparent; } }
  .pdfr-selbar { position: fixed; z-index: 245; display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 10px; border: 1px solid var(--border);
    background: var(--card); box-shadow: 0 8px 22px rgba(0,0,0,0.3); }
  .pdfr-selbar button { height: 26px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface); color: var(--text);
    font: 600 11.5px var(--font-ui); cursor: pointer; padding: 0 9px; }
  .pdfr-selbar button.pdfr-dot { width: 22px; height: 22px; padding: 0; border-radius: 50%; border: 2px solid var(--surface); box-shadow: 0 0 0 1px var(--border); }
  .pdfr-selbar button:hover { border-color: var(--accent); }
  .pdfr.is-snip .pdfr-page { cursor: crosshair; }
  .pdfr.is-snip .textLayer { pointer-events: none; }
  .pdfr-bar button.is-on { background: var(--accent); border-color: var(--accent); color: #fff; }
  .pdfr-snipbox { position: absolute; z-index: 3; border: 2px dashed #0ea5e9; background: rgba(14, 165, 233, 0.12); pointer-events: none; }
  .pdfr-msg { padding: 30px 16px; text-align: center; font: 13px var(--font-ui); color: var(--text-secondary); }
  /* PDF.js's text layer (from its pdf_viewer.css): invisible text over the picture, to select and copy */
  .pdfr .textLayer { position: absolute; text-align: initial; inset: 0; overflow: clip; opacity: 1; line-height: 1; letter-spacing: normal;
    word-spacing: normal; text-size-adjust: none; forced-color-adjust: none; transform-origin: 0 0; z-index: 0;
    --min-font-size: 1; --text-scale-factor: calc(var(--total-scale-factor) * var(--min-font-size)); --min-font-size-inv: calc(1 / var(--min-font-size)); }
  .pdfr .textLayer span, .pdfr .textLayer br { color: transparent; position: absolute; white-space: pre; cursor: text; transform-origin: 0% 0%; user-select: text; }
  .pdfr .textLayer > :not(.markedContent), .pdfr .textLayer .markedContent span:not(.markedContent) { z-index: 1; --font-height: 0;
    font-size: calc(var(--text-scale-factor) * var(--font-height)); --scale-x: 1; --rotate: 0deg;
    transform: rotate(var(--rotate)) scaleX(var(--scale-x)) scale(var(--min-font-size-inv)); }
  .pdfr .textLayer .markedContent { display: contents; }
  .pdfr .textLayer ::selection { background: rgba(0, 100, 255, 0.3); color: transparent; }
  .pdfr .textLayer br::selection { background: transparent; }
  .pdfr .textLayer .endOfContent { display: block; position: absolute; inset: 100% 0 0; z-index: 0; cursor: default; user-select: none; }
  .pdfr .textLayer.selecting .endOfContent { top: 0; }
`;

function pdfrStyle() {
  if (document.getElementById('pdfr-style')) return;
  const style = document.createElement('style');
  style.id = 'pdfr-style';
  style.textContent = PDFR_CSS;
  document.head.appendChild(style);
}

async function pdfrLoad() {
  if (pdfrLib) return pdfrLib;
  const base = new URL(PDFR_DIR, document.baseURI).href;
  const lib = await import(`${base}pdf.min.mjs`);
  lib.GlobalWorkerOptions.workerSrc = `${base}pdf.worker.min.mjs`;
  pdfrLib = { lib, base };
  return pdfrLib;
}

let pdfrSelbar = null;
function pdfrSelbarClose() {
  if (pdfrSelbar) { pdfrSelbar.remove(); pdfrSelbar = null; }
}
document.addEventListener('pointerdown', (e) => { if (pdfrSelbar && !pdfrSelbar.contains(e.target)) pdfrSelbarClose(); }, true);

function pdfrEscape(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export async function openPdfReader({ file, title = 'PDF', key = '', target = null }) {
  pdfrStyle();
  const root = document.createElement('div');
  root.className = 'pdfr';
  root.innerHTML = `<div class="pdfr-bar"><button type="button" data-pr="out" title="Smaller">−</button><button type="button" data-pr="fit" title="Fit the width">100%</button>
      <button type="button" data-pr="in" title="Bigger">+</button><span class="pdfr-gap"></span>
      <input class="pdfr-pageno" value="1" aria-label="Page"><span class="pdfr-count">/ …</span><span class="pdfr-gap"></span>
      <button type="button" data-pr="snip" title="Snip: drag a box over a page → insert it into the note, or copy it">✂ Snip</button>
      <button type="button" data-pr="tab" title="Open in a new tab (the browser's own viewer)">New tab</button><button type="button" data-pr="save" title="Download">Download</button></div>
    <div class="pdfr-scroll"><div class="pdfr-msg">Opening ${pdfrEscape(title)}…</div></div>`;
  const scroll = root.querySelector('.pdfr-scroll');
  const zoomBtn = root.querySelector('[data-pr="fit"]');
  const pageIn = root.querySelector('.pdfr-pageno');
  let doc = null;
  let loading = null; // PDF.js's loading task (destroying it frees the document and its worker)
  let scale = 1;
  let fitScale = 1;
  let pages = [];   // [{ el, view (at scale 1), drawn, task, textLayer }]
  let observer = null;
  let closed = false;
  const fileUrl = URL.createObjectURL(file);

  const panel = openDockPanel({
    title, content: root, kind: 'pdf', defaultSide: 'right',
    onClose: () => {
      closed = true;
      stopMarks();
      pdfrSelbarClose();
      if (observer) observer.disconnect();
      pages.forEach((p) => { try { if (p.task) p.task.cancel(); } catch (_) { /* done */ } });
      try { if (loading) loading.destroy(); } catch (_) { /* gone */ }
      setTimeout(() => URL.revokeObjectURL(fileUrl), 60000);
    },
  });

  const sizePage = (p) => {
    p.el.style.width = `${Math.floor(p.view.width * scale)}px`;
    p.el.style.height = `${Math.floor(p.view.height * scale)}px`;
    p.el.style.setProperty('--scale-factor', String(scale));
  };
  const free = (p) => {
    if (p.task) p.task.cancel();
    p.task = null;
    p.drawn = 0;
    p.el.querySelectorAll('canvas, .textLayer').forEach(n => n.remove());
  };
  let queue = Promise.resolve();
  const draw = (p) => {
    if (closed || p.drawn === scale) return;
    p.drawn = scale;
    queue = queue.then(async () => {
      if (closed || p.drawn !== scale) return;
      const page = await doc.getPage(p.n);
      const vp = page.getViewport({ scale });
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width * ratio);
      canvas.height = Math.floor(vp.height * ratio);
      p.task = page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport: vp, transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : null });
      try { await p.task.promise; } catch (_) { return; } // cancelled (zoom / freed)
      p.task = null;
      if (closed || p.drawn !== scale) return;
      p.el.querySelectorAll('canvas, .textLayer').forEach(n => n.remove());
      p.el.appendChild(canvas);
      const text = document.createElement('div');
      text.className = 'textLayer';
      p.el.appendChild(text);
      drawMarks(p);
      try { await new pdfrLib.lib.TextLayer({ textContentSource: page.streamTextContent(), container: text, viewport: vp }).render(); } catch (_) { /* no text */ }
    });
  };
  const setScale = (s, keepPage = true) => {
    const at = keepPage ? currentPage() : 1;
    scale = Math.max(0.3, Math.min(4, s));
    zoomBtn.textContent = `${Math.round(scale * 100)}%`;
    pages.forEach((p) => { sizePage(p); if (p.drawn) { p.drawn = 0; } });
    if (keepPage && pages[at - 1]) pages[at - 1].el.scrollIntoView({ block: 'start' });
    pages.forEach((p) => { if (p.visible) draw(p); });
  };
  const currentPage = () => {
    const top = scroll.getBoundingClientRect().top;
    let best = 1;
    pages.forEach((p) => { if (p.el.getBoundingClientRect().top - top < scroll.clientHeight / 3) best = p.n; });
    return best;
  };

  // ---------- marks (highlights / links): drawn under the text, so text can still be selected over them ----------
  let litId = '';
  const drawMarks = (p) => {
    if (!key || !p.el) return;
    let layer = p.el.querySelector('.pdfr-marks');
    if (!layer) { layer = document.createElement('div'); layer.className = 'pdfr-marks'; p.el.insertBefore(layer, p.el.querySelector('.textLayer')); }
    layer.innerHTML = pdfMarksFor(key).filter(m => m.color || m.id === litId).flatMap(m => m.rects.filter(r => r.p === p.n).map(r => `<span${m.id === litId ? ' class="is-lit"' : ''}
      style="left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%;background:${m.color ? `${PDF_MARK_COLORS[m.color] || PDF_MARK_COLORS.yellow}66` : 'rgba(14, 165, 233, 0.16)'}"></span>`)).join('');
  };
  const stopMarks = onLibraryChange(() => { if (!closed) pages.forEach(drawMarks); });
  // the selection → boxes as parts of each page
  const selRects = (range) => {
    const out = [];
    [...range.getClientRects()].forEach((cr) => {
      if (cr.width < 1 || cr.height < 1) return;
      const cx = cr.left + cr.width / 2;
      const cy = cr.top + cr.height / 2;
      const pg = pages.find((q) => { const b = q.el.getBoundingClientRect(); return cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom; });
      if (!pg) return;
      const b = pg.el.getBoundingClientRect();
      const box = { p: pg.n, x: (cr.left - b.left) / b.width, y: (cr.top - b.top) / b.height, w: cr.width / b.width, h: cr.height / b.height };
      if (!out.some(o => o.p === box.p && Math.abs(o.x - box.x) < 0.002 && Math.abs(o.y - box.y) < 0.002)) out.push(box);
    });
    return out.map(r => ({ p: r.p, x: +r.x.toFixed(4), y: +r.y.toFixed(4), w: +r.w.toFixed(4), h: +r.h.toFixed(4) }));
  };
  const copyLink = async (mark, how) => {
    try { await navigator.clipboard.writeText(pdfLinkText(mark)); showToast(how || 'Link copied — paste it into a note'); } catch (_) { showToast('Could not copy the link', 'error'); }
  };
  const selectionBar = () => {
    pdfrSelbarClose();
    const sel = window.getSelection();
    if (!key || !sel || sel.isCollapsed || !sel.rangeCount || !scroll.contains(sel.anchorNode)) return;
    const range = sel.getRangeAt(0);
    const rects = selRects(range);
    if (!rects.length) return;
    const text = sel.toString();
    const bar = document.createElement('div');
    bar.className = 'pdfr-selbar';
    bar.innerHTML = `<button type="button" data-sb="link" title="Copy a link to this spot — paste it into a note">Copy link</button><button type="button" data-sb="style" title="How links read">▾</button>
      ${Object.entries(PDF_MARK_COLORS).map(([c, v]) => `<button type="button" class="pdfr-dot" data-sb="${c}" style="background:${v}" title="Highlight (${c}) — the link is copied too"></button>`).join('')}`;
    bar.addEventListener('mousedown', e => e.preventDefault()); // the selection stays
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sb]');
      if (!b) return;
      const what = b.dataset.sb;
      if (what === 'style') {
        const r = b.getBoundingClientRect();
        const now = pdfLinkStyle();
        openPopupMenu({ title: 'Links read as', x: r.left, y: r.bottom + 4, keepFocus: true,
          items: PDF_LINK_STYLES.map(([k, eg]) => ({ key: k, glyph: k === now ? '●' : '○', label: eg })), onPick: k => setPdfLinkStyle(k) });
        return;
      }
      const mark = addPdfMark({ key, rects, text, color: what === 'link' ? null : what });
      copyLink(mark, what === 'link' ? '' : 'Highlighted — and its link is copied');
      pdfrSelbarClose();
      sel.removeAllRanges();
    });
    document.body.appendChild(bar);
    const r = range.getBoundingClientRect();
    bar.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - bar.offsetWidth - 8))}px`;
    bar.style.top = `${r.top - bar.offsetHeight - 8 > 8 ? r.top - bar.offsetHeight - 8 : r.bottom + 8}px`;
    pdfrSelbar = bar;
  };
  scroll.addEventListener('pointerup', () => { if (!snipOn) setTimeout(selectionBar, 0); });
  scroll.addEventListener('scroll', pdfrSelbarClose, { passive: true });
  // a click on a highlight (no text selected) → Copy link / colour / Remove
  scroll.addEventListener('click', (e) => {
    const sel = window.getSelection();
    if (snipOn || !key || (sel && !sel.isCollapsed)) return;
    const pageEl = e.target.closest('.pdfr-page');
    if (!pageEl) return;
    const n = Number(pageEl.dataset.n);
    const b = pageEl.getBoundingClientRect();
    const fx = (e.clientX - b.left) / b.width;
    const fy = (e.clientY - b.top) / b.height;
    const hit = pdfMarksFor(key).find(m => m.color && m.rects.some(r => r.p === n && fx >= r.x && fx <= r.x + r.w && fy >= r.y && fy <= r.y + r.h));
    if (!hit) return;
    openPopupMenu({
      title: 'Highlight', x: e.clientX, y: e.clientY + 6,
      items: [{ key: 'link', glyph: '⧉', label: 'Copy link' }, 'sep',
        ...Object.keys(PDF_MARK_COLORS).map(c => ({ key: c, glyph: '●', glyphStyle: `color:${PDF_MARK_COLORS[c]}`, label: c[0].toUpperCase() + c.slice(1), hint: hit.color === c ? 'now' : '' })),
        'sep', { key: 'remove', glyph: '✕', label: 'Remove the colour' }],
      onPick: (k) => {
        if (k === 'link') copyLink(hit);
        else if (k === 'remove') setPdfMarkColor(hit.id, null);
        else setPdfMarkColor(hit.id, k);
      },
    });
  });

  // ---------- snip: a box over a page → a picture ----------
  let snipOn = false;
  const snipButton = () => root.querySelector('[data-pr="snip"]');
  const setSnip = (on) => { snipOn = on; root.classList.toggle('is-snip', on); snipButton().classList.toggle('is-on', on); if (!on) root.querySelectorAll('.pdfr-snipbox').forEach(n => n.remove()); };
  const snipPicture = async (n, box) => { // the box (parts of the page) drawn sharp → a canvas
    const page = await doc.getPage(n);
    const vp = page.getViewport({ scale: 3 });
    const full = document.createElement('canvas');
    full.width = Math.floor(vp.width);
    full.height = Math.floor(vp.height);
    await page.render({ canvas: full, canvasContext: full.getContext('2d'), viewport: vp }).promise;
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(box.w * full.width));
    out.height = Math.max(1, Math.round(box.h * full.height));
    out.getContext('2d').drawImage(full, box.x * full.width, box.y * full.height, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  };
  const snipBar = (n, box, boxEl) => {
    pdfrSelbarClose();
    const noteOpen = Boolean(document.querySelector('.note-page:not([hidden]) [data-block-id]'));
    const bar = document.createElement('div');
    bar.className = 'pdfr-selbar';
    bar.innerHTML = `${noteOpen ? '<button type="button" data-sn="insert" title="Put it into the open note (after the block you last clicked)">Insert into note</button>' : ''}
      <button type="button" data-sn="copy" title="Copy the picture">Copy</button><button type="button" data-sn="cancel" title="Cancel">✕</button>`;
    bar.addEventListener('mousedown', e => e.preventDefault());
    bar.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-sn]');
      if (!b) return;
      const what = b.dataset.sn;
      pdfrSelbarClose();
      boxEl.remove();
      if (what === 'cancel') return;
      try {
        const canvas = await snipPicture(n, box);
        if (what === 'copy') {
          const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          showToast('Picture copied — paste it into a note');
        } else {
          const mark = key ? addPdfMark({ key, rects: [{ p: n, ...box }], text: '', color: null }) : null;
          const made = insertIntoOpenNote({ type: 'image', url: putImage(canvas.toDataURL('image/png')), caption: mark ? pdfLinkText(mark, 'cite') : '', width: 100, hasBorder: false });
          showToast(made ? 'Picture put into the note — its caption links back here' : 'Open a note first', made ? 'ok' : 'error');
        }
      } catch (err) {
        showToast(`Could not snip: ${String((err && err.message) || err)}`, 'error');
      }
      setSnip(false);
    });
    document.body.appendChild(bar);
    const r = boxEl.getBoundingClientRect();
    bar.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - bar.offsetWidth - 8))}px`;
    bar.style.top = `${r.bottom + 8 + bar.offsetHeight < window.innerHeight ? r.bottom + 8 : Math.max(8, r.top - bar.offsetHeight - 8)}px`;
    pdfrSelbar = bar;
  };
  scroll.addEventListener('pointerdown', (e) => {
    if (!snipOn || e.button !== 0) return;
    const pageEl = e.target.closest('.pdfr-page');
    if (!pageEl) return;
    e.preventDefault();
    root.querySelectorAll('.pdfr-snipbox').forEach(x => x.remove());
    const b = pageEl.getBoundingClientRect();
    const x0 = e.clientX - b.left;
    const y0 = e.clientY - b.top;
    const boxEl = document.createElement('div');
    boxEl.className = 'pdfr-snipbox';
    pageEl.appendChild(boxEl);
    pageEl.setPointerCapture(e.pointerId);
    let rect = { x: x0, y: y0, w: 0, h: 0 };
    const move = (ev) => {
      const x1 = Math.max(0, Math.min(b.width, ev.clientX - b.left));
      const y1 = Math.max(0, Math.min(b.height, ev.clientY - b.top));
      rect = { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
      Object.assign(boxEl.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px` });
    };
    const up = () => {
      pageEl.removeEventListener('pointermove', move);
      pageEl.removeEventListener('pointerup', up);
      if (rect.w < 8 || rect.h < 8) { boxEl.remove(); return; }
      const box = { x: +(rect.x / b.width).toFixed(4), y: +(rect.y / b.height).toFixed(4), w: +(rect.w / b.width).toFixed(4), h: +(rect.h / b.height).toFixed(4) };
      snipBar(Number(pageEl.dataset.n), box, boxEl);
    };
    pageEl.addEventListener('pointermove', move);
    pageEl.addEventListener('pointerup', up);
  });

  try {
    const { lib, base } = await pdfrLoad();
    if (closed) return panel;
    loading = lib.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      cMapUrl: `${base}cmaps/`, cMapPacked: true, standardFontDataUrl: `${base}standard_fonts/`, wasmUrl: `${base}wasm/`, iccUrl: `${base}iccs/`,
    });
    doc = await loading.promise;
    if (closed) { loading.destroy(); return panel; }
    scroll.innerHTML = '';
    root.querySelector('.pdfr-count').textContent = `/ ${doc.numPages}`;
    const first = await doc.getPage(1);
    const v1 = first.getViewport({ scale: 1 });
    for (let n = 1; n <= doc.numPages; n++) {
      const el = document.createElement('div');
      el.className = 'pdfr-page';
      el.dataset.n = String(n);
      scroll.appendChild(el);
      pages.push({ n, el, view: { width: v1.width, height: v1.height }, drawn: 0, task: null, visible: false });
    }
    // each page's own size (most papers: all the same)
    doc.getPage(1).then(() => Promise.all(pages.slice(1).map(p => doc.getPage(p.n).then((pg) => { const v = pg.getViewport({ scale: 1 }); p.view = { width: v.width, height: v.height }; sizePage(p); })))).catch(() => {});
    fitScale = Math.max(0.3, (scroll.clientWidth - 28) / v1.width);
    observer = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const p = pages[Number(en.target.dataset.n) - 1];
        p.visible = en.isIntersecting;
        if (en.isIntersecting) draw(p);
        else if (p.drawn && Math.abs(p.n - currentPage()) > 6) free(p); // far away: give its memory back
      });
      pageIn.value = String(currentPage());
    }, { root: scroll, rootMargin: '800px 0px' });
    pages.forEach(p => observer.observe(p.el));
    setScale(fitScale, false);
    if (target && target.rects && target.rects.length) { // opened from a link in a note: go to the spot and light it
      const pg = pages[(target.rects[0].p || target.page || 1) - 1];
      if (pg) {
        const y = target.rects[0].y * pg.view.height * scale;
        setTimeout(() => { scroll.scrollTop = pg.el.offsetTop - scroll.offsetTop + y - scroll.clientHeight / 3; litId = target.id; pages.forEach(drawMarks); }, 60);
      }
    }
  } catch (e) {
    scroll.innerHTML = `<div class="pdfr-msg">This PDF could not be shown here (${pdfrEscape(e && e.message ? e.message : e)}).<br>Use “New tab” to open it in the browser's own viewer.</div>`;
  }

  scroll.addEventListener('scroll', () => { pageIn.value = String(currentPage()); }, { passive: true });
  scroll.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    setScale(scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
  }, { passive: false });
  pageIn.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const n = Math.max(1, Math.min(pages.length, Number(pageIn.value) || 1));
    if (pages[n - 1]) pages[n - 1].el.scrollIntoView({ block: 'start' });
  });
  root.querySelector('.pdfr-bar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pr]');
    if (!b) return;
    const act = b.dataset.pr;
    if (act === 'snip') setSnip(!snipOn);
    else if (act === 'in') setScale(scale * 1.2);
    else if (act === 'out') setScale(scale / 1.2);
    else if (act === 'fit') { fitScale = Math.max(0.3, (scroll.clientWidth - 28) / ((pages[0] && pages[0].view.width) || 600)); setScale(fitScale); }
    else if (act === 'tab') { const w = window.open(fileUrl, '_blank', 'noopener'); if (!w) showToast('The browser blocked the new tab', 'error'); }
    else if (act === 'save') {
      const a = document.createElement('a');
      a.href = fileUrl;
      a.download = file.name || `${title}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  });
  return panel;
}
