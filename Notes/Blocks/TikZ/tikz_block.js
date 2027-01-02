// tikz_block.js — the TikZ diagram block (owner, 2026-12-24; from the old app's Tikz_Block.js, built like the
// table block). { type: 'tikz', code, svg (the last good picture), svgKey (which code it was drawn from),
//   caption, tag, allowNumbering, width (% of the note, like an image; none = TeX's own size) }
//   (old notes: `content` for the code; a `scale` from 2026-12-24 is still read).
// Size (owner, 2026-12-24: like an image): drag the round handle on the picture's right edge (snaps to 5 %),
//   or − / + (5 %); the number between them goes back to TeX's own size ("Auto").
// The code: a tikzpicture (or tikzcd / circuitikz / \chemfig / an axis …) with any \usepackage /
// \usetikzlibrary / \tikzset … lines above it, or a whole Overleaf document (\documentclass …).
// Drawn by the real TeX (tikz_engine.js, mp-tikz-wasm) — every TikZ library and the modern packages.
//   · The picture is saved in the note: reading needs no engine and no internet. It is drawn again only
//     when the code changes (a pause in typing, ▶ Draw, or leaving the block). A mistake or being offline
//     never wipes the last good picture: the error shows under it (with the line, when TeX says).
//   · Shown on white paper in both themes (TeX's colours are meant for white).
// Editing: click the picture → the code editor under it (LaTeX colours, line numbers, wrap, Pop out),
//   ▶ Draw, Size − / +, Caption. The strip: Fig No., number style ▾ (figures are counted with images),
//   Tag ($\fig{tag}$ links), the capsule [+ | Template | save] (your own TikZ templates, Customization.json).
//   Right-click in the code: Format code (indent), Empty tikzpicture, Cut / Copy / Paste.
//   Examples: the "?" box's TikZ tab (tikz_guide.js). Esc / Ctrl+Enter / ✓ / a click away ends editing.

import { tikzDraw, tikzKey, tikzEngineState } from './tikz_engine.js';
import { TIKZ_TEMPLATE_STORE } from './tikz_templates.js';
import { openTableTemplates, openSaveTableTemplate } from '../Table/table_templates_box.js';
import { withCustomizationFile } from '../../../src/Customization/need_customization.js';
import { createCodeEditor } from '../../Writing_Engine/code_editor.js';
import { highlightLatex } from '../../Writing_Engine/Highlight/latex.js';
import { refreshEditFocus } from '../Block_Frame/edit_focus.js';
import { attachLatexMenu } from '../../Writing_Engine/latex_menu.js';
import { openDockPanel } from '../Block_Frame/dock_panel.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { FIGURE_STYLES_LIST } from '../../Writing_Engine/numbering.js';
import { formatInline } from '../../Writing_Engine/inline_format.js';

const TIKZ_SAVE_ICON = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/></svg>';
const TIKZ_PX_PER_PT = 1.6; // 10 pt TeX text ≈ the note's text
const TIKZ_TRIED = new Map(); // block id → the key last tried (an error is not tried again until the code changes)

export const TIKZ_CSS = `
  .blk-tikz { margin: 0.6em 0; display: flex; flex-direction: column; gap: 6px; }
  .blk-tikz-view { display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .blk-tikz-paper { max-width: 100%; box-sizing: border-box; padding: 10px; border-radius: 10px; background: #fff; line-height: 0; }
  :root[data-theme="dark"] .blk-tikz-paper { box-shadow: 0 0 0 1px rgba(255,255,255,0.08); }
  .blk-tikz-paper img { display: block; max-width: 100%; height: auto; }
  .blk-tikz.can-edit .blk-tikz-view { cursor: text; }
  .blk-tikz.can-edit:not(.is-editing) .blk-tikz-view:hover .blk-tikz-paper { box-shadow: 0 0 0 2px var(--accent); }
  .blk-tikz-empty { width: 100%; box-sizing: border-box; padding: 14px; text-align: center; border: 1px dashed var(--border); border-radius: 10px;
    font: italic 12.5px var(--font-ui); color: var(--text-dim); }
  .blk-tikz-cap { font: 13.5px/1.5 var(--font-note); color: var(--text-secondary); text-align: center; max-width: 100%; }
  .blk-tikz-num { font-weight: 700; color: var(--text); }
  .blk-tikz-status { display: none; font: 12px/1.45 var(--font-ui); color: var(--text-secondary); padding: 0 2px; white-space: pre-wrap; }
  .blk-tikz-status.is-error { display: block; color: var(--danger, #dc2626); }
  .blk-tikz.is-editing .blk-tikz-status { display: block; }
  .blk-tikz-status.is-busy::before { content: ''; display: inline-block; width: 10px; height: 10px; margin-right: 6px; vertical-align: -1px; border-radius: 50%;
    border: 2px solid currentColor; border-right-color: transparent; animation: tikz-spin 0.8s linear infinite; }
  @keyframes tikz-spin { to { transform: rotate(360deg); } }
  .blk-tikz .cde, .blk-tikz-capin { display: none; }
  .blk-tikz.is-editing .cde { display: flex; }
  .blk-tikz.is-editing .blk-tikz-capin { display: block; }
  .blk-tikz.is-editing .cde-body { max-height: 50vh; }
  .blk-tikz-capin { width: 100%; box-sizing: border-box; height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 13px var(--font-ui); outline: none; }
  .blk-tikz-capin:focus { border-color: var(--accent); }
  .blk-tikz .cde-tools button.tikz-size { min-width: 24px; padding: 0 6px; }
  .blk-tikz .cde-tools button.tikz-size-n { min-width: 46px; padding: 0 6px; }
  .blk-tikz-paper { position: relative; }
  .blk-tikz-handle { display: none; position: absolute; top: 50%; right: -7px; width: 12px; height: 44px; margin-top: -22px; border-radius: 999px;
    background: var(--accent); border: 2px solid var(--surface); cursor: ew-resize; touch-action: none; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3); line-height: normal; }
  .blk-tikz.is-editing .blk-tikz-handle, .blk-item.is-active .blk-tikz-handle { display: block; }
  .blk-tikz-tools { display: none; align-items: center; gap: 4px; }
  .blk-item:focus-within .blk-tikz-tools, .blk-item.is-active .blk-tikz-tools { display: contents; }
  .blk-tikz-tools button { height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 600 11px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .blk-tikz-tools button:hover, .blk-tikz-tools button.is-on { border-color: var(--accent); color: var(--accent); }
  .blk-tikz-tools button.is-on { background: var(--accent-soft); }
  .blk-tikz-tools input { height: 24px; width: 130px; min-width: 80px; flex: 0 1 130px; box-sizing: border-box; padding: 0 8px; border-radius: 7px;
    border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 12px var(--font-code); outline: none; }
  .blk-tikz-tools input:focus { border-color: var(--accent); }
  .blk-tikz-caps { display: inline-flex; align-items: center; height: 24px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); overflow: hidden; }
  .blk-tikz-caps > button { height: 22px; border: 0; border-radius: 0; background: transparent; padding: 0 8px; display: inline-flex; align-items: center; }
  .blk-tikz-caps > button:hover { background: var(--accent-soft); }
  .blk-tikz-caps > span { padding: 0 6px; font: 600 11px var(--font-ui); color: var(--text-secondary); border-left: 1px solid var(--border); border-right: 1px solid var(--border); line-height: 22px; }
`;

export function tikzCode(block) {
  return String(block.code != null ? block.code : (block.content || ''));
}

function tikzEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// The saved SVG as a picture (an <img>: its scripts can't run, and its ids can't clash with another diagram's)
export function tikzPictureHtml(svg, { scale = 100, widthPct = 0, handle = false } = {}) {
  if (!svg) return '';
  const head = String(svg).slice(0, 600);
  const num = name => Number(((head.match(new RegExp(`\\b${name}="([\\d.]+)(pt)?"`)) || [])[1]) || 0);
  const w = num('width');
  const style = widthPct ? `width:${widthPct}%` : (w ? `width:${Math.round(w * TIKZ_PX_PER_PT * (scale / 100))}px` : '');
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return `<div class="blk-tikz-paper"${widthPct ? ` style="width:${widthPct}%"` : ''}><img src="${src}" alt="TikZ diagram" style="${widthPct ? 'width:100%' : style}" draggable="false">${handle ? '<div class="blk-tikz-handle" title="Drag to make it narrower or wider"></div>' : ''}</div>`;
}

// The width as % of the note (10–100), or 0: TeX's own size
function tikzWidth(block) {
  const n = Number(block.width);
  return Number.isFinite(n) && n >= 10 && n <= 100 ? n : 0;
}

function tikzScale(block) {
  const n = Number(block.scale);
  return Number.isFinite(n) && n > 0 ? Math.max(30, Math.min(300, n)) : 100;
}

export function renderTikzBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-tikz';
  el.contentEditable = 'false';
  const editable = Boolean(ctx && ctx.editable);
  const view = document.createElement('div');
  view.className = 'blk-tikz-view';
  const status = document.createElement('div');
  status.className = 'blk-tikz-status';
  let shownSvg = ''; // reading mode: a picture drawn now (not saved)

  const setStatus = (text, kind = '') => {
    status.textContent = text;
    status.className = `blk-tikz-status${kind ? ` is-${kind}` : ''}`;
  };
  const captionHtml = () => {
    const label = ctx && typeof ctx.figureLabel === 'function' && block.allowNumbering !== false ? ctx.figureLabel(block) : '';
    const caption = String(block.caption || '').trim();
    const text = caption ? formatInline(caption, 0) : '';
    if (!label) return text;
    return `<span class="blk-tikz-num">Fig. ${tikzEscape(label)}${caption ? ':' : ''}</span>${caption ? ' ' : ''}${text}`;
  };
  const drawView = () => {
    const code = tikzCode(block).trim();
    const svg = block.svg || shownSvg;
    let html = svg ? tikzPictureHtml(svg, { scale: tikzScale(block), widthPct: tikzWidth(block), handle: editable }) : '';
    if (!html) {
      if (!code) html = editable ? '<div class="blk-tikz-empty">Empty TikZ diagram — click to write its code, or pick a template (+)</div>' : '';
      else html = `<div class="blk-tikz-empty">TikZ diagram — not drawn yet${editable ? '' : ' (open the note for editing to draw it)'}</div>`;
    }
    const cap = captionHtml();
    view.innerHTML = html + (cap ? `<div class="blk-tikz-cap">${cap}</div>` : '');
    const tag = String(block.tag || '').trim();
    el.toggleAttribute('data-fig-tag', Boolean(tag));
    if (tag) el.setAttribute('data-fig-tag', tag.toLowerCase()); // for $\fig{tag}$ links
  };

  // draw the code with the engine (when it changed since the saved picture)
  let drawing = null;
  const draw = async (force = false, quiet = false) => { // quiet: drawn by itself when the note opened (not an edit)
    const code = tikzCode(block);
    if (!code.trim()) { setStatus(''); return; }
    const key = tikzKey(code);
    if (!force && block.svg && block.svgKey === key) { if (!drawing) setStatus('Drawn — the picture is saved in the note'); return; }
    if (!force && TIKZ_TRIED.get(block.id) === key) return;
    if (!force && ['missing', 'offline-file'].includes(tikzEngineState()) && !editable) return;
    TIKZ_TRIED.set(block.id, key);
    setStatus(tikzEngineState() === 'ready' ? 'Drawing…' : 'Loading the TikZ engine (the first time takes a few seconds)…', 'busy');
    const job = tikzDraw(code);
    drawing = job;
    const res = await job;
    if (drawing !== job) return; // a newer drawing started
    drawing = null;
    if (tikzKey(tikzCode(block)) !== key) return; // typed on meanwhile: the next pause draws again
    if (res.svg) {
      if (editable) { block.svg = res.svg; block.svgKey = key; if (!quiet) ctx.changed(block); } else shownSvg = res.svg; // (quiet: kept with the next Save, not counted as a change)
      if (!editable && ctx && typeof ctx.keepPicture === 'function') ctx.keepPicture(block, res.svg, key); // (a slide: keeps the drawing, Slides/)
      setStatus(editable ? 'Drawn — the picture is saved in the note' : '');
      drawView();
      refreshEditFocus();
    } else {
      setStatus(`${res.line ? `Line ${res.line}: ` : ''}${res.error}${block.svg ? '\n(The last good picture is kept.)' : ''}`, 'error');
      if (!editable) status.className = 'blk-tikz-status';
    }
  };

  drawView();
  el.appendChild(view);
  el.appendChild(status);
  if (!editable) {
    if (!block.svg && tikzCode(block).trim()) draw();
    return el;
  }

  el.classList.add('can-edit');
  let pause = null;
  const store = (text) => {
    block.code = text;
    if ('content' in block) delete block.content; // the old name; `code` is used now
    ctx.changed(block);
    clearTimeout(pause);
    setStatus(text.trim() ? 'Draws when you pause typing (or ▶ Draw)' : '');
    pause = setTimeout(() => draw(), 1400);
  };
  const editor = createCodeEditor({
    value: tikzCode(block), label: 'TIKZ', highlight: highlightLatex, wrap: true,
    onInput: (text) => { store(text); refreshEditFocus(); },
    onKeyDown: (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finish(); ctx.goNextOrNew(block); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(); }
      else if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); clearTimeout(pause); draw(true); }
      else if (e.key === 'Backspace' && !ta.value && ta.selectionStart === 0) { e.preventDefault(); finish(); ctx.removeBlock(block); }
    },
  });
  const ta = editor.textarea;
  ta.dataset.focusTarget = '1';
  attachLatexMenu(ta, { kind: 'tikz' });
  ta.setAttribute('aria-label', 'TikZ code');
  el.appendChild(editor.el);

  // caption (under the code, while editing)
  const capIn = document.createElement('input');
  capIn.type = 'text';
  capIn.className = 'blk-tikz-capin';
  capIn.placeholder = 'Caption (maths with $…$)';
  capIn.autocomplete = 'off';
  capIn.value = block.caption || '';
  capIn.addEventListener('input', () => { block.caption = capIn.value; ctx.changed(block); drawView(); });
  capIn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); ta.focus(); } });
  el.appendChild(capIn);

  // the editor's tools: ▶ Draw · Size − n % + · Pop out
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
  // width like an image's: % of the note, snapped to 5; 0 = TeX's own size
  const nowPct = () => { // the width shown now, as % of the note
    const w = tikzWidth(block);
    if (w) return w;
    const paper = view.querySelector('.blk-tikz-paper');
    const full = view.getBoundingClientRect().width;
    return paper && full ? Math.max(10, Math.min(100, (paper.getBoundingClientRect().width / full) * 100)) : 100;
  };
  const sizeN = tbtn('', 'Width (% of the note) — click for TeX\'s own size', () => setWidth(0), 'tikz-size-n');
  const showSize = () => { sizeN.textContent = tikzWidth(block) ? `${tikzWidth(block)} %` : 'Auto'; };
  const setWidth = (n) => {
    const w = n ? Math.max(10, Math.min(100, Math.round(n / 5) * 5)) : 0;
    if (w) block.width = w; else delete block.width;
    if ('scale' in block) delete block.scale;
    ctx.changed(block);
    showSize();
    drawView();
  };
  showSize();
  editor.tools.append(
    tbtn('▶ Draw', 'Draw now (Shift+Enter)', () => { clearTimeout(pause); draw(true); }),
    tbtn('−', 'Narrower', () => setWidth(nowPct() - 5), 'tikz-size'), sizeN, tbtn('+', 'Wider', () => setWidth(nowPct() + 5), 'tikz-size'),
  );
  // drag the handle: the picture stays centred, so its width = 2 × (pointer − centre)
  view.addEventListener('pointerdown', (e) => {
    if (!e.target.classList.contains('blk-tikz-handle')) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.target;
    const paper = handle.parentElement;
    handle.setPointerCapture(e.pointerId);
    const full = view.getBoundingClientRect();
    const centre = full.left + full.width / 2;
    let pct = nowPct();
    const move = (ev) => {
      pct = Math.max(10, Math.min(100, (2 * (ev.clientX - centre) / full.width) * 100));
      paper.style.width = `${pct}%`;
      paper.querySelector('img').style.width = '100%';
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
  let pop = null;
  const popBtn = tbtn('Pop out', 'Write in a panel: floating, or attached on the left / right / bottom (the block shows only the picture)', () => {
    if (pop) { pop.close(); return; }
    pop = openDockPanel({
      title: 'TikZ code', content: editor.el, kind: 'tikz', defaultSide: 'right',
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

  // the strip's tools: Fig No. · number style ▾ · Tag · [+ | Template | save]
  const insertCode = (code, how = 'insert', tpl = null) => {
    const now = editor.getValue();
    const next = how === 'replace' || !now.trim() ? code : `${now.replace(/\s+$/, '')}\n\n${code}`;
    editor.setValue(next);
    block.code = next;
    if (tpl && tpl.svg && next === code && tpl.svgKey === tikzKey(code)) { block.svg = tpl.svg; block.svgKey = tpl.svgKey; }
    ctx.changed(block);
    drawView();
    el.classList.add('is-editing');
    ta.focus();
    draw();
  };
  const backToWriting = () => { el.classList.add('is-editing'); ta.focus(); };
  const tools = document.createElement('span');
  tools.className = 'blk-tikz-tools';
  const drawTools = () => {
    const on = block.allowNumbering !== false;
    const st = ctx.figureStyle ? ctx.figureStyle() : 'numeric';
    const stName = (FIGURE_STYLES_LIST.find(([k]) => k === st) || FIGURE_STYLES_LIST[0])[1].split(',')[0];
    tools.innerHTML = `<button type="button" data-t="number" class="${on ? 'is-on' : ''}" title="Number this figure (Fig. 1, Fig. 2 … — counted with the images)">Fig No.</button>
      <button type="button" data-t="style" title="How figures are numbered in this note">${stName} ▾</button>
      <input type="text" placeholder="Tag (no spacing)" spellcheck="false" autocomplete="off" title="Write $\\fig{tag}$ in the note to link to this diagram">
      <span class="blk-tikz-caps"><button type="button" data-t="templates" title="Insert one of your TikZ templates">+</button><span>Template</span><button type="button" data-t="save" title="Save this diagram's code (and picture) as a template">${TIKZ_SAVE_ICON}</button></span>`;
    tools.querySelector('input').value = block.tag || '';
  };
  drawTools();
  tools.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    if (b.dataset.t === 'number') {
      block.allowNumbering = block.allowNumbering === false;
      ctx.changed(block);
      ctx.redrawAll(block); // every figure's number may change
    } else if (b.dataset.t === 'style') {
      const r = b.getBoundingClientRect();
      const now = ctx.figureStyle();
      openPopupMenu({
        title: 'Figure numbers (this note)', x: r.left, y: r.bottom + 6, keepFocus: true,
        items: FIGURE_STYLES_LIST.map(([k, label]) => ({ key: k, glyph: '#', label, hint: k === now ? 'now' : '' })),
        onPick: key => ctx.setFigureStyle(block, key),
      });
    } else if (b.dataset.t === 'templates') {
      withCustomizationFile('Your own TikZ templates', () => openTableTemplates({
        store: TIKZ_TEMPLATE_STORE, onCancel: backToWriting, onInsert: insertCode,
        preview: (code, t) => (t && t.svg ? tikzPictureHtml(t.svg, { widthPct: 100 }) : `<pre class="tg-code">${tikzEscape(code.slice(0, 400))}</pre>`),
      }));
    } else if (b.dataset.t === 'save') {
      const code = editor.getValue();
      const extra = block.svg && block.svgKey === tikzKey(code) ? { svg: block.svg, svgKey: block.svgKey } : {};
      withCustomizationFile('Your own TikZ templates', () => openSaveTableTemplate(code, TIKZ_TEMPLATE_STORE, extra));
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
  tools.addEventListener('change', (e) => { if (e.target.matches('input')) ctx.redrawAll(block); }); // $\fig{tag}$ everywhere
  tools.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); ta.focus(); } });
  el._barTools = tools;

  // start / end editing
  const start = () => { el.classList.add('is-editing'); editor.refresh(); refreshEditFocus(); if (!status.textContent) draw(); };
  const finish = () => {
    el.classList.remove('is-editing');
    if (pop) pop.close();
    clearTimeout(pause);
    drawView();
    draw();
    refreshEditFocus();
  };
  el._finishEditing = finish;
  ta.addEventListener('focus', start);
  const leave = () => setTimeout(() => {
    if (!document.hasFocus() || !el.isConnected) return;
    if (document.activeElement === ta || document.activeElement === capIn || document.querySelector('.tx-dialog')) return;
    if (el.classList.contains('is-editing')) finish();
  }, 0);
  ta.addEventListener('blur', leave);
  capIn.addEventListener('blur', leave);
  view.addEventListener('mousedown', (e) => {
    if (e.target.closest('a')) return;
    if (e.target.classList.contains('blk-tikz-handle')) { e.preventDefault(); return; }
    e.preventDefault();
    el.classList.add('is-editing');
    ta.focus();
  });
  if (tikzCode(block).trim() && !(block.svg && block.svgKey === tikzKey(tikzCode(block)))) draw(false, true); // made elsewhere (API, old notes): not an edit (owner, 2026-12-26)
  return el;
}
