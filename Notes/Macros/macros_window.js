// macros_window.js — the ∑ Macros window (owner, 2026-12-24; like the old app's 04_Macros_Modal.js, but a window
// that floats and doesn't stop you working).
//   · Opened from the floating toolbar's ∑ button. Drag it anywhere by its title bar; resize it from its corner;
//     the place and size are remembered in this browser. The note stays usable behind it.
//   · Two tabs, both saved in the notes file (Notes.json → globalMacros) and used in EVERY note:
//       ∑ Maths — \newcommand lines for every equation and $…$ maths (lines KaTeX can't read are listed below);
//       TikZ    — \usetikzlibrary / \tikzset / \definecolor … lines put before every TikZ picture
//                 (each picture is drawn again once after they change).
//   · Changes are saved as you type (a moment after you stop) and the note on screen is drawn again.
// openMacrosWindow() · closeMacrosWindow()

import { NotesState, SaveNotesState } from '../../src/Notes_Data/notes_state.js';
import { DEFAULT_GLOBAL_MACROS } from '../../src/Notes_Data/notes_format.js';
import { createCodeEditor } from '../Writing_Engine/code_editor.js';
import { highlightLatex } from '../Writing_Engine/Highlight/latex.js';
import { skippedMathMacros } from '../Writing_Engine/Math/math_macros.js';
import { renderMath } from '../Writing_Engine/Math/math_engine.js';
import { icon } from '../../src/Common/icons.js';
import { showToast } from '../../src/Common/toast.js';

const MACROS_PLACE_KEY = 'texidian-macros-window';
const MACROS_TABS = {
  equation: { label: '∑ Maths', head: 'LATEX', delay: 450, hint: 'One \\newcommand per line, e.g. \\newcommand{\\R}{\\mathbb{R}} — used in every equation and $…$ in all notes.' },
  tikz: { label: 'TikZ', head: 'TIKZ', delay: 1500, hint: '\\usetikzlibrary, \\tikzset, \\definecolor … — put before every TikZ picture in all notes.' },
};

const MACROS_CSS = `
  .mcw { position: fixed; z-index: 150; display: flex; flex-direction: column; min-width: 280px; min-height: 240px; max-width: calc(100vw - 8px);
    max-height: calc(100vh - 8px); border-radius: 14px; border: 1px solid var(--border); background: var(--card); color: var(--text);
    box-shadow: 0 18px 50px rgba(0,0,0,0.35); overflow: hidden; resize: both; font-family: var(--font-ui); }
  .mcw-head { display: flex; align-items: center; gap: 6px; padding: 8px 8px 8px 12px; border-bottom: 1px solid var(--border); cursor: move;
    user-select: none; touch-action: none; flex-shrink: 0; }
  .mcw-title { font: 700 13px var(--font-ui); margin-right: 6px; white-space: nowrap; }
  .mcw-tab { height: 28px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); color: var(--text-secondary);
    font: 600 12px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .mcw-tab.is-on { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
  .mcw-fill { flex: 1; }
  .mcw-x { width: 28px; height: 28px; border-radius: 8px; border: 1px solid transparent; background: none; color: var(--text-secondary); cursor: pointer;
    display: inline-flex; align-items: center; justify-content: center; }
  .mcw-x:hover { border-color: var(--border); color: var(--text); }
  .mcw-body { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 6px; padding: 8px 10px 10px; }
  .mcw-hint { font-size: 11.5px; color: var(--text-dim); line-height: 1.4; }
  .mcw-ed { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .mcw-ed .cde { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .mcw-ed .cde-body { flex: 1; min-height: 0; max-height: none !important; overflow: auto; }
  .mcw-foot { display: flex; align-items: center; gap: 8px; font-size: 11.5px; color: var(--text-dim); min-height: 18px; }
  .mcw-foot .is-bad { color: #ef4444; }
  .mcw-foot .is-ok { color: #22c55e; }
  .mcw-reset { margin-left: auto; height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text-secondary); font: 600 11px var(--font-ui); cursor: pointer; }
  .mcw-reset:hover { color: var(--text); border-color: var(--accent); }
  .mcw-bad { max-height: 80px; overflow-y: auto; font: 11px var(--font-code); color: #ef4444; white-space: pre-wrap; word-break: break-word; }
  .mcw-bad:empty { display: none; }
`;

let mcwEl = null;
let mcwTab = 'equation';
let mcwEditor = null;
let mcwTimer = null;

function mcwStyle() {
  if (document.getElementById('mcw-style')) return;
  const st = document.createElement('style');
  st.id = 'mcw-style';
  st.textContent = MACROS_CSS;
  document.head.appendChild(st);
}

function mcwText(kind) {
  const g = NotesState.globalMacros || {};
  return typeof g[kind] === 'string' ? g[kind] : '';
}

function mcwPlace() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(MACROS_PLACE_KEY) || 'null'); } catch (_) { p = null; }
  const phone = window.innerWidth < 600; // phones: across the bottom half at first, so the note stays in view
  const w = Math.min(window.innerWidth - 16, (p && p.w) || (phone ? window.innerWidth - 16 : 460));
  const h = Math.min(window.innerHeight - 16, (p && p.h) || (phone ? Math.round(window.innerHeight * 0.42) : 380));
  const x = Math.max(8, Math.min(window.innerWidth - w - 8, p && Number.isFinite(p.x) ? p.x : window.innerWidth - w - (phone ? 8 : 24)));
  const y = Math.max(8, Math.min(window.innerHeight - h - 8, p && Number.isFinite(p.y) ? p.y : (phone ? window.innerHeight - h - 8 : 90)));
  return { x, y, w, h };
}

function mcwRemember() {
  if (!mcwEl) return;
  const r = mcwEl.getBoundingClientRect();
  try { localStorage.setItem(MACROS_PLACE_KEY, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) })); } catch (_) {}
}

// What the maths macros' check found (after the note was drawn with them)
function mcwShowCheck() {
  if (!mcwEl) return;
  const foot = mcwEl.querySelector('.mcw-state');
  const bad = mcwEl.querySelector('.mcw-bad');
  if (mcwTab !== 'equation') { bad.textContent = ''; return; }
  try { renderMath('x'); } catch (_) { /* (reads the macros again if they changed) */ }
  const skipped = skippedMathMacros();
  foot.innerHTML = skipped.length ? `<span class="is-bad">${skipped.length} line${skipped.length === 1 ? '' : 's'} not understood</span>` : (foot.dataset.saved ? '<span class="is-ok">Saved</span>' : '');
  bad.textContent = skipped.map(s => `${s.def}\n  → ${s.why}`).join('\n');
}

function mcwSave(kind, text) {
  if (!NotesState.globalMacros || typeof NotesState.globalMacros !== 'object') NotesState.globalMacros = {};
  if (NotesState.globalMacros[kind] === text) return;
  NotesState.globalMacros[kind] = text;
  SaveNotesState(); // the open note is drawn again with them
  if (!mcwEl) return;
  const foot = mcwEl.querySelector('.mcw-state');
  foot.dataset.saved = '1';
  foot.innerHTML = kind === 'tikz' ? '<span class="is-ok">Saved — TikZ pictures are drawn again</span>' : '<span class="is-ok">Saved</span>';
  if (kind === 'equation') setTimeout(mcwShowCheck, 150);
}

function mcwFill() {
  if (!mcwEl) return;
  const tab = MACROS_TABS[mcwTab];
  mcwEl.querySelectorAll('.mcw-tab').forEach(b => b.classList.toggle('is-on', b.dataset.tab === mcwTab));
  mcwEl.querySelector('.mcw-hint').textContent = tab.hint;
  const holder = mcwEl.querySelector('.mcw-ed');
  holder.innerHTML = '';
  const kind = mcwTab;
  mcwEditor = createCodeEditor({
    value: mcwText(kind),
    label: tab.head,
    highlight: highlightLatex,
    colour: true,
    onInput: () => {
      clearTimeout(mcwTimer);
      const foot = mcwEl.querySelector('.mcw-state');
      foot.dataset.saved = '';
      foot.textContent = 'Typing…';
      mcwTimer = setTimeout(() => mcwSave(kind, mcwEditor.getValue()), tab.delay);
    },
  });
  holder.appendChild(mcwEditor.el);
  const foot = mcwEl.querySelector('.mcw-state');
  foot.dataset.saved = '';
  foot.textContent = '';
  mcwShowCheck();
}

function mcwFlush() {
  if (mcwTimer && mcwEditor) { clearTimeout(mcwTimer); mcwTimer = null; mcwSave(mcwTab, mcwEditor.getValue()); }
}

export function closeMacrosWindow() {
  if (!mcwEl) return;
  mcwFlush();
  mcwRemember();
  mcwEl.remove();
  mcwEl = null;
  mcwEditor = null;
}

// Drag by the title bar (mouse, pen or finger)
function mcwDrag(head) {
  head.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    const r = mcwEl.getBoundingClientRect();
    const dx = e.clientX - r.left;
    const dy = e.clientY - r.top;
    const move = (ev) => {
      const x = Math.max(4 - r.width + 80, Math.min(window.innerWidth - 80, ev.clientX - dx));
      const y = Math.max(4, Math.min(window.innerHeight - 40, ev.clientY - dy));
      mcwEl.style.left = `${x}px`;
      mcwEl.style.top = `${y}px`;
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      mcwRemember();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
}

export function openMacrosWindow() {
  if (mcwEl) { closeMacrosWindow(); return; } // the ∑ button opens and closes it
  mcwStyle();
  const p = mcwPlace();
  mcwEl = document.createElement('div');
  mcwEl.className = 'mcw';
  mcwEl.setAttribute('role', 'dialog');
  mcwEl.setAttribute('aria-label', 'Macros');
  Object.assign(mcwEl.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px` });
  mcwEl.innerHTML = `<div class="mcw-head"><span class="mcw-title">Macros</span>
      ${Object.entries(MACROS_TABS).map(([k, t]) => `<button type="button" class="mcw-tab" data-tab="${k}">${t.label}</button>`).join('')}
      <span class="mcw-fill"></span><button type="button" class="mcw-x" title="Close" aria-label="Close">${icon('x', 15)}</button></div>
    <div class="mcw-body"><div class="mcw-hint"></div><div class="mcw-ed"></div><div class="mcw-bad"></div>
      <div class="mcw-foot"><span class="mcw-state"></span><button type="button" class="mcw-reset" title="Put back TeXidian's starting lines for this tab">Defaults…</button></div></div>`;
  document.body.appendChild(mcwEl);
  mcwDrag(mcwEl.querySelector('.mcw-head'));
  mcwEl.querySelector('.mcw-x').addEventListener('click', closeMacrosWindow);
  mcwEl.querySelectorAll('.mcw-tab').forEach(b => b.addEventListener('click', () => { if (b.dataset.tab === mcwTab) return; mcwFlush(); mcwTab = b.dataset.tab; mcwFill(); }));
  mcwEl.querySelector('.mcw-reset').addEventListener('click', () => {
    const def = DEFAULT_GLOBAL_MACROS[mcwTab] || '';
    if (mcwEditor.getValue() === def) { showToast('These are already the starting lines'); return; }
    if (!window.confirm(`Replace all your ${mcwTab === 'tikz' ? 'TikZ' : 'maths'} lines with TeXidian's starting ones?`)) return;
    mcwEditor.setValue(def);
    clearTimeout(mcwTimer);
    mcwSave(mcwTab, def);
  });
  new ResizeObserver(() => { clearTimeout(mcwEl && mcwEl._rz); if (mcwEl) mcwEl._rz = setTimeout(mcwRemember, 300); }).observe(mcwEl);
  mcwFill();
}

window.addEventListener('pagehide', mcwFlush);
window.addEventListener('hashchange', () => { if (mcwEl && !/^#Notes\?id=/.test(location.hash)) closeMacrosWindow(); });
