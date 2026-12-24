// library_window.js — the Library window (owner, 2026-12-24; from the old app's OpenLibraryModal, redesigned).
// Opened by the Library button (note cards bar) and the floating toolbar's book button.
//   · Top bar: Group ▾ (All groups / each of your groups / Uncategorized) · a long search bar (key, title, author,
//     year, journal) · + Add.
//   · Papers as cards (like the note cards), in sections by group (your own group names — none are made
//     up for you); a section folds with a click on its title; ✎ on a section renames the group.
//   · + Add: a Group box (your groups are offered as you type; any new name makes a new group) and the
//     BibTeX box (empty — paste one or many entries) → Read → a preview (same key as one you have is
//     marked: skip or replace) → Add.
//   · Each card: key, title, authors, year · journal · volume · pages, DOI / link, a red PDF button when its PDF is
//     linked; ⋯ → Copy cite ($\cite{key}$), Edit BibTeX, Move to group, Open PDF / Link (Change) PDF… / Unlink, Delete.
//   · ⋯ in the top bar → Find PDFs (looks through your document folder and links the papers' PDFs; library step 4).
//   · How citations look ([1] / (Einstein, 1935)) and their numbers belong to each note, not to the library.
//   · Opens only with Library.json linked (need_library.js asks to connect it first); the one-file HTML keeps
//     its library inside itself, so it opens there as it is.
// openLibraryWindow()

import { openDialog } from '../src/Common/dialog.js';
import { showToast } from '../src/Common/toast.js';
import { openPopupMenu } from '../src/Common/popup_menu.js';
import { withLibraryFile } from './need_library.js';
import { BibEntryDoi, BibEntryLink, parseBibtex, libraryEntryFromParsed } from './bibtex_parser.js';
import { openPaperPdf, paperHasPdf, paperPdfWhere, linkPaperPdf, linkDrivePaperPdf, unlinkPaperPdf, findPdfsForLibrary } from './pdf_open.js';
import { pdfCacheUsage, pdfCacheClear } from './pdf_cache.js';
import {
  getLibraryEntries, saveLibraryEntry, deleteLibraryEntry, readBibtexForLibrary, addParsedToLibrary,
  onLibraryChange, getPaperGroups, setPaperGroup, renamePaperGroup,
} from './library_store.js';

const LIB_ALL = '\u0000all';
const LIB_NONE = '\u0000none';
const libFolded = new Set(); // sections folded (this visit)
let libGroupShown = LIB_ALL;

const LIB_CSS = `
  .tx-dialog:has(.lib-box) { max-width: 1120px; width: min(1120px, calc(100vw - 20px)); }
  .lib-box { display: flex; flex-direction: column; gap: 10px; min-height: 0; }
  .lib-top { display: flex; gap: 8px; align-items: center; }
  .lib-groupbtn { display: inline-flex; align-items: center; gap: 6px; height: 34px; max-width: 34%; padding: 0 12px; border-radius: 9px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 700 12px var(--font-ui); letter-spacing: 0.04em; text-transform: uppercase; cursor: pointer; flex-shrink: 0; }
  .lib-groupbtn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lib-groupbtn:hover { border-color: var(--accent); }
  .lib-search { flex: 1 1 auto; min-width: 0; height: 34px; box-sizing: border-box; border-radius: 9px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 13px var(--font-ui); padding: 0 12px; outline: none; }
  .lib-search:focus, .lib-in:focus, .lib-paste textarea:focus { border-color: var(--accent); }
  .lib-btn { height: 34px; padding: 0 13px; border-radius: 9px; border: 1px solid var(--border); background: var(--surface); color: var(--text);
    font: 600 12px var(--font-ui); cursor: pointer; white-space: nowrap; flex-shrink: 0; }
  .lib-btn:hover { border-color: var(--accent); color: var(--accent); }
  .lib-btn.is-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .lib-btn.is-primary:hover { filter: brightness(1.08); color: #fff; }
  .lib-btn.is-small { height: 28px; padding: 0 10px; font-size: 11.5px; border-radius: 8px; }
  .lib-paste { display: none; flex-direction: column; gap: 8px; padding: 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--card); }
  .lib-paste.is-on { display: flex; }
  .lib-paste-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font: 700 13px var(--font-ui); color: var(--text); }
  .lib-paste-head span { flex: 1; }
  .lib-field { display: flex; align-items: center; gap: 8px; font: 600 12px var(--font-ui); color: var(--text-secondary); }
  .lib-in { flex: 1; min-width: 0; height: 32px; box-sizing: border-box; border-radius: 8px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 13px var(--font-ui); padding: 0 10px; outline: none; }
  .lib-paste textarea { width: 100%; box-sizing: border-box; min-height: 150px; resize: vertical; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 12.5px/1.5 var(--font-code); outline: none; }
  .lib-preview { display: flex; flex-direction: column; gap: 6px; }
  .lib-preview:empty { display: none; }
  .lib-pv { font: 12px/1.45 var(--font-ui); color: var(--text-secondary); padding: 6px 8px; border-radius: 7px; background: var(--surface); }
  .lib-pv code { color: var(--accent); font: 600 12px var(--font-code); }
  .lib-pv .is-same { color: #d97706; font-weight: 700; }
  .lib-pv-foot { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font: 12px var(--font-ui); color: var(--text-secondary); }
  .lib-list { max-height: min(64vh, 720px); overflow-y: auto; padding: 2px 2px 4px; scrollbar-width: thin; }
  .lib-sec { margin-bottom: 18px; }
  .lib-sec-title { position: relative; display: flex; align-items: center; gap: 8px; padding: 7px 10px 7px 16px; margin-bottom: 10px; border-radius: 6px; cursor: pointer;
    user-select: none; font: 700 12px var(--font-ui); text-transform: uppercase; letter-spacing: 1.3px; color: var(--text-secondary); }
  .lib-sec-title:hover { background: var(--card); color: var(--text); }
  .lib-sec-title::before { content: ''; position: absolute; left: 4px; top: 50%; transform: translateY(-50%); width: 3px; height: 14px; border-radius: 2px;
    background: linear-gradient(180deg, #00ff87, #059669); }
  [data-theme="light"] .lib-sec-title::before { background: linear-gradient(180deg, #10b981, #047857); }
  .lib-sec-title .lib-pill { font: 700 10px var(--font-ui); text-transform: none; letter-spacing: 0; color: var(--text-dim); background: var(--surface);
    border: 1px solid var(--border); padding: 1px 7px; border-radius: 8px; }
  .lib-sec-title .lib-rename { border: 0; background: none; color: var(--text-dim); cursor: pointer; font-size: 13px; padding: 0 4px; opacity: 0; }
  .lib-sec-title:hover .lib-rename { opacity: 1; }
  .lib-sec-title .lib-chev { margin-left: auto; transition: transform 0.2s; color: var(--text-dim); }
  .lib-sec.is-folded .lib-chev { transform: rotate(-90deg); }
  .lib-sec.is-folded .lib-grid { display: none; }
  .lib-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr)); gap: 12px; }
  .lib-card { position: relative; display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--border);
    background: var(--card); min-width: 0; transition: border-color 0.15s, box-shadow 0.15s; }
  .lib-card:hover { border-color: color-mix(in srgb, var(--accent) 55%, var(--border)); box-shadow: 0 4px 14px rgba(0,0,0,0.12); }
  .lib-card-top { display: flex; align-items: center; gap: 6px; }
  .lib-card-top code { font: 700 11.5px var(--font-code); color: var(--accent); background: var(--accent-soft); padding: 1px 7px; border-radius: 6px;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
  .lib-card-top .lib-type { font: 600 10.5px var(--font-ui); color: var(--text-dim); text-transform: uppercase; letter-spacing: 0.05em; }
  .lib-pdf { margin-left: auto; height: 22px; padding: 0 8px; border-radius: 6px; border: 1px solid color-mix(in srgb, #ef4444 45%, var(--border));
    background: color-mix(in srgb, #ef4444 10%, transparent); color: #ef4444; font: 700 10.5px var(--font-ui); cursor: pointer; letter-spacing: 0.04em; }
  .lib-pdf:hover { background: color-mix(in srgb, #ef4444 20%, transparent); }
  .lib-pdf + .lib-more { margin-left: 2px; }
  .lib-more { margin-left: auto; width: 26px; height: 26px; border-radius: 7px; border: 1px solid transparent; background: none; color: var(--text-dim); cursor: pointer;
    font: 700 15px/1 var(--font-ui); flex-shrink: 0; }
  .lib-more:hover { border-color: var(--border); color: var(--text); background: var(--surface); }
  .lib-title { font: 600 14px/1.4 var(--font-note); color: var(--text); word-break: break-word; }
  .lib-meta { font: 12px/1.45 var(--font-ui); color: var(--text-secondary); word-break: break-word; }
  .lib-links { display: flex; gap: 10px; flex-wrap: wrap; font: 12px var(--font-ui); margin-top: auto; }
  .lib-links a { color: var(--accent); text-decoration: none; }
  .lib-links a:hover { text-decoration: underline; }
  .lib-none { padding: 26px; text-align: center; font: italic 13px var(--font-ui); color: var(--text-dim); border: 1px dashed var(--border); border-radius: 12px; }
  @media (max-width: 560px) { .lib-top { flex-wrap: wrap; } .lib-search { order: 9; flex-basis: 100%; } .lib-groupbtn { max-width: none; flex: 1 1 auto; padding: 0 9px; } .lib-btn.lib-addbtn { padding: 0 10px; } }
`;

function libEscape(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// BibTeX's {…} grouping, accents and commands, for showing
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

// A small box asking for a group name (your groups offered as you type; nothing made up)
function libAskGroup({ title, label, value = '', okLabel, onOk }) {
  let inp = null;
  openDialog({
    title,
    body: `<label class="lib-field" style="flex-direction:column;align-items:stretch">${libEscape(label)}
      <input type="text" class="lib-in lib-ask" list="lib-ask-groups" spellcheck="false" autocomplete="off" value="${libEscape(value)}">
      <datalist id="lib-ask-groups">${getPaperGroups().map(g => `<option value="${libEscape(g)}"></option>`).join('')}</datalist></label>`,
    buttons: [{ label: 'Cancel' }, { label: okLabel, primary: true, onClick: () => onOk(inp ? inp.value.trim() : '') }],
    onOpen: (box) => {
      inp = box.querySelector('.lib-ask');
      inp.focus();
      inp.select();
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const ok = box.querySelector('.tx-btn.is-primary'); if (ok) ok.click(); } });
    },
  });
}

export function openLibraryWindow() {
  withLibraryFile(() => libOpen());
}

function libOpen() {
  libStyle();
  let stop = null;
  openDialog({
    title: 'Library',
    body: `<div class="lib-box">
      <div class="lib-top">
        <button type="button" class="lib-groupbtn" data-lib="groups" title="Show one group"><span></span>▾</button>
        <input type="search" class="lib-search" placeholder="Search papers…" title="Search by key, title, author, year, journal or group" spellcheck="false" aria-label="Search the library">
        <button type="button" class="lib-btn is-primary lib-addbtn" data-lib="add">+ Add</button>
        <button type="button" class="lib-btn lib-tools" data-lib="tools" title="More: find PDFs" aria-label="More">⋯</button>
      </div>
      <div class="lib-paste">
        <div class="lib-paste-head"><span class="lib-paste-title"></span>
          <button type="button" class="lib-btn is-small is-primary" data-lib="read">Read</button><button type="button" class="lib-btn is-small" data-lib="cancel">Cancel</button></div>
        <label class="lib-field lib-groupfield">Group <input type="text" class="lib-in lib-group" list="lib-groups-list" spellcheck="false" autocomplete="off"><datalist id="lib-groups-list"></datalist></label>
        <textarea class="lib-raw" spellcheck="false" aria-label="BibTeX"></textarea>
        <div class="lib-preview"></div>
      </div>
      <div class="lib-list"></div>
    </div>`,
    buttons: [{ label: 'Close', primary: true, onClick: () => { if (stop) stop(); } }],
    onDismiss: () => { if (stop) stop(); },
    onOpen: (box, closeBox) => {
      const search = box.querySelector('.lib-search');
      const paste = box.querySelector('.lib-paste');
      const raw = box.querySelector('.lib-raw');
      const groupIn = box.querySelector('.lib-group');
      const preview = box.querySelector('.lib-preview');
      let editing = null; // the paper whose BibTeX is being edited
      let read = [];      // papers read from the paste

      const openPdf = (entry) => { if (stop) stop(); closeBox(); openPaperPdf(entry); }; // the reader shows beside the note, not under this window
      const card = (e) => {
        const doi = BibEntryDoi(e);
        const link = BibEntryLink(e);
        const meta = [e.year, libShow(e.journal), e.volume ? `vol. ${e.volume}` : '', e.pages ? `pp. ${String(e.pages).replace(/-+/g, '–')}` : ''].filter(Boolean).join(' · ');
        const who = libAuthors(e.author || e.editor);
        return `<div class="lib-card" data-id="${libEscape(e.id || e.key)}">
          <div class="lib-card-top"><code title="${libEscape(e.key)}">${libEscape(e.key)}</code><span class="lib-type">${libEscape(e.type || '')}</span>${paperHasPdf(e) ? `<button type="button" class="lib-pdf" data-lib="pdf" title="Open the PDF (${libEscape(paperPdfWhere(e))}): ${libEscape(e.pdf.name || (e.pdf.drive && e.pdf.drive.name) || '')}">PDF</button>` : ''}
            <button type="button" class="lib-more" data-lib="more" title="More" aria-label="More for ${libEscape(e.key)}">⋯</button></div>
          ${e.title ? `<div class="lib-title">${libEscape(libShow(e.title))}</div>` : ''}
          ${who ? `<div class="lib-meta">${libEscape(who)}</div>` : ''}
          ${meta ? `<div class="lib-meta">${libEscape(meta)}</div>` : ''}
          ${doi || link ? `<div class="lib-links">${doi ? `<a href="https://doi.org/${libEscape(encodeURI(doi))}" target="_blank" rel="noopener">DOI</a>` : ''}${link ? `<a href="${libEscape(link)}" target="_blank" rel="noopener">Link</a>` : ''}</div>` : ''}
        </div>`;
      };
      const drawList = () => {
        const all = getLibraryEntries();
        const groups = getPaperGroups(all);
        if (libGroupShown !== LIB_ALL && libGroupShown !== LIB_NONE && !groups.includes(libGroupShown)) libGroupShown = LIB_ALL;
        box.querySelector('.lib-groupbtn span').textContent = libGroupShown === LIB_ALL ? 'All groups' : libGroupShown === LIB_NONE ? 'Uncategorized' : libGroupShown;
        box.querySelector('#lib-groups-list').innerHTML = groups.map(g => `<option value="${libEscape(g)}"></option>`).join('');
        const q = search.value.trim().toLowerCase();
        const hits = q ? all.filter(e => [e.key, e.title, e.author, e.editor, e.year, e.journal, e.group].some(v => String(v || '').toLowerCase().includes(q))) : all;
        const sections = [...groups.map(g => [g, g]), [LIB_NONE, '']]
          .filter(([id]) => libGroupShown === LIB_ALL || libGroupShown === id)
          .map(([id, g]) => [id, hits.filter(e => String(e.group || '').trim() === g)])
          .filter(([id, list]) => list.length || (libGroupShown === id && !q));
        const listEl = box.querySelector('.lib-list');
        if (!all.length) { listEl.innerHTML = '<div class="lib-none">Your library is empty — press “+ Add” and paste BibTeX entries.</div>'; return; }
        if (!sections.length || !sections.some(([, l]) => l.length)) { listEl.innerHTML = `<div class="lib-none">${q ? 'No paper matches your search.' : 'No papers in this group.'}</div>`; return; }
        listEl.innerHTML = sections.map(([id, list]) => `<div class="lib-sec${libFolded.has(id) ? ' is-folded' : ''}" data-sec="${libEscape(id)}">
          <div class="lib-sec-title" data-lib="fold"><span>${libEscape(id === LIB_NONE ? 'Uncategorized' : id)}</span><span class="lib-pill">${list.length}</span>
            ${id === LIB_NONE ? '' : '<button type="button" class="lib-rename" data-lib="rename" title="Rename this group">✎</button>'}<span class="lib-chev">▾</span></div>
          <div class="lib-grid">${list.map(card).join('')}</div></div>`).join('');
      };
      const closePaste = () => { paste.classList.remove('is-on'); raw.value = ''; preview.innerHTML = ''; read = []; editing = null; };
      const openPaste = (entry = null) => {
        editing = entry;
        paste.classList.add('is-on');
        box.querySelector('.lib-paste-title').textContent = entry ? `Edit the BibTeX of “${entry.key}”` : 'Add papers: paste their BibTeX (one or more entries)';
        box.querySelector('[data-lib="read"]').textContent = entry ? 'Save' : 'Read';
        box.querySelector('.lib-groupfield').style.display = entry ? 'none' : '';
        groupIn.value = !entry && libGroupShown !== LIB_ALL && libGroupShown !== LIB_NONE ? libGroupShown : '';
        raw.value = entry ? (entry.raw || '') : '';
        preview.innerHTML = '';
        raw.focus();
      };
      const drawPreview = () => {
        if (!read.length) { preview.innerHTML = '<div class="lib-pv">No BibTeX entry found — an entry looks like @article{key, title = {…}, …}.</div>'; return; }
        const same = read.filter(r => r.same).length;
        const g = groupIn.value.trim();
        preview.innerHTML = read.map(({ entry, same: s }) => `<div class="lib-pv"><code>${libEscape(entry.key)}</code> ${s ? '<span class="is-same">· same key as one you have</span> ' : ''}— ${libEscape(libShow(entry.title) || '(no title)')}${entry.year ? ` (${libEscape(entry.year)})` : ''}</div>`).join('')
          + `<div class="lib-pv-foot">${same ? `<label><input type="checkbox" class="lib-replace"> Replace the ${same} with the same key</label>` : ''}
            <button type="button" class="lib-btn is-small is-primary" data-lib="confirm">Add ${read.length} ${g ? `to “${libEscape(g)}”` : 'to the library'}</button></div>`;
      };
      const cardMenu = (btn, entry) => {
        const r = btn.getBoundingClientRect();
        openPopupMenu({
          title: entry.key, x: r.right - 200, y: r.bottom + 4,
          items: [
            { key: 'cite', glyph: '⧉', label: 'Copy cite', hint: '$\\cite{…}$' },
            { key: 'edit', glyph: '✎', label: 'Edit BibTeX' },
            { key: 'move', glyph: '▤', label: 'Move to group…', hint: entry.group ? entry.group : 'Uncategorized' },
            'sep',
            ...(paperHasPdf(entry) ? [{ key: 'pdf', glyph: '▤', label: 'Open PDF', hint: paperPdfWhere(entry) }] : []),
            { key: 'link', glyph: '⇲', label: entry.pdf && entry.pdf.local ? 'Change PDF on this computer…' : 'Link PDF on this computer…', hint: 'document folder' },
            { key: 'linkdrive', glyph: '⇲', label: entry.pdf && entry.pdf.drive ? 'Change PDF from Google Drive…' : 'Link PDF from Google Drive…' },
            ...(paperHasPdf(entry) ? [{ key: 'unlink', glyph: '⊘', label: 'Unlink PDF' }] : []),
            'sep',
            { key: 'delete', glyph: '✕', label: 'Delete' },
          ],
          onPick: async (key) => {
            if (key === 'cite') {
              try { await navigator.clipboard.writeText(`$\\cite{${entry.key}}$`); showToast('Copied — paste it into a note'); } catch (_) { showToast('Could not copy', 'error'); }
            } else if (key === 'edit') openPaste(entry);
            else if (key === 'move') {
              libAskGroup({ title: `Move “${entry.key}”`, label: 'Group (empty = Uncategorized)', value: entry.group || '', okLabel: 'Move',
                onOk: (g) => { setPaperGroup(entry.id || entry.key, g); showToast(`Moved to “${g || 'Uncategorized'}”`); } });
            } else if (key === 'pdf') openPdf(entry);
            else if (key === 'link') { try { await linkPaperPdf(entry); } catch (err) { showToast(String(err.message || err), 'error'); } }
            else if (key === 'linkdrive') linkDrivePaperPdf(entry);
            else if (key === 'unlink') unlinkPaperPdf(entry);
            else if (key === 'delete') {
              if (confirm(`Delete “${entry.key}” from the library?`)) { deleteLibraryEntry(entry.id || entry.key); showToast(`“${entry.key}” deleted`); }
            }
          },
        });
      };

      box.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-lib]');
        if (!b) return;
        const act = b.dataset.lib;
        const cardEl = b.closest('.lib-card');
        const entry = cardEl ? getLibraryEntries().find(x => (x.id || x.key) === cardEl.dataset.id) : null;
        if (act === 'add') openPaste(null);
        else if (act === 'cancel') closePaste();
        else if (act === 'groups') {
          const r = b.getBoundingClientRect();
          const groups = getPaperGroups();
          openPopupMenu({
            title: 'Show', x: r.left, y: r.bottom + 4,
            items: [{ key: LIB_ALL, glyph: '▦', label: 'All groups', hint: libGroupShown === LIB_ALL ? 'now' : '' },
              ...groups.map(g => ({ key: g, glyph: '▤', label: g, hint: libGroupShown === g ? 'now' : '' })),
              { key: LIB_NONE, glyph: '○', label: 'Uncategorized', hint: libGroupShown === LIB_NONE ? 'now' : '' }],
            onPick: (key) => { libGroupShown = key; drawList(); },
          });
        } else if (act === 'fold') {
          if (e.target.closest('[data-lib="rename"]')) return;
          const id = b.closest('.lib-sec').dataset.sec;
          if (libFolded.has(id)) libFolded.delete(id); else libFolded.add(id);
          b.closest('.lib-sec').classList.toggle('is-folded', libFolded.has(id));
        } else if (act === 'rename') {
          e.stopPropagation();
          const old = b.closest('.lib-sec').dataset.sec;
          libAskGroup({ title: 'Rename the group', label: 'New name (empty = its papers become Uncategorized)', value: old, okLabel: 'Rename',
            onOk: (g) => { if (libGroupShown === old) libGroupShown = g || LIB_ALL; renamePaperGroup(old, g); } });
        } else if (act === 'more' && entry) cardMenu(b, entry);
        else if (act === 'pdf' && entry) openPdf(entry);
        else if (act === 'tools') {
          const r = b.getBoundingClientRect();
          const usage = await pdfCacheUsage();
          openPopupMenu({
            x: r.right - 260, y: r.bottom + 4,
            items: [{ key: 'find', glyph: '⌕', label: 'Find PDFs', hint: 'in your document folder' },
              { key: 'clear', glyph: '⊘', label: 'Clear stored PDFs', hint: usage.count ? `${usage.count} · ${(usage.bytes / 1048576).toFixed(1)} MB` : 'none' }],
            onPick: async (key) => {
              if (key === 'clear') {
                if (usage.count && confirm('Remove the Google Drive PDFs kept in this browser? (They download again when opened; Drive is not touched.)')) { await pdfCacheClear(); showToast('Stored PDFs removed'); }
                return;
              }
              showToast('Looking for PDFs…', 'ok', 1500);
              const res = await findPdfsForLibrary();
              if (res) showToast(`${res.files} PDF${res.files === 1 ? '' : 's'} seen — ${res.found} newly linked${res.without ? `, ${res.without} paper${res.without === 1 ? '' : 's'} still without one` : ''}${res.driveNote ? `. ${res.driveNote}` : ''}`, 'ok', res.driveNote ? 9000 : 5000);
            },
          });
        }
        else if (act === 'read') {
          if (editing) { // save the edited BibTeX of one paper (its group stays)
            const p = parseBibtex(raw.value)[0];
            if (!p) { showToast('No BibTeX entry found in the text', 'error'); return; }
            const res = saveLibraryEntry({ ...libraryEntryFromParsed(p, raw.value), id: editing.id, group: editing.group || '', createdAt: editing.createdAt });
            if (!res.ok) { showToast(res.error, 'error', 4000); return; }
            showToast(`“${res.entry.key}” saved`);
            closePaste();
          } else { read = readBibtexForLibrary(raw.value); drawPreview(); }
        } else if (act === 'confirm') {
          const rep = box.querySelector('.lib-replace');
          const g = groupIn.value.trim();
          const r = addParsedToLibrary(read, { replace: Boolean(rep && rep.checked), group: g });
          showToast([r.added ? `${r.added} added` : '', r.replaced ? `${r.replaced} replaced` : '', r.skipped ? `${r.skipped} skipped (same key)` : ''].filter(Boolean).join(', ') || 'Nothing added');
          closePaste();
        }
      });
      search.addEventListener('input', drawList);
      groupIn.addEventListener('input', () => { if (read.length) drawPreview(); });
      raw.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); box.querySelector('[data-lib="read"]').click(); } });
      const stopLib = onLibraryChange(() => drawList());
      stop = () => stopLib();
      drawList();
      search.focus();
    },
  });
}
