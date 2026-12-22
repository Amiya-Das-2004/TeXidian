// code_custom_dialog.js — "Custom…" in the code block's language menu (step 10b, owner's idea):
// make your own highlighter = a built-in one (Plain, Python, Bash, LaTeX) + your own words in colours.
// Owner's layout: Name, Based on, then "Add case-sensitive words, separated by commas" with an Add
// button; each row = a box of words (comma separated, wraps and grows) + its colour + ✕. A new row
// goes on TOP (right under Add), with a random colour not used yet. Saved in Customization.json as
//   codeHighlighters: [ { key, name, base, words: [{ word, color, colorLight }] } ]  (customization_store.js)
// Colours (owner): the picker (src/Common/half_colour_picker.js) shows only the half of the colours that
// reads well in the current theme; the other theme gets the mirror shade. color = dark theme,
// colorLight = light theme (older entries without it: the mirror of color).
// (each row's words are stored one by one with the row's colour; opening groups them by colour again)
// The box can also change or delete an existing one. Blocks using a deleted one show it as Plain.
// It needs a connected Customization file (owner): without one, a box asks to connect a folder and
// choose or create Customization.json first; once connected, the highlighter box opens.

import { openDialog } from '../../../src/Common/dialog.js';
import { showToast } from '../../../src/Common/toast.js';
import { getCustomization, setCustomization } from '../../../src/Customization/customization_store.js';
import { getConnection, onConnectionChange } from '../../../src/Notes_Data/folder_storage.js';
import { connectChooseFile } from '../../../src/Header/connect_button.js';
import { CODE_LANGUAGES } from '../../Writing_Engine/Highlight/code_highlight.js';
import { openHalfColourPicker, mirrorColour, colourForTheme } from '../../../src/Common/half_colour_picker.js';
import { getTheme } from '../../../src/Theme/theme.js';

const CUSTOM_CSS = `
  .ccd-row { display: flex; align-items: center; gap: 8px; margin: 8px 0; font-size: 13px; }
  .ccd-row > label { width: 90px; flex-shrink: 0; color: var(--text-secondary); }
  .ccd-row input[type="text"], .ccd-row select { flex: 1; min-width: 0; height: 30px; padding: 0 8px; border-radius: 8px;
    border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 13px var(--font-ui); }
  .ccd-addline { display: flex; align-items: center; gap: 8px; margin: 12px 0 6px; font-size: 13px; color: var(--text-secondary); }
  .ccd-addline span { flex: 1; }
  .ccd-words { display: flex; flex-direction: column; gap: 6px; max-height: 42vh; overflow-y: auto; }
  .ccd-word { display: flex; align-items: center; gap: 6px; } /* colour and ✕ stay centred as the words grow */
  .ccd-word textarea { flex: 1; min-width: 0; min-height: 30px; padding: 5px 8px; border-radius: 7px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 13px/1.45 var(--font-code); resize: none; overflow: hidden;
    white-space: pre-wrap; overflow-wrap: anywhere; box-sizing: border-box; }
  .ccd-word .ccd-swatch { width: 34px; height: 30px; flex-shrink: 0; padding: 0; border: 1px solid var(--border); border-radius: 7px; cursor: pointer; }
  .ccd-word .ccd-swatch:hover { border-color: var(--accent); }
  .ccd-word button, .ccd-add { height: 30px; flex-shrink: 0; padding: 0 10px; border-radius: 7px; border: 1px solid var(--border); background: var(--card);
    color: var(--text); font: 600 12px var(--font-ui); cursor: pointer; }
  .ccd-word [data-ccd-del]:hover { color: #ef4444; border-color: #ef4444; }
  .ccd-add:hover { color: var(--accent); border-color: var(--accent); }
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

// One row: its words (comma separated) and their colour (dark theme; the light one is its mirror)
function ccdWordRow(words, dark, light = mirrorColour(dark)) {
  const shown = getTheme() === 'light' ? light : dark;
  return `<div class="ccd-word"><textarea rows="1" placeholder="word, another_word, …" spellcheck="false">${ccdEscape(words)}</textarea>
    <button type="button" class="ccd-swatch" data-dark="${ccdEscape(dark)}" data-light="${ccdEscape(light)}" style="background:${ccdEscape(shown)}" title="Colour of these words"></button>
    <button type="button" data-ccd-del title="Remove these words">✕</button></div>`;
}

// Clear colours that read well in both themes; a new row gets a random one not used yet
const CCD_COLOURS = ['#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4',
  '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e'];
function ccdFreeColour(used) {
  const free = CCD_COLOURS.map(c => colourForTheme(c, 'dark')).filter(c => !used.includes(c));
  if (free.length) return free[Math.floor(Math.random() * free.length)]; // (stored as the dark-theme shade)
  const h = Math.floor(Math.random() * 360); // all taken: any random hue
  const f = (n) => { const k = (n + h / 30) % 12; const v = 0.55 - 0.45 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(255 * v).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
}

// Stored words → rows (one row per colour, in the order first seen)
function ccdRows(words) {
  const rows = [];
  (words || []).forEach((w) => {
    if (!w || !w.word) return;
    const color = /^#[0-9a-f]{6}$/i.test(w.color || '') ? w.color.toLowerCase() : '#f59e0b';
    const light = /^#[0-9a-f]{6}$/i.test(w.colorLight || '') ? w.colorLight.toLowerCase() : mirrorColour(color);
    const row = rows.find(r => r.color === color);
    if (row) row.words.push(w.word); else rows.push({ color, light, words: [w.word] });
  });
  return rows;
}

// The word box grows with its words
function ccdGrow(ta) {
  ta.style.height = 'auto';
  ta.style.height = `${Math.max(30, ta.scrollHeight + 2)}px`;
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
    const rows = ccdRows(current && current.words);
    const holder = box.querySelector('.ccd-words');
    holder.innerHTML = rows.length ? rows.map(r => ccdWordRow(r.words.join(', '), r.color, r.light)).join('') : ccdWordRow('', ccdFreeColour([]));
    holder.querySelectorAll('textarea').forEach(ccdGrow);
  };

  const body = `
    <div class="ccd-row"><label>Highlighter</label><select data-ccd="pick">
      <option value="">New…</option>${list.map(c => `<option value="${ccdEscape(c.key)}"${current && current.key === c.key ? ' selected' : ''}>${ccdEscape(c.name)}</option>`).join('')}</select></div>
    <div class="ccd-row"><label>Name</label><input type="text" data-ccd="name" spellcheck="false"></div>
    <div class="ccd-row"><label>Based on</label><select data-ccd="base">${CODE_LANGUAGES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
    <div class="ccd-addline"><span>Add case-sensitive words, separated by commas</span><button type="button" class="ccd-add">+ Add</button></div>
    <div class="ccd-words"></div>`;

  const save = async () => {
    // (the box is already closed here, so a missing or built-in name is fixed instead of refused)
    let name = box.querySelector('[data-ccd="name"]').value.trim() || (current ? current.name : `Custom ${codeCustomList().length + 1}`);
    if (CODE_LANGUAGES.some(([k, l]) => l.toLowerCase() === name.toLowerCase() || k === name.toLowerCase())) name = `${name} (custom)`;
    const words = [];
    box.querySelectorAll('.ccd-word').forEach((r) => {
      const sw = r.querySelector('.ccd-swatch');
      const color = sw.dataset.dark;
      const colorLight = sw.dataset.light;
      r.querySelector('textarea').value.split(',').map(w => w.trim()).filter(Boolean)
        .forEach((word) => { if (!words.some(w => w.word === word)) words.push({ word, color, colorLight }); });
    });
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
      box.querySelector('.ccd-add').addEventListener('click', () => { // a new row on top, in a colour not used yet
        const holder = box.querySelector('.ccd-words');
        const used = [...holder.querySelectorAll('.ccd-swatch')].map(c => c.dataset.dark.toLowerCase());
        holder.insertAdjacentHTML('afterbegin', ccdWordRow('', ccdFreeColour(used)));
        holder.scrollTop = 0;
        holder.querySelector('.ccd-word:first-child textarea').focus();
      });
      box.querySelector('.ccd-words').addEventListener('click', (e) => { // the colour: half-palette picker
        const sw = e.target.closest('.ccd-swatch');
        if (!sw) return;
        const light = getTheme() === 'light';
        openHalfColourPicker({
          anchor: sw, color: light ? sw.dataset.light : sw.dataset.dark,
          onPick: (hex) => {
            sw.dataset[light ? 'light' : 'dark'] = hex;
            sw.dataset[light ? 'dark' : 'light'] = mirrorColour(hex);
            sw.style.background = hex;
          },
        });
      });
      box.querySelector('.ccd-words').addEventListener('input', (e) => { if (e.target.tagName === 'TEXTAREA') ccdGrow(e.target); });
      box.querySelector('.ccd-words').addEventListener('keydown', (e) => { if (e.target.tagName === 'TEXTAREA' && e.key === 'Enter') e.preventDefault(); }); // words, not lines
      box.querySelector('.ccd-words').addEventListener('click', (e) => {
        if (e.target.closest('[data-ccd-del]')) e.target.closest('.ccd-word').remove();
      });
      box.querySelector('[data-ccd="name"]').focus();
    },
  });
}
