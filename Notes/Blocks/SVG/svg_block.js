// svg_block.js — the SVG block (owner, 2026-12-24): an SVG picture whose code you can edit, like the TikZ
// block but with nothing to compile — the picture follows your typing.
//   { type: 'svg', code (the <svg> … </svg> text), caption, tag, allowNumbering, width (% of the note) }
// Made when you paste / drop / upload an SVG and choose "Editable SVG" (image_input.js), from
// + Add block → SVG, or "Edit SVG code" on an SVG image block.
//   · Shown as a picture (<img>): scripts inside an SVG never run. On white paper in both themes.
//   · Code with a mistake: the error shows under it, and the last good picture stays.
//   · Right-click in the code: Format code (each tag on its line), + Starter SVG, Select all / Cut / Copy / Paste.
//     The code is coloured as SVG (tags, attributes, values). New SVG blocks start empty.
//   · Size like an image: the handle on the right edge (snaps to 5 %), − / + ; the number → "Auto" (its own size).
// Strip: Fig No. (counted with images, TikZ, 3D), style ▾, Tag ($\fig{tag}$), [+ | Template | save]
// (your SVG templates, Customization.json "svgTemplates").

import { mathToUnicode } from '../../Writing_Engine/unicode_math.js';
import { SVG_TEMPLATE_STORE } from './svg_templates.js';
import { openTableTemplates, openSaveTableTemplate } from '../Table/table_templates_box.js';
import { withCustomizationFile } from '../../../src/Customization/need_customization.js';
import { createCodeEditor } from '../../Writing_Engine/code_editor.js';
import { highlightCode } from '../../Writing_Engine/Highlight/code_highlight.js';
import { refreshEditFocus } from '../Block_Frame/edit_focus.js';
import { openDockPanel } from '../Block_Frame/dock_panel.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { FIGURE_STYLES_LIST } from '../../Writing_Engine/numbering.js';
import { formatInline } from '../../Writing_Engine/inline_format.js';
import { attachLatexMenu } from '../../Writing_Engine/latex_menu.js';

// The starter (right-click in the code → + Starter SVG): new SVG blocks start empty (owner, 2026-12-24)
export const SVG_STARTER = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="140" viewBox="0 0 240 140">
  <rect x="10" y="10" width="220" height="120" rx="16" fill="#e0e7ff" stroke="#4f46e5" stroke-width="3"/>
  <circle cx="70" cy="70" r="32" fill="#f59e0b"/>
  <text x="120" y="78" font-family="sans-serif" font-size="22" fill="#1e1b4b">Hello</text>
</svg>`;
const SVG_SAVE_ICON = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/></svg>';
const SVG_PX = 1; // the SVG's own width (px) is shown as it is

export const SVG_CSS = `
  .blk-svg { margin: 0.6em 0; display: flex; flex-direction: column; gap: 6px; }
  .blk-svg-view { display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .blk-svg-paper { position: relative; max-width: 100%; box-sizing: border-box; padding: 8px; border-radius: 10px; background: #fff; line-height: 0; }
  :root[data-theme="dark"] .blk-svg-paper { box-shadow: 0 0 0 1px rgba(255,255,255,0.08); }
  .blk-svg-paper img { display: block; max-width: 100%; height: auto; }
  .blk-svg.can-edit .blk-svg-view { cursor: text; }
  .blk-svg.can-edit:not(.is-editing) .blk-svg-view:hover .blk-svg-paper { box-shadow: 0 0 0 2px var(--accent); }
  .blk-svg-handle { display: none; position: absolute; top: 50%; right: -7px; width: 12px; height: 44px; margin-top: -22px; border-radius: 999px;
    background: var(--accent); border: 2px solid var(--surface); cursor: ew-resize; touch-action: none; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3); }
  .blk-svg.is-editing .blk-svg-handle, .blk-item.is-active .blk-svg-handle { display: block; }
  .blk-svg-empty { width: 100%; box-sizing: border-box; padding: 14px; text-align: center; border: 1px dashed var(--border); border-radius: 10px;
    font: italic 12.5px var(--font-ui); color: var(--text-dim); }
  .blk-svg-cap { font: 13.5px/1.5 var(--font-note); color: var(--text-secondary); text-align: center; max-width: 100%; }
  .blk-svg-num { font-weight: 700; color: var(--text); }
  .blk-svg-status { display: none; font: 12px/1.45 var(--font-ui); padding: 0 2px; white-space: pre-wrap; color: var(--danger, #dc2626); }
  .blk-svg.is-editing .blk-svg-status:not(:empty) { display: block; }
  .blk-svg .cde, .blk-svg-capin { display: none; }
  .blk-svg.is-editing .cde { display: flex; }
  .blk-svg.is-editing .blk-svg-capin { display: block; }
  .blk-svg.is-editing .cde-body { max-height: 50vh; }
  .blk-svg .cde-tools button.svg-n { min-width: 46px; padding: 0 6px; }
  .blk-svg-capin { width: 100%; box-sizing: border-box; height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 13px var(--font-ui); outline: none; }
  .blk-svg-capin:focus { border-color: var(--accent); }
  .blk-svg-tools { display: none; align-items: center; gap: 4px; }
  .blk-item:focus-within .blk-svg-tools, .blk-item.is-active .blk-svg-tools { display: contents; }
  .blk-svg-tools button { height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 600 11px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .blk-svg-tools button:hover, .blk-svg-tools button.is-on { border-color: var(--accent); color: var(--accent); }
  .blk-svg-tools button.is-on { background: var(--accent-soft); }
  .blk-svg-tools input { height: 24px; width: 130px; min-width: 80px; flex: 0 1 130px; box-sizing: border-box; padding: 0 8px; border-radius: 7px;
    border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 12px var(--font-code); outline: none; }
  .blk-svg-caps { display: inline-flex; align-items: center; height: 24px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); overflow: hidden; }
  .blk-svg-caps > button { height: 22px; border: 0; border-radius: 0; background: transparent; padding: 0 8px; display: inline-flex; align-items: center; }
  .blk-svg-caps > button:hover { background: var(--accent-soft); }
  .blk-svg-caps > span { padding: 0 6px; font: 600 11px var(--font-ui); color: var(--text-secondary); border-left: 1px solid var(--border); border-right: 1px solid var(--border); line-height: 22px; }
`;

function svgEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// Is it good SVG? → '' or the mistake (the browser's own XML reader)
export function svgProblem(code) {
  const text = String(code || '').trim();
  if (!text) return '';
  if (!/<svg[\s>]/i.test(text)) return 'This is not SVG code (it needs <svg …> … </svg>).';
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const err = doc.querySelector('parsererror');
  if (err) return (err.textContent || 'The SVG code has a mistake.').replace(/\s+/g, ' ').replace(/^.*?error[^:]*:\s*/i, '').slice(0, 240);
  if (!doc.documentElement || doc.documentElement.localName !== 'svg') return 'The code must start with <svg …>.';
  return '';
}

// Tidy: each tag on its own line, indented by depth; a <text> (with its <tspan>s) stays on one line
export function svgFormat(code) {
  const toks = String(code || '').match(/<!--[\s\S]*?-->|<[^>]+>|[^<]+/g) || [];
  const out = [];
  let depth = 0;
  let inline = 0; // inside <text> … </text>
  let cur = '';
  const pad = () => '  '.repeat(depth);
  toks.forEach((t) => {
    const isTag = t.startsWith('<');
    const name = isTag ? ((t.match(/^<\/?([\w:.-]+)/) || [])[1] || '') : '';
    const close = /^<\//.test(t);
    const single = /\/>$/.test(t) || /^<[!?]/.test(t);
    const isText = /^(text|tspan|textPath)$/i.test(name);
    if (inline) {
      cur += t;
      if (isText && !single) inline += close ? -1 : 1;
      if (!inline) { out.push(cur); cur = ''; }
      return;
    }
    if (!isTag) { if (t.trim()) out.push(pad() + t.trim()); return; }
    if (close) { depth = Math.max(0, depth - 1); out.push(pad() + t); return; }
    if (isText && !single) { cur = pad() + t; inline = 1; return; }
    out.push(pad() + t);
    if (!single) depth++;
  });
  if (cur) out.push(cur);
  // <a></a> with nothing between → one line
  return out.join('\n').replace(/^(\s*)(<([\w:.-]+)[^>]*>)\n\s*(<\/\3>)/gm, '$1$2$4');
}

function svgWidth(block) {
  const n = Number(block.width);
  return Number.isFinite(n) && n >= 10 && n <= 100 ? n : 0;
}

// The picture (an <img>: its scripts can't run). widthPct 0 → its own size (no size written → 60 %).
// The text between the tags (not inside <style> / <script>): $…$ maths → symbols ($\omega$ → ω; unicode_math.js)
function svgMathText(code) {
  return String(code).split(/(<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<!--[\s\S]*?-->)/i)
    .map((part, i) => (i % 2 ? part : part.replace(/>([^<]*\$[^<]*)</g, (m, t) => `>${mathToUnicode(t)}<`))).join('');
}

function svgPictureHtml(code, widthPct, handle) {
  let text = svgMathText(String(code).trim());
  if (!/\sxmlns=/.test(text.slice(0, text.indexOf('>') + 1))) text = text.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  const head = text.slice(0, text.indexOf('>') + 1);
  const ownW = Number(((head.match(/\swidth="([\d.]+)(px)?"/) || [])[1]) || 0);
  const pct = widthPct || (ownW ? 0 : 60);
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
  return `<div class="blk-svg-paper"${pct ? ` style="width:${pct}%"` : ''}><img src="${src}" alt="SVG picture" draggable="false"
    style="${pct ? 'width:100%' : `width:${Math.round(ownW * SVG_PX)}px`}">${handle ? '<div class="blk-svg-handle" title="Drag to make it narrower or wider"></div>' : ''}</div>`;
}

export function renderSvgBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-svg';
  el.contentEditable = 'false';
  const editable = Boolean(ctx && ctx.editable);
  const code = () => String(block.code || '');
  const view = document.createElement('div');
  view.className = 'blk-svg-view';
  const status = document.createElement('div');
  status.className = 'blk-svg-status';
  let good = svgProblem(code()) ? '' : code(); // the last good code (a mistake keeps the last picture)

  const caption = () => {
    const label = ctx && typeof ctx.figureLabel === 'function' && block.allowNumbering !== false ? ctx.figureLabel(block) : '';
    const c = String(block.caption || '').trim();
    const text = c ? formatInline(c, 0) : '';
    return label ? `<span class="blk-svg-num">Fig. ${svgEscape(label)}${c ? ':' : ''}</span>${c ? ' ' : ''}${text}` : text;
  };
  const drawView = () => {
    const pic = good.trim() ? svgPictureHtml(good, svgWidth(block), editable) : (editable ? '<div class="blk-svg-empty">Empty SVG — paste or write its code below (right-click in the code: a starter SVG, Format …), or pick a template (+)</div>' : '');
    const cap = caption();
    view.innerHTML = pic + (cap ? `<div class="blk-svg-cap">${cap}</div>` : '');
    const tag = String(block.tag || '').trim();
    el.toggleAttribute('data-fig-tag', Boolean(tag));
    if (tag) el.setAttribute('data-fig-tag', tag.toLowerCase());
  };
  drawView();
  el.append(view, status);
  if (!editable) return el;

  el.classList.add('can-edit');
  let timer = null;
  const check = () => {
    const bad = svgProblem(code());
    status.textContent = bad ? `${bad}${good ? '\n(The last good picture is shown.)' : ''}` : '';
    if (!bad) good = code();
    drawView();
    refreshEditFocus();
  };
  const editor = createCodeEditor({
    value: code(), label: 'SVG', highlight: t => highlightCode(t, 'xml'), wrap: true, colour: true,
    onInput: (text) => {
      block.code = text;
      ctx.changed(block);
      clearTimeout(timer);
      timer = setTimeout(check, 150);
    },
    onKeyDown: (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finish(); ctx.goNextOrNew(block); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(); }
      else if (e.key === 'Backspace' && !ta.value && ta.selectionStart === 0) { e.preventDefault(); finish(); ctx.removeBlock(block); }
    },
  });
  const ta = editor.textarea;
  ta.dataset.focusTarget = '1';
  ta.setAttribute('aria-label', 'SVG code');
  // right-click (owner, 2026-12-24, like TikZ): Format code · + Starter SVG · Select all · Cut · Copy · Paste
  attachLatexMenu(ta, { format: svgFormat, starters: [{ label: 'Starter SVG (a frame, a shape, a text)', code: SVG_STARTER }] });
  el.appendChild(editor.el);
  const capIn = document.createElement('input');
  capIn.type = 'text';
  capIn.className = 'blk-svg-capin';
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
    const w = svgWidth(block);
    if (w) return w;
    const paper = view.querySelector('.blk-svg-paper');
    const full = view.getBoundingClientRect().width;
    return paper && full ? Math.max(10, Math.min(100, (paper.getBoundingClientRect().width / full) * 100)) : 100;
  };
  const sizeN = tbtn('', 'Width (% of the note) — click for its own size', () => setWidth(0), 'svg-n');
  const showSize = () => { sizeN.textContent = svgWidth(block) ? `${svgWidth(block)} %` : 'Auto'; };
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
      title: 'SVG code', content: editor.el, kind: 'svg', defaultSide: 'right',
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

  // drag the handle: the picture stays centred, so its width = 2 × (pointer − centre)
  view.addEventListener('pointerdown', (e) => {
    if (!e.target.classList.contains('blk-svg-handle')) return;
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

  // the strip: Fig No. · style ▾ · Tag · [+ | Template | save]
  const insertCode = (text) => { // an SVG is one picture: a template (Insert or Replace) takes its place
    const next = text;
    editor.setValue(next);
    block.code = next;
    ctx.changed(block);
    check();
    el.classList.add('is-editing');
    ta.focus();
  };
  const tools = document.createElement('span');
  tools.className = 'blk-svg-tools';
  const st = ctx.figureStyle ? ctx.figureStyle() : 'numeric';
  const stName = (FIGURE_STYLES_LIST.find(([k]) => k === st) || FIGURE_STYLES_LIST[0])[1].split(',')[0];
  tools.innerHTML = `<button type="button" data-t="number" class="${block.allowNumbering !== false ? 'is-on' : ''}" title="Number this figure (Fig. 1, Fig. 2 … — counted with images, TikZ and 3D)">Fig No.</button>
    <button type="button" data-t="style" title="How figures are numbered in this note">${stName} ▾</button>
    <input type="text" placeholder="Tag (no spacing)" spellcheck="false" autocomplete="off" title="Write $\\fig{tag}$ in the note to link to this picture">
    <span class="blk-svg-caps"><button type="button" data-t="templates" title="Use one of your SVG templates">+</button><span>Template</span><button type="button" data-t="save" title="Save this SVG as a template">${SVG_SAVE_ICON}</button></span>`;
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
    } else if (b.dataset.t === 'templates') {
      withCustomizationFile('Your own SVG templates', () => openTableTemplates({
        store: SVG_TEMPLATE_STORE, onCancel: () => { el.classList.add('is-editing'); ta.focus(); }, onInsert: insertCode,
        preview: c => (svgProblem(c) ? `<pre class="tg-code">${svgEscape(c.slice(0, 300))}</pre>` : svgPictureHtml(c, 100, false)),
      }));
    } else if (b.dataset.t === 'save') {
      withCustomizationFile('Your own SVG templates', () => openSaveTableTemplate(editor.getValue(), SVG_TEMPLATE_STORE));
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

  const start = () => { el.classList.add('is-editing'); editor.refresh(); check(); };
  const finish = () => { el.classList.remove('is-editing'); if (pop) pop.close(); clearTimeout(timer); status.textContent = ''; drawView(); refreshEditFocus(); };
  el._finishEditing = finish;
  ta.addEventListener('focus', start);
  const leave = () => setTimeout(() => {
    if (!document.hasFocus() || !el.isConnected) return;
    if (document.activeElement === ta || document.activeElement === capIn || document.querySelector('.tx-dialog, .hcp')) return; // (a dialog / the colour picker is open)
    if (el.classList.contains('is-editing')) finish();
  }, 0);
  ta.addEventListener('blur', leave);
  capIn.addEventListener('blur', leave);
  view.addEventListener('mousedown', (e) => {
    if (e.target.closest('a')) return;
    if (e.target.classList.contains('blk-svg-handle')) { e.preventDefault(); return; }
    e.preventDefault();
    el.classList.add('is-editing');
    ta.focus();
  });
  return el;
}
