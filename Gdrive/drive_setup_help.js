// drive_setup_help.js — Google keys for Google Drive (owner's design, 2026-12-23).
//   openDriveSetup(then): a small box — Client ID · API key · Project number — no description; a "?" in its
//     top-right corner opens the guide. Shown when this address has no keys (localhost, own hosting), and
//     from the ⚙ next to Google Drive in the Connect menu. Saved in THIS browser only (drive_config.js).
//   openDriveGuide(): the step-by-step Google Cloud setup with direct links, this page's address filled in.
// (A "client secret" is never asked for: a web page must not have one.)

import { openDialog, copyRow } from '../src/Common/dialog.js';
import { showToast } from '../src/Common/toast.js';
import { driveKeys, driveOwnKeys, setDriveOwnKeys } from './drive_config.js';

const SETUP_CSS = `
  .tx-dialog:has(.gdk) { position: relative; }
  .gdk-help { position: absolute; top: 14px; right: 14px; width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--border);
    background: var(--surface); color: var(--text-secondary); font: 700 14px var(--font-ui); cursor: pointer; }
  .gdk-help:hover { border-color: var(--accent); color: var(--accent); }
  .gdk label { display: block; margin: 10px 0 4px; font-size: 12px; font-weight: 600; color: var(--text-secondary); }
  .gdk input { width: 100%; box-sizing: border-box; height: 34px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 12.5px var(--font-code); outline: none; }
  .gdk input:focus { border-color: var(--accent); }
  .gdg { font-size: 13px; line-height: 1.55; max-height: 64vh; overflow-y: auto; padding-right: 4px; scrollbar-width: thin; }
  .gdg ol { margin: 6px 0 10px; padding-left: 20px; }
  .gdg li { margin: 0 0 10px; }
  .gdg a { color: var(--accent); font-weight: 600; }
  .gdg .gdg-note { font-size: 12px; color: var(--text-secondary); padding: 8px 10px; border-radius: 8px; background: var(--accent-soft); margin: 8px 0; }
  .gdg .gdg-warn { font-size: 12px; padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(245, 158, 11, 0.4); background: rgba(245, 158, 11, 0.1); margin: 6px 0; }
`;

const GOOGLE_LINKS = {
  project: 'https://console.cloud.google.com/projectcreate',
  driveApi: 'https://console.cloud.google.com/apis/library/drive.googleapis.com',
  pickerApi: 'https://console.cloud.google.com/apis/library/picker.googleapis.com',
  branding: 'https://console.cloud.google.com/auth/branding',
  scopes: 'https://console.cloud.google.com/auth/scopes',
  audience: 'https://console.cloud.google.com/auth/audience',
  clients: 'https://console.cloud.google.com/auth/clients',
  credentials: 'https://console.cloud.google.com/apis/credentials',
  settings: 'https://console.cloud.google.com/iam-admin/settings',
};

function setupStyle() {
  if (document.getElementById('gds-style')) return;
  const st = document.createElement('style');
  st.id = 'gds-style';
  st.textContent = SETUP_CSS;
  document.head.appendChild(st);
}

function setupEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

const link = (key, text) => `<a href="${GOOGLE_LINKS[key]}" target="_blank" rel="noopener">${text}</a>`;

// The step-by-step guide (the "?" of the key box)
export function openDriveGuide(back = null) {
  setupStyle();
  const origin = location.origin;
  openDialog({
    title: 'Create your Google keys',
    body: `<div class="gdg">
      <div class="gdg-note">One time, about 10 minutes. Everyone who signs in opens only their own Drive; TeXidian sees only the files it creates.</div>
      <ol>
        <li>${link('project', 'Create a project')} (e.g. “TeXidian”).</li>
        <li>Turn on the ${link('driveApi', 'Google Drive API')} and the ${link('pickerApi', 'Google Picker API')} (button <b>Enable</b>).</li>
        <li>${link('branding', 'Google Auth Platform → Branding')} → <b>Get started</b>: app name “TeXidian”, a support email,
          audience <b>External</b>, a contact email.
          <div class="gdg-warn">Google shows the support email to everyone who signs in.</div></li>
        <li>${link('scopes', 'Data access')} → <b>Add or remove scopes</b> → tick <code>…/auth/drive.file</code> only → <b>Update</b> → <b>Save</b>.</li>
        <li>${link('audience', 'Audience')} → <b>Publish app</b> (otherwise only the test users listed there can sign in).</li>
        <li>${link('clients', 'Clients')} → <b>Create client</b> → <b>Web application</b> → <b>Authorized JavaScript origins</b> → add:
          ${copyRow(origin)}No redirect address. <b>Create</b> → copy the <b>Client ID</b>.
          <div class="gdg-warn">Ignore the “Client secret”: TeXidian never needs it — don't paste it anywhere.</div></li>
        <li>${link('credentials', 'Credentials')} → <b>Create credentials → API key</b> → <b>Edit</b>: Application restrictions
          <b>Websites</b> → add ${copyRow(`${origin}/*`)} API restrictions → <b>Restrict key</b> → <b>Google Picker API</b> → <b>Save</b> → copy the key.</li>
        <li>${link('settings', 'Project settings')} → copy the <b>Project number</b>.</li>
        <li>Paste the three into TeXidian's key box.</li>
      </ol>
      <div class="gdg-warn">Never share your Google Cloud login.</div>
      <h3 style="margin:14px 0 6px;font-size:13.5px">Optional: full folder search</h3>
      <p style="margin:0 0 6px">So TeXidian can see files that were already in a chosen Drive folder (otherwise: “Add existing files”).</p>
      <ol>
        <li>${link('scopes', 'Data access')} → <b>Add or remove scopes</b> → also tick <code>…/auth/drive.readonly</code> → <b>Update</b> → <b>Save</b>.</li>
        <li>Google calls this permission “restricted”. Without Google's verification, at most 100 people can ever turn it on,
          and they see a “Google hasn't verified this app” screen (<b>Advanced → Go to TeXidian</b>). People who never press
          “Full folder search” see nothing of this.</li>
        <li>In TeXidian: Connect → Connect document / access folder → <b>Full folder search → Turn on</b>. If Google refuses,
          TeXidian simply stays without it.</li>
      </ol>
    </div>`,
    buttons: [{ label: back ? 'Back' : 'Close', primary: true, onClick: () => { if (back) back(); } }],
  });
}

// The key box. then: runs after Save when a Client ID is set (e.g. go on connecting)
export function openDriveSetup(then = null) {
  setupStyle();
  const own = driveOwnKeys();
  const site = driveKeys().from === 'site';
  let box = null;
  openDialog({
    title: 'Google keys',
    body: `<div class="gdk">
      <button type="button" class="gdk-help" title="How to create them" aria-label="How to create the keys">?</button>
      <label>Client ID<input type="text" data-k="clientId" spellcheck="false" autocomplete="off" placeholder="…apps.googleusercontent.com" value="${setupEscape(own.clientId)}"></label>
      <label>API key<input type="text" data-k="apiKey" spellcheck="false" autocomplete="off" placeholder="AIza…" value="${setupEscape(own.apiKey)}"></label>
      <label>Project number<input type="text" data-k="projectNumber" spellcheck="false" autocomplete="off" placeholder="123456789012" value="${setupEscape(own.projectNumber)}"></label>
    </div>`,
    buttons: [
      { label: own.clientId ? 'Forget' : 'Cancel', onClick: () => { if (own.clientId) { setDriveOwnKeys({}); showToast(site ? 'Removed — this site\'s keys are used' : 'Keys removed from this browser'); } } },
      {
        label: 'Save', primary: true,
        onClick: () => {
          const v = k => (box ? box.querySelector(`[data-k="${k}"]`).value : '');
          const err = setDriveOwnKeys({ clientId: v('clientId'), apiKey: v('apiKey'), projectNumber: v('projectNumber') });
          if (err) { showToast(err, 'error', 4500); openDriveSetup(then); return; }
          if (!v('clientId').trim()) return;
          showToast('Saved in this browser');
          if (typeof then === 'function') then();
        },
      },
    ],
    onOpen: (b, close) => {
      box = b;
      const values = () => ({ clientId: v2('clientId'), apiKey: v2('apiKey'), projectNumber: v2('projectNumber') });
      const v2 = k => b.querySelector(`[data-k="${k}"]`).value;
      b.querySelector('.gdk-help').addEventListener('click', () => {
        const typed = values(); // keep what was typed: the guide's "Back" reopens the box with it
        close();
        openDriveGuide(() => { openDriveSetup(then); const nb = document.querySelector('.gdk'); if (nb) Object.entries(typed).forEach(([k, val]) => { nb.querySelector(`[data-k="${k}"]`).value = val; }); });
      });
      const first = b.querySelector('[data-k="clientId"]');
      if (first && !first.value) first.focus();
    },
  });
}
