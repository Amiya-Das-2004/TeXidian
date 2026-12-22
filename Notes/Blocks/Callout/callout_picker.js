// callout_picker.js — "Add blocks" of a callout (owner, 2026-12-22): a movable window (the shared dock
// panel, floating) with the note's blocks in a scrolling list, each with its number and a small preview.
//   · This callout is marked; "Re-centre" scrolls the list back to it (to find the blocks near it).
//   · Click a block: chosen (highlighted) — nothing moves yet. Click a chosen one: not chosen (a block
//     that was inside comes out). Blocks that can't go inside (callouts, headings, 3D, columns) and blocks
//     inside another callout are greyed.
//   · ✓ Done: the chosen blocks go inside — they move right after the callout, in their order, and the
//     numbers follow. ✎ on a chosen block: Done, then edit that block.
// openCalloutPicker(callout, ctx) — ctx: noteBlocks(), previewBlock(block), setCalloutMembers(callout, ids),
//   focusBlock(block).

import { openDockPanel } from '../Block_Frame/dock_panel.js';
import { calloutCanHold, calloutHolders, calloutMembers, isCallout } from './callout_members.js';

const PICK_CSS = `
  .cpk { display: flex; flex-direction: column; gap: 8px; height: 100%; min-height: 0; padding: 4px 6px; box-sizing: border-box; font-family: var(--font-ui); }
  .cpk-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; color: var(--text-secondary); }
  .cpk-top span { flex: 1 1 180px; }
  .cpk-top button { height: 26px; padding: 0 10px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 600 11.5px var(--font-ui); cursor: pointer; }
  .cpk-top button:hover { border-color: var(--accent); color: var(--accent); }
  .cpk-list { flex: 1 1 auto; min-height: 120px; max-height: 60vh; overflow-y: auto; display: flex; flex-direction: column; gap: 6px;
    padding: 2px 4px 2px 0; scrollbar-width: thin; }
  .cpk-row { position: relative; display: flex; gap: 8px; align-items: flex-start; padding: 6px 8px; border-radius: 9px;
    border: 1.5px solid var(--border); background: var(--card); cursor: pointer; }
  .cpk-row:hover { border-color: var(--text-dim); }
  .cpk-num { flex: 0 0 auto; min-width: 20px; font: 700 11px var(--font-ui); color: var(--text-dim); padding-top: 2px; }
  .cpk-prev { flex: 1 1 auto; min-width: 0; max-height: 120px; overflow: hidden; pointer-events: none; font-size: 0.82em; }
  .cpk-prev img { max-height: 100px; width: auto !important; }
  .cpk-row.is-chosen { border-color: var(--accent); background: var(--accent-soft); }
  .cpk-row.is-this { border-color: var(--accent); border-style: dashed; cursor: default; }
  .cpk-row.is-this::after { content: 'This callout'; position: absolute; top: 4px; right: 8px; font: 700 10px var(--font-ui); color: var(--accent); }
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

export function openCalloutPicker(callout, ctx) {
  pickStyle();
  const blocks = ctx.noteBlocks();
  const holders = calloutHolders(blocks);
  const chosen = new Set(calloutMembers(callout));
  const box = document.createElement('div');
  box.className = 'cpk';
  box.innerHTML = `<div class="cpk-top"><span>Click blocks to choose them, then ✓ Done. Click a chosen block to take it out.</span>
    <button type="button" data-cpk="centre" title="Scroll back to this callout">Re-centre</button></div><div class="cpk-list"></div>`;
  const list = box.querySelector('.cpk-list');
  blocks.forEach((b, i) => {
    const row = document.createElement('div');
    const other = holders.get(b.id);
    const mine = b === callout;
    const off = !mine && (!calloutCanHold(b) || (other && other !== callout));
    row.className = `cpk-row${mine ? ' is-this' : ''}${off ? ' is-off' : ''}${chosen.has(b.id) ? ' is-chosen' : ''}`;
    row.dataset.id = b.id;
    if (off) row.title = isCallout(b) ? 'A callout can\'t go inside a callout' : (other ? 'Inside another callout' : 'Headings, 3D and columns can\'t go inside a callout');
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
  let panel = null;
  const apply = () => {
    const ids = blocks.filter(b => chosen.has(b.id)).map(b => b.id); // in the note's order
    ctx.setCalloutMembers(callout, ids);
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
  });
  panel = openDockPanel({
    title: 'Add blocks', content: box, kind: 'callout-pick', defaultSide: 'float',
    buttons: [
      { label: 'Cancel', title: 'Close without changes', onClick: done => done() },
      { label: '✓ Done', title: 'Put the chosen blocks in the callout', onClick: (done) => { apply(); done(); } },
    ],
  });
  requestAnimationFrame(centre);
}
