// mermaid_guide.js — Mermaid examples for the "?" box's Mermaid tab (owner, 2026-12-25): a name, a short line, Copy and
// the picture only. Copy puts the example on the clipboard as a ```mermaid fence, so pasting it into a text block
// makes a Mermaid block (the same as pasting Obsidian Markdown). The pictures are ready-made files,
// Guide_Pictures/<mermaidKey(code)>.svg, so the Help box never loads Mermaid; after changing an example, make its
// picture again: Tools/make_mermaid_guide_pictures.js. A missing picture (or the one-file build) shows a short note.

import { mermaidKey } from './mermaid_engine.js';

// [name, what it shows, code]
export const MERMAID_GUIDE = [
  ['Flowchart', 'Boxes and arrows: [ ] box, { } decision, ( ) round; -->|text| a labelled arrow. LR = left to right (TD = top down).',
    'flowchart LR\n  A[Read the paper] --> B{Understood?}\n  B -->|yes| C[Write a note]\n  B -->|no| D[Ask / search]\n  D --> A\n  C --> E((Done))'],
  ['Sequence diagram', 'Who sends what to whom, in time order: ->> a message, -->> a reply, Note over …',
    'sequenceDiagram\n  participant S as Student\n  participant T as TeXidian\n  S->>T: Paste Markdown\n  T-->>S: Blocks\n  Note over S,T: Saved in Notes.json\n  S->>T: Export PDF\n  T-->>S: A4 pages'],
  ['Class diagram', 'Classes with fields and methods; <|-- means "is a kind of", --> "uses".',
    'classDiagram\n  class Note {\n    +String title\n    +Block[] blocks\n    +save()\n  }\n  class Block {\n    +String type\n  }\n  class Callout\n  Note --> Block\n  Block <|-- Callout'],
  ['State diagram', 'States and the steps between them; [*] is the start / the end.',
    'stateDiagram-v2\n  [*] --> Draft\n  Draft --> Review : finished\n  Review --> Draft : changes\n  Review --> Published : approved\n  Published --> [*]'],
  ['Entity relationship', 'Tables and how they are linked: ||--o{ means "one to many".',
    'erDiagram\n  FOLDER ||--o{ NOTE : holds\n  NOTE ||--|{ BLOCK : has\n  NOTE }o--o{ PAPER : cites'],
  ['Gantt chart', 'A timeline of tasks: dateFormat, sections, and tasks with a start and a length (or "after" another).',
    'gantt\n  title Thesis plan\n  dateFormat YYYY-MM-DD\n  section Research\n  Read papers   :a1, 2026-01-05, 14d\n  Experiments   :a2, after a1, 21d\n  section Writing\n  Draft         :after a2, 14d\n  Corrections   :7d'],
  ['Pie chart', 'Shares of a whole: "label" : value (the percentages are worked out).',
    'pie title Where the time goes\n  "Reading" : 40\n  "Writing" : 35\n  "Coding" : 25'],
  ['Mind map', 'Ideas branching from one root, by indentation.',
    'mindmap\n  root((Optics))\n    Waves\n      Interference\n      Diffraction\n    Rays\n      Lenses\n      Mirrors\n    Polarisation'],
  ['Timeline', 'Events in order, grouped by period.',
    'timeline\n  title History of optics\n  1665 : Hooke - Micrographia\n  1704 : Newton - Opticks\n  1801 : Young - double slit\n  1865 : Maxwell - light is a wave'],
  ['Git graph', 'Commits, branches and merges.',
    'gitGraph\n  commit\n  branch feature\n  checkout feature\n  commit\n  commit\n  checkout main\n  merge feature\n  commit'],
];

export const MERMAID_GUIDE_CSS = `
  .mmg-out { display: flex; justify-content: center; }
  .mmg-out .blk-mmd-paper { max-width: 100%; box-sizing: border-box; padding: 8px; border-radius: 8px; background: #fff; line-height: 0; }
  .mmg-out img { display: block; max-width: 100%; height: auto; }
  .mmg-wait { font: italic 12px var(--font-ui); color: var(--text-dim); }
`;

function mmgEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// What Copy puts on the clipboard: the code in a ```mermaid fence
export function mermaidGuideCopyText(i) {
  return `\`\`\`mermaid\n${MERMAID_GUIDE[i][2]}\n\`\`\``;
}

// The tab's HTML: Copy buttons carry data-mermaid-copy="<index>"
export function mermaidGuideHtml() {
  return `<div class="tg-box">${MERMAID_GUIDE.map(([name, what, code], i) => {
    const src = new URL(`Notes/Blocks/Mermaid/Guide_Pictures/${mermaidKey(code)}.svg`, document.baseURI).href;
    return `<div class="tg-item">
      <div class="tg-head"><b>${mmgEscape(name)}</b><button type="button" data-mermaid-copy="${i}">Copy</button></div>
      <div class="tg-what">${mmgEscape(what)}</div>
      <div class="mmg-out"><div class="blk-mmd-paper"><img src="${src}" alt="${mmgEscape(name)}" loading="lazy" draggable="false"
        onerror="this.parentElement.outerHTML='<span class=&quot;mmg-wait&quot;>Picture shown on the website</span>'"></div></div></div>`;
  }).join('')}</div>`;
}
