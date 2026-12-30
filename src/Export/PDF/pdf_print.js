// pdf_print.js — one note → A4 pages with a LaTeX article look → the browser's "Save as PDF".
// Copied from the old app's I_PDF_Export/03_PDF_Print_Layout.js and fitted to the new note page:
//   the note is opened and drawn in reading mode, and that drawing is copied into a hidden #tix-print-root, so
//   numbering, equations, citations, the References list, TikZ / SVG pictures, images and callouts match the
//   screen. A print stylesheet then shows only that copy: black on white, the chosen font, 10 / 11 / 12 pt,
//   article-like margins, page numbers, a \maketitle-style title, and "keep blocks whole" — equations, tables,
//   pictures, code and callouts never split unless the block is Breakable (block_breakable.js); headings never
//   end a page; at least 3 lines of a paragraph at a page edge. Text stays real text in the PDF.
// printNotePdf(noteId, opts) · PDF_A4_DEFAULT_MARGINS · pdfMarginsFrom · PDF_BREAK_MODES

import { NotesState } from '../../Notes_Data/notes_state.js';
import { ensurePdfFont, PDF_MONO_FAMILY } from './pdf_fonts.js';
import { pdfBreakValue } from '../../../Notes/Blocks/Block_Frame/block_breakable.js';
import { openNoteId } from '../../../Notes/Note_Page/note_page.js';
import { isReadingMode, setReadingMode } from '../../../Notes/Note_Page/reading_mode.js';
import { imageUrl } from '../../../Notes/Image_Store/image_store.js';

// Margins (owner, 2026-12-27): four boxes in the dialog — top, bottom, left, right, in mm — on an A4 page.
// The A4 default is the LaTeX article look the owner chose (3 cm all round). The old named choices still read.
export const PDF_A4_DEFAULT_MARGINS = { top: 30, bottom: 30, left: 30, right: 30 };
const PDF_OLD_MARGINS = { latex: 30, narrow: 10, minimal: 5 };
export const PDF_MARGIN_MAX = 80; // mm, each side
// { top, bottom, left, right } in mm from anything (an old name like 'narrow', or numbers); safe values
export function pdfMarginsFrom(v) {
  if (typeof v === 'string' && PDF_OLD_MARGINS[v] != null) { const n = PDF_OLD_MARGINS[v]; return { top: n, bottom: n, left: n, right: n }; }
  const out = {};
  for (const k of ['top', 'bottom', 'left', 'right']) {
    const n = Number(v && v[k]);
    out[k] = Number.isFinite(n) ? Math.round(Math.min(PDF_MARGIN_MAX, Math.max(0, n)) * 10) / 10 : PDF_A4_DEFAULT_MARGINS[k];
  }
  return out;
}
export const PDF_BREAK_MODES = { // (owner, 2026-12-25: no per-block switch — this choice decides)
  all: 'Break blocks across pages',
  none: 'Keep blocks whole',
};
const PDF_A4_WIDTH_MM = 210;

function pdfToday() {
  return new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function pdfEscape(t) {
  return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function pdfPrintCss(font, { sizePt, margins, splitWords = true }) {
  const m = pdfMarginsFrom(margins);
  const fam = `'${font.family}', 'Latin Modern Roman', 'Times New Roman', serif`;
  const r = '#tix-print-root';
  return `
    @page { size: A4; margin: ${m.top}mm ${m.right}mm ${m.bottom}mm ${m.left}mm;
      @bottom-center { content: ${m.noPageNumbers ? "''" : 'counter(page)'}; font-family: ${fam}; font-size: ${m.bottom < 12 ? Math.min(sizePt, 9) : sizePt}pt; color: #000; }
      /* Empty margin boxes: Chrome / Edge / Brave leave out their own header / footer text (date, title, URL,
         page x/y) where the page already uses that margin. "Headers and footers" can stay on. */
      @top-left { content: ''; } @top-center { content: ''; } @top-right { content: ''; }
      @bottom-left { content: ''; } @bottom-right { content: ''; } }
    @media screen { ${r} { position: fixed; left: -20000px; top: 0; width: ${Math.max(40, PDF_A4_WIDTH_MM - m.left - m.right)}mm; } }
    @media print {
      :root { color-scheme: light !important; }
      html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; height: auto !important; }
      body > *:not(${r}) { display: none !important; }
      ${r} { position: static !important; width: auto !important; }
    }
    ${r} { --text: #000; --text-secondary: #222; --text-dim: #444; --card: #fff; --surface: #fff; --bg: #fff; --bg-secondary: #fff;
      --border: #9a9a9a; --border-light: #c8c8c8; --accent: #000; --accent-soft: transparent; --font-note: ${fam};
      color: #000; background: #fff; font-family: ${fam}; font-size: ${sizePt}pt; line-height: 1.3;
      -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    ${r} .note-page-space { padding: 0 !important; margin: 0 !important; max-width: none !important; width: 100% !important; }
    ${r} .blk-list { gap: 0 !important; padding: 0 !important; margin: 0 !important; }
    /* the chosen font everywhere except maths (KaTeX's own fonts), code and drawings */
    ${r} *:not(.katex):not(.katex *):not(svg):not(svg *):not(code):not(code *):not(pre):not(pre *) { font-family: inherit; color: #000; }
    ${r} .blk-list, ${r} .blk-text, ${r} .blk-line { font-size: 1em !important; line-height: 1.3 !important; }
    ${r} .katex { font-size: ${font.mathScale}em !important; }
    ${r} code, ${r} pre, ${r} code *, ${r} pre * { font-family: '${PDF_MONO_FAMILY}', 'Courier New', monospace !important; }
    /* paragraphs: justified and hyphenated like LaTeX */
    ${r} .blk-line { text-align: justify; hyphens: auto; -webkit-hyphens: auto; }
    ${splitWords ? '' : `/* "Word break" off (owner, 2026-12-27): no bre-aking — a word that doesn't fit moves to the next line
       (only a word longer than the whole line is still cut, so nothing runs off the page) */
    ${r}, ${r} * { hyphens: manual !important; -webkit-hyphens: manual !important; word-break: normal !important; overflow-wrap: break-word !important; }`}
    ${r} [data-pdf-type="text"] + [data-pdf-type="text"] { margin-top: 0.55em !important; }
    ${r} .fmt-marker { color: #000 !important; }
    /* the LaTeX look: no cards, no rounded boxes — but YOUR colours stay (owner, 2026-12-27), in their light-theme shades */
    ${r} *:not(svg):not(svg *) { border-radius: 0 !important; box-shadow: none !important; }
    ${r} [data-pdf-type] { border-color: transparent !important; background: transparent !important; padding-left: 0 !important; padding-right: 0 !important; margin: 0.35em 0 !important; }
    ${r} [data-pdf-type="equation"] *:not(svg *):not(.katex *) { border-color: transparent !important; background: transparent !important; }
    ${r} [data-pdf-type="code"] .blk-code-view, ${r} [data-pdf-type="code"] .blk-code-view *, ${r} [data-pdf-type="code"] .blk-code-head { background: transparent !important; border-color: transparent !important; }
    ${r} [data-pdf-type="code"] .blk-code-view, ${r} [data-pdf-type="code"] .blk-code-head { color: #000 !important; }
    ${r} [data-pdf-type="code"] .blk-code-view { background: #f3f4f6 !important; } /* a light grey shade, no border (owner, 2026-12-27) */
    ${r} [data-pdf-type="code"] pre { font-size: 0.86em !important; line-height: 1.35 !important; white-space: pre-wrap !important; overflow: visible !important; }
    ${r} [data-pdf-type="code"] .blk-code-nums { display: none !important; }
    ${r} th { text-transform: none !important; letter-spacing: 0 !important; font-weight: 700 !important; background: transparent !important; }
    ${r} table, ${r} thead, ${r} tbody, ${r} tr { background-color: transparent; color: #000 !important; } /* (a row / cell colour you chose stays) */
    ${r} .blk-text .blk-line + .blk-line { margin-top: 0.15em; }
    ${r} td, ${r} th { border-color: #777 !important; color: #000 !important; background-color: transparent; }
    /* callouts: their own light colours (tint, name, icon), no thick bar on the left (owner, 2026-12-27) */
    ${r} .tix-callout { --co-bg: var(--co-bg-l) !important; --co-ac: var(--co-ac-l) !important; color: #000 !important; }
    ${r} .tix-callout.has-bar { border-left: 0 !important; padding-left: 1em !important; }
    ${r} .tix-callout-name, ${r} .tix-callout-icon, ${r} .tix-callout-qed { color: var(--co-ac) !important; }
    /* inline code: no box around it, just the code font (owner, 2026-12-27) */
    ${r} .fmt-code { border: 0 !important; background: transparent !important; padding: 0 !important; }
    /* your colours, in their light-theme shades (readable on white paper whatever theme you use) */
    ${r} .fmt-color, ${r} .fmt-color * { color: var(--c-light) !important; }
    ${r} .fmt-mark { background: rgba(250, 204, 21, 0.45) !important; }
    ${r} .hl-own { color: var(--hl-light) !important; }
    ${r} .hl-kw, ${r} .hl-env { color: #7c3aed !important; }
    ${r} .hl-str, ${r} .hl-num { color: #15803d !important; }
    ${r} .hl-fn, ${r} .hl-cmd { color: #0369a1 !important; }
    ${r} .hl-var, ${r} .hl-brace { color: #b45309 !important; }
    ${r} .hl-deco, ${r} .hl-flag, ${r} .hl-op { color: #be185d !important; }
    ${r} .hl-bracket { color: #57534e !important; }
    ${r} .hl-comment { color: #6b7280 !important; }
    ${r} button, ${r} .blk-actions, ${r} .blk-selbox, ${r} .blk-gap, ${r} .blk-add, ${r} .blk-code-copy, ${r} [contenteditable="false"].blk-actions,
      ${r} .note-refs-edit, ${r} .tx-pdf-chip, ${r} .blk-resize, ${r} .img-handle { display: none !important; }
    ${r} .blk-heading { font-family: ${fam} !important; font-weight: 700 !important; color: #000 !important; letter-spacing: 0 !important; line-height: 1.25 !important; }
    ${r} .blk-hwrap { margin: 1.1em 0 0.45em !important; }
    ${r} .blk-hwrap .h1 { font-size: 1.31em !important; }
    ${r} .blk-hwrap .h2 { font-size: 1.09em !important; }
    ${r} .blk-hwrap .h3, ${r} .blk-hwrap .h4, ${r} .blk-hwrap .h5, ${r} .blk-hwrap .h6 { font-size: 1em !important; }
    ${r} a, ${r} a *:not(.fmt-color):not(.fmt-color *), ${r} .fmt-link, ${r} .tx-cite { color: #4f6ef7 !important; text-decoration: none !important; } /* (the light theme's link blue) */
    ${r} .note-refs { border-top: 0 !important; margin-top: 1.6em !important; }
    ${r} .note-refs-head { font-family: ${fam} !important; font-size: 1.09em !important; }
    ${r} .note-refs li { font-size: 0.95em !important; break-inside: avoid; page-break-inside: avoid; }
    /* Page breaks: data-pdf-break="no" keeps a block whole; "yes" lets it continue on the next page, but only
       between its rows — the pieces below are never cut. */
    ${r} [data-pdf-break="no"] { break-inside: avoid; page-break-inside: avoid; }
    ${r} .katex-display, ${r} img, ${r} svg, ${r} tr, ${r} .blk-line, ${r} .tix-callout-head, ${r} .tix-pdf-title { break-inside: avoid; page-break-inside: avoid; }
    ${r} .tix-callout-head { break-after: avoid; page-break-after: avoid; }
    ${r} thead { display: table-header-group; } /* the header row repeats on the next page */
    /* a scrolling box is never split by the browser: open them up */
    ${r} .overflow-x-auto, ${r} .overflow-auto, ${r} .notes-table-scroll-container { overflow: visible !important; }
    ${r} [data-pdf-break="yes"], ${r} [data-pdf-break="yes"] figure, ${r} [data-pdf-break="yes"] .tix-callout,
      ${r} [data-pdf-break="yes"] table { break-inside: auto !important; page-break-inside: auto !important; }
    ${r} [data-pdf-break="yes"] .tix-callout { -webkit-box-decoration-break: clone; box-decoration-break: clone; }
    ${r} [data-pdf-type="heading"], ${r} .blk-hwrap { break-after: avoid; page-break-after: avoid; break-inside: avoid; }
    ${r} .blk-line, ${r} p, ${r} li { orphans: 3; widows: 3; }
    ${r} img { max-width: 100% !important; }
    ${r} .tix-pdf-title { text-align: center; margin: 0 0 2.2em; }
    ${r} .tix-pdf-title .t { font-size: 1.57em; line-height: 1.25; margin-bottom: 0.9em; }
    ${r} .tix-pdf-title .a, ${r} .tix-pdf-title .d { font-size: 1.09em; margin-top: 0.45em; }
  `;
}

function pdfWait(ms) {
  return new Promise(res => setTimeout(res, ms));
}

// Open the note on its page and wait until it is drawn
async function pdfOpenNote(noteId) {
  if (openNoteId() !== noteId) {
    location.hash = `#Notes?id=${encodeURIComponent(noteId)}`;
    for (let i = 0; i < 50 && openNoteId() !== noteId; i++) await pdfWait(100);
    if (openNoteId() !== noteId) throw new Error('The note could not be opened.');
  }
  await pdfWait(150);
}

// Removes the print copy and its stylesheet
export function cleanupNotePdf() {
  const root = document.getElementById('tix-print-root');
  if (root) root.remove();
  const style = document.getElementById('tix-pdf-print-style');
  if (style) style.remove();
}

// Builds the print copy of one note (nothing is printed yet).
// opts: { font, sizePt: 10|11|12, margins: { top, bottom, left, right } (mm), title, date, breaks: 'all'|'none', splitWords }
export async function prepareNotePdf(noteId, opts = {}) {
  const note = (NotesState.notes || []).find(n => n.id === noteId);
  if (!note) throw new Error('Note not found.');
  const options = { font: 'lmodern', sizePt: 11, margins: { ...PDF_A4_DEFAULT_MARGINS }, title: true, date: true, breaks: 'all', splitWords: true, ...opts };
  options.margins = pdfMarginsFrom(options.margins);
  if (!PDF_BREAK_MODES[options.breaks]) options.breaks = 'all';
  cleanupNotePdf();
  const font = await ensurePdfFont(options.font);
  await pdfOpenNote(noteId);

  // the note as it reads (reading mode), then back to how it was
  const wasReading = isReadingMode();
  if (!wasReading) { setReadingMode(true); await pdfWait(400); }
  const space = document.querySelector('.note-page .note-page-space');
  if (!space) { if (!wasReading) setReadingMode(false); throw new Error('The note is not on screen.'); }
  const copy = space.cloneNode(true);
  // pictures drawn on a canvas are not copied by cloneNode: copy them across
  const canvasFrom = [...space.querySelectorAll('canvas')];
  [...copy.querySelectorAll('canvas')].forEach((c, i) => {
    try { const img = document.createElement('img'); img.src = canvasFrom[i].toDataURL('image/png'); img.style.width = `${canvasFrom[i].clientWidth}px`; c.replaceWith(img); } catch (_) { c.remove(); }
  });
  if (!wasReading) setReadingMode(false);

  const style = document.createElement('style');
  style.id = 'tix-pdf-print-style';
  style.textContent = pdfPrintCss(font, options);
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'tix-print-root';
  root.setAttribute('lang', 'en'); // hyphenation dictionary
  if (options.title) {
    const author = note.meta && note.meta.author && note.meta.author !== 'User' ? note.meta.author : '';
    root.insertAdjacentHTML('beforeend', `<header class="tix-pdf-title"><div class="t">${pdfEscape(note.title || 'Untitled')}</div>${author ? `<div class="a">${pdfEscape(author)}</div>` : ''}${options.date ? `<div class="d">${pdfEscape(pdfToday())}</div>` : ''}</header>`);
  }
  root.appendChild(copy);
  copy.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));
  copy.querySelectorAll('.is-folded-away').forEach(el => el.classList.remove('is-folded-away')); // folded headings: print everything
  copy.querySelectorAll('.blk-fold').forEach(el => el.remove());
  copy.querySelectorAll('.tix-callout.is-collapsed').forEach(el => el.classList.remove('is-collapsed')); // callouts: everything printed (owner)
  copy.querySelectorAll('.blk-fold-gap, .blk-fold-more').forEach(el => el.remove());
  copy.querySelectorAll('.blk-hwrap.is-folded').forEach(el => el.classList.remove('is-folded'));
  // every block gets its type (for the LaTeX look) and its page-break setting
  const byId = new Map((note.blocks || []).map(b => [b.id, b]));
  copy.querySelectorAll('[data-block-id]').forEach((el) => {
    const b = byId.get(el.getAttribute('data-block-id')) || { type: 'text' };
    el.setAttribute('data-pdf-type', b.type || 'text');
    el.setAttribute('data-pdf-break', pdfBreakValue(b, options.breaks));
    // a Desmos graph (live calculator) → its saved picture
    if (b.type === 'desmos') { const stage = el.querySelector('.blk-dsm-stage'); const src = b.picture ? imageUrl(b.picture) : ''; if (stage) stage.innerHTML = src ? `<img src="${src}" style="width:100%;height:100%;object-fit:contain">` : (b.link ? `<p style="padding:8px">Desmos graph: ${String(b.link).replace(/[<>&"]/g, '')}</p>` : ''); if (stage && !src) stage.style.height = 'auto'; }
    // a video / GIF → the picture of its chosen frame (else the first frame; owner, 2026-12-28)
    if (b.type === 'media') { const stage = el.querySelector('.blk-media-stage'); const src = b.poster ? imageUrl(b.poster) : ''; if (stage) stage.innerHTML = src ? `<img src="${src}" style="width:100%;display:block">` : `<p style="padding:8px">Video: ${String(b.name || '').replace(/[<>&"]/g, '')}</p>`; el.querySelectorAll('.blk-media-where').forEach(x => x.remove()); }
    // a 3D view (a live frame) → its saved picture
    el.querySelectorAll('iframe').forEach((f) => {
      const src = b.snapshot ? imageUrl(b.snapshot) : '';
      if (src) { const img = document.createElement('img'); img.src = src; img.style.width = '100%'; f.replaceWith(img); } else f.remove();
    });
  });
  copy.querySelectorAll('iframe').forEach(f => f.remove());
  document.body.appendChild(root);

  // every picture must be loaded before printing
  const imgs = [...root.querySelectorAll('img')];
  imgs.forEach((img) => { img.loading = 'eager'; });
  await Promise.all(imgs.map(img => (img.complete ? Promise.resolve() : new Promise((res) => { img.onload = res; img.onerror = res; }))));
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  return cleanupNotePdf;
}

// Prepares the note and opens the print window ("Save as PDF"); the PDF's file name is the note's title
export async function printNotePdf(noteId, opts = {}) {
  const note = (NotesState.notes || []).find(n => n.id === noteId);
  await prepareNotePdf(noteId, opts);
  const oldTitle = document.title;
  document.title = String((note && note.title) || 'Note').replace(/[\\/:*?"<>|]+/g, '').trim() || 'Note';
  const finish = () => {
    window.removeEventListener('afterprint', finish);
    document.title = oldTitle;
    cleanupNotePdf();
  };
  window.addEventListener('afterprint', finish);
  window.print();
}
