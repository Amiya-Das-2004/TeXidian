// need_customization.js — "Customization file needed" (owner): things saved in Customization.json (own code
// highlighters, own table templates …) need that file connected. withCustomizationFile(what, then):
// connected → then() at once; otherwise a box explains and offers "Connect a folder" / "Choose or create
// Customization.json"; once the file is connected, then() runs. `what` names the things, e.g.
// "Your own table templates".

import { openDialog } from '../Common/dialog.js';
import { getConnection, onConnectionChange } from '../Notes_Data/folder_storage.js';
import { connectChooseFile } from '../Header/connect_button.js';
import { isStandalonePage } from '../Standalone/build_standalone.js';

function needEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function withCustomizationFile(what, then) {
  // the single-file TeXidian.html keeps it inside the HTML: no box (owner's rule, 2026-12-27 — the box is for the hosted page)
  if (getConnection().connected.customization || isStandalonePage()) { then(); return; }
  const c = getConnection();
  openDialog({
    title: 'Customization file needed',
    body: `<p style="margin:0 0 8px">${needEscape(what)} are saved in <b>Customization.json</b>, so every notes file can use them.</p>
      <p style="margin:0;color:var(--text-secondary);font-size:13px">${c.folder
        ? `Choose or create the Customization file in <b>${needEscape(c.folderName)}</b> first.`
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
