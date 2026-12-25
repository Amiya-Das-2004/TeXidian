// three_block.js — the 3D view block (owner, 2026-12-24: like the TikZ block; the old app's 04_Three_Block.js).
// { type: 'three', code, snapshot ('asset:<hash>': the saved picture, kept once like images), snapshotKey
//   (which code it was made from), camera ({ position, target, zoom }), width (% of the note), height (px),
//   caption, tag, allowNumbering }   — the old app's fields, so old notes open as they were.
// The code (three_frame.js): Quick JavaScript with a ready scene (as the old app), or a web page (starts
//   with "<") using three.js through `import * as THREE from 'three'`. It runs in a closed box: it can't
//   touch your notes or data.
//   · Reading: the saved picture (no code runs). ▶ turns it live: drag to turn, wheel to zoom; ■ stops.
//   · Editing: the view runs live; after a pause in typing it runs again; each good run saves its picture
//     by itself (like TikZ). "Save view" keeps the picture as you turned it (and that camera). An error
//     shows under it (the last good picture is kept).
//   · Right-click in the code: Format code (indents), + the quick / web-page starters, Select all / Cut /
//     Copy / Paste. New 3D blocks start empty.
//   · Size like an image: drag the handle on the right edge (width, % of the note, snaps to 5) and on the
//     bottom edge (height, px); or − / + in the code bar.
// Strip: Fig No. (counted with images and TikZ), style ▾, Tag ($\fig{tag}$), [+ | Template | save] (your
//   own 3D templates, Customization.json). Examples: the "?" box's 3D tab (three_guide.js).

import { startThreeView, isThreeHtml, THREE_NO_WEBGL } from './three_frame.js';
import { THREE_TEMPLATE_STORE } from './three_templates.js';
import { openTableTemplates, openSaveTableTemplate } from '../Table/table_templates_box.js';
import { withCustomizationFile } from '../../../src/Customization/need_customization.js';
import { createCodeEditor } from '../../Writing_Engine/code_editor.js';
import { highlightCode } from '../../Writing_Engine/Highlight/code_highlight.js';
import { refreshEditFocus } from '../Block_Frame/edit_focus.js';
import { openDockPanel } from '../Block_Frame/dock_panel.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { FIGURE_STYLES_LIST } from '../../Writing_Engine/numbering.js';
import { formatInline } from '../../Writing_Engine/inline_format.js';
import { putImage, imageUrl, imageData } from '../../Image_Store/image_store.js';
import { attachLatexMenu } from '../../Writing_Engine/latex_menu.js';
import { formatCodeIndent } from '../../Writing_Engine/code_format.js';

// The starters (right-click in the code): new 3D blocks start empty (owner, 2026-12-24)
export const THREE_STARTER_QUICK = [ // (an array of lines: the one-file build reads lines starting with `const …` as app code)
  "// A cube you can turn with the mouse.",
  "// Ready to use: THREE, scene, camera, controls, lights, ui, onFrame",
  "// (or write a whole web page: start with <script type=\"module\">)",
  "",
  "const shape = new THREE.BoxGeometry(2, 2, 2);                          // width, height, depth",
  "const look  = new THREE.MeshStandardMaterial({ color: 'steelblue' });  // surface colour",
  "const cube  = new THREE.Mesh(shape, look);                             // shape + look = object",
  "scene.add(cube);",
  "",
  "scene.add(new THREE.AxesHelper(2));   // x red, y green, z blue",
].join('\n') + '\n';
export const THREE_STARTER_PAGE = [ // (an array of lines: the one-file build reads lines starting with `const …` as app code)
  "<script type=\"module\">",
  "import * as THREE from 'three';",
  "import { OrbitControls } from 'three/addons/controls/OrbitControls.js';",
  "",
  "const renderer = new THREE.WebGLRenderer({ antialias: true });",
  "renderer.setSize(innerWidth, innerHeight);",
  "document.body.appendChild(renderer.domElement);",
  "",
  "const scene = new THREE.Scene();",
  "scene.background = new THREE.Color('#f8fafc');",
  "const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 1000);",
  "camera.position.set(4, 3, 6);",
  "const controls = new OrbitControls(camera, renderer.domElement);",
  "scene.add(new THREE.AmbientLight(0xffffff, 0.6));",
  "const sun = new THREE.DirectionalLight(0xffffff, 1.3);",
  "sun.position.set(5, 8, 6);",
  "scene.add(sun);",
  "",
  "// your objects",
  "const cube = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshStandardMaterial({ color: 'steelblue' }));",
  "scene.add(cube);",
  "",
  "addEventListener('resize', () => {",
  "  renderer.setSize(innerWidth, innerHeight);",
  "  camera.aspect = innerWidth / innerHeight;",
  "  camera.updateProjectionMatrix();",
  "});",
  "renderer.setAnimationLoop(() => {",
  "  controls.update();",
  "  renderer.render(scene, camera);",
  "});",
  "</script>",
].join('\n');
const THREE_H_DEFAULT = 400;
const THREE_H_MIN = 120;
const THREE_H_MAX = 1200;
const THREE_SAVE_ICON = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/></svg>';

export const THREE_CSS = `
  .blk-3d { margin: 0.6em 0; display: flex; flex-direction: column; gap: 6px; }
  .blk-3d-view { display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .blk-3d-stage { position: relative; max-width: 100%; box-sizing: border-box; border-radius: 10px; overflow: visible; background: #f8fafc; }
  :root[data-theme="dark"] .blk-3d-stage { box-shadow: 0 0 0 1px rgba(255,255,255,0.08); }
  .blk-3d-pic, .blk-3d-frame { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; border-radius: 10px; display: block; }
  .blk-3d-pic { object-fit: contain; background: #f8fafc; }
  .blk-3d-none { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; text-align: center; padding: 10px;
    font: italic 12.5px var(--font-ui); color: #64748b; }
  .blk-3d-btns { position: absolute; right: 8px; bottom: 8px; z-index: 3; display: flex; gap: 4px; }
  .blk-3d-btns button { height: 26px; padding: 0 10px; border-radius: 7px; border: 1px solid rgba(15,23,42,0.18); background: rgba(255,255,255,0.92);
    color: #0f172a; font: 600 11px var(--font-ui); cursor: pointer; box-shadow: 0 1px 4px rgba(0,0,0,0.15); }
  .blk-3d-btns button:hover { border-color: var(--accent); color: var(--accent); }
  .blk-3d-handle, .blk-3d-handle-h { display: none; position: absolute; z-index: 4; border-radius: 999px; background: var(--accent);
    border: 2px solid var(--surface); touch-action: none; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3); }
  .blk-3d-handle { top: 50%; right: -7px; width: 12px; height: 44px; margin-top: -22px; cursor: ew-resize; }
  .blk-3d-handle-h { left: 50%; bottom: -7px; height: 12px; width: 44px; margin-left: -22px; cursor: ns-resize; }
  .blk-3d.is-editing .blk-3d-handle, .blk-3d.is-editing .blk-3d-handle-h { display: block; }
  .blk-3d-cap { font: 13.5px/1.5 var(--font-note); color: var(--text-secondary); text-align: center; max-width: 100%; }
  .blk-3d-num { font-weight: 700; color: var(--text); }
  .blk-3d-status { display: none; font: 12px/1.45 var(--font-ui); color: var(--text-secondary); padding: 0 2px; white-space: pre-wrap; }
  .blk-3d.is-editing .blk-3d-status, .blk-3d-status.is-error { display: block; }
  .blk-3d-status.is-error { color: var(--danger, #dc2626); }
  .blk-3d .cde, .blk-3d-capin { display: none; }
  .blk-3d.is-editing .cde { display: flex; }
  .blk-3d.is-editing .blk-3d-capin { display: block; }
  .blk-3d.is-editing .cde-body { max-height: 50vh; }
  .blk-3d .cde-tools button.three-n { min-width: 46px; padding: 0 6px; }
  .blk-3d-capin { width: 100%; box-sizing: border-box; height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 13px var(--font-ui); outline: none; }
  .blk-3d-capin:focus { border-color: var(--accent); }
  .blk-3d-tools { display: none; align-items: center; gap: 4px; }
  .blk-item:focus-within .blk-3d-tools, .blk-item.is-active .blk-3d-tools { display: contents; }
  .blk-3d-tools button { height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 600 11px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .blk-3d-tools button:hover, .blk-3d-tools button.is-on { border-color: var(--accent); color: var(--accent); }
  .blk-3d-tools button.is-on { background: var(--accent-soft); }
  .blk-3d-tools input { height: 24px; width: 130px; min-width: 80px; flex: 0 1 130px; box-sizing: border-box; padding: 0 8px; border-radius: 7px;
    border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 12px var(--font-code); outline: none; }
  .blk-3d-caps { display: inline-flex; align-items: center; height: 24px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); overflow: hidden; }
  .blk-3d-caps > button { height: 22px; border: 0; border-radius: 0; background: transparent; padding: 0 8px; display: inline-flex; align-items: center; }
  .blk-3d-caps > button:hover { background: var(--accent-soft); }
  .blk-3d-caps > span { padding: 0 6px; font: 600 11px var(--font-ui); color: var(--text-secondary); border-left: 1px solid var(--border); border-right: 1px solid var(--border); line-height: 22px; }
`;

function threeEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function threeCodeKey(code) {
  const s = String(code || '');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return `${h.toString(36)}${s.length.toString(36)}`;
}

function threeWidth(block) {
  const n = Number(block.width);
  return Number.isFinite(n) && n >= 10 && n <= 100 ? n : 100;
}

function threeHeight(block) {
  const n = Number(block.height);
  return Number.isFinite(n) ? Math.max(THREE_H_MIN, Math.min(THREE_H_MAX, Math.round(n))) : THREE_H_DEFAULT;
}

export function renderThreeBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-3d';
  el.contentEditable = 'false';
  const editable = Boolean(ctx && ctx.editable);
  const code = () => String(block.code != null ? block.code : '');
  const view = document.createElement('div');
  view.className = 'blk-3d-view';
  const stage = document.createElement('div');
  stage.className = 'blk-3d-stage';
  const cap = document.createElement('div');
  cap.className = 'blk-3d-cap';
  view.append(stage, cap);
  const status = document.createElement('div');
  status.className = 'blk-3d-status';
  el.append(view, status);
  let live = null;

  const setStatus = (text, kind = '') => { status.textContent = text; status.className = `blk-3d-status${kind ? ` is-${kind}` : ''}`; };
  const sizeStage = () => { stage.style.width = `${threeWidth(block)}%`; stage.style.height = `${threeHeight(block)}px`; };
  const btns = document.createElement('div');
  btns.className = 'blk-3d-btns';
  const drawButtons = () => {
    const on = Boolean(live && live.running());
    // running while its code is closed (owner, 2026-12-24): the live view takes the clicks, so ✎ opens the
    // code, and ■ stops it (reading mode: ■ only)
    const closed = !el.classList.contains('is-editing');
    btns.innerHTML = on
      ? `${editable ? '<button type="button" data-act="save" title="Keep this picture (as you turned it) in the note">Save view</button>' : ''}
        <button type="button" data-act="reset" title="Back to the code\'s camera">⟲</button>${editable && closed ? '<button type="button" data-act="edit" title="Edit: open the code">✎ Edit</button>' : ''}${closed ? '<button type="button" data-act="stop" title="Stop (show the picture)">■ Stop</button>' : ''}`
      : (code().trim() ? '<button type="button" data-act="run" title="Run: turn it with the mouse">▶ Run</button>' : '');
  };
  const drawStage = () => {
    sizeStage();
    [...stage.children].forEach((c) => { if (!c.classList.contains('blk-3d-frame')) c.remove(); });
    if (!(live && live.running())) {
      const src = block.snapshot ? imageUrl(block.snapshot) : '';
      stage.insertAdjacentHTML('beforeend', src ? `<img class="blk-3d-pic" src="${threeEscape(src)}" alt="3D view" draggable="false">`
        : `<div class="blk-3d-none">${code().trim() ? '3D view — press ▶ Run' : (editable ? 'Empty 3D view — write its code below (right-click in the code: starters, Format …), or pick a template (+)' : '')}</div>`);
    }
    drawButtons();
    stage.appendChild(btns);
    if (editable) stage.insertAdjacentHTML('beforeend', '<div class="blk-3d-handle" title="Drag: narrower / wider"></div><div class="blk-3d-handle-h" title="Drag: lower / taller"></div>');
  };
  const drawCaption = () => {
    const label = ctx && typeof ctx.figureLabel === 'function' && block.allowNumbering !== false ? ctx.figureLabel(block) : '';
    const c = String(block.caption || '').trim();
    const text = c ? formatInline(c, 0) : '';
    cap.innerHTML = label ? `<span class="blk-3d-num">Fig. ${threeEscape(label)}${c ? ':' : ''}</span>${c ? ' ' : ''}${text}` : text;
    cap.hidden = !cap.innerHTML;
    const tag = String(block.tag || '').trim();
    el.toggleAttribute('data-fig-tag', Boolean(tag));
    if (tag) el.setAttribute('data-fig-tag', tag.toLowerCase());
  };

  // the saved picture: kept once like an image
  const keepSnapshot = async (withCamera) => {
    if (!live || !live.running()) return false;
    const shot = await live.snapshot();
    if (!shot.dataUrl || shot.dataUrl.length < 200) return false;
    block.snapshot = putImage(shot.dataUrl);
    block.snapshotKey = threeCodeKey(code());
    if (withCamera && shot.camera) block.camera = shot.camera;
    ctx.changed(block);
    return true;
  };

  let runSeq = 0;
  const stop = () => { if (live) live.stop(); live = null; drawStage(); };
  const run = () => {
    if (live) live.stop();
    const my = ++runSeq;
    const started = code();
    let failed = false;
    setStatus('Running…');
    live = startThreeView(stage, {
      code: started,
      camera: block.camera || null,
      onError: (msg, line) => { // (a line number only means something in web-page code)
        if (!isThreeHtml(started)) line = 0;
        if (my !== runSeq) return;
        failed = true;
        if (msg === THREE_NO_WEBGL && live) { live.stop(); live = null; drawStage(); } // no 3D here: the saved picture, not a blank box
        setStatus(`${line ? `Line ${line}: ` : ''}${msg}${block.snapshot ? '\n(The last good picture is kept.)' : ''}`, 'error');
      },
      onReady: () => {
        if (my !== runSeq || failed) return; // an error stays shown, and its picture isn't kept
        setStatus(editable ? 'Running — drag to turn, wheel to zoom. The picture is saved by itself; “Save view” keeps it as you turned it.' : '');
        // editing: a good run of new code saves its picture by itself (like TikZ)
        if (editable && block.snapshotKey !== threeCodeKey(started)) {
          setTimeout(async () => {
            if (my !== runSeq || code() !== started) return;
            if (await keepSnapshot(false)) setStatus('Running — the picture is saved in the note. “Save view” keeps it as you turned it.');
          }, 900);
        }
      },
    });
    drawStage();
  };
  btns.addEventListener('mousedown', e => e.preventDefault());
  btns.addEventListener('click', async (e) => {
    e.stopPropagation();
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'run') run();
    else if (b.dataset.act === 'stop') stop();
    else if (b.dataset.act === 'reset' && live) live.reset();
    else if (b.dataset.act === 'edit' && el._openCode) el._openCode();
    else if (b.dataset.act === 'save') { if (await keepSnapshot(true)) setStatus('Saved — this picture (and camera) is kept in the note.'); }
  });

  drawStage();
  drawCaption();
  if (!editable) return el;

  // editing
  let pause = null;
  const editor = createCodeEditor({
    value: code(), label: isThreeHtml(code()) ? 'HTML' : 'JS', highlight: t => highlightCode(t, 'javascript'), wrap: true, colour: true,
    onInput: (text) => {
      block.code = text;
      ctx.changed(block);
      editor.el.querySelector('.cde-lang').textContent = isThreeHtml(text) ? 'HTML' : 'JS';
      clearTimeout(pause);
      setStatus(text.trim() ? 'Runs again when you pause typing (or ▶ Run)' : '');
      pause = setTimeout(() => { if (text.trim()) run(); }, 1500);
      refreshEditFocus();
    },
    onKeyDown: (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finish(); ctx.goNextOrNew(block); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(); }
      else if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); clearTimeout(pause); run(); }
      else if (e.key === 'Backspace' && !ta.value && ta.selectionStart === 0) { e.preventDefault(); finish(); ctx.removeBlock(block); }
    },
  });
  const ta = editor.textarea;
  ta.dataset.focusTarget = '1';
  ta.setAttribute('aria-label', '3D view code (JavaScript or HTML)');
  // right-click (owner, 2026-12-24, like TikZ): Format code · the two starters · Select all · Cut · Copy · Paste
  attachLatexMenu(ta, { format: formatCodeIndent, starters: [
    { label: 'Starter: quick code (scene ready)', code: THREE_STARTER_QUICK },
    { label: 'Starter: whole web page', code: THREE_STARTER_PAGE },
  ] });
  el.appendChild(editor.el);
  const capIn = document.createElement('input');
  capIn.type = 'text';
  capIn.className = 'blk-3d-capin';
  capIn.placeholder = 'Caption (maths with $…$)';
  capIn.autocomplete = 'off';
  capIn.value = block.caption || '';
  capIn.addEventListener('input', () => { block.caption = capIn.value; ctx.changed(block); drawCaption(); });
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
  const wN = tbtn('', 'Width (% of the note)', () => setSize(100, null), 'three-n');
  const hN = tbtn('', 'Height — click for the usual 400 px', () => setSize(null, THREE_H_DEFAULT), 'three-n');
  const showSize = () => { wN.textContent = `${threeWidth(block)} %`; hN.textContent = `${threeHeight(block)} px`; };
  const setSize = (w, h) => {
    if (w != null) block.width = Math.max(10, Math.min(100, Math.round(w / 5) * 5));
    if (h != null) block.height = Math.max(THREE_H_MIN, Math.min(THREE_H_MAX, Math.round(h / 10) * 10));
    ctx.changed(block);
    showSize();
    sizeStage();
  };
  showSize();
  editor.tools.append(
    tbtn('▶ Run', 'Run now (Shift+Enter)', () => { clearTimeout(pause); run(); }),
    tbtn('−', 'Narrower', () => setSize(threeWidth(block) - 5, null)), wN, tbtn('+', 'Wider', () => setSize(threeWidth(block) + 5, null)),
    tbtn('−', 'Lower', () => setSize(null, threeHeight(block) - 40)), hN, tbtn('+', 'Taller', () => setSize(null, threeHeight(block) + 40)),
  );
  let pop = null;
  const popBtn = tbtn('Pop out', 'Write in a panel: floating, or attached on the left / right / bottom (the block shows only the view)', () => {
    if (pop) { pop.close(); return; }
    pop = openDockPanel({
      title: '3D view code', content: editor.el, kind: 'three', defaultSide: 'right',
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

  // drag the handles: width (right edge, the view stays centred) and height (bottom edge)
  stage.addEventListener('pointerdown', (e) => {
    const isW = e.target.classList.contains('blk-3d-handle');
    const isH = e.target.classList.contains('blk-3d-handle-h');
    if (!isW && !isH) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.target;
    handle.setPointerCapture(e.pointerId);
    const full = view.getBoundingClientRect();
    const centre = full.left + full.width / 2;
    const top = stage.getBoundingClientRect().top;
    let w = threeWidth(block);
    let h = threeHeight(block);
    stage.style.pointerEvents = 'none'; // the live view must not take the pointer meanwhile
    handle.style.pointerEvents = 'auto';
    const move = (ev) => {
      if (isW) { w = Math.max(10, Math.min(100, (2 * (ev.clientX - centre) / full.width) * 100)); stage.style.width = `${w}%`; }
      else { h = Math.max(THREE_H_MIN, Math.min(THREE_H_MAX, ev.clientY - top)); stage.style.height = `${h}px`; }
    };
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      stage.style.pointerEvents = '';
      setSize(isW ? w : null, isH ? h : null);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  });

  // the strip: Fig No. · style ▾ · Tag · [+ | Template | save]
  const insertCode = (text, how = 'insert', tpl = null) => {
    const now = editor.getValue();
    const next = how === 'replace' || !now.trim() ? text : `${now.replace(/\s+$/, '')}\n\n${text}`;
    editor.setValue(next);
    block.code = next;
    if (tpl && tpl.snapshot && next === text) { block.snapshot = putImage(tpl.snapshot); block.snapshotKey = threeCodeKey(next); }
    ctx.changed(block);
    el.classList.add('is-editing');
    ta.focus();
    run();
  };
  const tools = document.createElement('span');
  tools.className = 'blk-3d-tools';
  const st = ctx.figureStyle ? ctx.figureStyle() : 'numeric';
  const stName = (FIGURE_STYLES_LIST.find(([k]) => k === st) || FIGURE_STYLES_LIST[0])[1].split(',')[0];
  tools.innerHTML = `<button type="button" data-t="number" class="${block.allowNumbering !== false ? 'is-on' : ''}" title="Number this figure (Fig. 1, Fig. 2 … — counted with images and TikZ)">Fig No.</button>
    <button type="button" data-t="style" title="How figures are numbered in this note">${stName} ▾</button>
    <input type="text" placeholder="Tag (no spacing)" spellcheck="false" autocomplete="off" title="Write $\\fig{tag}$ in the note to link to this view">
    <span class="blk-3d-caps"><button type="button" data-t="templates" title="Insert one of your 3D templates">+</button><span>Template</span><button type="button" data-t="save" title="Save this code (and picture) as a template">${THREE_SAVE_ICON}</button></span>`;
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
      withCustomizationFile('Your own 3D templates', () => openTableTemplates({
        store: THREE_TEMPLATE_STORE, onCancel: () => { el.classList.add('is-editing'); ta.focus(); }, onInsert: insertCode,
        preview: (c, t) => (t && t.snapshot ? `<img src="${threeEscape(t.snapshot)}" alt="" style="width:100%;border-radius:8px">` : `<pre class="tg-code">${threeEscape(c.slice(0, 400))}</pre>`),
      }));
    } else if (b.dataset.t === 'save') {
      const c = editor.getValue();
      const extra = block.snapshot && block.snapshotKey === threeCodeKey(c) ? { snapshot: imageData(block.snapshot) } : {};
      withCustomizationFile('Your own 3D templates', () => openSaveTableTemplate(c, THREE_TEMPLATE_STORE, extra));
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
  tools.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); ta.focus(); } });
  el._barTools = tools;

  // start / end editing: the view runs live while editing
  let editing = false;
  const start = () => {
    el.classList.add('is-editing');
    if (editing) return;
    editing = true;
    drawButtons(); // (✎ and ■ go while the code is open)
    editor.refresh();
    refreshEditFocus();
    if (code().trim() && !(live && live.running())) run();
  };
  const finish = () => {
    editing = false;
    el.classList.remove('is-editing');
    if (pop) pop.close();
    clearTimeout(pause);
    runSeq++;
    stop();
    setStatus('');
    refreshEditFocus();
  };
  el._finishEditing = finish;
  el._openCode = () => { el.classList.add('is-editing'); ta.focus(); };
  ta.addEventListener('focus', start);
  const leave = () => setTimeout(() => {
    if (!document.hasFocus() || !el.isConnected) return;
    if (document.activeElement === ta || document.activeElement === capIn || document.querySelector('.tx-dialog, .hcp')) return; // (a dialog / the colour picker is open)
    if (el.contains(document.activeElement)) return;
    if (editing) finish();
  }, 0);
  ta.addEventListener('blur', leave);
  capIn.addEventListener('blur', leave);
  stage.addEventListener('mousedown', (e) => {
    if (e.target.closest('.blk-3d-btns, .blk-3d-handle, .blk-3d-handle-h')) return;
    if (editing) return;
    e.preventDefault();
    el.classList.add('is-editing'); // show the code first: a hidden box can't take the cursor
    ta.focus();
  });
  return el;
}
