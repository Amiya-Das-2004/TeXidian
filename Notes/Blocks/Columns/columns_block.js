// columns_block.js — the Columns block (owner's design, 2026-12-24; from the old app's Multi_Column_Block.js).
// It holds no blocks: it lists blocks of the note (columns_members.js) that stay normal blocks.
//   Editing: a small card — "Columns · 3 blocks", a width bar (drag the lines between the columns; the
//     numbers are the share each column gets) and the strip's tools: Choose blocks (the same window as a
//     callout's "Add blocks"), Widths ▾ (50-50, 70-30 …), Equal. The chosen blocks stay below it, one under
//     another, each tagged "Column 1, 2 …" (block_list.js).
//   Reading: the blocks side by side in one row — but only when each column gets at least COLS_MIN px;
//     otherwise (phones, narrow windows) one under another. Old notes with several rows: one line per row.
// Not side by side while editing (owner: editing narrow columns is harder).

import { columnsMembers, columnsRows, columnsRatios, columnsCanHold, columnsHolders, isColumns } from './columns_members.js';
import { calloutHolders } from '../Callout/callout_members.js';
import { openCalloutPicker } from '../Callout/callout_picker.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { refreshEditFocus } from '../Block_Frame/edit_focus.js';

const COLS_MIN = 220; // px each column needs to sit side by side (3 columns fit the ~760 px note text on a laptop)

export const COLUMNS_CSS = `
  .blk-cols { margin: 0.5em 0; }
  .blk-cols-row { display: flex; flex-direction: column; gap: 4px; }
  .blk-cols-row + .blk-cols-row { margin-top: 10px; }
  .blk-cols-row.is-side { display: grid; gap: 18px; align-items: start; }
  .blk-cols-row.is-side > * { min-width: 0; }
  .blk-cols-card { border: 1px dashed var(--border); border-radius: 10px; padding: 10px 12px; background: var(--surface); font-family: var(--font-ui); }
  .blk-cols-head { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; font-size: 12.5px; }
  .blk-cols-head b { color: var(--text); }
  .blk-cols-head span { color: var(--text-dim); font-size: 12px; }
  .blk-cols-bar { position: relative; display: flex; height: 26px; margin-top: 8px; border-radius: 7px; overflow: hidden; border: 1px solid var(--border); user-select: none; touch-action: none; }
  .blk-cols-bar > div { display: flex; align-items: center; justify-content: center; font: 600 11px var(--font-ui); color: var(--text-secondary); background: var(--card); }
  .blk-cols-bar > div:nth-child(odd) { background: var(--accent-soft); color: var(--accent); }
  .blk-cols-grip { position: absolute; top: 0; bottom: 0; width: 10px; margin-left: -5px; cursor: col-resize; }
  .blk-cols-grip::after { content: ''; position: absolute; left: 4px; top: 3px; bottom: 3px; width: 2px; border-radius: 2px; background: var(--accent); }
  .blk-cols-tools { display: none; align-items: center; gap: 4px; }
  .blk-item:focus-within .blk-cols-tools, .blk-item.is-active .blk-cols-tools { display: contents; }
  .blk-cols-tools button { height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 600 11px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .blk-cols-tools button:hover { border-color: var(--accent); color: var(--accent); }
  /* editing: the blocks that are columns (block_list.js adds these) */
  .blk-item.is-col-member { position: relative; border-left: 3px solid var(--accent); border-radius: 0 8px 8px 0; padding-left: 6px; margin-left: 2px; }
  .blk-col-tag { position: absolute; top: -9px; right: 8px; z-index: 2; padding: 0 7px; border-radius: 999px; font: 700 10px/16px var(--font-ui);
    color: var(--accent); background: var(--surface); border: 1px solid var(--accent); pointer-events: none; }
`;

const COLS_PRESETS = [['50 · 50', [1, 1]], ['70 · 30', [7, 3]], ['30 · 70', [3, 7]], ['60 · 40', [3, 2]], ['40 · 60', [2, 3]],
  ['33 · 33 · 33', [1, 1, 1]], ['50 · 25 · 25', [2, 1, 1]], ['25 · 50 · 25', [1, 2, 1]], ['25 · 25 · 25 · 25', [1, 1, 1, 1]]];

function colsPercent(ratios) {
  const sum = ratios.reduce((a, b) => a + b, 0) || 1;
  return ratios.map(r => Math.round((r / sum) * 100));
}

export function renderColumnsBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-cols';
  el.contentEditable = 'false';
  const editable = Boolean(ctx && ctx.editable);

  if (!editable) {
    // reading: one line per row; block_list.js puts each row's blocks into its slot
    const rows = columnsRows(block);
    el._dockRows = rows.map((ids, ri) => {
      const slot = document.createElement('div');
      slot.className = 'blk-cols-row';
      slot.dataset.ratios = columnsRatios(block, ri, ids.length).join(',');
      el.appendChild(slot);
      return { ids, slot };
    });
    const fit = () => el._dockRows.forEach(({ ids, slot }) => {
      const side = ids.length > 1 && el.clientWidth / ids.length >= COLS_MIN;
      slot.classList.toggle('is-side', side);
      slot.style.gridTemplateColumns = side ? slot.dataset.ratios.split(',').map(r => `${r}fr`).join(' ') : '';
    });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(el);
    requestAnimationFrame(fit);
    return el;
  }

  // editing: the card
  const card = document.createElement('div');
  card.className = 'blk-cols-card';
  card.tabIndex = 0;
  card.dataset.focusTarget = 'plain';
  el.appendChild(card);
  const draw = () => {
    const ids = columnsMembers(block);
    const ratios = columnsRatios(block, 0, ids.length);
    const pct = colsPercent(ratios);
    card.innerHTML = `<div class="blk-cols-head"><b>Columns</b><span>${ids.length ? `${ids.length} block${ids.length > 1 ? 's' : ''} below — side by side when reading, if there is room` : 'No blocks yet — use “Choose blocks”'}</span></div>
      ${ids.length > 1 ? `<div class="blk-cols-bar" title="Drag the lines to change the widths">${pct.map((p, i) => `<div style="flex:${ratios[i]} 1 0">${i + 1} · ${p}%</div>`).join('')}</div>` : ''}`;
    const bar = card.querySelector('.blk-cols-bar');
    if (bar) {
      let at = 0;
      const sum = ratios.reduce((a, b) => a + b, 0);
      ratios.slice(0, -1).forEach((r, i) => {
        at += r;
        const grip = document.createElement('div');
        grip.className = 'blk-cols-grip';
        grip.style.left = `${(at / sum) * 100}%`;
        grip.addEventListener('pointerdown', e => colsDrag(e, i));
        bar.appendChild(grip);
      });
    }
  };
  const setRatios = (ratios) => {
    const ids = columnsMembers(block);
    block.rowRatios = [ratios.slice(0, ids.length)];
    if ('layout' in block) delete block.layout;
    ctx.changed(block);
    draw();
  };
  // drag a line on the width bar: the two columns beside it share their room
  const colsDrag = (e, i) => {
    e.preventDefault();
    const bar = card.querySelector('.blk-cols-bar');
    const ids = columnsMembers(block);
    const ratios = colsPercent(columnsRatios(block, 0, ids.length));
    const box = bar.getBoundingClientRect();
    const left = ratios.slice(0, i).reduce((a, b) => a + b, 0);
    const pair = ratios[i] + ratios[i + 1];
    const move = (ev) => {
      const x = ((ev.clientX - box.left) / box.width) * 100;
      const a = Math.max(10, Math.min(pair - 10, Math.round(x - left)));
      ratios[i] = a;
      ratios[i + 1] = pair - a;
      block.rowRatios = [ratios.slice()];
      draw();
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); setRatios(ratios); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  draw();

  // the strip's tools
  const tools = document.createElement('span');
  tools.className = 'blk-cols-tools';
  tools.innerHTML = `<button type="button" data-cols="choose" title="Choose the blocks that are the columns">Choose blocks</button>
    <button type="button" data-cols="widths" title="Ready-made widths">Widths ▾</button>
    <button type="button" data-cols="equal" title="All columns the same width">Equal</button>`;
  tools.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cols]');
    if (!b) return;
    const ids = columnsMembers(block);
    if (b.dataset.cols === 'equal') setRatios(Array(ids.length).fill(1));
    else if (b.dataset.cols === 'widths') {
      const r = b.getBoundingClientRect();
      const fits = COLS_PRESETS.filter(([, v]) => v.length === ids.length);
      if (!fits.length) { setRatios(Array(ids.length).fill(1)); return; }
      openPopupMenu({ title: 'Column widths', x: r.left, y: r.bottom + 6, keepFocus: true,
        items: fits.map(([label]) => ({ key: label, glyph: '▥', label })),
        onPick: (key) => setRatios(COLS_PRESETS.find(([l]) => l === key)[1].slice()) });
    } else if (b.dataset.cols === 'choose') {
      const blocks = ctx.noteBlocks();
      const inCallout = calloutHolders(blocks);
      const inColumns = columnsHolders(blocks);
      openCalloutPicker(block, ctx, {
        title: 'Choose the columns', thisLabel: 'This Columns block', chosen: ids,
        offReason: (x) => {
          if (isColumns(x)) return 'A Columns block can\'t be a column';
          if (!columnsCanHold(x)) return 'Headings and 3D can\'t be a column';
          if (inCallout.has(x.id)) return 'Inside a callout (choose the callout instead)';
          if (inColumns.has(x.id) && inColumns.get(x.id) !== block) return 'In another Columns block';
          return '';
        },
        apply: idsNew => ctx.setColumnsMembers(block, idsNew),
      });
    }
  });
  el._barTools = tools;
  card.addEventListener('focus', () => refreshEditFocus());
  return el;
}
