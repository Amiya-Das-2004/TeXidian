// connect_help.js — the help boxes behind the Connect menu.
// - Brave: how to switch on folder access (Brave has it off by default).
// - Host locally: the exact commands to open this page at http://localhost:8080
//   (needed for Google Drive), for Windows, macOS or Linux.
// - Google Drive: not built yet.
// - No folder access: which browsers can do it.

import { openDialog, copyRow } from '../Common/dialog.js';

const HELP_PORT = 8080;
const HELP_SPARE_PORT = 8081;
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

// ---------- Host this page locally ----------

export function showHostLocallyHelp() {
  const os = detectOs();
  const { dir, file } = helpPageLocation();
  const py = os === 'windows' ? 'py' : 'python3';
  const cd = os === 'windows' ? `cd /d "${dir}"` : `cd "${dir.replace(/"/g, '\\"')}"`;
  const serve = `${cd} && ${py} -m http.server ${HELP_PORT}`;
  const url = `http://localhost:${HELP_PORT}/${encodeURI(file)}`;

  const steps = {
    windows: `
      <p><strong>1.</strong> Open <strong>Command Prompt</strong> (press <code>Win</code> + <code>R</code>, type <code>cmd</code>, press Enter) and check Python:</p>
      ${copyRow('py --version')}
      <p class="tx-note">If it says "not recognized", install Python, then open a new Command Prompt:</p>
      ${copyRow('winget install Python.Python.3.12')}
      <p class="tx-note">(Or download it from python.org and tick "Add python.exe to PATH".)</p>
      <p><strong>2.</strong> Start the local server (keep this window open while you work):</p>`,
    mac: `
      <p><strong>1.</strong> Open <strong>Terminal</strong> (<code>Cmd</code> + <code>Space</code>, type Terminal). If macOS asks to install developer tools for python3, accept.</p>
      <p><strong>2.</strong> Start the local server (keep this window open while you work):</p>`,
    linux: `
      <p><strong>1.</strong> Open a <strong>terminal</strong> (often <code>Ctrl</code> + <code>Alt</code> + <code>T</code>).
      If <code>python3</code> is missing: <code>sudo apt install python3</code>.</p>
      <p><strong>2.</strong> Start the local server (keep this window open while you work):</p>`,
  };

  openDialog({
    title: 'Host this page locally',
    body: `
      <p>Google Drive only works when TeXidian is opened from <strong>http://localhost</strong>, not straight from a file.
      Detected: <strong>${os === 'windows' ? 'Windows' : os === 'mac' ? 'macOS' : 'Linux'}</strong>.</p>
      ${steps[os]}
      ${copyRow(serve)}
      <p><strong>3.</strong> Open this link (bookmark it for next time):</p>
      ${copyRow(url)}
      <p class="tx-note">"Address already in use"? Use port ${HELP_SPARE_PORT}: change ${HELP_PORT} to ${HELP_SPARE_PORT} in both lines.
      To stop the server: press <code>Ctrl</code> + <code>C</code> in that window, or close it.</p>`,
    buttons: [{ label: 'Done', primary: true }],
  });
}

// ---------- Google Drive (not built yet) ----------

export function showDriveComingSoon() {
  openDialog({
    title: 'Connect to Google Drive',
    body: `<p>Google Drive is coming in a later step.</p>
      <p class="tx-note">For now, use <strong>Select a folder on this computer</strong>.</p>`,
    buttons: [{ label: 'OK', primary: true }],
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
