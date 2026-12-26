// three_frame.js — runs a 3D block's code (owner, 2026-12-24; from the old app's 03_Three_Live_View.js).
// The code runs in a closed box (an <iframe sandbox="allow-scripts">): it can draw and move, but it can't
// read your notes, the browser's saved data or your Drive — safe even for code pasted from elsewhere.
// three.js is our own copy (lib/, three.js r188, MIT), handed to the box with an import map, so
//   import * as THREE from 'three'
//   import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
// work as in three.js' own examples (the addons we keep: THREE_ADDONS). Two ways to write the code:
//   · Quick (the old app's): plain JavaScript; ready to use: THREE, OrbitControls, scene, camera, renderer,
//     controls, lights, ui (slider / checkbox / button / text), onFrame(fn(t, dt)), view { width, height }.
//   · A web page: code that starts with "<" is HTML (a whole page or a part of one, with
//     <script type="module">); anything a page can do — other libraries from the internet too (online).
// Browsers allow only a few 3D drawings at once: at most THREE_MAX_LIVE run; one more stops the oldest.
// Maths in the code's text: '$\\omega$', '$x^2$' in strings are shown as ω, x² (Writing_Engine/unicode_math.js).
// startThreeView(host, { code, camera, onError, onReady }) → { stop(), snapshot() → Promise<{ dataUrl, camera }>, reset(), running() }

export const THREE_MAX_LIVE = 4;

// When the browser can't start 3D drawing (WebGL) at all
export const THREE_NO_WEBGL = 'Your browser could not start 3D drawing (WebGL). Try: close other tabs that show 3D, '
  + 'reload this page — or restart the browser (after many 3D errors it may block 3D for this site until a restart). '
  + 'If it keeps happening, turn on "Use graphics acceleration" in the browser\'s settings.';
import { mathToUnicode } from '../../Writing_Engine/unicode_math.js';

const THREE_LIB_DIR = 'Notes/Blocks/Three_D/lib/';
export const THREE_ADDONS = ['controls/OrbitControls.js', 'controls/TrackballControls.js', 'renderers/CSS2DRenderer.js',
  'geometries/ParametricGeometry.js', 'geometries/ParametricFunctions.js', 'geometries/ConvexGeometry.js', 'math/ConvexHull.js',
  'utils/BufferGeometryUtils.js'];
const THREE_ADDON_NEEDS = { 'geometries/ConvexGeometry.js': ['math/ConvexHull.js'] };
const threeTexts = new Map(); // file → its data: URL (fetched once)
const threeLive = new Set();
let threeSeq = 0;

export function isThreeHtml(code) {
  return /^\s*</.test(String(code || ''));
}

async function threeData(file) {
  if (threeTexts.has(file)) return threeTexts.get(file);
  const res = await fetch(new URL(THREE_LIB_DIR + file, document.baseURI).href);
  if (!res.ok) throw new Error(`three.js file missing: ${file}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  const url = `data:text/javascript;base64,${btoa(bin)}`;
  threeTexts.set(file, url);
  return url;
}

// The import map: three, and the addons the code names (Quick code: OrbitControls always)
async function threeImportMap(code, quick) {
  const want = new Set(quick ? ['controls/OrbitControls.js'] : []);
  THREE_ADDONS.forEach((a) => { if (String(code).includes(a)) want.add(a); });
  [...want].forEach(a => (THREE_ADDON_NEEDS[a] || []).forEach(n => want.add(n)));
  const imports = { three: await threeData('three.min.js') };
  for (const a of want) imports[`three/addons/${a}`] = await threeData(`addons/${a}`);
  return JSON.stringify({ imports }).replace(/</g, '\\u003c');
}

// Inside the box: report errors, answer "snapshot" / "reset", keep the WebGL picture readable
function threeBridge(id) {
  return `<script>(function(){var ID=${JSON.stringify(id)};
function post(m){m.tx3d=ID;parent.postMessage(m,'*');}
var GL=[];var g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){var w=/webgl/.test(String(t));if(w){o=Object.assign({},o||{},{preserveDrawingBuffer:true});}var x=g.call(this,t,o);if(w&&x&&GL.indexOf(x)<0)GL.push(x);return x;};
addEventListener('error',function(e){post({kind:'error',message:String(e.message||e.error),line:e.lineno||0});});
addEventListener('unhandledrejection',function(e){var r=e.reason;post({kind:'error',message:String(r&&r.message||r)});});
addEventListener('message',function(e){var d=e.data;if(e.source!==parent||!d||d.tx3d!==ID)return;
if(d.kind==='snapshot'){var cs=[].slice.call(document.querySelectorAll('canvas')).sort(function(a,b){return b.width*b.height-a.width*a.height;});var c=cs[0],u='';
try{if(window.__tx3dRender)window.__tx3dRender();u=c?c.toDataURL('image/webp',0.92):'';if(u&&u.indexOf('data:image/webp')!==0)u=c.toDataURL('image/png');}catch(err){}
post({kind:'snapshot',dataUrl:u,camera:window.__tx3dCamera?window.__tx3dCamera():null});}
if(d.kind==='reset'&&window.__tx3dReset)window.__tx3dReset();
if(d.kind==='dispose'){try{if(window.__tx3dStop)window.__tx3dStop();}catch(err){}GL.forEach(function(x){try{var l=x.getExtension('WEBGL_lose_context');if(l)l.loseContext();}catch(err){}});GL=[];post({kind:'disposed'});}});
window.__tx3dReady=function(){post({kind:'ready'});};
addEventListener('load',function(){setTimeout(function(){post({kind:'loaded'});},50);});})();<\/script>`;
}

// Quick code: the ready-made scene (as the old app), then the block's code
function threeQuickPage(code, camera) {
  const body = JSON.stringify(String(code || ''));
  return `<style>html,body{margin:0;height:100%;overflow:hidden;background:#f8fafc}canvas{display:block;width:100%;height:100%;outline:none;touch-action:none}
#ui{position:absolute;top:8px;left:8px;z-index:2;max-width:min(260px,70%);background:rgba(15,23,42,.72);color:#f1f5f9;border-radius:8px;padding:8px 10px;
font:12px/1.4 system-ui,sans-serif;display:flex;flex-direction:column;gap:6px}#ui:empty{display:none}#ui label{display:flex;flex-direction:column;gap:2px}
#ui label.ck{flex-direction:row;align-items:center;gap:6px}#ui input[type=range]{width:100%;accent-color:#a78bfa}#ui .v{font-family:ui-monospace,monospace;opacity:.85}
#ui button{align-self:flex-start;padding:2px 8px;border-radius:6px;border:1px solid rgba(241,245,249,.35);background:rgba(255,255,255,.08);color:inherit;font:inherit}</style>
<div id="ui"></div>
<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const W = () => Math.max(1, innerWidth), H = () => Math.max(1, innerHeight);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.setSize(W(), H(), false);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#f8fafc');
const camera = new THREE.PerspectiveCamera(45, W() / H(), 0.1, 2000);
camera.position.set(4, 3, 6);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
const lights = new THREE.Group();
lights.add(new THREE.AmbientLight(0xffffff, 0.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(5, 8, 6); lights.add(sun);
scene.add(lights);
const panel = document.getElementById('ui');
const digits = s => (String(s).split('.')[1] || '').length;
const ui = {
  slider(label, { min = 0, max = 1, step = 0.01, value = min } = {}, on = null) { const w = document.createElement('label'); const h = document.createElement('span'); const v = document.createElement('span'); v.className = 'v';
    const i = Object.assign(document.createElement('input'), { type: 'range', min, max, step, value }); const show = () => { v.textContent = Number(i.value).toFixed(digits(step)); };
    h.append(label + ': ', v); show(); i.addEventListener('input', () => { show(); if (on) on(Number(i.value)); }); w.append(h, i); panel.append(w); if (on) on(Number(i.value)); return i; },
  checkbox(label, checked = false, on = null) { const w = document.createElement('label'); w.className = 'ck'; const i = Object.assign(document.createElement('input'), { type: 'checkbox', checked: !!checked });
    i.addEventListener('change', () => { if (on) on(i.checked); }); w.append(i, String(label)); panel.append(w); if (on) on(i.checked); return i; },
  button(label, on = null) { const b = document.createElement('button'); b.textContent = String(label); b.onclick = () => { if (on) on(); }; panel.append(b); return b; },
  text(t = '') { const d = document.createElement('div'); d.textContent = String(t); panel.append(d); return d; },
};
const frames = [];
const onFrame = fn => { if (typeof fn === 'function') frames.push(fn); };
const view = { get width() { return W(); }, get height() { return H(); }, canvas: renderer.domElement };
const r4 = n => Math.round(n * 1e4) / 1e4;
const pose = () => ({ position: camera.position.toArray().map(r4), target: controls.target.toArray().map(r4), zoom: r4(camera.zoom) });
const setPose = (p) => { if (!p || !Array.isArray(p.position)) return; camera.position.fromArray(p.position); if (Array.isArray(p.target)) controls.target.fromArray(p.target); if (p.zoom) camera.zoom = p.zoom; camera.updateProjectionMatrix(); controls.update(); };
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
await new AsyncFunction('THREE', 'OrbitControls', 'scene', 'camera', 'renderer', 'controls', 'lights', 'ui', 'onFrame', 'view', '"use strict";\\n' + ${body})(THREE, OrbitControls, scene, camera, renderer, controls, lights, ui, onFrame, view);
camera.updateProjectionMatrix(); controls.update();
const codePose = pose();
setPose(${JSON.stringify(camera || null)});
window.__tx3dCamera = pose;
window.__tx3dReset = () => setPose(codePose);
window.__tx3dRender = () => renderer.render(scene, camera);
addEventListener('resize', () => { renderer.setSize(W(), H(), false); if (camera.isPerspectiveCamera) camera.aspect = W() / H(); camera.updateProjectionMatrix(); });
const t0 = performance.now(); let last = t0;
renderer.setAnimationLoop((now) => { const t = (now - t0) / 1000, dt = Math.min(0.1, (now - last) / 1000); last = now; frames.forEach(f => f(t, dt)); controls.update(); renderer.render(scene, camera); });
window.__tx3dStop = () => { renderer.setAnimationLoop(null); renderer.dispose(); };
window.__tx3dReady();
</script>`;
}

// The page for the box: our bridge + import map go first (before any module script of the code)
async function threePage(code, camera, id) {
  code = mathToUnicode(code, { code: true }); // '$\\omega$' in the code's text → 'ω' (owner, 2026-12-26; unicode_math.js)
  const quick = !isThreeHtml(code);
  // all on the line before the code: so an error's line number is the line in your code
  const head = `${threeBridge(id).replace(/\n/g, '')}<script type="importmap">${await threeImportMap(code, quick)}<\/script>`;
  if (quick) return `<!DOCTYPE html><html><head><meta charset="utf-8">${head}</head><body>${threeQuickPage(code, camera)}</body></html>`;
  const src = String(code);
  const at = src.match(/<head[^>]*>/i) || src.match(/<html[^>]*>/i);
  const base = '<meta charset="utf-8"><style>html,body{margin:0}</style>';
  if (at) return src.slice(0, at.index + at[0].length) + (/<head/i.test(at[0]) ? head : `<head>${head}</head>`) + src.slice(at.index + at[0].length);
  return `<!DOCTYPE html><html><head>${base}${head}</head><body>${src}</body></html>`;
}

export function startThreeView(host, { code = '', camera = null, onError = () => {}, onReady = () => {} } = {}) {
  const id = `v${++threeSeq}_${Math.random().toString(36).slice(2, 7)}`;
  const frame = document.createElement('iframe');
  frame.className = 'blk-3d-frame';
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('title', '3D view');
  let stopped = false;
  let waiting = null; // a snapshot being asked for
  const onMsg = (e) => {
    const d = e.data;
    if (stopped || e.source !== frame.contentWindow || !d || d.tx3d !== id) return;
    if (d.kind === 'error') {
      const msg = String(d.message || 'The code stopped with an error');
      if (/WebGL|webgl/.test(msg) && /creat|context|support/i.test(msg)) onError(THREE_NO_WEBGL, 0); else onError(msg, d.line || 0);
    }
    else if (d.kind === 'ready' || (d.kind === 'loaded' && isThreeHtml(code))) onReady();
    else if (d.kind === 'snapshot' && waiting) { const w = waiting; waiting = null; w(d); }
  };
  const ctl = {
    stop() {
      if (stopped) return;
      stopped = true;
      threeLive.delete(ctl);
      window.removeEventListener('message', onMsg);
      // free the browser's 3D drawing slot now (browsers allow only ~16 at once and free a removed box's slot
      // only later; running out shows "Error creating WebGL context"), then remove the box
      try { if (frame.contentWindow) frame.contentWindow.postMessage({ tx3d: id, kind: 'dispose' }, '*'); } catch (_) { /* (already gone) */ }
      frame.style.visibility = 'hidden';
      setTimeout(() => frame.remove(), 120);
    },
    running: () => !stopped,
    connected: () => frame.isConnected,
    reset() { if (!stopped && frame.contentWindow) frame.contentWindow.postMessage({ tx3d: id, kind: 'reset' }, '*'); },
    snapshot() {
      return new Promise((resolve) => {
        if (stopped || !frame.contentWindow) { resolve({ dataUrl: '' }); return; }
        waiting = resolve;
        frame.contentWindow.postMessage({ tx3d: id, kind: 'snapshot' }, '*');
        setTimeout(() => { if (waiting === resolve) { waiting = null; resolve({ dataUrl: '' }); } }, 3000);
      });
    },
  };
  [...threeLive].forEach((v) => { if (!v.connected()) v.stop(); }); // views whose block is gone (the note was drawn again)
  if (threeLive.size >= THREE_MAX_LIVE) { const oldest = threeLive.values().next().value; if (oldest) oldest.stop(); }
  threeLive.add(ctl);
  window.addEventListener('message', onMsg);
  host.appendChild(frame);
  threePage(code, camera, id).then((html) => { if (!stopped) frame.srcdoc = html; })
    .catch((err) => { onError(location.protocol === 'file:' ? 'The 3D view runs on the website (or a local server), not in a file opened from the computer.' : String(err.message || err)); ctl.stop(); });
  return ctl;
}

// Stop every running view (e.g. leaving the note)
window.addEventListener('hashchange', () => stopAllThreeViews());
export function stopAllThreeViews() {
  [...threeLive].forEach(v => v.stop());
}
