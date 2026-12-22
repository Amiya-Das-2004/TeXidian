// drive_setup_help.js — "Set up Google Drive": the one-time Google Cloud steps (with this page's address
// filled in) and the "Use my own Client ID" boxes (owner, 2026-12-22; the old app's 05_Drive_UI.js setup
// dialog, rewritten). Shown when Google Drive has no keys on this address, and from the ⚙ next to
// "Google Drive" in the Connect menu.
//   - The site's owner makes the keys once and puts them in Gdrive/drive_config.js (DRIVE_SITE_KEYS):
//     then everyone on the site just signs in (each person: their own Drive).
//   - Anyone else (own hosting, localhost testing) pastes their own keys here: kept in this browser only.

import { openDialog, copyRow } from '../src/Common/dialog.js';
import { showToast } from '../src/Common/toast.js';
import { driveKeys, driveOwnKeys, setDriveOwnKeys, driveMaskKey, DRIVE_SITE_KEYS } from './drive_config.js';

const SETUP_CSS = `
  .gds { font-size: 13px; line-height: 1.55; max-height: 62vh; overflow-y: auto; padding-right: 4px; scrollbar-width: thin; }
  .gds ol { margin: 6px 0 10px; padding-left: 20px; }
  .gds li { margin: 0 0 8px; }
  .gds b { color: var(--text); }
  .gds .gds-note { font-size: 12px; color: var(--text-secondary); padding: 8px 10px; border-radius: 8px; background: var(--accent-soft); margin: 8px 0; }
  .gds .gds-warn { font-size: 12px; padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(245, 158, 11, 0.4); background: rgba(245, 158, 11, 0.1); margin: 8px 0; }
  .gds h3 { margin: 14px 0 6px; font-size: 13.5px; }
  .gds label { display: block; margin: 8px 0 3px; font-size: 12px; font-weight: 600; color: var(--text-secondary); }
  .gds input { width: 100%; box-sizing: border-box; height: 32px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 12.5px var(--font-code); outline: none; }
  .gds input:focus { border-color: var(--accent); }
  .gds .gds-now { font-size: 12px; color: var(--text-secondary); margin: 4px 0; }
`;

function setupEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// then: runs after "Save" when a Client ID is now set (e.g. go on connecting)
export function openDriveSetup(then = null) {
  if (!document.getElementById('gds-style')) {
    const st = document.createElement('style');
    st.id = 'gds-style';
    st.textContent = SETUP_CSS;
    document.head.appendChild(st);
  }
  const origin = location.origin;
  const isSite = DRIVE_SITE_KEYS.origins.includes(origin);
  const keys = driveKeys();
  const own = driveOwnKeys();
  const now = keys.from === 'site' ? 'This site\'s own Google keys are in use — you only need to sign in.'
    : keys.from === 'own' ? `Your own keys are in use (Client ID …${setupEscape(keys.clientId.slice(-30))}${keys.apiKey ? `, API key ${setupEscape(driveMaskKey(keys.apiKey))}` : ''}).`
      : 'No Google keys for this address yet.';
  let box = null;
  openDialog({
    title: 'Set up Google Drive',
    body: `<div class="gds">
      <p class="gds-now">${now}</p>
      <div class="gds-note">Each person who signs in opens <b>only their own</b> Google Drive, and TeXidian sees only the files it
        creates there (permission “drive.file”). These keys open nothing by themselves and work only on the addresses you list.</div>
      <h3>One-time setup in Google Cloud (about 10 minutes)</h3>
      <ol>
        <li>Open <b>console.cloud.google.com</b>, sign in, and <b>create a project</b> (e.g. “TeXidian”).</li>
        <li><b>APIs &amp; Services → Library</b>: turn on <b>Google Drive API</b> and <b>Google Picker API</b>.</li>
        <li><b>Google Auth Platform</b> (the “OAuth consent screen”) → <b>Get started</b>: app name “TeXidian”, audience
          <b>External</b>, and a support / contact email.
          <div class="gds-warn">Google shows this email to everyone who signs in. Use a separate email if you don't want yours shown.</div></li>
        <li><b>Data access → Add or remove scopes</b>: add <code>…/auth/drive.file</code> only. Then <b>Audience → Publish app</b>
          (drive.file needs no review by Google; while “Testing”, only listed test users can sign in).</li>
        <li><b>Clients → Create client</b> → type <b>Web application</b> → <b>Authorized JavaScript origins</b>: add this address
          (nothing else, no redirect address):${copyRow(origin)}Create, then copy the <b>Client ID</b>.</li>
        <li><b>APIs &amp; Services → Credentials → Create credentials → API key</b>, then edit it: <b>Website restrictions</b> →
          add${copyRow(`${origin}/*`)}and <b>API restrictions</b> → only <b>Google Picker API</b>. Copy the key.</li>
        <li>The <b>project number</b>: Cloud console → <b>IAM &amp; Admin → Settings</b>.</li>
        <li>${isSite
          ? 'You run this site: put the three values in <b>Gdrive/drive_config.js</b> (DRIVE_SITE_KEYS) and publish — everyone on the site then just signs in. For testing on localhost, make a <b>second</b> Client ID for http://localhost:8765 and paste it below (it stays in your browser, never in the code).'
          : 'Paste them below. They stay in <b>this browser only</b> (never in a notes file or the code).'}</li>
      </ol>
      <div class="gds-warn">Never share your Google Cloud login — it is the only thing that can change these keys.</div>
      <h3>Use my own Client ID${isSite ? ' (optional here)' : ''}</h3>
      <label>Client ID<input type="text" data-k="clientId" spellcheck="false" autocomplete="off" placeholder="1234…-abc.apps.googleusercontent.com" value="${setupEscape(own.clientId)}"></label>
      <label>API key (for choosing a Drive folder; optional)<input type="text" data-k="apiKey" spellcheck="false" autocomplete="off" placeholder="AIza…" value="${setupEscape(own.apiKey)}"></label>
      <label>Project number (with the API key)<input type="text" data-k="projectNumber" spellcheck="false" autocomplete="off" placeholder="digits" value="${setupEscape(own.projectNumber)}"></label>
    </div>`,
    buttons: [
      { label: own.clientId ? 'Forget my keys' : 'Close', onClick: () => { if (own.clientId) { setDriveOwnKeys({}); showToast('Your own Google keys were removed from this browser'); } } },
      {
        label: 'Save', primary: true,
        onClick: () => {
          const v = k => (box ? box.querySelector(`[data-k="${k}"]`).value : '');
          const err = setDriveOwnKeys({ clientId: v('clientId'), apiKey: v('apiKey'), projectNumber: v('projectNumber') });
          if (err) { showToast(err, 'error', 4500); openDriveSetup(then); return; }
          if (!v('clientId').trim()) { showToast(keys.from === 'site' ? 'Using this site\'s keys' : 'No keys saved'); return; }
          showToast('Saved in this browser');
          if (typeof then === 'function' && driveKeys().clientId) then();
        },
      },
    ],
    onOpen: (b) => { box = b; },
  });
}
