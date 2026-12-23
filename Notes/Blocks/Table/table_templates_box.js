// table_templates_box.js — the table block's template boxes (logic from the old app's
// Table_Templates_Modal.js; drawn in the new app's look, since the old one used another style library).
// openTableTemplates({ onInsert(code, how) }): search, category pills (with counts), 1–3 columns,
//   each template with a small preview; "Insert" (adds it at the end) / "Replace"; ✕ deletes your own.
// openSaveTableTemplate(code): name + group (any name; your groups suggested) + the code → saved in Customization.json.
// (No built-in templates any more: the Guide shows how to write tables.)
// The TikZ block uses the same boxes with its own list (store: { title, noun, list(), save(t), del(id) }).

import { GetAllTableTemplates, SaveCustomTableTemplate, DeleteCustomTableTemplate } from './table_templates.js';
import { openDialog } from '../../../src/Common/dialog.js';
import { showToast } from '../../../src/Common/toast.js';

const TPL_CSS = `
  .tx-dialog:has(.tpl-box) { max-width: 760px; }
  .tpl-top { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
  .tpl-search { flex: 1; min-width: 0; height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 12.5px var(--font-ui); outline: none; }
  .tpl-search:focus { border-color: var(--accent); }
  .tpl-cols { display: inline-flex; align-items: center; gap: 4px; padding: 2px 6px; border-radius: 8px; border: 1px solid var(--border);
    font: 700 12px var(--font-ui); color: var(--accent); }
  .tpl-cols button { border: none; background: none; color: var(--text-secondary); font: 700 14px var(--font-ui); cursor: pointer; padding: 0 4px; }
  .tpl-cols button:disabled { opacity: 0.35; cursor: default; }
  .tpl-cats { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 8px; margin-bottom: 8px; scrollbar-width: thin; }
  .tpl-cat { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; border-radius: 8px; white-space: nowrap; cursor: pointer;
    border: 1px solid var(--border); background: var(--surface); color: var(--text-secondary); font: 600 11px var(--font-ui); }
  .tpl-cat.is-on { background: var(--accent); border-color: var(--accent); color: #fff; }
  .tpl-cat span { font-size: 10px; opacity: 0.8; }
  .tpl-grid { display: grid; gap: 8px; max-height: 52vh; overflow-y: auto; scrollbar-width: thin; }
  .tpl-tile { display: flex; flex-direction: column; gap: 6px; padding: 10px; border-radius: 10px; border: 1px solid var(--border); background: var(--card); min-width: 0; }
  .tpl-tile:hover { border-color: var(--accent); }
  .tpl-name { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  .tpl-name b { font: 700 12px var(--font-ui); color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tpl-name i { font: normal 9.5px var(--font-ui); padding: 1px 6px; border-radius: 5px; border: 1px solid var(--border); color: var(--text-secondary); white-space: nowrap; }
  .tpl-desc { font: 10.5px var(--font-ui); color: var(--text-secondary); }
  .tpl-preview { max-height: 120px; overflow: hidden; border-radius: 6px; font-size: 11px; pointer-events: none; }
  .tpl-preview .blk-table-view { font-size: 11px; }
  .tpl-btns { display: flex; align-items: center; gap: 6px; padding-top: 6px; border-top: 1px solid var(--border); }
  .tpl-btns button { height: 24px; padding: 0 9px; border-radius: 6px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text-secondary); font: 600 10.5px var(--font-ui); cursor: pointer; }
  .tpl-btns .is-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .tpl-btns .tpl-del { margin-left: auto; }
  .tpl-btns .tpl-del:hover { color: #ef4444; border-color: #ef4444; }
  .tpl-none { grid-column: 1 / -1; padding: 24px; text-align: center; font: 12px var(--font-ui); color: var(--text-secondary); }
  .tpl-field { display: flex; flex-direction: column; gap: 4px; margin: 8px 0; font: 11px var(--font-ui); color: var(--text-secondary); }
  .tpl-field input { height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 12.5px var(--font-ui); }
  .tpl-field pre { max-height: 120px; overflow: auto; margin: 0; padding: 8px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface);
    font: 10.5px var(--font-code); color: var(--text-secondary); white-space: pre-wrap; }
`;

function tplEscape(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function tplStyle() {
  if (document.getElementById('tpl-style')) return;
  const style = document.createElement('style');
  style.id = 'tpl-style';
  style.textContent = TPL_CSS;
  document.head.appendChild(style);
}

// The template browser. preview(code) → HTML of the drawn table (from table_block.js)
const TABLE_STORE = { title: 'Table templates', noun: 'table', list: GetAllTableTemplates, save: SaveCustomTableTemplate, del: DeleteCustomTableTemplate };

export function openTableTemplates({ onInsert, preview, onCancel = () => {}, store = TABLE_STORE }) {
  tplStyle();
  let activeCategory = 'ALL';
  let templateCols = window.innerWidth < 640 ? 1 : 2;
  let close = null;
  openDialog({
    title: store.title,
    body: `<div class="tpl-box">
      <div class="tpl-top"><input type="text" class="tpl-search" placeholder="Search templates…" spellcheck="false">
        <span class="tpl-cols" title="Columns"><button type="button" data-cols="-1">−</button><b>2</b><button type="button" data-cols="1">+</button></span></div>
      <div class="tpl-cats"></div><div class="tpl-grid"></div></div>`,
    buttons: [{ label: 'Close', onClick: () => onCancel() }],
    onDismiss: () => onCancel(),
    onOpen: (box, closeBox) => {
      close = closeBox;
      const search = box.querySelector('.tpl-search');
      const render = () => {
        const allTemplates = store.list();
        const query = search.value.toLowerCase().trim();
        const counts = { ALL: allTemplates.length };
        allTemplates.forEach((t) => { const cat = t.category || 'No group'; counts[cat] = (counts[cat] || 0) + 1; });
        const categories = ['ALL', ...Object.keys(counts).filter(k => k !== 'ALL').sort()];
        box.querySelector('.tpl-cats').innerHTML = categories.map(cat => `<button type="button" class="tpl-cat${activeCategory === cat ? ' is-on' : ''}" data-cat="${tplEscape(cat)}">${tplEscape(cat)}<span>${counts[cat]}</span></button>`).join('');
        let filtered = allTemplates;
        if (activeCategory !== 'ALL') filtered = filtered.filter(t => (t.category || 'No group') === activeCategory);
        if (query) {
          filtered = filtered.filter(t => (t.name || '').toLowerCase().includes(query) || (t.category || '').toLowerCase().includes(query)
            || (t.code || '').toLowerCase().includes(query) || (t.description || '').toLowerCase().includes(query));
        }
        box.querySelector('.tpl-cols b').textContent = templateCols;
        box.querySelector('[data-cols="-1"]').disabled = templateCols <= 1;
        box.querySelector('[data-cols="1"]').disabled = templateCols >= 3;
        const grid = box.querySelector('.tpl-grid');
        grid.style.gridTemplateColumns = templateCols === 1 ? '1fr' : `repeat(${templateCols}, minmax(0, 1fr))`;
        grid.innerHTML = filtered.length ? filtered.map(t => `<div class="tpl-tile" data-id="${tplEscape(t.id)}">
            <div class="tpl-name"><b title="${tplEscape(t.name)}">${tplEscape(t.name)}</b><i>${tplEscape(t.category || 'No group')}</i></div>
            ${t.description ? `<span class="tpl-desc">${tplEscape(t.description)}</span>` : ''}
            <div class="tpl-preview">${preview(t.code, t)}</div>
            <div class="tpl-btns"><button type="button" class="is-primary" data-tpl="insert">Insert</button><button type="button" data-tpl="replace">Replace</button>
              ${!t.isBuiltin ? '<button type="button" class="tpl-del" data-tpl="delete" title="Delete this template">✕</button>' : ''}</div></div>`).join('')
          : `<div class="tpl-none">${allTemplates.length ? 'No matching templates found' : `No templates yet — write a ${store.noun}, then use “Save as template”`}</div>`;
      };
      box.addEventListener('click', (e) => {
        const cat = e.target.closest('[data-cat]');
        if (cat) { activeCategory = cat.dataset.cat; render(); return; }
        const cols = e.target.closest('[data-cols]');
        if (cols) { templateCols = Math.max(1, Math.min(3, templateCols + Number(cols.dataset.cols))); render(); return; }
        const act = e.target.closest('[data-tpl]');
        if (!act) return;
        const tpl = store.list().find(t => t.id === act.closest('.tpl-tile').dataset.id);
        if (!tpl) return;
        if (act.dataset.tpl === 'delete') {
          if (confirm(`Delete template "${tpl.name}"?`)) { store.del(tpl.id); render(); }
          return;
        }
        close();
        onInsert(tpl.code, act.dataset.tpl, tpl);
      });
      search.addEventListener('input', render);
      render();
      search.focus();
    },
  });
}

// Save the current table code as your own template (Customization.json). Group: any name you type (the
// groups you already use are suggested), or none — no ready-made groups (owner, 2026-12-22).
// extra: more fields kept with the template (the TikZ block keeps its drawn picture: svg)
export function openSaveTableTemplate(code, store = TABLE_STORE, extra = {}) {
  tplStyle();
  if (!code || !code.trim()) { showToast(`Write a ${store.noun} first, then save it as a template`); return; }
  let box = null;
  openDialog({
    title: `Save ${store.noun} template`,
    body: `<label class="tpl-field">Template name<input type="text" class="tpl-in-name" spellcheck="false"></label>
      <label class="tpl-field">Group (any name; optional)<input type="text" class="tpl-in-cat" list="tpl-cat-list" placeholder="e.g. Physics" spellcheck="false">
        <datalist id="tpl-cat-list">${[...new Set(store.list().map(t => (t.category || '').trim()).filter(c => c && c !== 'Custom'))]
          .map(c => `<option value="${tplEscape(c)}"></option>`).join('')}</datalist></label>
      <div class="tpl-field">Code<pre>${tplEscape(code)}</pre></div>`,
    buttons: [
      { label: 'Cancel' },
      {
        label: 'Save template', primary: true,
        onClick: () => {
          const name = box.querySelector('.tpl-in-name').value.trim() || `My ${store.noun} ${new Date().toLocaleDateString()}`;
          const category = box.querySelector('.tpl-in-cat').value.trim(); // any name; empty = no group (owner)
          store.save({ name, category, code, ...extra });
          showToast(`Template "${name}" saved`);
        },
      },
    ],
    onOpen: (b) => { box = b; b.querySelector('.tpl-in-name').focus(); },
  });
}
