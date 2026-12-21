// block_menu.js — the "pick a block" menu.
// Opened by the "+ Add block" button in the gap between blocks, or by typing "//" in a text block
// (owner's design; a single "/" stays text). Kinds not built yet are shown dimmed.

import { openPopupMenu } from '../../src/Common/popup_menu.js';

// key, label, icon, and how to make a new one ('' make = comes in a later step)
export const BLOCK_KINDS = [
  { key: 'text', label: 'Text', iconName: 'type', make: () => ({ type: 'text', content: '' }) },
  { key: 'h1', label: 'Heading 1', iconName: 'hash', make: () => ({ type: 'heading', level: 'h1', title: '' }) },
  { key: 'h2', label: 'Heading 2', iconName: 'hash', make: () => ({ type: 'heading', level: 'h2', title: '' }) },
  { key: 'h3', label: 'Heading 3', iconName: 'hash', make: () => ({ type: 'heading', level: 'h3', title: '' }) },
  { key: 'equation', label: 'Equation', iconName: 'sigma', make: () => ({ type: 'equation', tex: '' }) },
  { key: 'code', label: 'Code', iconName: 'code' },
  { key: 'table', label: 'Table', iconName: 'grid' },
  { key: 'image', label: 'Picture', iconName: 'file' },
  { key: 'callout', label: 'Callout', iconName: 'bookmark' },
  { key: 'columns', label: 'Columns', iconName: 'sidebar' },
  { key: 'tikz', label: 'TikZ drawing', iconName: 'edit' },
  { key: 'three', label: '3D view', iconName: 'layers' },
];

// Open the menu at screen point (x, y). onPick(newBlockWithoutId) runs when a kind is chosen;
// onClose(picked) runs when the menu closes either way.
export function openBlockMenu(x, y, onPick, onClose = () => {}) {
  let picked = false;
  openPopupMenu({
    title: 'Add a block',
    x, y,
    items: BLOCK_KINDS.map(k => ({ key: k.key, iconName: k.iconName, label: k.label, disabled: !k.make, hint: k.make ? '' : 'later' })),
    onPick: (key) => {
      const kind = BLOCK_KINDS.find(k => k.key === key);
      if (!kind || !kind.make) return;
      picked = true;
      onPick(kind.make());
    },
  });
  // tell the caller when the menu is gone (picked or not)
  const watch = new MutationObserver(() => {
    if (!document.querySelector('.tx-menu')) { watch.disconnect(); onClose(picked); }
  });
  watch.observe(document.body, { childList: true });
}
