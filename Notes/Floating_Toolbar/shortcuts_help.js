// shortcuts_help.js — the pop-up from the floating toolbar's "?" button.
// Lists the typing shortcuts that make blocks, and the keys for moving between blocks
// (owner's list, plan.md Phase 4). They start working as each block is built.

import { openDialog } from '../../src/Common/dialog.js';
import { FORMAT_KEYS } from '../Writing_Engine/format_keys.js';

const HELP_CSS = `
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
  ['<kbd>&gt;</kbd> <kbd>Space</kbd>', 'Callout box (type Note; change it on the callout)'],
  ['Paste a picture', 'Image block'],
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

export function openShortcutsHelp() {
  if (!document.getElementById('help-style')) {
    const style = document.createElement('style');
    style.id = 'help-style';
    style.textContent = HELP_CSS;
    document.head.appendChild(style);
  }
  openDialog({
    title: 'Shortcuts',
    body: `
      <div class="help-head">Type in a text block</div>
      ${helpRows(HELP_TYPING)}
      <div class="help-head">Formatting</div>
      ${helpRows(HELP_FORMAT())}
      <div class="help-head">Moving around</div>
      ${helpRows(HELP_MOVING)}
      <p class="tx-note">They start working as each block is built.</p>`,
  });
}
