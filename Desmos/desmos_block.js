// desmos_block.js — the Desmos block (owner, 2026-12-26): Desmos's graphing calculator inside a note — only the graph,
// with its settings (wrench) and zoom; the equations list is hidden unless you open it ("Equations").
//   { type: 'desmos', state (Desmos's own graph state: equations, sliders, view …), picture ('asset:…' — an SVG
//     snapshot), height (px), width (% of the note), caption, tag, allowNumbering, showList }
//   · Reading: the saved picture (no internet needed), "Graph: Desmos" under it, and "▶ Interactive" to turn it live.
//   · Editing: the live calculator; every change is saved in the note (state + a fresh picture, a moment later).
//   · Needs YOUR free Desmos key (desmos_key.js, kept in Customization.json); without one the block says so.
//   · Fallback (owner, 2026-12-26): paste a Desmos graph link (desmos.com/calculator/…, /3d/…, /geometry/…) and it is
//     shown with Desmos's own embed view (the "?embed" link Desmos gives under Share → Embed). Used when there is no key,
//     or the key-based calculator can't start. The link view has no saved picture (PDF / offline show the link).
//     { link } in the block.
//   · Desmos's logo stays on the graph (their terms). The picture is credited "Graph: Desmos" (CC-BY-SA, their terms).
// Tools (owner, 2026-12-26): { tool: 'graphing' (default) | '3d' | 'geometry' | 'scientific' | 'fourfunction' } — the five
//   tools of Desmos's kit (the matrix calculator and Notebook are not in it). Desmos enables tools PER KEY
//   (Desmos.enabledFeatures): a tool your key lacks says so (a pasted link still works for 3D / geometry graphs).
//   Graphing, 3D and geometry keep a picture; the scientific / four-function calculators keep their work (the state).
// 📷 Picture (owner, 2026-12-26): keeps the picture of the view exactly as it is now (with point labels), and changes made
//   later no longer replace it (block.pictureFixed) — press 📷 again for a new one, or "Auto" to follow every change again.
//   The picture is Desmos's own drawing of the graph: Desmos's "Trial Key" notice is not in it (that notice may not be
//   hidden on the live graph — their terms — but it closes with its ✕).
// Strip: tool ▾ · Equations (show / hide the list) · 📷 Picture · Auto · Fig No. · style ▾ · Tag · − / + height · Key.

import { loadDesmos } from './desmos_api.js';
import { getDesmosKey, openDesmosKeyBox } from './desmos_key.js';
import { putImage, imageUrl } from '../Notes/Image_Store/image_store.js';
import { openPopupMenu } from '../src/Common/popup_menu.js';
import { FIGURE_STYLES_LIST } from '../Notes/Writing_Engine/numbering.js';
import { formatInline } from '../Notes/Writing_Engine/inline_format.js';
import { refreshEditFocus } from '../Notes/Blocks/Block_Frame/edit_focus.js';
import { renderMath } from '../Notes/Writing_Engine/Math/math_engine.js';

export const DESMOS_CSS = `
  .blk-dsm { margin: 0.6em 0; display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .blk-dsm-stage { position: relative; width: 100%; box-sizing: border-box; border-radius: 10px; overflow: hidden; background: #fff; border: 1px solid var(--border); }
  .blk-dsm-calc { position: absolute; inset: 0; }
  .blk-dsm-pic { display: block; width: 100%; height: 100%; object-fit: contain; background: #fff; }
  .blk-dsm-msg { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 16px;
    text-align: center; font: 13px/1.5 var(--font-ui); color: #475569; background: #f8fafc; }
  .blk-dsm-msg button, .blk-dsm-bar button { height: 28px; padding: 0 12px; border-radius: 8px; border: 1px solid #cbd5e1; background: #fff; color: #0f172a;
    font: 600 12px var(--font-ui); cursor: pointer; }
  .blk-dsm-msg button:hover, .blk-dsm-bar button:hover { border-color: var(--accent); color: var(--accent); }
  .blk-dsm-bar { position: absolute; right: 8px; bottom: 8px; z-index: 3; display: flex; gap: 6px; }
  .blk-dsm-work { position: absolute; inset: 0; overflow-y: auto; padding: 14px 18px 48px; color: #0f172a; font: 15px/1.6 var(--font-note); background: #fff; }
  .blk-dsm-work div { padding: 4px 0; border-bottom: 1px solid #e2e8f0; }
  .blk-dsm-credit { align-self: flex-end; font: 11px var(--font-ui); color: var(--text-dim); margin-top: -2px; }
  .blk-dsm-cap { font: 13.5px/1.5 var(--font-note); color: var(--text-secondary); text-align: center; max-width: 100%; }
  .blk-dsm-num { font-weight: 700; color: var(--text); }
  .blk-dsm-status { font: 12px/1.45 var(--font-ui); color: var(--danger, #dc2626); white-space: pre-wrap; align-self: stretch; }
  .blk-dsm-status:empty { display: none; }
  .blk-dsm-capin { display: none; width: 100%; box-sizing: border-box; height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 13px var(--font-ui); outline: none; }
  .blk-item.is-active .blk-dsm-capin, .blk-dsm.is-editing .blk-dsm-capin, .blk-dsm.wants-link .blk-dsm-linkin { display: block; }
  .blk-dsm-tools { display: none; align-items: center; gap: 4px; }
  .blk-item:focus-within .blk-dsm-tools, .blk-item.is-active .blk-dsm-tools { display: contents; }
  .blk-dsm-tools button { height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 600 11px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .blk-dsm-tools button:hover, .blk-dsm-tools button.is-on { border-color: var(--accent); color: var(--accent); }
  .blk-dsm-tools button.is-on { background: var(--accent-soft); }
  .blk-dsm-tools input { height: 24px; width: 120px; min-width: 80px; box-sizing: border-box; padding: 0 8px; border-radius: 7px;
    border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 12px var(--font-code); outline: none; }
`;

// tool → [label, constructor, enabledFeatures name, draws a picture]
export const DESMOS_TOOLS = {
  graphing: ['Graphing', 'GraphingCalculator', 'GraphingCalculator', true],
  '3d': ['3D', 'Calculator3D', 'Calculator3D', true],
  geometry: ['Geometry', 'Geometry', 'GeometryCalculator', true],
  scientific: ['Scientific', 'ScientificCalculator', 'ScientificCalculator', false],
  fourfunction: ['Four-function', 'FourFunctionCalculator', 'FourFunctionCalculator', false],
};
const dsmTool = block => (DESMOS_TOOLS[block.tool] ? block.tool : 'graphing');

const DSM_LIVE_MAX = 3; // live calculators at once (each is heavy): one more stops the oldest
const dsmLive = new Set();

// A Desmos graph link → its official embed address, or '' (only desmos.com graph links)
export function desmosEmbedUrl(link) {
  const m = /^https?:\/\/(?:www\.)?desmos\.com\/(calculator|3d|geometry)\/([A-Za-z0-9]+)/.exec(String(link || '').trim());
  return m ? `https://www.desmos.com/${m[1]}/${m[2]}?embed` : '';
}

function dsmEsc(t) {
  return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function renderDesmosBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-dsm';
  el.contentEditable = 'false';
  const editable = Boolean(ctx && ctx.editable);
  const height = () => Math.max(200, Math.min(900, Number(block.height) || 400));
  const stage = document.createElement('div');
  stage.className = 'blk-dsm-stage';
  const credit = document.createElement('div');
  credit.className = 'blk-dsm-credit';
  credit.textContent = DESMOS_TOOLS[dsmTool(block)][3] ? 'Graph: Desmos' : 'Calculator: Desmos';
  const cap = document.createElement('div');
  cap.className = 'blk-dsm-cap';
  const status = document.createElement('div');
  status.className = 'blk-dsm-status';
  el.append(stage, credit, cap, status);

  let calc = null;   // the live calculator
  let saveTimer = null;
  const live = { stop: () => stopLive() };

  const drawCaption = () => {
    const label = ctx && typeof ctx.figureLabel === 'function' && block.allowNumbering !== false ? ctx.figureLabel(block) : '';
    const c = String(block.caption || '').trim();
    const text = c ? formatInline(c, 0) : '';
    cap.innerHTML = label ? `<span class="blk-dsm-num">Fig. ${dsmEsc(label)}${c ? ':' : ''}</span>${c ? ' ' : ''}${text}` : text;
    cap.hidden = !cap.innerHTML;
    const tag = String(block.tag || '').trim();
    el.toggleAttribute('data-fig-tag', Boolean(tag));
    if (tag) el.setAttribute('data-fig-tag', tag.toLowerCase());
  };

  // the still picture (or a message), with the buttons that turn it live
  const drawLink = () => { // the fallback: Desmos's own embed view of a pasted link
    stage.style.height = `${height()}px`;
    stage.innerHTML = `<iframe class="blk-dsm-calc" src="${dsmEsc(desmosEmbedUrl(block.link))}" title="Desmos graph" style="border:0;width:100%;height:100%"
      sandbox="allow-scripts allow-same-origin allow-popups" referrerpolicy="no-referrer" loading="lazy"></iframe>`;
  };
  const useLink = () => Boolean(desmosEmbedUrl(block.link)) && (!getDesmosKey() || !block.state);

  const drawStill = (message = '') => {
    stage.style.height = `${height()}px`;
    if (useLink() && !message) { drawLink(); return; }
    const src = block.picture ? imageUrl(block.picture) : '';
    const noKey = !getDesmosKey();
    // a calculator (no picture): its saved work, drawn as maths
    const lines = !DESMOS_TOOLS[dsmTool(block)][3] && block.state && block.state.expressions && Array.isArray(block.state.expressions.list)
      ? block.state.expressions.list.map(e => String((e && e.latex) || '').trim()).filter(Boolean) : [];
    if (lines.length && !message && !(editable && !noKey)) {
      stage.innerHTML = `<div class="blk-dsm-work">${lines.map((l) => { let h; try { h = renderMath(l); } catch (_) { h = dsmEsc(l); } return `<div>${h}</div>`; }).join('')}</div>
        ${!noKey ? '<div class="blk-dsm-bar"><button type="button" data-dsm="live" title="Open the calculator (needs the internet)">▶ Interactive</button></div>' : ''}`;
      return;
    }
    stage.innerHTML = `${src ? `<img class="blk-dsm-pic" src="${dsmEsc(src)}" alt="Desmos graph" draggable="false">` : ''}
      ${!src || message ? `<div class="blk-dsm-msg"${src ? ' style="background:rgba(248,250,252,0.92)"' : ''}>${message ? dsmEsc(message) : (noKey ? 'Desmos needs your own free Desmos key.' : (editable ? `Desmos ${DESMOS_TOOLS[dsmTool(block)][0]} — loading…` : `Desmos ${DESMOS_TOOLS[dsmTool(block)][0]}${DESMOS_TOOLS[dsmTool(block)][3] ? '' : ' calculator'}`))}
        ${noKey ? '<button type="button" data-dsm="key">Add my Desmos key</button>' : ''}
        ${editable ? '<span style="font-size:12px">or paste a Desmos graph link in the box below the graph</span>' : ''}</div>` : ''}
      ${src && !editable && !noKey ? '<div class="blk-dsm-bar"><button type="button" data-dsm="live" title="Turn the graph live: move, zoom, sliders (needs the internet)">▶ Interactive</button></div>' : ''}`;
  };

  function stopLive() {
    // a change still waiting to be saved (the 0.7 s pause): save it now, before the calculator goes
    // (owner, 2026-12-26: leaving the note right after a change lost that change)
    if (saveTimer && calc && editable) { try { block.state = calc.getState(); ctx.changed(block); } catch (_) { /* (gone) */ } }
    clearTimeout(saveTimer);
    saveTimer = null;
    if (calc) { try { calc.destroy(); } catch (_) { /* (already gone) */ } calc = null; }
    dsmLive.delete(live);
  }

  let syncAuto = () => {}; // (the strip's Auto button follows block.pictureFixed: set once the strip is made)
  // manual: the 📷 button (keeps it; later changes don't replace it); else the automatic picture after a change
  const savePicture = (manual = false) => {
    if (!calc || !editable || !DESMOS_TOOLS[dsmTool(block)][3] || typeof calc.asyncScreenshot !== 'function') return;
    if (!manual && block.pictureFixed && block.picture) return;
    const w = stage.clientWidth || 600;
    try {
      calc.asyncScreenshot({ format: dsmTool(block) === '3d' ? 'png' : 'svg', width: w, height: height(), mode: manual ? 'stretch' : 'contain', showLabels: manual }, (svg) => {
        if (!svg || !el.isConnected) return;
        const data = /^data:/.test(svg) ? svg : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        const keep = () => { block.picture = putImage(data); if (manual) block.pictureFixed = true; };
        if (manual && ctx.updateBlock) ctx.updateBlock(block, keep); else { keep(); ctx.changed(block); }
        if (manual) { syncAuto(); dsmFlash(); }
      });
    } catch (e) { console.warn('[desmos] picture', e); }
  };
  const dsmFlash = () => { // a short white flash: the picture was taken
    const f = document.createElement('div');
    f.style.cssText = 'position:absolute;inset:0;background:#fff;opacity:0.85;pointer-events:none;transition:opacity 0.35s;z-index:4';
    stage.appendChild(f);
    requestAnimationFrame(() => { f.style.opacity = '0'; });
    setTimeout(() => f.remove(), 400);
  };

  const startLive = async () => {
    status.textContent = '';
    if (useLink() || !getDesmosKey()) { drawStill(); return; }
    let Desmos;
    try { Desmos = await loadDesmos(); } catch (e) {
      if (desmosEmbedUrl(block.link)) { drawLink(); status.textContent = `${e.message || e} — showing the pasted link instead.`; return; } // the fallback
      drawStill(e.noKey ? '' : String(e.message || e)); return;
    }
    if (!el.isConnected) return;
    if (dsmLive.size >= DSM_LIVE_MAX) { const oldest = dsmLive.values().next().value; if (oldest) oldest.stop(); }
    stage.innerHTML = '<div class="blk-dsm-calc"></div>';
    stage.style.height = `${height()}px`;
    const [label, ctor, feature] = DESMOS_TOOLS[dsmTool(block)];
    if (Desmos.enabledFeatures && Desmos.enabledFeatures[feature] === false) { // Desmos enables tools per key
      if (desmosEmbedUrl(block.link)) { drawLink(); return; }
      drawStill(`Your Desmos key doesn't include the ${label} tool (Desmos turns tools on per key — ask them at desmos.com/my-api). Choose another tool in the block's strip, or paste a Desmos link below.`);
      return;
    }
    const graphLike = DESMOS_TOOLS[dsmTool(block)][3];
    calc = Desmos[ctor](stage.firstChild, graphLike ? {
      expressions: Boolean(block.showList), settingsMenu: true, zoomButtons: true, keypad: false, border: false, expressionsCollapsed: false,
    } : { settingsMenu: true });
    dsmLive.add(live);
    if (block.state) { try { calc.setState(block.state); } catch (e) { status.textContent = `The saved ${label} work could not be read: ${e.message || e}`; } }
    else if (Array.isArray(block.expressions) && block.expressions.length && typeof calc.setExpressions === 'function') {
      // equations written by the API / an assistant (TeXidianAPI v9: { expressions: ['y=x^2', …] }): drawn once, then kept in the state
      try { calc.setExpressions(block.expressions.map((l, i) => ({ id: `api${i}`, latex: String(l) }))); } catch (_) { /* (not for this tool) */ }
      if (editable) setTimeout(() => { if (!calc) return; try { block.state = calc.getState(); delete block.expressions; ctx.changed(block); savePicture(); } catch (_) {} }, 900);
    }
    if (editable) {
      calc.observeEvent('change', () => {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
          saveTimer = null;
          if (!calc) return;
          block.state = calc.getState(); // (kept in the note's data even if the note was just closed)
          if (!el.isConnected) return;
          try { ctx.changed(block); } catch (e) { console.warn('[desmos] save', e); }
          savePicture();
        }, 700);
      });
      if (!block.picture && block.state) setTimeout(savePicture, 800);
    } else {
      stage.insertAdjacentHTML('beforeend', '<div class="blk-dsm-bar" style="bottom:auto;top:8px;right:auto;left:8px"><button type="button" data-dsm="still" title="Back to the picture">■ Stop</button></div>');
    }
  };

  stage.addEventListener('mousedown', (e) => { if (e.target.closest('[data-dsm]')) e.preventDefault(); });
  stage.addEventListener('click', (e) => {
    const b = e.target.closest('[data-dsm]');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.dsm === 'key') openDesmosKeyBox(() => (editable || block.picture ? startLive() : drawStill()));
    else if (b.dataset.dsm === 'live') startLive();
    else if (b.dataset.dsm === 'still') { stopLive(); drawStill(); }
  });

  drawCaption();
  drawStill();
  // when the block leaves the page (the note was drawn again / closed): stop the calculator
  const gone = () => { if (!el.isConnected) { stopLive(); window.removeEventListener('texidian-blocks-drawn', gone); window.removeEventListener('hashchange', gone); } };
  window.addEventListener('texidian-blocks-drawn', gone);
  window.addEventListener('hashchange', () => setTimeout(gone, 0));
  if (!editable) return el;

  startLive();
  const capIn = document.createElement('input');
  capIn.type = 'text';
  capIn.className = 'blk-dsm-capin';
  capIn.placeholder = 'Caption (maths with $…$)';
  capIn.autocomplete = 'off';
  capIn.value = block.caption || '';
  capIn.addEventListener('input', () => { block.caption = capIn.value; ctx.changed(block); drawCaption(); });
  el.appendChild(capIn);
  const linkIn = document.createElement('input'); // the fallback: a Desmos graph link
  linkIn.type = 'text';
  linkIn.className = 'blk-dsm-capin blk-dsm-linkin';
  linkIn.placeholder = 'Or paste a Desmos graph link (desmos.com/calculator/…) — used when there is no key';
  linkIn.autocomplete = 'off';
  linkIn.spellcheck = false;
  linkIn.value = block.link || '';
  linkIn.addEventListener('change', () => {
    const v = linkIn.value.trim();
    if (v && !desmosEmbedUrl(v)) { status.textContent = 'That is not a Desmos graph link (it should look like https://www.desmos.com/calculator/abc123).'; return; }
    status.textContent = '';
    if (v) block.link = v; else delete block.link;
    ctx.changed(block);
    stopLive();
    startLive();
  });
  el.appendChild(linkIn);
  const showLinkBox = () => el.classList.toggle('wants-link', !getDesmosKey() || Boolean(block.link)); // (no key: the fallback box stays in view)
  showLinkBox();
  linkIn.addEventListener('change', showLinkBox);

  // the strip: Equations · Fig No. · style ▾ · Tag · height − / + · Key
  const tools = document.createElement('span');
  tools.className = 'blk-dsm-tools';
  const st = ctx.figureStyle ? ctx.figureStyle() : 'numeric';
  const stName = (FIGURE_STYLES_LIST.find(([k]) => k === st) || FIGURE_STYLES_LIST[0])[1].split(',')[0];
  tools.innerHTML = `<button type="button" data-t="tool" title="Which Desmos tool">${DESMOS_TOOLS[dsmTool(block)][0]} ▾</button>
    ${DESMOS_TOOLS[dsmTool(block)][3] ? `<button type="button" data-t="shot" title="Keep a picture of the graph exactly as it looks now (for reading, PDF and offline). Later changes won't replace it.">📷 Picture</button>
      <button type="button" data-t="auto" class="${block.pictureFixed ? '' : 'is-on'}" title="On: the picture follows every change. Off: the picture you took with 📷 is kept.">Auto</button>` : ''}
    ${DESMOS_TOOLS[dsmTool(block)][3] ? `<button type="button" data-t="list" class="${block.showList ? 'is-on' : ''}" title="Show / hide the equations list (the graph alone when hidden)">Equations</button>` : ''}
    <button type="button" data-t="number" class="${block.allowNumbering !== false ? 'is-on' : ''}" title="Number this figure (Fig. 1, 2 … — counted with the other figures)">Fig No.</button>
    <button type="button" data-t="style" title="How figures are numbered in this note">${stName} ▾</button>
    <input type="text" placeholder="Tag (no spacing)" spellcheck="false" autocomplete="off" title="Write $\\fig{tag}$ in the note to link to this graph">
    <button type="button" data-t="lower" title="Lower">−</button><button type="button" data-t="taller" title="Taller">+</button>
    <button type="button" data-t="key" title="Your Desmos key (Customization.json)">Key</button>`;
  tools.querySelector('input').value = block.tag || '';
  tools.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    const t = b.dataset.t;
    if (t === 'tool') {
      const r = b.getBoundingClientRect();
      const now = dsmTool(block);
      openPopupMenu({
        title: 'Desmos tool', x: r.left, y: r.bottom + 6, keepFocus: true,
        items: Object.entries(DESMOS_TOOLS).map(([k, [lbl, , , pic]]) => ({ key: k, glyph: pic ? '∿' : '=', label: lbl, hint: k === now ? 'now' : (pic ? 'graph' : 'calculator') })),
        onPick: (key) => {
          if (key === now) return;
          if (block.state && !window.confirm(`Switch to ${DESMOS_TOOLS[key][0]}? This block's ${DESMOS_TOOLS[now][0]} work is replaced (Ctrl+Z brings it back).`)) return;
          ctx.updateBlock(block, () => {
            block.tool = key; if (key === 'graphing') delete block.tool;
            block.state = null; delete block.picture;
            if (!DESMOS_TOOLS[key][3]) { block.allowNumbering = false; block.height = Math.min(height(), 380); }
          });
          ctx.redrawAll(block);
        },
      });
      return;
    }
    if (t === 'shot') { if (!calc) { status.textContent = 'The graph is not live yet: wait a moment (or check the key / internet).'; return; } savePicture(true); return; }
    if (t === 'auto') {
      const on = Boolean(block.pictureFixed); // (fixed now → Auto turns on)
      ctx.updateBlock(block, () => { if (on) delete block.pictureFixed; else block.pictureFixed = true; });
      syncAuto();
      if (on) savePicture();
      return;
    }
    if (t === 'list') {
      block.showList = !block.showList;
      if (!block.showList) delete block.showList;
      b.classList.toggle('is-on', Boolean(block.showList));
      ctx.changed(block);
      if (calc) { // Desmos doesn't open the list on a running calculator: start it again with the list (the graph is kept)
        try { block.state = calc.getState(); } catch (_) { /* (keep the saved one) */ }
        stopLive();
        startLive();
      }
    } else if (t === 'number') {
      block.allowNumbering = block.allowNumbering === false;
      ctx.changed(block);
      ctx.redrawAll(block);
    } else if (t === 'style') {
      const r = b.getBoundingClientRect();
      const now = ctx.figureStyle();
      openPopupMenu({
        title: 'Figure numbers (this note)', x: r.left, y: r.bottom + 6, keepFocus: true,
        items: FIGURE_STYLES_LIST.map(([k, label]) => ({ key: k, glyph: '#', label, hint: k === now ? 'now' : '' })),
        onPick: key => ctx.setFigureStyle(block, key),
      });
    } else if (t === 'lower' || t === 'taller') {
      block.height = Math.max(200, Math.min(900, height() + (t === 'taller' ? 50 : -50)));
      stage.style.height = `${height()}px`;
      if (calc) calc.resize();
      ctx.changed(block);
    } else if (t === 'key') {
      openDesmosKeyBox(() => { stopLive(); startLive(); });
    }
  });
  tools.addEventListener('input', (e) => {
    if (!e.target.matches('input')) return;
    const clean = e.target.value.replace(/\s+/g, '');
    if (clean !== e.target.value) e.target.value = clean;
    block.tag = clean;
    drawCaption();
    ctx.changed(block);
  });
  tools.addEventListener('change', (e) => { if (e.target.matches('input')) ctx.redrawAll(block); });
  el._barTools = tools;
  // Ctrl+Z / Ctrl+Y while this graph is selected: Desmos's own undo / redo (the note's undo leaves it alone: block_editor.js)
  const ownUndo = (e) => {
    if (!el.isConnected) { document.removeEventListener('keydown', ownUndo, true); return; }
    if (!calc || !el.classList.contains('is-editing') || !(e.ctrlKey || e.metaKey) || e.altKey) return;
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && el.contains(a)) return; // (inside Desmos's own boxes: Desmos does it)
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey && typeof calc.undo === 'function') { e.preventDefault(); calc.undo(); }
    else if ((k === 'y' || (k === 'z' && e.shiftKey)) && typeof calc.redo === 'function') { e.preventDefault(); calc.redo(); }
  };
  document.addEventListener('keydown', ownUndo, true);
  syncAuto = () => { const a = tools.querySelector('[data-t="auto"]'); if (a) a.classList.toggle('is-on', !block.pictureFixed); };
  // a click anywhere in the block (the graph has no text cursor) selects it — its strip shows; a click elsewhere ends it
  el.addEventListener('pointerdown', () => { if (!el.classList.contains('is-editing')) { el.classList.add('is-editing'); refreshEditFocus(); } }, true);
  const away = (e) => {
    if (!el.isConnected) { document.removeEventListener('pointerdown', away, true); return; }
    if (el.contains(e.target) || (e.target.closest && e.target.closest('.blk-actions, .tx-menu, .tx-dialog, .dcg-popover, [class*="dcg-"]'))) return;
    if (el.classList.contains('is-editing')) { el.classList.remove('is-editing'); refreshEditFocus(); }
  };
  document.addEventListener('pointerdown', away, true);
  el._finishEditing = () => { if (calc && editable) { clearTimeout(saveTimer); block.state = calc.getState(); ctx.changed(block); savePicture(); } refreshEditFocus(); };
  return el;
}
