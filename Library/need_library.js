// need_library.js — the Library opens only with Library.json linked (owner, 2026-12-24), on the website or a
// local server. withLibraryFile(then): linked → then() at once; otherwise a box says to connect it first and
// offers "Connect a folder" / "Choose or create Library.json"; once it is linked, then() runs.
// The one-file HTML keeps its library inside itself: there the Library opens as it is.

import { openDialog } from '../src/Common/dialog.js';
import { getConnection, onConnectionChange } from '../src/Notes_Data/folder_storage.js';
import { connectChooseFile } from '../src/Header/connect_button.js';
import { isStandalonePage } from '../src/Standalone/build_standalone.js';

function needLibEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function withLibraryFile(then) {
  const c = getConnection();
  if (isStandalonePage() || c.connected.library) { then(); return; }
  openDialog({
    title: 'Library file needed',
    body: `<p style="margin:0 0 8px">Your papers are kept in <b>Library.json</b>. Connect it first to open the Library.</p>
      <p style="margin:0;color:var(--text-secondary);font-size:13px">${c.folder
        ? `Choose or create the Library file in <b>${needLibEscape(c.folderName)}</b>.`
        : 'Connect your TeXidian folder first; a Library.json in it is found by itself, or you can create one.'}</p>`,
    buttons: [
      { label: 'Not now' },
      {
        label: c.folder ? 'Choose or create Library.json' : 'Connect a folder', primary: true,
        onClick: async () => {
          let done = false;
          const stop = onConnectionChange(() => {
            if (done || !getConnection().connected.library) return;
            done = true;
            stop();
            setTimeout(then, 300); // let the store read the file first
          });
          await connectChooseFile('library');
          setTimeout(() => { if (!done) stop(); }, 120000);
        },
      },
    ],
  });
}
