// shortcuts_help.js — the pop-up from the floating toolbar's "?" button. Two tabs:
//   Shortcuts — the typing shortcuts that make blocks, formatting keys, keys for moving between blocks;
//   TikZ — examples with ready-made pictures (Guide_Pictures/), with Copy (Blocks/TikZ/tikz_guide.js; owner, 2026-12-24).
//   Tables — how to write a table's code (Blocks/Table/table_guide.js: examples with Copy; owner, 2026-12-22).

import { openDialog } from '../../src/Common/dialog.js';
import { FORMAT_KEYS } from '../Writing_Engine/format_keys.js';
import { tableGuideHtml, TABLE_GUIDE, TABLE_GUIDE_CSS } from '../Blocks/Table/table_guide.js';
import { svgGuideHtml, SVG_GUIDE, SVG_GUIDE_CSS } from '../Blocks/SVG/svg_guide.js';
import { mermaidGuideHtml, mermaidGuideCopyText, MERMAID_GUIDE_CSS } from '../Blocks/Mermaid/mermaid_guide.js';
import { desmosGuideHtml, DESMOS_GUIDE_CSS } from '../../Desmos/desmos_guide.js';
import { slidesGuideHtml, SLIDES_GUIDE_CSS } from '../../Slides/slides_guide.js';
import { threeGuideHtml, THREE_GUIDE, THREE_GUIDE_CSS } from '../Blocks/Three_D/three_guide.js';
import { tikzGuideHtml, TIKZ_GUIDE, TIKZ_GUIDE_CSS } from '../Blocks/TikZ/tikz_guide.js';
import { renderTableHtml } from '../Blocks/Table/table_block.js';
import { showToast } from '../../src/Common/toast.js';

const HELP_CSS = TABLE_GUIDE_CSS + TIKZ_GUIDE_CSS + THREE_GUIDE_CSS + SVG_GUIDE_CSS + MERMAID_GUIDE_CSS + DESMOS_GUIDE_CSS + SLIDES_GUIDE_CSS + `
  .tx-dialog:has(.help-tabs) { max-width: 820px; }
  .help-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin: -4px 0 10px; }
  .help-tabs button { height: 28px; padding: 0 14px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text-secondary); font: 600 12px var(--font-ui); cursor: pointer; }
  .help-tabs button.is-on { background: var(--accent); border-color: var(--accent); color: #fff; }
  .help-pane { max-height: 62vh; overflow-y: auto; padding-right: 4px; scrollbar-width: thin; }
  .help-pane[hidden] { display: none; }
  .help-table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 13px; margin: 4px 0 12px; }
  .help-table td { padding: 6px 8px; border-bottom: 1px solid var(--border); vertical-align: top; }
  .help-table td:first-child { width: 45%; }
  .help-table kbd {
    display: inline-block; padding: 1px 6px; margin: 1px 2px 1px 0; border-radius: 5px;
    border: 1px solid var(--border); background: var(--bg-secondary); color: var(--text);
    font-family: var(--font-code); font-size: 12px;
  }
  .help-head { margin: 14px 0 2px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-dim); }
`;

const HELP_TYPING = [
  ['<kbd>#</kbd> <kbd>Space</kbd>', 'Heading 1'],
  ['<kbd>##</kbd> … <kbd>######</kbd> <kbd>Space</kbd>', 'Heading 2 … 6'],
  ['<kbd>$</kbd>', 'Inline maths, ready: $|$ (also around selected text)'],
  ['<kbd>\\</kbd>', 'Inline maths with a backslash, ready: $\\|$'],
  ['<kbd>$</kbd> <kbd>$</kbd>', 'Equation block (the text after it goes into a new text block)'],
  ['<kbd>```</kbd> <kbd>Enter</kbd>', 'Code block (```python, ```bash … picks the language)'],
  ['<kbd>-</kbd> <kbd>Space</kbd> or <kbd>1.</kbd> <kbd>Space</kbd>', 'Bullet or numbered list'],
  ['<kbd>-o</kbd> <kbd>-#</kbd> <kbd>-&gt;</kbd> <kbd>--</kbd> <kbd>-*</kbd> <kbd>-+</kbd> <kbd>-v</kbd> then <kbd>Space</kbd>', 'List marks: ○ circle · ■ square · ➔ arrow · – dash · ✦ star · ◆ diamond · ▸ triangle'],
  ['<kbd>&gt;</kbd> <kbd>Space</kbd>', 'Callout box (type Note; change it on the callout)'],
  ['Paste an image', 'Image block'],
];

// the formatting keys come from format_keys.js (so this list follows any change there)
const HELP_FORMAT = () => [
  ...FORMAT_KEYS.map(f => [`<kbd>Ctrl</kbd> ${f.shift ? '<kbd>Shift</kbd> ' : ''}<kbd>${f.key.toUpperCase()}</kbd>`, `${f.name} (${f.open.replace(/</g, '&lt;')}…${f.close.replace(/</g, '&lt;')})`]),
  ['<kbd>Tab</kbd> / <kbd>Shift</kbd> <kbd>Tab</kbd>', 'Indent / outdent a list line'],
  ['<kbd>Enter</kbd> in a list', 'Next item (on an empty item: end the list)'],
];

const HELP_MOVING = [
  ['<kbd>Enter</kbd>', 'New line'],
  ['<kbd>Ctrl</kbd> <kbd>Enter</kbd>', 'Go to the next block (in a text block: a new text block below)'],
  ['<kbd>Backspace</kbd> at the start of an empty line', 'Join it to the line above'],
  ['<kbd>Ctrl</kbd> <kbd>Z</kbd>', 'Undo'],
  ['<kbd>Ctrl</kbd> <kbd>Y</kbd> or <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>Z</kbd>', 'Redo'],
  ['<kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>↑</kbd> / <kbd>↓</kbd>', 'Move the block up / down'],
];

function helpRows(rows) {
  return `<table class="help-table">${rows.map(([keys, what]) => `<tr><td>${keys}</td><td>${what}</td></tr>`).join('')}</table>`;
}

export function openShortcutsHelp(startTab = '') { // startTab: e.g. 'slides' (the deck editor's ? button)
  if (!document.getElementById('help-style')) {
    const style = document.createElement('style');
    style.id = 'help-style';
    style.textContent = HELP_CSS;
    document.head.appendChild(style);
  }
  openDialog({
    title: 'Help',
    body: `<div class="help-tabs" role="tablist"><button type="button" class="is-on" data-help-tab="keys">Shortcuts</button><button type="button" data-help-tab="tables">Tables</button><button type="button" data-help-tab="tikz">TikZ</button><button type="button" data-help-tab="three">3D</button><button type="button" data-help-tab="svg">SVG</button><button type="button" data-help-tab="mermaid">Mermaid</button><button type="button" data-help-tab="desmos">Desmos</button><button type="button" data-help-tab="slides">Slides</button></div>
      <div class="help-pane" data-help-pane="keys">
      <div class="help-head">Type in a text block</div>
      ${helpRows(HELP_TYPING)}
      <div class="help-head">Formatting</div>
      ${helpRows(HELP_FORMAT())}
      <div class="help-head">Moving around</div>
      ${helpRows(HELP_MOVING)}</div>
      <div class="help-pane" data-help-pane="tables" hidden>
      <p class="tx-note" style="margin-top:0">How to write a table block's code (LaTeX or Markdown). Copy an example into a table block; right-click in the code for Format code and table helpers.</p>
      ${tableGuideHtml(code => renderTableHtml(code))}</div>
      <div class="help-pane" data-help-pane="tikz" hidden>
      <p class="tx-note" style="margin-top:0">Examples for a TikZ block (+ Add block → TikZ). Drawn by real TeX (TeX Live 2025): every TikZ library, pgfplots, tikz-cd, tikz-3dplot, circuitikz, chemfig, graph drawing … Put \\usepackage / \\usetikzlibrary lines above the picture, or paste a whole Overleaf document. Copy puts an example's code on the clipboard; paste it into a TikZ block (right-click in the code for Format code).</p>
      ${tikzGuideHtml()}</div>
      <div class="help-pane" data-help-pane="three" hidden>
      <p class="tx-note" style="margin-top:0">Examples for a 3D view block (+ Add block → 3D view), made with three.js. Quick code gets a ready scene: THREE, scene, camera, controls, lights, ui, onFrame. Code that starts with “&lt;” is a whole web page (import * as THREE from 'three'). The code runs in a closed box: it can't reach your notes. Copy puts an example's code on the clipboard; paste it into a 3D block.</p>
      ${threeGuideHtml()}</div>
      <div class="help-pane" data-help-pane="svg" hidden>
      <p class="tx-note" style="margin-top:0">Examples for an SVG block (+ Add block → SVG, or paste an SVG and choose “Editable SVG”). The picture follows the code as you type. Copy puts an example's code on the clipboard; paste it into an SVG block (right-click in the code for Format code and a starter). Maths in &lt;text&gt; — $\\omega$, $x^2$, $\\vec{F}$ — shows as symbols (ω, x², 𝐅).</p>
      ${svgGuideHtml()}</div>
      <div class="help-pane" data-help-pane="mermaid" hidden>
      <p class="tx-note" style="margin-top:0">Examples for a Mermaid block (+ Add block → Mermaid), like Obsidian's. Copy puts an example on the clipboard as a <code>\`\`\`mermaid</code> fence: paste it into a text block and it becomes a Mermaid block — so does Markdown from Obsidian with \`\`\`mermaid in it, or typing \`\`\`mermaid + Enter. The picture follows the code as you type and is kept in the note. Maths in labels — <code>A["Speed $\\omega$"]</code>, <code>$x^2$</code>, <code>$v_1$</code>, <code>$\\le$</code> — shows as symbols (ω, x², v₁, ≤).</p>
      ${mermaidGuideHtml()}</div>
      <div class="help-pane" data-help-pane="desmos" hidden>${desmosGuideHtml()}</div>
      <div class="help-pane" data-help-pane="slides" hidden>${slidesGuideHtml()}</div>`,
    onOpen: (box) => {
      if (startTab) { const t = box.querySelector(`[data-help-tab="${startTab}"]`); if (t) setTimeout(() => t.click(), 0); }
      box.addEventListener('click', async (e) => {
        const mcopy = e.target.closest('[data-mermaid-copy]');
        if (mcopy) {
          try { await navigator.clipboard.writeText(mermaidGuideCopyText(Number(mcopy.dataset.mermaidCopy))); showToast('Copied — paste it into a text block: it becomes a Mermaid block'); } catch (_) { showToast('Could not copy', 'error'); }
          return;
        }
        const tab = e.target.closest('[data-help-tab]');
        if (tab) {
          box.querySelectorAll('[data-help-tab]').forEach(b => b.classList.toggle('is-on', b === tab));
          box.querySelectorAll('[data-help-pane]').forEach((p) => { p.hidden = p.dataset.helpPane !== tab.dataset.helpTab; });
          return;
        }
        const scopy = e.target.closest('[data-svg-copy]');
        if (scopy) {
          try { await navigator.clipboard.writeText(SVG_GUIDE[Number(scopy.dataset.svgCopy)][2]); showToast('SVG code copied'); } catch (_) { showToast('Could not copy', 'error'); }
          return;
        }
        const t3copy = e.target.closest('[data-three-copy]');
        if (t3copy) {
          try { await navigator.clipboard.writeText(THREE_GUIDE[Number(t3copy.dataset.threeCopy)][2]); showToast('3D code copied'); } catch (_) { showToast('Could not copy', 'error'); }
          return;
        }
        const tcopy = e.target.closest('[data-tikz-copy]');
        if (tcopy) {
          try { await navigator.clipboard.writeText(TIKZ_GUIDE[Number(tcopy.dataset.tikzCopy)][2]); showToast('TikZ code copied'); } catch (_) { showToast('Could not copy', 'error'); }
          return;
        }
        const copy = e.target.closest('[data-guide-copy]');
        if (copy) {
          try { await navigator.clipboard.writeText(TABLE_GUIDE[Number(copy.dataset.guideCopy)][2]); showToast('Table code copied'); } catch (_) { showToast('Could not copy', 'error'); }
        }
      });
    },
  });
}
