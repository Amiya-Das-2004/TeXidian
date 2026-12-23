// connect_help.js — the help boxes behind the Connect menu.
// - Brave: how to switch on folder access (Brave has it off by default).
// - File offline: Google Drive from a page opened as a file — go to the site, or host locally
//   (commands for Windows, macOS or Linux with this file's folder filled in).
// - Google Drive: Gdrive/ (drive_connect.js, drive_setup_help.js).
// - No folder access: which browsers can do it.

import { openDialog, copyRow } from '../Common/dialog.js';
import { DRIVE_SITE_URL } from '../../Gdrive/drive_config.js';

const HELP_PORT = 8765; // the same port as the README and a localhost Client ID
const HELP_SPARE_PORT = 8766;
const HELP_BRAVE_FLAG = 'brave://flags/#file-system-access-api';

// 'windows' | 'mac' | 'linux'
export function detectOs() {
  const p = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent || '').toLowerCase();
  if (p.includes('win')) return 'windows';
  if (p.includes('mac')) return 'mac';
  return 'linux';
}

// Is this the Brave browser?
export async function isBrave() {
  try { return Boolean(navigator.brave && await navigator.brave.isBrave()); } catch (_) { return false; }
}

// This page's folder and file name, from its file:// address
function helpPageLocation() {
  const path = decodeURIComponent(location.pathname || '');
  const slash = path.lastIndexOf('/');
  let dir = path.slice(0, slash);
  const file = path.slice(slash + 1) || 'index.html';
  if (/^\/[A-Za-z]:/.test(dir)) dir = dir.slice(1).replace(/\//g, '\\'); // /C:/Users → C:\Users
  return { dir, file };
}

// ---------- Brave: switch on folder access ----------

export function showBraveHelp() {
  openDialog({
    title: 'Allow folder access in Brave',
    body: `
      <p>Brave has folder access switched off. Turn it on once:</p>
      <ol>
        <li>Copy this address and paste it into a new Brave tab (pages can't open it for you):</li>
      </ol>
      ${copyRow(HELP_BRAVE_FLAG)}
      <ol start="2">
        <li>Set <strong>File System Access API</strong> to <strong>Enabled</strong>.</li>
        <li>Click <strong>Relaunch</strong> at the bottom.</li>
        <li>Come back here and choose <strong>Select a folder on this computer</strong>.</li>
      </ol>`,
    buttons: [{ label: 'Done', primary: true }],
  });
}

// ---------- File offline (Google Drive from a page opened as a file) ----------
// Owner's design (2026-12-23): short steps, no explanations — go to the site, or host locally (the OS and
// this file's folder are filled in). The explanations are in the README's "Google Drive" section.

export function showHostLocallyHelp() {
  const os = detectOs();
  const { dir, file } = helpPageLocation();
  const py = os === 'windows' ? 'py' : 'python3';
  const cd = os === 'windows' ? `cd /d "${dir}"` : `cd "${dir.replace(/"/g, '\\"')}"`;
  const url = `http://localhost:${HELP_PORT}/${encodeURI(file)}`;
  const open = { windows: 'Open <strong>Command Prompt</strong> (<code>Win</code> + <code>R</code>, type <code>cmd</code>, Enter).',
    mac: 'Open <strong>Terminal</strong> (<code>Cmd</code> + <code>Space</code>, type Terminal).',
    linux: 'Open a <strong>terminal</strong> (<code>Ctrl</code> + <code>Alt</code> + <code>T</code>).' }[os];
  let n = 1;
  const step = html => `<p><strong>${n++}.</strong> ${html}</p>`;
  openDialog({
    title: 'File offline',
    body: `
      <p>To connect to Google Drive:</p>
      <p><a class="tx-btn is-primary" href="${DRIVE_SITE_URL}" target="_blank" rel="noopener">Go to ${DRIVE_SITE_URL.replace(/^https:\/\//, '').replace(/\/$/, '')}</a></p>
      <p class="tx-note" style="margin-top:14px">or host locally (${os === 'windows' ? 'Windows' : os === 'mac' ? 'macOS' : 'Linux'}):</p>
      ${step(open)}
      ${os === 'windows' ? `${step('Check Python:')}${copyRow('py --version')}<p class="tx-note">Not found? Install it, then open a new Command Prompt:</p>${copyRow('winget install Python.Python.3.12')}` : ''}
      ${step('Host this file:')}${copyRow(`${cd} && ${py} -m http.server ${HELP_PORT}`)}
      ${step('Open:')}${copyRow(url)}
      <p class="tx-note">Port busy? Use ${HELP_SPARE_PORT} instead of ${HELP_PORT}. Stop: <code>Ctrl</code> + <code>C</code>.</p>`,
    buttons: [{ label: 'Done', primary: true }],
  });
}

// ---------- No folder access in this browser ----------

export async function showNoFolderHelp() {
  if (await isBrave()) { showBraveHelp(); return; }
  openDialog({
    title: 'Folder access is not available',
    body: `<p>This browser can't connect to a folder on your computer.</p>
      <p>Use <strong>Chrome</strong> or <strong>Edge</strong> on a computer (or Brave with folder access switched on).
      Phones and tablets can't do it.</p>`,
    buttons: [{ label: 'OK', primary: true }],
  });
}
