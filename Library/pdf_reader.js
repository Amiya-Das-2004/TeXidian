// pdf_reader.js — TeXidian's own PDF reader (owner, 2026-12-24; library step 4a; the old app's N_PDF_Reader/05).
// PDF.js (Library/pdfjs/, Mozilla, Apache-2.0) is loaded the first time a PDF opens. The reader sits in the dock
// panel: attached beside the note (right by default; the note makes room and stays editable), or floating
// (drag it, resize it from its corner) — the panel's own buttons choose.
//   · Fast on big papers: pages are empty boxes until they come near, then drawn one at a time (nearest
//     first); pages far away are freed again. Reading the text runs in PDF.js's background worker.
//   · − / + / Fit width (Ctrl + wheel zooms too), page n / N (type a number to jump), select and copy text,
//     New tab (the browser's own viewer), Download.
// openPdfReader({ file (a File / Blob), title }) → closes any reader already open

import { openDockPanel } from '../Notes/Blocks/Block_Frame/dock_panel.js';
import { showToast } from '../src/Common/toast.js';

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

function pdfrEscape(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export async function openPdfReader({ file, title = 'PDF' }) {
  pdfrStyle();
  const root = document.createElement('div');
  root.className = 'pdfr';
  root.innerHTML = `<div class="pdfr-bar"><button type="button" data-pr="out" title="Smaller">−</button><button type="button" data-pr="fit" title="Fit the width">100%</button>
      <button type="button" data-pr="in" title="Bigger">+</button><span class="pdfr-gap"></span>
      <input class="pdfr-pageno" value="1" aria-label="Page"><span class="pdfr-count">/ …</span><span class="pdfr-gap"></span>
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
    if (act === 'in') setScale(scale * 1.2);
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
