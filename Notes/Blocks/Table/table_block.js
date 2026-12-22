// table_block.js — the table block (from the old app's Table_Block.js, rebuilt on the new blocks):
//   { type: 'table', content (the table's code), allowNumbering, tag }   (very old notes: `table` for the code;
//   an old hasBorder is kept but no longer drawn — owner, 2026-12-22)
// The code is LaTeX (\begin{tabular}…, booktabs rules, \multicolumn, \multirow, colours, \caption) or a
// Markdown table (| a | b |), drawn by table_parser.js (the old app's parser). Anything else is shown
// as its code in a dashed box (the old app did the same).
// Editing: click the table (or arrive with Ctrl+Enter / the picker / a pasted table) → the shared code
// editor under the drawn table, like the equation's (owner): LaTeX colours, long lines wrap, line numbers,
// "Pop out" (a panel that floats or is attached left / right / bottom). The table follows your typing. The strip (a row inside the
// block): its number, Table No., number style ▾, Tag, the capsule [+ | Template | save] (your own templates,
// Customization.json — asks for the file), and the block buttons. Numbered: "Table 2: <\caption>" above it. How to write tables: the "?" box's Tables tab (table_guide.js). Ends with Esc, Ctrl+Enter (→ next block), ✓ or a click away.
// Backspace in an empty table removes it.

import { parseLatexTabular, parseMarkdownTable } from './table_parser.js';
import { openTableTemplates, openSaveTableTemplate } from './table_templates_box.js';
import { withCustomizationFile } from '../../../src/Customization/need_customization.js';
import { createCodeEditor } from '../../Writing_Engine/code_editor.js';
import { highlightLatex } from '../../Writing_Engine/Highlight/latex.js';
import { refreshEditFocus } from '../Block_Frame/edit_focus.js';
import { attachLatexMenu } from '../../Writing_Engine/latex_menu.js';
import { openDockPanel } from '../Block_Frame/dock_panel.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { FIGURE_STYLES_LIST } from '../../Writing_Engine/numbering.js';

const TABLE_SAVE_ICON = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/></svg>';

export const TABLE_CSS = `
  .blk-table { margin: 0.6em 0; display: flex; flex-direction: column; gap: 6px; }
  .blk-table-view { overflow-x: auto; scrollbar-width: thin; font-family: var(--font-note); color: var(--text); }
  .blk-table.can-edit .blk-table-view { cursor: text; }
  .blk-table.can-edit:not(.is-editing) .blk-table-view:hover { background: var(--accent-soft); border-radius: 8px; }
  .blk-table-num { font-weight: 700; color: var(--text); }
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
  .blk-table-tools button.is-on { background: var(--accent-soft); }
  .blk-table-tools input { height: 24px; width: 130px; min-width: 80px; flex: 0 1 130px; box-sizing: border-box; padding: 0 8px; border-radius: 7px;
    border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 12px var(--font-code); outline: none; }
  .blk-table-tools input:focus { border-color: var(--accent); }
  /* the capsule [+ | Template | save] */
  .blk-table-caps { display: inline-flex; align-items: center; height: 24px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); overflow: hidden; }
  .blk-table-caps > button { height: 22px; border: 0; border-radius: 0; background: transparent; padding: 0 8px; display: inline-flex; align-items: center; }
  .blk-table-caps > button:hover { background: var(--accent-soft); }
  .blk-table-caps > span { padding: 0 6px; font: 600 11px var(--font-ui); color: var(--text-secondary); border-left: 1px solid var(--border); border-right: 1px solid var(--border); line-height: 22px; }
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
    view.innerHTML = renderTableHtml(tableCode(block), { editable });
    view.setAttribute('data-tab-tags', String(block.tag || '').trim().toLowerCase());
    // numbered: "Table 2: caption" above the table, or just "Table 2" (owner)
    const label = ctx && ctx.tableLabel ? ctx.tableLabel(block) : '';
    const table = view.querySelector('table');
    if (!label || !table) return;
    let cap = table.querySelector('caption');
    const hasText = Boolean(cap && cap.textContent.trim());
    if (!cap) { cap = document.createElement('caption'); table.prepend(cap); }
    cap.insertAdjacentHTML('afterbegin', `<span class="blk-table-num">Table ${tableEscape(label)}${hasText ? ':' : ''}</span>${hasText ? ' ' : ''}`);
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

  // the strip's tools (owner, 2026-12-22): Table No. (on / off) · number style ▾ (the whole note) · Tag ·
  // a capsule [+ | Template | save]: + opens your templates, save keeps this code as one (Customization.json)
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
    const on = Boolean(ctx.tableLabel && ctx.tableLabel(block));
    const st = ctx.tableStyle ? ctx.tableStyle() : 'numeric';
    const stName = (FIGURE_STYLES_LIST.find(([k]) => k === st) || FIGURE_STYLES_LIST[0])[1].split(',')[0];
    tools.innerHTML = `<button type="button" data-t="number" class="${on ? 'is-on' : ''}" title="Number this table: Table 1, Table 2 … (with its \\caption{} after it)">Table No.</button>
      <button type="button" data-t="style" title="How tables are numbered in this note">${stName} ▾</button>
      <input type="text" placeholder="Tag (no spacing)" spellcheck="false" autocomplete="off" title="Write $\\table{tag}$ in the note to link to this table">
      <span class="blk-table-caps"><button type="button" data-t="templates" title="Insert one of your templates">+</button><span>Template</span><button type="button" data-t="save" title="Save this table's code as a template">${TABLE_SAVE_ICON}</button></span>`;
    tools.querySelector('input').value = block.tag || '';
  };
  drawTools();
  tools.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    if (b.dataset.t === 'number') {
      block.allowNumbering = !(ctx.tableLabel && ctx.tableLabel(block));
      ctx.changed(block);
      ctx.redrawAll(block); // every table's number may change
    } else if (b.dataset.t === 'style') {
      const r = b.getBoundingClientRect();
      const now = ctx.tableStyle();
      openPopupMenu({
        title: 'Table numbers (this note)', x: r.left, y: r.bottom + 6, keepFocus: true,
        items: FIGURE_STYLES_LIST.map(([k, label]) => ({ key: k, glyph: '#', label, hint: k === now ? 'now' : '' })),
        onPick: key => ctx.setTableStyle(block, key),
      });
    } else if (b.dataset.t === 'templates') {
      withCustomizationFile('Your own table templates', () => openTableTemplates({
        preview: code => renderTableHtml(code), onCancel: backToWriting, onInsert: insertCode,
      }));
    } else if (b.dataset.t === 'save') {
      withCustomizationFile('Your own table templates', () => openSaveTableTemplate(editor.getValue()));
    }
  });
  tools.addEventListener('input', (e) => {
    if (!e.target.matches('input')) return;
    const clean = e.target.value.replace(/\s+/g, '');
    if (clean !== e.target.value) e.target.value = clean;
    block.tag = clean;
    view.setAttribute('data-tab-tags', clean.toLowerCase());
    ctx.changed(block);
  });
  tools.addEventListener('change', (e) => { if (e.target.matches('input')) ctx.redrawAll(block); }); // $\table{tag}$ everywhere
  tools.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); ta.focus(); } });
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
