// mermaid_block.js — the Mermaid block (owner, 2026-12-25: "support Mermaid like in Obsidian"): a diagram written
// in Mermaid's words (flowchart, sequence, class, state, ER, Gantt, pie, mindmap, timeline …), drawn by
// mermaid_engine.js and kept in the note as its last good picture (like the TikZ block).
//   { type: 'mermaid', code, svg (the last good picture), svgKey (which code it was drawn from), caption, tag,
//     allowNumbering, width (% of the note) }
// Made from + Add block → Mermaid, by pasting Markdown with a ```mermaid fence (paste_split.js), or by pasting one of
// the "?" box's Mermaid examples (their Copy gives the fenced code).
//   · Shown as a picture (<img>) on white paper in both themes; reading never runs Mermaid.
//   · Editing: the code (coloured, lines wrap) — the picture follows a moment after you stop typing; a mistake
//     shows under it and the last good picture stays.
//   · Right-click in the code: Format code (spaces at line ends), + starters (flowchart, sequence, pie),
//     Select all / Cut / Copy / Paste. Size: − / + in the code bar (snaps to 5 %), the number → "Auto".
// Strip: Fig No. (counted with images, TikZ, SVG, 3D), style ▾, Tag ($\fig{tag}$).

import { mermaidDraw, mermaidKey, highlightMermaid } from './mermaid_engine.js';
import { createCodeEditor } from '../../Writing_Engine/code_editor.js';
import { refreshEditFocus } from '../Block_Frame/edit_focus.js';
import { openDockPanel } from '../Block_Frame/dock_panel.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { FIGURE_STYLES_LIST } from '../../Writing_Engine/numbering.js';
import { formatInline } from '../../Writing_Engine/inline_format.js';
import { attachLatexMenu } from '../../Writing_Engine/latex_menu.js';

const MERMAID_STARTERS = [
  { label: 'Flowchart', code: 'flowchart LR\n  A[Start] --> B{Question?}\n  B -->|yes| C[Do it]\n  B -->|no| D[Skip]' },
  { label: 'Sequence diagram', code: 'sequenceDiagram\n  Alice->>Bob: Hello Bob\n  Bob-->>Alice: Hi Alice' },
  { label: 'Pie chart', code: 'pie title Share\n  "One" : 40\n  "Two" : 35\n  "Three" : 25' },
];

export const MERMAID_CSS = `
  .blk-mmd { margin: 0.6em 0; display: flex; flex-direction: column; gap: 6px; }
  .blk-mmd-view { display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .blk-mmd-paper { position: relative; max-width: 100%; box-sizing: border-box; padding: 10px; border-radius: 10px; background: #fff; line-height: 0; }
  :root[data-theme="dark"] .blk-mmd-paper { box-shadow: 0 0 0 1px rgba(255,255,255,0.08); }
  .blk-mmd-paper img { display: block; max-width: 100%; height: auto; }
  .blk-mmd.can-edit .blk-mmd-view { cursor: text; }
  .blk-mmd.can-edit:not(.is-editing) .blk-mmd-view:hover .blk-mmd-paper { box-shadow: 0 0 0 2px var(--accent); }
  .blk-mmd-empty { width: 100%; box-sizing: border-box; padding: 14px; text-align: center; border: 1px dashed var(--border); border-radius: 10px;
    font: italic 12.5px var(--font-ui); color: var(--text-dim); }
  .blk-mmd-cap { font: 13.5px/1.5 var(--font-note); color: var(--text-secondary); text-align: center; max-width: 100%; }
  .blk-mmd-num { font-weight: 700; color: var(--text); }
  .blk-mmd-status { display: none; font: 12px/1.45 var(--font-ui); padding: 0 2px; white-space: pre-wrap; color: var(--danger, #dc2626); }
  .blk-mmd-status.is-info { color: var(--text-dim); }
  .blk-mmd.is-editing .blk-mmd-status:not(:empty) { display: block; }
  .blk-mmd .cde, .blk-mmd-capin { display: none; }
  .blk-mmd.is-editing .cde { display: flex; }
  .blk-mmd.is-editing .blk-mmd-capin { display: block; }
  .blk-mmd.is-editing .cde-body { max-height: 50vh; }
  .blk-mmd .cde-tools button.mmd-n { min-width: 46px; padding: 0 6px; }
  .blk-mmd-capin { width: 100%; box-sizing: border-box; height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 13px var(--font-ui); outline: none; }
  .blk-mmd-capin:focus { border-color: var(--accent); }
  .blk-mmd-tools { display: none; align-items: center; gap: 4px; }
  .blk-item:focus-within .blk-mmd-tools, .blk-item.is-active .blk-mmd-tools { display: contents; }
  .blk-mmd-tools button { height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 600 11px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .blk-mmd-tools button:hover, .blk-mmd-tools button.is-on { border-color: var(--accent); color: var(--accent); }
  .blk-mmd-tools button.is-on { background: var(--accent-soft); }
  .blk-mmd-tools input { height: 24px; width: 130px; min-width: 80px; flex: 0 1 130px; box-sizing: border-box; padding: 0 8px; border-radius: 7px;
    border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 12px var(--font-code); outline: none; }
`;

function mmdEsc(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function mmdWidth(block) {
  const n = Number(block.width);
  return Number.isFinite(n) && n >= 10 && n <= 100 ? n : 0;
}

// The picture (an <img>); widthPct 0 → its own size (never wider than the note)
export function mermaidPictureHtml(svg, widthPct = 0) {
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(String(svg))}`;
  return `<div class="blk-mmd-paper"${widthPct ? ` style="width:${widthPct}%"` : ''}><img src="${src}" alt="Mermaid diagram" draggable="false"${widthPct ? ' style="width:100%"' : ''}></div>`;
}

export function renderMermaidBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-mmd';
  el.contentEditable = 'false';
  const editable = Boolean(ctx && ctx.editable);
  const code = () => String(block.code || '');
  const view = document.createElement('div');
  view.className = 'blk-mmd-view';
  const status = document.createElement('div');
  status.className = 'blk-mmd-status';
  let shown = block.svg || ''; // (reading a note whose picture is out of date: drawn here, not saved)

  const caption = () => {
    const label = ctx && typeof ctx.figureLabel === 'function' && block.allowNumbering !== false ? ctx.figureLabel(block) : '';
    const c = String(block.caption || '').trim();
    const text = c ? formatInline(c, 0) : '';
    return label ? `<span class="blk-mmd-num">Fig. ${mmdEsc(label)}${c ? ':' : ''}</span>${c ? ' ' : ''}${text}` : text;
  };
  const drawView = () => {
    const pic = shown ? mermaidPictureHtml(shown, mmdWidth(block))
      : (code().trim() ? '<div class="blk-mmd-empty">Mermaid diagram — drawn on the website</div>'
        : (editable ? '<div class="blk-mmd-empty">Empty Mermaid diagram — write its code below (right-click in the code: starters), or paste an example from the ? box</div>' : ''));
    const cap = caption();
    view.innerHTML = pic + (cap ? `<div class="blk-mmd-cap">${cap}</div>` : '');
    const tag = String(block.tag || '').trim();
    el.toggleAttribute('data-fig-tag', Boolean(tag));
    if (tag) el.setAttribute('data-fig-tag', tag.toLowerCase());
  };
  const setStatus = (text, info = false) => { status.textContent = text || ''; status.classList.toggle('is-info', Boolean(info)); };

  let drawSeq = 0;
  const draw = async (quiet = false) => { // quiet: drawn by itself when the note opened (not an edit)
    const my = ++drawSeq;
    const src = code();
    if (!src.trim()) { setStatus(''); return; }
    const key = mermaidKey(src);
    if (block.svg && block.svgKey === key) { shown = block.svg; drawView(); setStatus(''); return; }
    setStatus('Drawing…', true);
    const res = await mermaidDraw(src);
    if (my !== drawSeq || mermaidKey(code()) !== key) return; // typed on meanwhile: the next pause draws again
    if (res.error) {
      setStatus(`${res.error}${shown ? '\n(The last good picture is kept.)' : ''}`, Boolean(res.offline));
      refreshEditFocus();
      return;
    }
    shown = res.svg;
    if (editable) { block.svg = res.svg; block.svgKey = key; if (!quiet) ctx.changed(block); } // (quiet: kept with the next Save, not counted)
    else if (ctx && typeof ctx.keepPicture === 'function') ctx.keepPicture(block, res.svg, key); // (a slide: keeps the drawing, Slides/)
    setStatus('');
    drawView();
    refreshEditFocus();
  };

  drawView();
  el.append(view, status);
  if (code().trim() && !(block.svg && block.svgKey === mermaidKey(code()))) draw(true); // made elsewhere (paste, API, a notes file): not an edit (owner, 2026-12-26)
  if (!editable) return el;

  el.classList.add('can-edit');
  let timer = null;
  const editor = createCodeEditor({
    value: code(), label: 'MERMAID', highlight: highlightMermaid,
    onInput: (text) => {
      block.code = text;
      ctx.changed(block);
      clearTimeout(timer);
      timer = setTimeout(draw, 600);
    },
    onKeyDown: (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finish(); ctx.goNextOrNew(block); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(); }
      else if (e.key === 'Backspace' && !ta.value && ta.selectionStart === 0) { e.preventDefault(); finish(); ctx.removeBlock(block); }
    },
  });
  const ta = editor.textarea;
  ta.dataset.focusTarget = '1';
  ta.setAttribute('aria-label', 'Mermaid code');
  attachLatexMenu(ta, { format: t => t.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n'), starters: MERMAID_STARTERS });
  el.appendChild(editor.el);
  const capIn = document.createElement('input');
  capIn.type = 'text';
  capIn.className = 'blk-mmd-capin';
  capIn.placeholder = 'Caption (maths with $…$)';
  capIn.autocomplete = 'off';
  capIn.value = block.caption || '';
  capIn.addEventListener('input', () => { block.caption = capIn.value; ctx.changed(block); drawView(); });
  capIn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); ta.focus(); } });
  el.appendChild(capIn);

  const tbtn = (text, title, onClick, cls = '') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.title = title;
    if (cls) b.className = cls;
    b.addEventListener('mousedown', e => e.preventDefault());
    b.addEventListener('click', onClick);
    return b;
  };
  const nowPct = () => {
    const w = mmdWidth(block);
    if (w) return w;
    const paper = view.querySelector('.blk-mmd-paper');
    const full = view.getBoundingClientRect().width;
    return paper && full ? Math.max(10, Math.min(100, (paper.getBoundingClientRect().width / full) * 100)) : 100;
  };
  const sizeN = tbtn('', 'Width (% of the note) — click for its own size', () => setWidth(0), 'mmd-n');
  const showSize = () => { sizeN.textContent = mmdWidth(block) ? `${mmdWidth(block)} %` : 'Auto'; };
  const setWidth = (n) => {
    const w = n ? Math.max(10, Math.min(100, Math.round(n / 5) * 5)) : 0;
    if (w) block.width = w; else delete block.width;
    ctx.changed(block);
    showSize();
    drawView();
  };
  showSize();
  editor.tools.append(tbtn('−', 'Narrower', () => setWidth(nowPct() - 5)), sizeN, tbtn('+', 'Wider', () => setWidth(nowPct() + 5)));
  let pop = null;
  const popBtn = tbtn('Pop out', 'Write in a panel: floating, or attached on the left / right / bottom (the block shows only the picture)', () => {
    if (pop) { pop.close(); return; }
    pop = openDockPanel({
      title: 'Mermaid code', content: editor.el, kind: 'mermaid', defaultSide: 'right',
      buttons: [{ label: 'Reattach', title: 'Put the code back into the block', onClick: done => done() }],
      onClose: () => {
        pop = null;
        popBtn.style.display = '';
        el.insertBefore(editor.el, capIn);
        editor.refresh();
        if (el.isConnected && el.classList.contains('is-editing')) ta.focus();
      },
    });
    popBtn.style.display = 'none';
    editor.refresh();
    ta.focus();
  });
  editor.tools.appendChild(popBtn);

  // the strip: Fig No. · style ▾ · Tag
  const tools = document.createElement('span');
  tools.className = 'blk-mmd-tools';
  const st = ctx.figureStyle ? ctx.figureStyle() : 'numeric';
  const stName = (FIGURE_STYLES_LIST.find(([k]) => k === st) || FIGURE_STYLES_LIST[0])[1].split(',')[0];
  tools.innerHTML = `<button type="button" data-t="number" class="${block.allowNumbering !== false ? 'is-on' : ''}" title="Number this figure (Fig. 1, Fig. 2 … — counted with images, TikZ, SVG and 3D)">Fig No.</button>
    <button type="button" data-t="style" title="How figures are numbered in this note">${stName} ▾</button>
    <input type="text" placeholder="Tag (no spacing)" spellcheck="false" autocomplete="off" title="Write $\\fig{tag}$ in the note to link to this picture">`;
  tools.querySelector('input').value = block.tag || '';
  tools.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    if (b.dataset.t === 'number') {
      block.allowNumbering = block.allowNumbering === false;
      ctx.changed(block);
      ctx.redrawAll(block);
    } else if (b.dataset.t === 'style') {
      const r = b.getBoundingClientRect();
      const now = ctx.figureStyle();
      openPopupMenu({
        title: 'Figure numbers (this note)', x: r.left, y: r.bottom + 6, keepFocus: true,
        items: FIGURE_STYLES_LIST.map(([k, label]) => ({ key: k, glyph: '#', label, hint: k === now ? 'now' : '' })),
        onPick: key => ctx.setFigureStyle(block, key),
      });
    }
  });
  tools.addEventListener('input', (e) => {
    if (!e.target.matches('input')) return;
    const clean = e.target.value.replace(/\s+/g, '');
    if (clean !== e.target.value) e.target.value = clean;
    block.tag = clean;
    drawView();
    ctx.changed(block);
  });
  tools.addEventListener('change', (e) => { if (e.target.matches('input')) ctx.redrawAll(block); });
  tools.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); ta.focus(); } });
  el._barTools = tools;

  const start = () => { el.classList.add('is-editing'); editor.refresh(); refreshEditFocus(); };
  const finish = () => { el.classList.remove('is-editing'); if (pop) pop.close(); clearTimeout(timer); if (code() !== '' && timer) draw(); drawView(); refreshEditFocus(); };
  el._finishEditing = finish;
  ta.addEventListener('focus', start);
  const leave = () => setTimeout(() => {
    if (!document.hasFocus() || !el.isConnected) return;
    if (document.activeElement === ta || document.activeElement === capIn || document.querySelector('.tx-dialog, .hcp')) return;
    if (el.classList.contains('is-editing')) finish();
  }, 0);
  ta.addEventListener('blur', leave);
  capIn.addEventListener('blur', leave);
  view.addEventListener('mousedown', (e) => {
    if (e.target.closest('a')) return;
    e.preventDefault();
    el.classList.add('is-editing');
    ta.focus();
  });
  return el;
}
