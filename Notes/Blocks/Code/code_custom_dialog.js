// code_custom_dialog.js — "Custom…" in the code block's language menu (step 10b, owner's idea):
// make your own highlighter = a built-in one (Plain, Python, Bash, LaTeX) + extra words, each with a
// colour (e.g. "Julia" = Python + function, end, using …). Saved in Customization.json as
//   codeHighlighters: [ { key, name, base, words: [{ word, color }] } ]  (customization_store.js)
// The box can also change or delete an existing one. Blocks using a deleted one show it as Plain.
// It needs a connected Customization file (owner): without one, a box asks to connect a folder and
// choose or create Customization.json first; once connected, the highlighter box opens.

import { openDialog } from '../../../src/Common/dialog.js';
import { showToast } from '../../../src/Common/toast.js';
import { getCustomization, setCustomization } from '../../../src/Customization/customization_store.js';
import { getConnection, onConnectionChange } from '../../../src/Notes_Data/folder_storage.js';
import { connectChooseFile } from '../../../src/Header/connect_button.js';
import { CODE_LANGUAGES } from '../../Writing_Engine/Highlight/code_highlight.js';

const CUSTOM_CSS = `
  .ccd-row { display: flex; align-items: center; gap: 8px; margin: 8px 0; font-size: 13px; }
  .ccd-row > label { width: 90px; flex-shrink: 0; color: var(--text-secondary); }
  .ccd-row input[type="text"], .ccd-row select { flex: 1; min-width: 0; height: 30px; padding: 0 8px; border-radius: 8px;
    border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 13px var(--font-ui); }
  .ccd-words { display: flex; flex-direction: column; gap: 6px; max-height: 40vh; overflow-y: auto; margin: 6px 0; }
  .ccd-word { display: flex; align-items: center; gap: 6px; }
  .ccd-word input[type="text"] { flex: 1; min-width: 0; height: 28px; padding: 0 8px; border-radius: 7px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 13px var(--font-code); }
  .ccd-word input[type="color"] { width: 34px; height: 28px; padding: 0; border: 1px solid var(--border); border-radius: 7px; background: none; cursor: pointer; }
  .ccd-word button, .ccd-add { height: 28px; padding: 0 10px; border-radius: 7px; border: 1px solid var(--border); background: var(--card);
    color: var(--text); font: 600 12px var(--font-ui); cursor: pointer; }
  .ccd-word button:hover { color: #ef4444; border-color: #ef4444; }
  .ccd-add:hover { color: var(--accent); border-color: var(--accent); }
  .ccd-hint { font-size: 12px; color: var(--text-dim); margin: 4px 0 0; }
`;

function ccdEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function ccdStyle() {
  if (document.getElementById('ccd-style')) return;
  const style = document.createElement('style');
  style.id = 'ccd-style';
  style.textContent = CUSTOM_CSS;
  document.head.appendChild(style);
}

// The saved highlighters (a list)
export function codeCustomList() {
  const list = getCustomization('codeHighlighters', []);
  return Array.isArray(list) ? list.filter(c => c && c.key && c.name) : [];
}

function ccdWordRow(word = '', color = '#f59e0b') {
  return `<div class="ccd-word"><input type="text" placeholder="word" value="${ccdEscape(word)}" spellcheck="false">
    <input type="color" value="${ccdEscape(/^#[0-9a-f]{6}$/i.test(color) ? color : '#f59e0b')}" title="Colour">
    <button type="button" data-ccd-del title="Remove this word">✕</button></div>`;
}

// No Customization file connected: explain, and connect / create it; `then` runs once it is connected
function ccdNeedFile(then) {
  const c = getConnection();
  openDialog({
    title: 'Customization file needed',
    body: `<p style="margin:0 0 8px">Your own highlighters are saved in <b>Customization.json</b>, so every notes file can use them.</p>
      <p style="margin:0;color:var(--text-secondary);font-size:13px">${c.folder
        ? `Choose or create the Customization file in <b>${ccdEscape(c.folderName)}</b> first.`
        : 'Connect your TeXidian folder first; a Customization.json in it is found by itself, or you can create one.'}</p>`,
    buttons: [
      { label: 'Not now' },
      {
        label: c.folder ? 'Choose or create Customization.json' : 'Connect a folder', primary: true,
        onClick: async () => {
          let done = false;
          const stop = onConnectionChange(() => {
            if (done || !getConnection().connected.customization) return;
            done = true;
            stop();
            setTimeout(then, 300); // let the store read the file first
          });
          await connectChooseFile('customization');
          setTimeout(() => { if (!done) stop(); }, 120000);
        },
      },
    ],
  });
}

// Opens the box. editKey: a highlighter to open for changing ('' = a new one).
// onSaved(key) runs after saving (key = the saved one; '' after a delete).
export function openCodeCustomDialog({ editKey = '', base = 'python', onSaved = () => {} } = {}) {
  if (!getConnection().connected.customization) { ccdNeedFile(() => openCodeCustomDialog({ editKey, base, onSaved })); return; }
  ccdStyle();
  const list = codeCustomList();
  let current = list.find(c => c.key === editKey) || null;
  let box = null;

  const fill = () => {
    box.querySelector('[data-ccd="name"]').value = current ? current.name : '';
    box.querySelector('[data-ccd="base"]').value = current ? current.base : base;
    const words = current && Array.isArray(current.words) && current.words.length ? current.words : [{ word: '', color: '#f59e0b' }];
    box.querySelector('.ccd-words').innerHTML = words.map(w => ccdWordRow(w.word, w.color)).join('');
  };

  const body = `
    <div class="ccd-row"><label>Highlighter</label><select data-ccd="pick">
      <option value="">New…</option>${list.map(c => `<option value="${ccdEscape(c.key)}"${current && current.key === c.key ? ' selected' : ''}>${ccdEscape(c.name)}</option>`).join('')}</select></div>
    <div class="ccd-row"><label>Name</label><input type="text" data-ccd="name" placeholder="e.g. Julia" spellcheck="false"></div>
    <div class="ccd-row"><label>Based on</label><select data-ccd="base">${CODE_LANGUAGES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
    <div class="ccd-row" style="margin-bottom:0"><label>Extra words</label><span class="ccd-hint">each word gets its colour (whole words, case matters)</span></div>
    <div class="ccd-words"></div>
    <button type="button" class="ccd-add">+ Add word</button>
    <p class="ccd-hint">Saved in Customization.json, for every notes file.</p>`;

  const save = async () => {
    // (the box is already closed here, so a missing or built-in name is fixed instead of refused)
    let name = box.querySelector('[data-ccd="name"]').value.trim() || (current ? current.name : `Custom ${codeCustomList().length + 1}`);
    if (CODE_LANGUAGES.some(([k, l]) => l.toLowerCase() === name.toLowerCase() || k === name.toLowerCase())) name = `${name} (custom)`;
    const words = [...box.querySelectorAll('.ccd-word')].map(r => ({ word: r.querySelector('input[type="text"]').value.trim(), color: r.querySelector('input[type="color"]').value }))
      .filter(w => w.word);
    const key = current ? current.key : `custom-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'code'}-${Date.now().toString(36)}`;
    const entry = { key, name, base: box.querySelector('[data-ccd="base"]').value, words };
    const next = [...codeCustomList().filter(c => c.key !== key), entry];
    const written = await setCustomization('codeHighlighters', next);
    if (written) showToast(`"${name}" saved`);
    onSaved(key);
  };
  const remove = async () => {
    if (!current) return;
    await setCustomization('codeHighlighters', codeCustomList().filter(c => c.key !== current.key));
    showToast(`"${current.name}" deleted`);
    onSaved('');
  };

  openDialog({
    title: 'Custom highlighter',
    body,
    buttons: [
      { label: 'Delete', onClick: () => { remove(); } },
      { label: 'Cancel' },
      { label: 'Save', primary: true, onClick: () => { save(); } },
    ],
    onOpen: (dialogBox) => {
      box = dialogBox;
      fill();
      const delBtn = [...box.querySelectorAll('.tx-btn')].find(b => b.textContent === 'Delete');
      const showDelete = () => { if (delBtn) delBtn.style.display = current ? '' : 'none'; };
      showDelete();
      box.querySelector('[data-ccd="pick"]').addEventListener('change', (e) => {
        current = codeCustomList().find(c => c.key === e.target.value) || null;
        fill();
        showDelete();
      });
      box.querySelector('.ccd-add').addEventListener('click', () => {
        box.querySelector('.ccd-words').insertAdjacentHTML('beforeend', ccdWordRow());
        box.querySelector('.ccd-word:last-child input[type="text"]').focus();
      });
      box.querySelector('.ccd-words').addEventListener('click', (e) => {
        if (e.target.closest('[data-ccd-del]')) e.target.closest('.ccd-word').remove();
      });
      box.querySelector('[data-ccd="name"]').focus();
    },
  });
}
