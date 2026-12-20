// heading_block.js — a heading block, levels 1 to 6 (like Obsidian; owner's choice).
// Stored as { type: 'heading', level: 'h1' … 'h6', title }. Older notes only use h1–h3;
// numbers ("2", 2, "H2") are read too. Read-only for now (editing comes in step 5).

export const HEADING_CSS = `
  .blk-heading { margin: 1.1em 0 0.45em; font-family: var(--font-ui); font-weight: 800; line-height: 1.25;
    letter-spacing: -0.01em; color: var(--text); overflow-wrap: anywhere; }
  .blk-heading.h1 { font-size: 1.75em; }
  .blk-heading.h2 { font-size: 1.45em; }
  .blk-heading.h3 { font-size: 1.22em; }
  .blk-heading.h4 { font-size: 1.08em; }
  .blk-heading.h5 { font-size: 0.98em; }
  .blk-heading.h6 { font-size: 0.9em; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-secondary); }
  .blk-heading:first-child { margin-top: 0.2em; }
`;

// 'h1' … 'h6' from whatever is stored (anything unknown → h1)
export function headingLevel(level) {
  const n = parseInt(String(level == null ? '' : level).replace(/[^0-9]/g, ''), 10);
  return `h${Number.isFinite(n) ? Math.min(6, Math.max(1, n)) : 1}`;
}

export function renderHeadingBlock(block) {
  const level = headingLevel(block.level);
  const el = document.createElement(level);
  el.className = `blk-heading ${level}`;
  el.textContent = block.title || '';
  return el;
}
