// graph_page.js — shows the knowledge graph (old C_Graph_View code, unchanged) in TeXidian.
// The old file used a few Tailwind class names; TeXidian has no Tailwind, so their styles
// are written here, only for inside the graph.

import { renderGraphView } from './Graph_View.js';

const GRAPH_CSS = `
  .graph-page .relative { position: relative; }
  .graph-page .absolute { position: absolute; }
  .graph-page .w-full { width: 100%; }
  .graph-page .h-full { height: 100%; }
  .graph-page .h-\\[calc\\(100vh-140px\\)\\] { height: calc(100vh - var(--header-height) - var(--navbar-height) - 48px); }
  .graph-page .min-h-\\[450px\\] { min-height: 450px; }
  .graph-page .rounded-2xl { border-radius: 16px; }
  .graph-page .border { border-width: 1px; border-style: solid; }
  .graph-page .border-\\[var\\(--border\\)\\] { border-color: var(--border); }
  .graph-page .bg-\\[var\\(--surface\\)\\] { background: var(--surface); }
  .graph-page .overflow-hidden { overflow: hidden; }
  .graph-page .select-none { user-select: none; }
  .graph-page .block { display: block; }
  .graph-page .touch-none { touch-action: none; }
  .graph-page .flex { display: flex; }
  .graph-page .flex-col { flex-direction: column; }
  .graph-page .items-center { align-items: center; }
  .graph-page .justify-center { justify-content: center; }
  .graph-page .text-center { text-align: center; }
  .graph-page .p-8 { padding: 32px; }
  .graph-page .p-0 { padding: 0; }
  .graph-page .gap-2 { gap: 8px; }
  .graph-page .bottom-4 { bottom: 16px; }
  .graph-page .right-4 { right: 16px; }
  .graph-page .z-10 { z-index: 10; }
  .graph-page .w-12 { width: 48px; } .graph-page .h-12 { height: 48px; }
  .graph-page .w-8 { width: 32px; } .graph-page .h-8 { height: 32px; }
  .graph-page .mb-3 { margin-bottom: 12px; } .graph-page .mt-1 { margin-top: 4px; }
  .graph-page .text-xl { font-size: 20px; } .graph-page .text-sm { font-size: 14px; } .graph-page .text-xs { font-size: 12px; }
  .graph-page .font-bold { font-weight: 700; }
  .graph-page .text-gray-500 { color: var(--text-dim); }
  /* zoom / fit buttons (old "notes-ghost-btn") */
  .graph-page .notes-ghost-btn {
    border-radius: 8px; border: 1px solid var(--border); background: var(--card); color: var(--text);
    cursor: pointer; transition: all var(--transition);
  }
  .graph-page .notes-ghost-btn:hover { border-color: var(--accent); color: var(--accent); }
`;

export function createGraphPage() {
  if (!document.getElementById('graph-page-style')) {
    const style = document.createElement('style');
    style.id = 'graph-page-style';
    style.textContent = GRAPH_CSS;
    document.head.appendChild(style);
  }
  const page = document.createElement('div');
  page.className = 'graph-page';
  page.appendChild(renderGraphView());
  return page;
}
