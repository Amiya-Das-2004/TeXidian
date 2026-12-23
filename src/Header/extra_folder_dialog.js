// extra_folder_dialog.js — "Connect document folder" / "Connect access folder" (Connect menu; owner, 2026-12-23).
// One box per folder with two places, each can be connected or not:
//   On this computer — Connect / Change · Allow (after a browser restart) · Disconnect
//   In Google Drive  — Choose (Google's folder window) / Change · Add existing files (pick many files in
//                      Google's window, so TeXidian can see them) · Disconnect
//   Full folder search (Google Drive) — the extra permission: on → TeXidian sees every file already in the
//                      chosen Drive folders; refused → stays off (Gdrive/drive_full_search.js)
// The box stays open while you change things; Done closes it.

import { openDialog } from '../Common/dialog.js';
import { showToast } from '../Common/toast.js';
import { getExtraFolders, connectExtraLocal, allowExtraLocal, disconnectExtraLocal, setExtraDrive, onExtraFoldersChange, EXTRA_LABELS } from '../Notes_Data/extra_folders.js';
import { isFolderSupported } from '../Notes_Data/folder_storage.js';
import { driveCapableOrigin, driveClientId, driveHasPickerKeys } from '../../Gdrive/drive_config.js';
import { PickFromDrive } from '../../Gdrive/drive_picker.js';
import { openDriveSetup } from '../../Gdrive/drive_setup_help.js';
import { driveFullSearchOn, turnOnFullSearch, turnOffFullSearch } from '../../Gdrive/drive_full_search.js';

const EXTRA_CSS = `
  .xf { display: flex; flex-direction: column; gap: 10px; font-size: 13px; }
  .xf-what { color: var(--text-secondary); font-size: 12.5px; margin: -4px 0 2px; }
  .xf-row { border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; background: var(--surface); }
  .xf-head { display: flex; align-items: center; gap: 8px; font-weight: 700; }
  .xf-dot { width: 9px; height: 9px; border-radius: 50%; background: #ef4444; flex-shrink: 0; }
  .xf-dot.is-on { background: #22c55e; } .xf-dot.is-wait { background: #f59e0b; }
  .xf-name { margin: 4px 0 8px 17px; color: var(--text-secondary); font-size: 12.5px; word-break: break-all; }
  .xf-btns { display: flex; flex-wrap: wrap; gap: 6px; margin-left: 17px; }
  .xf-btns button { height: 28px; padding: 0 11px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--text);
    font: 600 12px var(--font-ui); cursor: pointer; }
  .xf-btns button:hover { border-color: var(--accent); color: var(--accent); }
  .xf-btns button.is-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .xf-off { margin-left: 17px; font-size: 12px; color: var(--text-dim); }
`;

const EXTRA_WHAT = {
  documents: 'Where your paper PDFs and documents are kept. The library looks here first.',
  access: 'Images and other files for Claude. Claude looks here first.',
};

function xfEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function openExtraFolderDialog(role) {
  if (!document.getElementById('xf-style')) {
    const st = document.createElement('style');
    st.id = 'xf-style';
    st.textContent = EXTRA_CSS;
    document.head.appendChild(st);
  }
  let box = null;
  let stop = () => {};

  const draw = () => {
    if (!box || !box.isConnected) { stop(); return; }
    const f = getExtraFolders()[role];
    const local = !isFolderSupported()
      ? '<div class="xf-off">This browser can\'t open computer folders (use Chrome or Edge on a computer).</div>'
      : `<div class="xf-name">${f.localName ? xfEscape(f.localName) + (f.localReady ? '' : ' — needs one click to allow') : 'Not connected'}</div>
         <div class="xf-btns">${f.localName && !f.localReady ? '<button type="button" class="is-primary" data-xf="allow">Allow</button>' : ''}
           <button type="button" data-xf="local">${f.localName ? 'Change' : 'Connect'}</button>
           ${f.localName ? '<button type="button" data-xf="local-off">Disconnect</button>' : ''}</div>`;
    let drive;
    if (!driveCapableOrigin()) drive = '<div class="xf-off">Open TeXidian from its web address to use Google Drive.</div>';
    else if (!driveClientId()) drive = '<div class="xf-name">Needs your Google keys</div><div class="xf-btns"><button type="button" data-xf="keys">Google keys</button></div>';
    else {
      const full = driveFullSearchOn();
      drive = `<div class="xf-name">${f.drive ? xfEscape(f.drive.name) : 'Not connected'}</div>
        <div class="xf-btns"><button type="button" data-xf="drive">${f.drive ? 'Change' : 'Choose'}</button>
          ${f.drive ? '<button type="button" data-xf="add">Add existing files</button><button type="button" data-xf="drive-off">Disconnect</button>' : ''}</div>
        <div class="xf-name" style="margin-top:10px">Full folder search: <b>${full ? 'on' : 'off'}</b>${full ? '' : ' — otherwise TeXidian sees only the files it made, or that you add with “Add existing files”'}</div>
        <div class="xf-btns"><button type="button" data-xf="${full ? 'full-off' : 'full'}">${full ? 'Turn off' : 'Turn on'}</button></div>`;
    }
    const localDot = f.localName ? (f.localReady ? 'is-on' : 'is-wait') : '';
    box.querySelector('.xf').innerHTML = `<div class="xf-what">${EXTRA_WHAT[role]}</div>
      <div class="xf-row"><div class="xf-head"><span class="xf-dot ${localDot}"></span>On this computer</div>${local}</div>
      <div class="xf-row"><div class="xf-head"><span class="xf-dot ${f.drive ? 'is-on' : ''}"></span>In Google Drive</div>${drive}</div>`;
  };

  const act = async (what) => {
    try {
      if (what === 'local') { if (await connectExtraLocal(role)) showToast(`${EXTRA_LABELS[role]}: connected`); }
      else if (what === 'allow') { if (!(await allowExtraLocal(role))) showToast('Access was not allowed', 'error'); }
      else if (what === 'local-off') await disconnectExtraLocal(role);
      else if (what === 'keys') openDriveSetup();
      else if (what === 'drive') {
        if (!driveHasPickerKeys()) { openDriveSetup(); showToast('Choosing a Drive folder needs the API key and project number', 'ok', 4000); return; }
        const picked = await PickFromDrive('folder', { title: `Choose the ${EXTRA_LABELS[role].toLowerCase()}` });
        if (picked) { await setExtraDrive(role, picked); showToast(`${EXTRA_LABELS[role]}: ${picked.name}`); }
      } else if (what === 'add') {
        const f = getExtraFolders()[role];
        const picked = await PickFromDrive('any', { multiple: true, parentId: f.drive && f.drive.id, title: 'Choose the files TeXidian may use' });
        if (picked.length) showToast(`${picked.length} file${picked.length > 1 ? 's' : ''} added — TeXidian can now use ${picked.length > 1 ? 'them' : 'it'}`);
      } else if (what === 'drive-off') await setExtraDrive(role, null);
      else if (what === 'full') { const r = await turnOnFullSearch(); showToast(r.message, r.ok ? 'ok' : 'info', 5000); }
      else if (what === 'full-off') turnOffFullSearch();
    } catch (e) {
      console.error(e);
      showToast(`${EXTRA_LABELS[role]}: ${e.message || e}`, 'error', 5000);
    }
    draw();
  };

  openDialog({
    title: EXTRA_LABELS[role],
    body: '<div class="xf"></div>',
    buttons: [{ label: 'Done', primary: true }],
    onOpen: (b) => {
      box = b;
      b.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-xf]');
        if (btn) act(btn.dataset.xf);
      });
      stop = onExtraFoldersChange(draw);
      draw();
    },
  });
}
