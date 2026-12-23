// callout_picker.js — "Add blocks" of a callout (owner, 2026-12-22): a simple movable window (drag its
// title bar; × / Esc / Cancel closes) with the note's blocks in a scrolling list, each with its number and a small preview.
//   · This callout is marked; "Re-centre" scrolls the list back to it (to find the blocks near it).
//   · Click a block: chosen (highlighted) — nothing moves yet. Click a chosen one: not chosen (a block
//     that was inside comes out). Blocks that can't go inside (callouts, headings, 3D, columns) and blocks
//     inside another callout are greyed.
//   · ✓ Done: the chosen blocks go inside — they move right after the callout, in their order, and the
//     numbers follow. ✎ on a chosen block: Done, then edit that block.
// openCalloutPicker(callout, ctx) — ctx: noteBlocks(), previewBlock(block), setCalloutMembers(callout, ids),
//   focusBlock(block).

import { calloutCanHold, calloutHolders, calloutMembers, isCallout } from './callout_members.js';
import { columnsHolders } from '../Columns/columns_members.js';

const PICK_CSS = `
  .cpk-win { position: fixed; z-index: 1200; width: min(440px, calc(100vw - 16px)); max-height: min(640px, calc(100vh - 24px));
    display: flex; flex-direction: column; border-radius: 14px; border: 1px solid var(--border); background: var(--bg);
    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.35), 0 2px 8px rgba(0, 0, 0, 0.18); overflow: hidden; font-family: var(--font-ui); }
  .cpk-head { display: flex; align-items: center; gap: 8px; padding: 10px 10px 10px 14px; cursor: grab; user-select: none; touch-action: none;
    border-bottom: 1px solid var(--border); background: var(--surface); }
  .cpk-head:active { cursor: grabbing; }
  .cpk-head b { flex: 1; font: 700 13.5px var(--font-ui); color: var(--text); }
  .cpk-head .cpk-grip { color: var(--text-dim); font-size: 14px; letter-spacing: -2px; }
  .cpk-x { width: 28px; height: 28px; border-radius: 8px; border: 0; background: transparent; color: var(--text-secondary); font-size: 18px; cursor: pointer; }
  .cpk-x:hover { background: var(--accent-soft); color: var(--text); }
  .cpk { display: flex; flex-direction: column; gap: 8px; flex: 1 1 auto; min-height: 0; padding: 10px 12px; box-sizing: border-box; }
  .cpk-top { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--text-secondary); }
  .cpk-top span { flex: 1 1 auto; }
  .cpk-foot { display: flex; gap: 8px; justify-content: flex-end; align-items: center; padding: 10px 12px; border-top: 1px solid var(--border); background: var(--surface); }
  .cpk-foot .cpk-count { flex: 1; font-size: 12px; color: var(--text-secondary); }
  .cpk-foot button { height: 32px; padding: 0 16px; border-radius: 9px; border: 1px solid var(--border); background: var(--bg); color: var(--text);
    font: 600 12.5px var(--font-ui); cursor: pointer; }
  .cpk-foot button.is-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .cpk-foot button:hover { filter: brightness(1.06); }
  .cpk-top button { flex: 0 0 auto; white-space: nowrap; height: 26px; padding: 0 10px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 600 11.5px var(--font-ui); cursor: pointer; }
  .cpk-top button:hover { border-color: var(--accent); color: var(--accent); }
  .cpk-list { flex: 1 1 auto; min-height: 120px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px;
    padding: 2px 4px 2px 0; scrollbar-width: thin; }
  .cpk-row { position: relative; display: flex; gap: 8px; align-items: flex-start; padding: 6px 8px; border-radius: 9px;
    border: 1.5px solid var(--border); background: var(--card); cursor: pointer; }
  .cpk-row:hover { border-color: var(--text-dim); }
  .cpk-num { flex: 0 0 auto; min-width: 20px; font: 700 11px var(--font-ui); color: var(--text-dim); padding-top: 2px; }
  .cpk-prev { flex: 1 1 auto; min-width: 0; max-height: 120px; overflow: hidden; pointer-events: none; font-size: 0.82em; }
  .cpk-prev img { max-height: 100px; width: auto !important; }
  .cpk-row.is-chosen { border-color: var(--accent); background: var(--accent-soft); }
  .cpk-row.is-this { border-color: var(--accent); border-style: dashed; cursor: default; }
  .cpk-row.is-this::after { content: attr(data-this); position: absolute; top: 4px; right: 8px; font: 700 10px var(--font-ui); color: var(--accent); }
  .cpk-row.is-off { opacity: 0.45; cursor: not-allowed; }
  .cpk-edit { flex: 0 0 auto; display: none; height: 24px; padding: 0 8px; border-radius: 7px; border: 1px solid var(--accent);
    background: var(--surface); color: var(--accent); font: 600 11px var(--font-ui); cursor: pointer; }
  .cpk-row.is-chosen .cpk-edit { display: inline-block; }
`;

function pickStyle() {
  if (document.getElementById('cpk-style')) return;
  const st = document.createElement('style');
  st.id = 'cpk-style';
  st.textContent = PICK_CSS;
  document.head.appendChild(st);
}

// opt (the Columns block uses the same window): { title, thisLabel, chosen: [ids], offReason(block) → '' or
// why it can't be chosen, apply(ids) }. Without opt: the callout's own rules.
export function openCalloutPicker(callout, ctx, opt = null) {
  pickStyle();
  const blocks = ctx.noteBlocks();
  const holders = calloutHolders(blocks);
  const colHeld = columnsHolders(blocks);
  const chosen = new Set(opt ? opt.chosen : calloutMembers(callout));
  const box = document.createElement('div');
  box.className = 'cpk';
  box.innerHTML = `<div class="cpk-top"><span>Click blocks to choose them. Click again to take one out.</span>
    <button type="button" data-cpk="centre" title="Scroll back to this callout">Re-centre</button></div><div class="cpk-list"></div>`;
  const list = box.querySelector('.cpk-list');
  blocks.forEach((b, i) => {
    const row = document.createElement('div');
    const other = holders.get(b.id);
    const mine = b === callout;
    const why = opt ? (mine ? '' : opt.offReason(b)) : '';
    const inCols = !opt && colHeld.has(b.id);
    const off = !mine && (opt ? Boolean(why) : (!calloutCanHold(b) || (other && other !== callout) || inCols));
    row.className = `cpk-row${mine ? ' is-this' : ''}${off ? ' is-off' : ''}${chosen.has(b.id) ? ' is-chosen' : ''}`;
    row.dataset.id = b.id;
    if (mine) row.dataset.this = opt && opt.thisLabel ? opt.thisLabel : 'This callout';
    if (off && opt) row.title = why;
    else if (off && inCols) row.title = 'A column of a Columns block (take it out there first)';
    else if (off) row.title = isCallout(b) ? 'A callout can\'t go inside a callout' : (other ? 'Inside another callout' : 'Headings, 3D and columns can\'t go inside a callout');
    const prev = document.createElement('div');
    prev.className = 'cpk-prev';
    try { prev.appendChild(ctx.previewBlock(b)); } catch (_) { prev.textContent = b.type || 'text'; }
    row.innerHTML = `<span class="cpk-num">${i + 1}</span>`;
    row.appendChild(prev);
    if (!mine && !off) row.insertAdjacentHTML('beforeend', '<button type="button" class="cpk-edit" title="Done, then edit this block">✎ Edit</button>');
    list.appendChild(row);
  });
  const centre = () => {
    const me = list.querySelector('.cpk-row.is-this');
    if (me) list.scrollTop = me.offsetTop - list.clientHeight / 2 + me.offsetHeight / 2;
  };
  document.querySelectorAll('.cpk-win').forEach(w => w._close && w._close()); // one at a time
  const win = document.createElement('div');
  win.className = 'cpk-win';
  win.setAttribute('role', 'dialog');
  win.innerHTML = `<div class="cpk-head"><span class="cpk-grip">⋮⋮</span><b>${opt && opt.title ? opt.title : 'Add blocks'}</b><button type="button" class="cpk-x" title="Close (Esc)" aria-label="Close">×</button></div>`;
  win.appendChild(box);
  const foot = document.createElement('div');
  foot.className = 'cpk-foot';
  foot.innerHTML = '<span class="cpk-count"></span><button type="button" data-cpk="cancel">Cancel</button><button type="button" class="is-primary" data-cpk="done">✓ Done</button>';
  win.appendChild(foot);
  const count = () => { foot.querySelector('.cpk-count').textContent = `${chosen.size} chosen`; };
  count();
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
  const close = () => { win.remove(); document.removeEventListener('keydown', onKey, true); };
  win._close = close;
  const panel = { close };
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(win);
  // where: on the right of the screen (phones: centred); drag the title bar to move it
  const place = (x, y) => {
    const r = win.getBoundingClientRect();
    win.style.left = `${Math.max(8, Math.min(window.innerWidth - r.width - 8, x))}px`;
    win.style.top = `${Math.max(8, Math.min(window.innerHeight - 60, y))}px`;
  };
  const r0 = win.getBoundingClientRect();
  place(window.innerWidth < 700 ? (window.innerWidth - r0.width) / 2 : window.innerWidth - r0.width - 24, window.innerWidth < 700 ? 60 : 80);
  const head = win.querySelector('.cpk-head');
  head.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.cpk-x')) return;
    const r = win.getBoundingClientRect();
    const dx = e.clientX - r.left;
    const dy = e.clientY - r.top;
    head.setPointerCapture(e.pointerId);
    const move = ev => place(ev.clientX - dx, ev.clientY - dy);
    const up = () => { head.removeEventListener('pointermove', move); head.removeEventListener('pointerup', up); };
    head.addEventListener('pointermove', move);
    head.addEventListener('pointerup', up);
  });
  win.querySelector('.cpk-x').addEventListener('click', close);
  foot.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cpk]');
    if (!b) return;
    if (b.dataset.cpk === 'done') apply();
    close();
  });
  const apply = () => {
    const ids = blocks.filter(b => chosen.has(b.id)).map(b => b.id); // in the note's order
    if (opt) opt.apply(ids); else ctx.setCalloutMembers(callout, ids);
  };
  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-cpk="centre"]')) { centre(); return; }
    const row = e.target.closest('.cpk-row');
    if (!row || row.classList.contains('is-this') || row.classList.contains('is-off')) return;
    if (e.target.closest('.cpk-edit')) {
      const target = blocks.find(b => b.id === row.dataset.id);
      apply();
      if (panel) panel.close();
      if (target) setTimeout(() => ctx.focusBlock(target), 50);
      return;
    }
    if (chosen.has(row.dataset.id)) chosen.delete(row.dataset.id); else chosen.add(row.dataset.id);
    row.classList.toggle('is-chosen', chosen.has(row.dataset.id));
    count();
  });
  requestAnimationFrame(centre);
}
