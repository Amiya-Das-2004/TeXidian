// block_menu.js — the "add a block" picker row (like the old app's).
// It opens in place, in the gap whose "+ Add block" was clicked (the "//" shortcut was removed: owner, 2026-12-22). One row of buttons — Heading, Text, Equation, Code, Table,
// Picture, Callout, Columns, TikZ, 3D — and × to close (Esc closes too). There is ONE Heading button:
// its level (H1–H6) is picked on the heading itself. Kinds not built yet are dimmed.

import { icon } from '../../src/Common/icons.js';

// key, label, icon, and how to make a new one (no make = comes in a later step)
export const BLOCK_KINDS = [
  { key: 'heading', label: 'Heading', iconName: 'heading', make: () => ({ type: 'heading', level: 'h1', title: '' }) },
  { key: 'text', label: 'Text', iconName: 'type', make: () => ({ type: 'text', content: '' }) },
  { key: 'equation', label: 'Equation', iconName: 'sigma', make: () => ({ type: 'equation', tex: '' }) },
  { key: 'code', label: 'Code', iconName: 'code', make: () => ({ type: 'code', title: 'Code', language: 'python', code: '' }) },
  { key: 'table', label: 'Table', iconName: 'grid', make: () => ({ type: 'table', content: '', hasBorder: false }) },
  { key: 'image', label: 'Image', iconName: 'image', make: () => ({ type: 'image', url: '', caption: '', width: 100, hasBorder: false }) },
  { key: 'callout', label: 'Callout', iconName: 'bookmark', make: () => ({ type: 'block', env: 'Theorem', title: '', content: '', withText: true }) }, // starts with a text line inside
  { key: 'columns', label: 'Columns', iconName: 'sidebar', make: () => ({ type: 'columns', members: [], rows: [], rowRatios: [] }) },
  { key: 'tikz', label: 'TikZ', iconName: 'edit', make: () => ({ type: 'tikz', code: '', caption: '', allowNumbering: true }) },
  { key: 'mermaid', label: 'Mermaid', iconName: 'flowchart', make: () => ({ type: 'mermaid', code: '', caption: '', allowNumbering: true }) },
  { key: 'desmos', label: 'Desmos', iconName: 'plot', make: () => ({ type: 'desmos', state: null, height: 400, width: 100, caption: '', allowNumbering: true }) },
  { key: 'media', label: 'Video / GIF', iconName: 'film', make: () => ({ type: 'media', caption: '', width: 100, allowNumbering: true }) },
  { key: 'svg', label: 'SVG', iconName: 'image', make: () => ({ type: 'svg', code: '', caption: '', allowNumbering: true }) },
  { key: 'three', label: '3D view', iconName: 'layers', make: () => ({ type: 'three', code: '', height: 400, width: 100, caption: '', allowNumbering: true }) },
];

export const PICKER_CSS = `
  .blk-picker { margin: 4px 0; border: 1px solid var(--accent); border-radius: 12px; background: var(--surface);
    box-shadow: 0 10px 28px -16px rgba(0, 0, 0, 0.6); overflow: hidden; }
  .blk-picker-head { display: flex; align-items: center; justify-content: space-between; padding: 5px 10px;
    border-bottom: 1px solid var(--border); font: 700 11px var(--font-ui); letter-spacing: 0.04em; color: var(--accent); }
  .blk-picker-close { border: none; background: none; color: var(--text-secondary); font-size: 16px; line-height: 1; cursor: pointer; padding: 0 2px; }
  .blk-picker-close:hover { color: var(--text); }
  .blk-picker-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); gap: 6px; padding: 8px; }
  .blk-pick { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 7px 4px; border-radius: 9px;
    border: 1px solid var(--border); background: var(--card); color: var(--text); font: 600 11px var(--font-ui); cursor: pointer; }
  .blk-pick svg { color: var(--accent); }
  .blk-pick:hover:not(:disabled), .blk-pick:focus-visible { border-color: var(--accent); background: var(--accent-soft); outline: none; }
  .blk-pick:disabled { opacity: 0.4; cursor: default; }
  .blk-pick small { font-size: 9px; font-weight: 600; color: var(--text-dim); }
`;

// Make the picker row. onPick(newBlockWithoutId) when a kind is chosen; onClose(picked) when it goes away.
export function createBlockPicker({ title = 'Add a block here', onPick, onClose = () => {} }) {
  const row = document.createElement('div');
  row.className = 'blk-picker';
  row.contentEditable = 'false';
  row.innerHTML = `
    <div class="blk-picker-head"><span>+ ${title}</span><button type="button" class="blk-picker-close" title="Close (Esc)" aria-label="Close">&times;</button></div>
    <div class="blk-picker-row">${BLOCK_KINDS.map(k => `
      <button type="button" class="blk-pick" data-kind="${k.key}"${k.make ? '' : ' disabled'} title="${k.label}${k.make ? '' : ' — comes in a later step'}">
        ${icon(k.iconName, 15)}<span>${k.label}</span>${k.make ? '' : '<small>later</small>'}</button>`).join('')}
    </div>`;
  let done = false;
  const finish = (picked) => {
    if (done) return;
    done = true;
    row.remove();
    onClose(picked);
  };
  row.addEventListener('mousedown', e => e.preventDefault());
  row.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target.closest('.blk-picker-close')) { finish(false); return; }
    const btn = e.target.closest('.blk-pick');
    const kind = btn && BLOCK_KINDS.find(k => k.key === btn.dataset.kind);
    if (!kind || !kind.make) return;
    done = true;
    row.remove();
    onPick(kind.make());
    onClose(true);
  });
  row.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
  });
  // a click anywhere else closes it
  setTimeout(() => {
    const away = (e) => { if (!row.contains(e.target)) { document.removeEventListener('pointerdown', away, true); finish(false); } };
    document.addEventListener('pointerdown', away, true);
  }, 0);
  row._focusFirst = () => { const b = row.querySelector('.blk-pick:not(:disabled)'); if (b) b.focus({ preventScroll: true }); };
  return row;
}
