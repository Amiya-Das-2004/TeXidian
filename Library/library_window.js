// library_window.js — the Library window (owner, 2026-12-24; the old app's OpenLibraryModal, drawn in the new
// app's look). Opened by the Library button (note cards bar) and the floating toolbar's book button.
//   · Search (key, title, author, year, journal) · Citation style ▾ (how \cite shows: [1] / (Einstein, 1935) …)
//   · + Add BibTeX: paste one or many entries → Read → a preview of each (new / same key as one you have) →
//     Add (papers with a key you already have are skipped, or replaced when ticked).
//   · Each paper: its key, title, authors · year · journal, how it will be cited, DOI / link; Copy cite
//     ($\cite{key}$), Edit (its BibTeX), Delete.
//   · Not linked to a Library file yet: a line says so, with a button to choose / create Library.json.
// openLibraryWindow()

import { openDialog } from '../src/Common/dialog.js';
import { showToast } from '../src/Common/toast.js';
import { getConnection, onConnectionChange } from '../src/Notes_Data/folder_storage.js';
import { connectChooseFile } from '../src/Header/connect_button.js';
import { BibEntryDoi, BibEntryLink, parseBibtex, libraryEntryFromParsed } from './bibtex_parser.js';
import {
  getLibraryEntries, getCitationStyle, setCitationStyle, saveLibraryEntry, deleteLibraryEntry, readBibtexForLibrary,
  addParsedToLibrary, libraryFileLinked, onLibraryChange, citeLabel, CITATION_STYLES,
} from './library_store.js';

const LIB_CSS = `
  .tx-dialog:has(.lib-box) { max-width: 860px; width: min(860px, calc(100vw - 24px)); }
  .lib-box { display: flex; flex-direction: column; gap: 10px; min-height: 0; }
  .lib-top { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .lib-top input, .lib-top select { height: 32px; box-sizing: border-box; border-radius: 8px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 13px var(--font-ui); padding: 0 10px; outline: none; }
  .lib-top input { flex: 1 1 200px; min-width: 0; }
  .lib-top select { flex: 0 1 auto; max-width: 100%; }
  .lib-top input:focus, .lib-top select:focus { border-color: var(--accent); }
  .lib-btn { height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); color: var(--text);
    font: 600 12px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .lib-btn:hover { border-color: var(--accent); color: var(--accent); }
  .lib-btn.is-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .lib-btn.is-primary:hover { filter: brightness(1.08); color: #fff; }
  .lib-btn.is-small { height: 26px; padding: 0 9px; font-size: 11px; border-radius: 7px; }
  .lib-btn.is-danger:hover { border-color: var(--danger, #dc2626); color: var(--danger, #dc2626); }
  .lib-file { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font: 12px var(--font-ui); color: var(--text-secondary); }
  .lib-file b { color: var(--text); }
  .lib-file.is-warn { padding: 8px 10px; border-radius: 8px; background: color-mix(in srgb, #f59e0b 14%, transparent); color: var(--text); }
  .lib-paste { display: none; flex-direction: column; gap: 8px; padding: 10px; border: 1px solid var(--border); border-radius: 10px; background: var(--card); }
  .lib-paste.is-on { display: flex; }
  .lib-paste textarea { width: 100%; box-sizing: border-box; min-height: 140px; resize: vertical; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 12.5px/1.5 var(--font-code); outline: none; }
  .lib-paste textarea:focus { border-color: var(--accent); }
  .lib-paste-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font: 700 12.5px var(--font-ui); color: var(--text); }
  .lib-paste-head span { flex: 1; }
  .lib-preview { display: flex; flex-direction: column; gap: 6px; }
  .lib-preview:empty { display: none; }
  .lib-pv { font: 12px/1.45 var(--font-ui); color: var(--text-secondary); padding: 6px 8px; border-radius: 7px; background: var(--surface); }
  .lib-pv code { color: var(--accent); font: 600 12px var(--font-code); }
  .lib-pv .is-same { color: #d97706; font-weight: 700; }
  .lib-pv-foot { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font: 12px var(--font-ui); color: var(--text-secondary); }
  .lib-count { font: 12px var(--font-ui); color: var(--text-dim); }
  .lib-list { display: flex; flex-direction: column; gap: 8px; max-height: min(52vh, 560px); overflow-y: auto; padding-right: 2px; scrollbar-width: thin; }
  .lib-item { border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; background: var(--card); display: flex; flex-direction: column; gap: 4px; }
  .lib-item-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .lib-item-top code { font: 700 12px var(--font-code); color: var(--accent); background: var(--accent-soft); padding: 1px 7px; border-radius: 6px; }
  .lib-item-top .lib-cites { font: 12px var(--font-ui); color: var(--text-dim); }
  .lib-item-top .lib-acts { margin-left: auto; display: flex; gap: 4px; flex-wrap: wrap; }
  .lib-title { font: 600 14px/1.4 var(--font-note); color: var(--text); }
  .lib-meta { font: 12px/1.45 var(--font-ui); color: var(--text-secondary); }
  .lib-links { display: flex; gap: 10px; flex-wrap: wrap; font: 12px var(--font-ui); }
  .lib-links a { color: var(--accent); text-decoration: none; }
  .lib-links a:hover { text-decoration: underline; }
  .lib-none { padding: 20px; text-align: center; font: italic 13px var(--font-ui); color: var(--text-dim); border: 1px dashed var(--border); border-radius: 10px; }
  @media (max-width: 560px) { .lib-item-top .lib-acts { margin-left: 0; width: 100%; } }
`;

const LIB_PLACEHOLDER = '@article{einstein1935,\n  author  = {Einstein, Albert and Podolsky, Boris and Rosen, Nathan},\n  title   = {Can Quantum-Mechanical Description of Physical Reality Be Considered Complete?},\n  journal = {Physical Review},\n  year    = {1935},\n  doi     = {10.1103/PhysRev.47.777}\n}';

function libEscape(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// BibTeX's {…} grouping and a few accents, for showing
function libShow(text) {
  return String(text || '').replace(/\\["'`^~=.]\{?([A-Za-z])\}?/g, '$1').replace(/\\&/g, '&').replace(/\\([A-Za-z]+)\s*/g, '$1').replace(/[{}]/g, '').replace(/~/g, ' ').trim();
}

// "Einstein, Albert and Rosen, Nathan" → "Albert Einstein and Nathan Rosen"
function libAuthors(text) {
  const names = libShow(text).split(/\s+and\s+/i).map(n => n.trim()).filter(Boolean)
    .map(n => (/^others$/i.test(n) ? 'others' : n.includes(',') ? `${n.split(',').slice(1).join(' ').trim()} ${n.split(',')[0].trim()}`.trim() : n));
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : (names[0] || '');
}

function libStyle() {
  if (document.getElementById('lib-style')) return;
  const style = document.createElement('style');
  style.id = 'lib-style';
  style.textContent = LIB_CSS;
  document.head.appendChild(style);
}

export function openLibraryWindow() {
  libStyle();
  let stop = null;
  openDialog({
    title: 'Library',
    body: `<div class="lib-box">
      <div class="lib-top">
        <input type="search" class="lib-search" placeholder="Search key, title, author, year…" spellcheck="false" aria-label="Search the library">
        <select class="lib-style" title="How \\cite{…} shows in your notes" aria-label="Citation style">${CITATION_STYLES.map(([k, l]) => `<option value="${k}">${libEscape(l)}</option>`).join('')}</select>
        <button type="button" class="lib-btn is-primary" data-lib="add">+ Add BibTeX</button>
      </div>
      <div class="lib-file"></div>
      <div class="lib-paste">
        <div class="lib-paste-head"><span class="lib-paste-title">Paste BibTeX (one or more entries)</span>
          <button type="button" class="lib-btn is-small is-primary" data-lib="read">Read</button><button type="button" class="lib-btn is-small" data-lib="cancel">Cancel</button></div>
        <textarea class="lib-raw" spellcheck="false" placeholder="${libEscape(LIB_PLACEHOLDER)}"></textarea>
        <div class="lib-preview"></div>
      </div>
      <div class="lib-count"></div>
      <div class="lib-list"></div>
    </div>`,
    buttons: [{ label: 'Close', primary: true, onClick: () => { if (stop) stop(); } }],
    onDismiss: () => { if (stop) stop(); },
    onOpen: (box) => {
      const search = box.querySelector('.lib-search');
      const styleSel = box.querySelector('.lib-style');
      const paste = box.querySelector('.lib-paste');
      const raw = box.querySelector('.lib-raw');
      const preview = box.querySelector('.lib-preview');
      let editing = null; // the paper whose BibTeX is being edited
      let read = [];      // papers read from the paste

      const drawFile = () => {
        const el = box.querySelector('.lib-file');
        const c = getConnection();
        if (libraryFileLinked()) {
          el.className = 'lib-file';
          el.innerHTML = `Saved in <b>${libEscape(c.links.library)}</b>${c.folderName ? ` (${libEscape(c.folderName)})` : ''}`;
        } else {
          el.className = 'lib-file is-warn';
          el.innerHTML = `Not saved to a file yet — ${c.folder ? 'choose or create <b>Library.json</b>' : 'connect your TeXidian folder'} to keep your library.
            <button type="button" class="lib-btn is-small" data-lib="connect">${c.folder ? 'Choose or create Library.json' : 'Connect a folder'}</button>`;
        }
      };
      const drawList = () => {
        styleSel.value = getCitationStyle();
        const all = getLibraryEntries();
        const q = search.value.trim().toLowerCase();
        const list = q ? all.filter(e => [e.key, e.title, e.author, e.year, e.journal].some(v => String(v || '').toLowerCase().includes(q))) : all;
        box.querySelector('.lib-count').textContent = all.length ? `${list.length === all.length ? '' : `${list.length} of `}${all.length} paper${all.length === 1 ? '' : 's'}` : '';
        const style = getCitationStyle();
        box.querySelector('.lib-list').innerHTML = list.length ? list.map((e) => {
          const doi = BibEntryDoi(e);
          const link = BibEntryLink(e);
          const meta = [libAuthors(e.author || e.editor), e.year, libShow(e.journal), e.volume ? `vol. ${e.volume}` : '', e.pages ? `pp. ${String(e.pages).replace(/-+/g, '–')}` : ''].filter(Boolean).join(' · ');
          return `<div class="lib-item" data-id="${libEscape(e.id || e.key)}">
            <div class="lib-item-top"><code>${libEscape(e.key)}</code><span class="lib-cites" title="${style === 'numeric' ? 'Numbers follow the order of citations in each note' : 'How it is cited now'}">cited as ${libEscape(citeLabel(e, style))}</span>
              <span class="lib-acts"><button type="button" class="lib-btn is-small" data-lib="cite" title="Copy $\\cite{${libEscape(e.key)}}$ to paste into a note">Copy cite</button>
              <button type="button" class="lib-btn is-small" data-lib="edit">Edit</button><button type="button" class="lib-btn is-small is-danger" data-lib="delete">Delete</button></span></div>
            ${e.title ? `<div class="lib-title">${libEscape(libShow(e.title))}</div>` : ''}
            ${meta ? `<div class="lib-meta">${libEscape(meta)}</div>` : ''}
            ${doi || link ? `<div class="lib-links">${doi ? `<a href="https://doi.org/${libEscape(encodeURI(doi))}" target="_blank" rel="noopener">DOI ${libEscape(doi)}</a>` : ''}${link ? `<a href="${libEscape(link)}" target="_blank" rel="noopener">Link</a>` : ''}</div>` : ''}
          </div>`;
        }).join('') : `<div class="lib-none">${all.length ? 'No paper matches your search.' : 'Your library is empty — use “+ Add BibTeX” and paste entries (from Google Scholar, Zotero, a journal page …).'}</div>`;
      };
      const closePaste = () => { paste.classList.remove('is-on'); raw.value = ''; preview.innerHTML = ''; read = []; editing = null; };
      const openPaste = (entry = null) => {
        editing = entry;
        paste.classList.add('is-on');
        box.querySelector('.lib-paste-title').textContent = entry ? `Edit the BibTeX of “${entry.key}”` : 'Paste BibTeX (one or more entries)';
        box.querySelector('[data-lib="read"]').textContent = entry ? 'Save' : 'Read';
        raw.value = entry ? (entry.raw || '') : '';
        preview.innerHTML = '';
        raw.focus();
      };
      const drawPreview = () => {
        if (!read.length) { preview.innerHTML = '<div class="lib-pv">No BibTeX entry found — an entry looks like @article{key, title = {…}, …}.</div>'; return; }
        const same = read.filter(r => r.same).length;
        preview.innerHTML = read.map(({ entry, same: s }) => `<div class="lib-pv"><code>${libEscape(entry.key)}</code> ${s ? '<span class="is-same">· same key as one you have</span> ' : ''}— ${libEscape(libShow(entry.title) || '(no title)')}${entry.year ? ` (${libEscape(entry.year)})` : ''}</div>`).join('')
          + `<div class="lib-pv-foot">${same ? `<label><input type="checkbox" class="lib-replace"> Replace the ${same} with the same key</label>` : ''}
            <button type="button" class="lib-btn is-small is-primary" data-lib="confirm">Add ${read.length} to the library</button></div>`;
      };

      box.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-lib]');
        if (!b) return;
        const act = b.dataset.lib;
        const item = b.closest('.lib-item');
        const entry = item ? getLibraryEntries().find(x => (x.id || x.key) === item.dataset.id) : null;
        if (act === 'add') openPaste(null);
        else if (act === 'cancel') closePaste();
        else if (act === 'connect') await connectChooseFile('library');
        else if (act === 'read') {
          if (editing) { // save the edited BibTeX of one paper
            const p = parseBibtex(raw.value)[0];
            if (!p) { showToast('No BibTeX entry found in the text', 'error'); return; }
            const res = saveLibraryEntry({ ...libraryEntryFromParsed(p, raw.value), id: editing.id, createdAt: editing.createdAt });
            if (!res.ok) { showToast(res.error, 'error', 4000); return; }
            showToast(`“${res.entry.key}” saved`);
            closePaste();
          } else { read = readBibtexForLibrary(raw.value); drawPreview(); }
        } else if (act === 'confirm') {
          const rep = box.querySelector('.lib-replace');
          const r = addParsedToLibrary(read, { replace: Boolean(rep && rep.checked) });
          showToast([r.added ? `${r.added} added` : '', r.replaced ? `${r.replaced} replaced` : '', r.skipped ? `${r.skipped} skipped (same key)` : ''].filter(Boolean).join(', ') || 'Nothing added');
          closePaste();
        } else if (act === 'cite' && entry) {
          try { await navigator.clipboard.writeText(`$\\cite{${entry.key}}$`); showToast('Copied — paste it into a note'); } catch (_) { showToast('Could not copy', 'error'); }
        } else if (act === 'edit' && entry) openPaste(entry);
        else if (act === 'delete' && entry) {
          if (confirm(`Delete “${entry.key}” from the library?`)) { deleteLibraryEntry(entry.id || entry.key); showToast(`“${entry.key}” deleted`); }
        }
      });
      search.addEventListener('input', drawList);
      styleSel.addEventListener('change', () => { setCitationStyle(styleSel.value); });
      raw.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); box.querySelector('[data-lib="read"]').click(); } });
      const stopLib = onLibraryChange(() => { drawFile(); drawList(); });
      stop = () => { stopLib(); if (typeof stopConn === 'function') stopConn(); };
      const stopConn = onConnectionChange(() => { if (box.isConnected) drawFile(); else if (stopConn) stopConn(); });
      drawFile();
      drawList();
      search.focus();
    },
  });
}
