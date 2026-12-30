// callout_fold.js — "Fold here" in a collapsible callout (owner, 2026-12-30).
// A collapsible callout can have a fold line between two of its blocks: { foldAt: <id of the first block BELOW the
// line> }. Collapsed, the blocks above the line stay visible (e.g. a question) and the blocks below hide (the answer);
// a "Show the rest ▾" bar sits where the line is. Without a fold line, collapsing hides everything, as before.
// Editing: between the callout's blocks a slim gap shows "Fold here" (like "+ Add block" between note blocks); the
// line, once set, shows "Folds from here" with ✕ to take it away. PDF: everything is printed (pdf_print.js).
// calloutFoldIndex(block, ids) · calloutFoldGap(block, id, ctx) · calloutFoldMore() · CALLOUT_FOLD_CSS

export const CALLOUT_FOLD_CSS = `
  .blk-fold-gap { position: relative; height: 16px; margin: -2px 0; display: flex; align-items: center; justify-content: center; }
  .blk-fold-gap::before { content: ''; position: absolute; left: 10px; right: 10px; top: 50%; border-top: 1.5px dashed transparent; transition: border-color 0.2s; }
  .blk-fold-gap:hover::before { border-top-color: color-mix(in srgb, var(--co-ac, var(--accent)) 55%, transparent); }
  .blk-fold-gap.is-fold::before { border-top-color: var(--co-ac, var(--accent)); }
  .blk-fold-gap button { position: relative; z-index: 1; display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 10px; border-radius: 999px;
    border: 1px solid var(--co-ac, var(--accent)); background: var(--card); color: var(--co-ac, var(--accent)); font: 600 11px var(--font-ui);
    cursor: pointer; opacity: 0; transform: scale(0.92); transition: opacity 0.15s, transform 0.15s; }
  .blk-fold-gap:hover button, .blk-fold-gap.is-fold button, .blk-fold-gap button:focus-visible { opacity: 1; transform: none; }
  .blk-fold-gap button:hover { background: var(--co-ac, var(--accent)); color: #fff; }
  @media (hover: none) { .blk-fold-gap button { opacity: 0.75; transform: none; } }
  .tix-callout.is-collapsed .blk-fold-gap { display: none; }
  .blk-fold-more { display: none; align-self: flex-start; margin: 4px 0 0; padding: 0; border: 0; background: none; cursor: pointer;
    color: var(--co-ac, var(--accent)); font: 600 12.5px var(--font-ui); }
  .blk-fold-more:hover { text-decoration: underline; }
  /* collapsed with a fold line: the body stays, the blocks below the line hide */
  .tix-callout.has-fold.is-collapsed .tix-callout-body { display: block; }
  .tix-callout.has-fold.is-collapsed .tix-callout-head { margin-bottom: .3em; }
  .tix-callout.has-fold.is-collapsed .blk-fold-below { display: none !important; }
  .tix-callout.has-fold.is-collapsed .blk-fold-more { display: inline-block; }
`;

// Where the fold line is in these member ids: its index (≥ 1), or -1 (no line / not collapsible)
export function calloutFoldIndex(block, ids) {
  if (!block || !block.collapsible || !block.foldAt) return -1;
  const k = ids.indexOf(block.foldAt);
  return k > 0 ? k : -1;
}

// The slim gap above member `id` (editing): "Fold here", or — where the line is — "Folds from here ✕"
export function calloutFoldGap(block, id, ctx) {
  const gap = document.createElement('div');
  const here = block.foldAt === id;
  gap.className = `blk-fold-gap${here ? ' is-fold' : ''}`;
  gap.contentEditable = 'false';
  gap.innerHTML = here
    ? '<button type="button" title="When the callout is collapsed, the blocks above this line stay and the ones below hide. Click to take the line away.">Folds from here ✕</button>'
    : '<button type="button" title="Put the fold line here: collapsed, the blocks above stay visible and the ones below hide">Fold here</button>';
  gap.addEventListener('mousedown', e => e.preventDefault());
  gap.addEventListener('click', (e) => {
    if (!e.target.closest('button')) return;
    e.stopPropagation();
    ctx.updateBlock(block, () => { if (here) delete block.foldAt; else block.foldAt = id; });
    ctx.redrawAll(block);
  });
  return gap;
}

// "Show the rest ▾" — shown only while collapsed with a fold line (a click unfolds: callout_block.js)
export function calloutFoldMore() {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'blk-fold-more';
  b.contentEditable = 'false';
  b.textContent = 'Show the rest ▾';
  return b;
}
