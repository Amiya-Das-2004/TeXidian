// pdf_choose.js — "Link PDF…": choose a paper's PDF from your document folder ONLY (owner, 2026-12-24): its PDFs on
// this computer and on Google Drive, sub-folders included — nothing outside it is listed or searched.
//   · Each file shows its sub-folder and where it is (Computer / Drive); the files that fit the paper best
//     (the naming scheme, title + first author, the key) come first; the search box filters by name / sub-folder.
//   · Click a file → linked (only its place goes into Library.json).
//   · Google Drive lets TeXidian see every file there only with "Full folder search" on (Connect → Document
//     folder). Without it, a line says so and offers Google's own window, opened in the document folder.
// openPdfChooser(entry)

import { openDialog } from '../src/Common/dialog.js';
import { showToast } from '../src/Common/toast.js';
import { localPdfFolder, allowLocalPdfFolder, listLocalPdfs } from './pdf_files.js';
import { driveDocFolder, listDrivePdfs, pickDrivePdf } from './pdf_drive.js';
import { driveFullSearchOn } from '../Gdrive/drive_full_search.js';
import { scorePaperFile } from './paper_name.js';
import { setPaperPdf } from './library_store.js';

const PDFC_CSS = `
  .tx-dialog:has(.pdfc) { max-width: 760px; width: min(760px, calc(100vw - 20px)); }
  .pdfc { display: flex; flex-direction: column; gap: 8px; }
  .pdfc-search { height: 34px; box-sizing: border-box; border-radius: 9px; border: 1px solid var(--border); background: var(--surface); color: var(--text);
    font: 13px var(--font-ui); padding: 0 12px; outline: none; }
  .pdfc-search:focus { border-color: var(--accent); }
  .pdfc-where { font: 12px var(--font-ui); color: var(--text-secondary); }
  .pdfc-list { max-height: min(56vh, 520px); overflow-y: auto; display: flex; flex-direction: column; gap: 4px; scrollbar-width: thin; }
  .pdfc-item { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 9px; border: 1px solid var(--border); background: var(--card);
    cursor: pointer; text-align: left; font-family: var(--font-ui); color: var(--text); }
  .pdfc-item:hover { border-color: var(--accent); }
  .pdfc-item.is-best { border-color: color-mix(in srgb, var(--accent) 60%, var(--border)); background: var(--accent-soft); }
  .pdfc-text { display: flex; flex-direction: column; min-width: 0; flex: 1; }
  .pdfc-name { font: 600 12.5px var(--font-ui); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pdfc-path { font: 11px var(--font-ui); color: var(--text-dim); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pdfc-src { flex-shrink: 0; font: 700 10px var(--font-ui); letter-spacing: 0.04em; padding: 2px 7px; border-radius: 6px; background: var(--surface);
    border: 1px solid var(--border); color: var(--text-secondary); }
  .pdfc-none { padding: 18px; text-align: center; font: italic 12.5px var(--font-ui); color: var(--text-dim); border: 1px dashed var(--border); border-radius: 10px; }
  .pdfc-note { font: 12px/1.45 var(--font-ui); color: var(--text-secondary); padding: 8px 10px; border-radius: 8px; background: color-mix(in srgb, #f59e0b 12%, transparent); }
  .pdfc-note button { margin-left: 6px; height: 26px; padding: 0 10px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 600 11.5px var(--font-ui); cursor: pointer; }
`;

function pdfcEscape(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export async function openPdfChooser(entry) {
  if (!document.getElementById('pdfc-style')) {
    const style = document.createElement('style');
    style.id = 'pdfc-style';
    style.textContent = PDFC_CSS;
    document.head.appendChild(style);
  }
  const local = localPdfFolder();
  const drive = driveDocFolder();
  if (!local.name && !drive) { showToast('Connect your document folder first: Connect menu → Document folder', 'error', 4500); return; }
  // (from the click: the browser may ask to allow the computer folder again)
  if (local.name && !local.ready) await allowLocalPdfFolder();
  let files = [];
  let close = null;
  openDialog({
    title: `PDF for “${entry.key}”`,
    body: `<div class="pdfc">
      <div class="pdfc-where">Only your document folder${[local.name ? ` on this computer (<b>${pdfcEscape(local.name)}</b>)` : '', drive ? ` on Google Drive (<b>${pdfcEscape(drive.name || 'Drive')}</b>)` : ''].filter(Boolean).join(' and')}, sub-folders included.</div>
      <input type="search" class="pdfc-search" placeholder="Search the folder…" spellcheck="false" aria-label="Search the document folder">
      <div class="pdfc-list"><div class="pdfc-none">Looking through the folder…</div></div>
      ${drive && !driveFullSearchOn() ? `<div class="pdfc-note">Google Drive shows TeXidian only the PDFs it already knows. Turn on “Full folder search” (Connect → Document folder) to list them all — or<button type="button" data-pdfc="google">Browse the folder in Google's window</button></div>` : ''}
    </div>`,
    buttons: [{ label: 'Cancel' }],
    onOpen: async (box, closeBox) => {
      close = closeBox;
      const search = box.querySelector('.pdfc-search');
      const listEl = box.querySelector('.pdfc-list');
      const draw = () => {
        const q = search.value.trim().toLowerCase();
        const shown = files.filter(f => !q || f.path.toLowerCase().includes(q))
          .map(f => [scorePaperFile(entry, f.name), f]).sort((a, b) => b[0] - a[0] || a[1].path.localeCompare(b[1].path));
        listEl.innerHTML = shown.length ? shown.slice(0, 300).map(([score, f], i) => {
          const folder = f.path.includes('/') ? f.path.slice(0, f.path.lastIndexOf('/')) : '';
          return `<button type="button" class="pdfc-item${score >= 2 && i === 0 ? ' is-best' : ''}" data-i="${files.indexOf(f)}">
            <span class="pdfc-text"><span class="pdfc-name">${pdfcEscape(f.name)}</span><span class="pdfc-path">${folder ? `in ${pdfcEscape(folder)}` : 'at the top of the folder'}${score >= 2 && i === 0 ? ' · fits this paper' : ''}</span></span>
            <span class="pdfc-src">${f.drive ? 'DRIVE' : 'COMPUTER'}</span></button>`;
        }).join('') : `<div class="pdfc-none">${files.length ? 'No PDF in the folder matches your search.' : 'No PDFs found in the document folder.'}</div>`;
      };
      box.addEventListener('click', async (e) => {
        const g = e.target.closest('[data-pdfc="google"]');
        if (g) {
          closeBox();
          try {
            const picked = await pickDrivePdf(entry);
            if (picked) { setPaperPdf(entry.id || entry.key, { ...(entry.pdf || {}), drive: picked, name: (entry.pdf && entry.pdf.name) || picked.name }); showToast(`PDF linked: ${picked.name}`); }
          } catch (err) { showToast(String((err && err.message) || err), 'error', 5000); }
          return;
        }
        const item = e.target.closest('[data-i]');
        if (!item) return;
        const f = files[Number(item.dataset.i)];
        if (!f) return;
        const pdf = { ...(entry.pdf || {}) };
        if (f.drive) pdf.drive = { id: f.id, name: f.name }; else pdf.local = f.path;
        pdf.name = f.name;
        setPaperPdf(entry.id || entry.key, pdf);
        showToast(`PDF linked: ${f.name}`);
        closeBox();
      });
      search.addEventListener('input', draw);
      search.focus();
      const parts = await Promise.all([
        localPdfFolder().ready ? listLocalPdfs() : Promise.resolve([]),
        drive ? listDrivePdfs().catch((err) => { showToast(`Google Drive: ${String((err && err.message) || err)}`, 'error', 5000); return []; }) : Promise.resolve([]),
      ]);
      files = [...parts[0].map(f => ({ ...f, drive: false })), ...parts[1].map(f => ({ ...f, drive: true }))];
      if (box.isConnected) draw();
    },
  });
  return close;
}
