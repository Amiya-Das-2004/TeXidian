// table_block.js — the table block (from the old app's Table_Block.js, rebuilt on the new blocks):
//   { type: 'table', content (the table's code), hasBorder }   (very old notes: `table` for the code)
// The code is LaTeX (\begin{tabular}…, booktabs rules, \multicolumn, \multirow, colours, \caption) or a
// Markdown table (| a | b |), drawn by table_parser.js (the old app's parser). Anything else is shown
// as its code in a dashed box (the old app did the same).
// Editing: click the table (or arrive with Ctrl+Enter / the picker / a pasted table) → the shared code
// editor under the drawn table, like the equation's (owner): LaTeX colours, long lines wrap, line numbers,
// "Pop out" (a panel that floats or is attached left / right / bottom). The table follows your typing. The strip (a row inside the
// block) has its number, Border (a frame around the table), Templates (your own, the old app's browser; Customization.json — asks for the file),
// Save as template, and the block buttons. How to write tables: the "?" box's Tables tab (table_guide.js). Ends with Esc, Ctrl+Enter (→ next block), ✓ or a click away.
// Backspace in an empty table removes it.

import { parseLatexTabular, parseMarkdownTable } from './table_parser.js';
import { openTableTemplates, openSaveTableTemplate } from './table_templates_box.js';
import { withCustomizationFile } from '../../../src/Customization/need_customization.js';
import { createCodeEditor } from '../../Writing_Engine/code_editor.js';
import { highlightLatex } from '../../Writing_Engine/Highlight/latex.js';
import { refreshEditFocus } from '../Block_Frame/edit_focus.js';
import { attachLatexMenu } from '../../Writing_Engine/latex_menu.js';
import { openDockPanel } from '../Block_Frame/dock_panel.js';

export const TABLE_CSS = `
  .blk-table { margin: 0.6em 0; display: flex; flex-direction: column; gap: 6px; }
  .blk-table-view { overflow-x: auto; scrollbar-width: thin; font-family: var(--font-note); color: var(--text); }
  .blk-table.can-edit .blk-table-view { cursor: text; }
  .blk-table.can-edit:not(.is-editing) .blk-table-view:hover { background: var(--accent-soft); border-radius: 8px; }
  .blk-table-view.has-border { border: 1px solid var(--border); border-radius: 10px; padding: 6px; }
  /* the old parser's class names */
  .blk-table-view table { width: 100%; border-collapse: collapse; border-spacing: 0; margin: 2px 0; }
  .blk-table-view caption { caption-side: top; padding-bottom: 8px; text-align: center; font: 600 12px var(--font-ui); color: var(--text-secondary); letter-spacing: 0.02em; }
  .blk-table-view th, .blk-table-view td { padding: 7px 12px; vertical-align: middle; line-height: 1.55; }
  .blk-table-view th { font-weight: 700; font-size: 0.86em; }
  .blk-table-view td { font-size: 0.94em; }
  .blk-table-view .notes-latex-table td, .blk-table-view .notes-latex-table th { border-color: var(--border); }
  .blk-table-view .notes-markdown-table thead { background: var(--card-hover); }
  .blk-table-view .notes-markdown-table th { text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.78em; border-bottom: 1px solid var(--border); }
  .blk-table-view .notes-markdown-table tbody tr { border-bottom: 1px solid var(--border); }
  .blk-table-view tr:hover { background: color-mix(in srgb, var(--card-hover) 45%, transparent); }
  .blk-table-view .text-left { text-align: left; } .blk-table-view .text-center { text-align: center; } .blk-table-view .text-right { text-align: right; }
  .blk-table-raw { padding: 10px; border-radius: 8px; border: 1px dashed var(--border); background: var(--surface); font: 12px var(--font-code);
    color: var(--text-secondary); white-space: pre-wrap; }
  .blk-table-empty { padding: 10px; text-align: center; font: italic 12px var(--font-ui); color: var(--text-dim); }
  .blk-table .cde { display: none; }
  .blk-table.is-editing .cde { display: flex; }
  .blk-table.is-editing .cde-body { max-height: 50vh; }
  .blk-table-tools { display: none; align-items: center; gap: 4px; }
  .blk-item:focus-within .blk-table-tools, .blk-item.is-active .blk-table-tools { display: contents; }
  .blk-table-tools button { height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 600 11px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .blk-table-tools button:hover, .blk-table-tools button.is-on { border-color: var(--accent); color: var(--accent); }
`;

function tableCode(block) {
  return String(block.content != null ? block.content : (block.table || ''));
}

function tableEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// Table code → HTML (the old app's renderTableHtml: LaTeX first, then Markdown, else the code itself)
export function renderTableHtml(rawTable, { editable = false } = {}) {
  const trimmed = (rawTable || '').trim();
  if (!trimmed) return editable ? '<div class="blk-table-empty">Empty table — click to write one, or pick a template</div>' : '';
  const latexHtml = parseLatexTabular(trimmed);
  if (latexHtml) return latexHtml;
  if (trimmed.includes('|') && trimmed.includes('\n')) {
    const mdHtml = parseMarkdownTable(trimmed);
    if (mdHtml) return mdHtml;
  }
  return `<div class="blk-table-raw">${tableEscape(trimmed)}</div>`;
}

export function renderTableBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-table';
  el.contentEditable = 'false';
  const editable = Boolean(ctx && ctx.editable);
  const view = document.createElement('div');
  view.className = 'blk-table-view';
  const drawView = () => {
    view.classList.toggle('has-border', Boolean(block.hasBorder));
    view.innerHTML = renderTableHtml(tableCode(block), { editable });
  };
  drawView();
  el.appendChild(view);
  if (!editable) return el;

  el.classList.add('can-edit');
  let timer = null;
  const store = (text) => {
    block.content = text;
    if ('table' in block) delete block.table; // the very old name; `content` is used now
    clearTimeout(timer);
    timer = setTimeout(() => { drawView(); refreshEditFocus(); }, 120);
    ctx.changed(block);
  };
  const editor = createCodeEditor({
    value: tableCode(block), label: 'LATEX', highlight: highlightLatex, wrap: true, // like the equation's (owner)
    onInput: (text) => { store(text); refreshEditFocus(); },
    onKeyDown: (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finish(); ctx.goNextOrNew(block); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(); }
      else if (e.key === 'Backspace' && !ta.value && ta.selectionStart === 0) { e.preventDefault(); finish(); ctx.removeBlock(block); }
    },
  });
  const ta = editor.textarea;
  ta.dataset.focusTarget = '1';
  attachLatexMenu(ta, { kind: 'table' }); // right-click: Format code, wrap the selection, table helpers
  ta.setAttribute('aria-label', 'Table code (LaTeX or Markdown)');
  el.appendChild(editor.el);

  // Pop out / Reattach (like the equation): the code in a panel that floats or is attached left / right / bottom
  let pop = null;
  const popBtn = document.createElement('button');
  popBtn.type = 'button';
  popBtn.textContent = 'Pop out';
  popBtn.title = 'Write in a panel: floating, or attached on the left / right / bottom (the block shows only the table)';
  popBtn.addEventListener('mousedown', e => e.preventDefault());
  popBtn.addEventListener('click', () => {
    if (pop) { pop.close(); return; }
    pop = openDockPanel({
      title: 'Table (LaTeX / Markdown)', content: editor.el, kind: 'table', defaultSide: 'bottom',
      buttons: [{ label: 'Reattach', title: 'Put the code back into the block', onClick: done => done() }],
      onClose: () => {
        pop = null;
        popBtn.style.display = '';
        el.appendChild(editor.el); // back into the block, under the table
        editor.refresh();
        if (el.isConnected && el.classList.contains('is-editing')) ta.focus();
      },
    });
    popBtn.style.display = 'none'; // the panel has its own "Reattach"
    editor.refresh();
    ta.focus();
  });
  editor.tools.appendChild(popBtn);

  // the strip's tools: Border, Templates (your own, Customization.json), Save as template (the guide: "?" box)
  const insertCode = (code, how = 'insert') => {
    const now = editor.getValue();
    const next = how === 'replace' || !now.trim() ? code : `${now.replace(/\s+$/, '')}\n\n${code}`;
    editor.setValue(next);
    store(next);
    drawView();
    el.classList.add('is-editing');
    ta.focus();
  };
  const backToWriting = () => { el.classList.add('is-editing'); ta.focus(); };
  const tools = document.createElement('span');
  tools.className = 'blk-table-tools';
  const drawTools = () => {
    tools.innerHTML = `<button type="button" data-t="border" class="${block.hasBorder ? 'is-on' : ''}" title="A frame around the table">Border</button>
      <button type="button" data-t="templates" title="Your own table templates (saved in Customization.json)">Templates</button>
      <button type="button" data-t="save" title="Save this table's code as a template">Save as template</button>`;
  };
  drawTools();
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    if (b.dataset.t === 'border') {
      block.hasBorder = !block.hasBorder;
      ctx.changed(block);
      drawTools();
      drawView();
    } else if (b.dataset.t === 'templates') {
      withCustomizationFile('Your own table templates', () => openTableTemplates({
        preview: code => renderTableHtml(code), onCancel: backToWriting, onInsert: insertCode,
      }));
    } else if (b.dataset.t === 'save') {
      withCustomizationFile('Your own table templates', () => openSaveTableTemplate(editor.getValue()));
    }
  });
  el._barTools = tools;

  // start / end editing (like the equation)
  const start = () => { el.classList.add('is-editing'); editor.refresh(); refreshEditFocus(); };
  const finish = () => { el.classList.remove('is-editing'); if (pop) pop.close(); drawView(); refreshEditFocus(); };
  el._finishEditing = finish;
  ta.addEventListener('focus', start);
  ta.addEventListener('blur', () => setTimeout(() => {
    if (!document.hasFocus() || !el.isConnected) return;
    if (document.activeElement === ta || document.querySelector('.tx-dialog')) return; // (a templates box is open)
    finish();
  }, 0));
  view.addEventListener('mousedown', (e) => {
    if (e.target.closest('a')) return;
    e.preventDefault();
    el.classList.add('is-editing'); // show it first: a hidden box can't take the cursor
    ta.focus();
  });
  return el;
}
