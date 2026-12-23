/**
 * drive_picker.js — copied from the old app's H_Google_Drive/06_Drive_Picker.js (keys: drive_config.js).
 * Google's own Drive picker ("Open file" window with all your folders, loaded on demand from
 * apis.google.com). Picking a file or folder there shares just that item with TeXidian
 * (drive.file scope), so notes files you put into any folder yourself can be opened, and a new
 * notes file can be created in the folder you choose. Needs the API key + Cloud project number
 * (drive_config.js) besides the client ID.
 */

import { driveKeys, driveHasPickerKeys } from './drive_config.js';
import { GetDriveToken } from './drive_auth.js';

const DRIVE_GAPI_SRC = 'https://apis.google.com/js/api.js';
const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';
// .json files uploaded to Drive usually get application/json; some get text/plain or octet-stream.
const DRIVE_JSON_MIMES = 'application/json,text/plain,application/octet-stream';

let drivePickerPromise = null;

/** Loads apis.google.com/js/api.js and its 'picker' module once. */
export function LoadDrivePicker() {
  if (typeof window !== 'undefined' && window.google && window.google.picker) return Promise.resolve();
  if (drivePickerPromise) return drivePickerPromise;
  drivePickerPromise = new Promise((resolve, reject) => {
    const fail = () => { drivePickerPromise = null; reject(new Error('Could not load the Google Drive picker (are you online?).')); };
    const loadPicker = () => window.gapi.load('picker', { callback: resolve, onerror: fail });
    if (window.gapi && typeof window.gapi.load === 'function') { loadPicker(); return; }
    const s = document.createElement('script');
    s.src = DRIVE_GAPI_SRC;
    s.async = true;
    s.id = 'texidian-google-gapi';
    s.onload = loadPicker;
    s.onerror = () => { s.remove(); fail(); };
    document.head.appendChild(s);
  });
  return drivePickerPromise;
}

/**
 * Opens the picker. Run from a click (it may first open the Google sign-in window).
 *   mode 'file'   → a notes JSON          mode 'folder' → a folder
 *   mode 'any'    → any files (opts.parentId: start in that folder) — "Add existing files"
 *   opts.multiple → several at once: resolves an array
 *   mode 'pdf'    → a PDF (J_Paper_PDFs): opts.folders = [{ id, label }] shows one tab per paper
 *                   folder (sub-folders browsable), opts.query pre-fills Google's search
 *   opts.title    → window title; opts.folders also limits mode 'folder' to those folders
 * @returns {Promise<{ id, name, parentId } | null>} null when cancelled (opts.multiple: an array, [] when cancelled)
 */
export async function PickFromDrive(mode = 'file', opts = {}) {
  if (!driveHasPickerKeys()) throw new Error('Browsing Google Drive needs the API key and project number (Connect → Google Drive → "Set up").');
  const token = await GetDriveToken({ interactive: true });
  await LoadDrivePicker();
  const { apiKey, projectNumber } = driveKeys();
  const P = window.google.picker;
  const folders = Array.isArray(opts.folders) ? opts.folders.filter(f => f && f.id) : [];
  const makeView = (parentId, label) => {
    let v;
    if (mode === 'folder') {
      v = new P.DocsView(P.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes(DRIVE_FOLDER_MIME);
    } else if (mode === 'any') {
      v = new P.DocsView(P.ViewId.DOCS).setIncludeFolders(true);
    } else if (mode === 'pdf') {
      v = new P.DocsView(P.ViewId.DOCS).setIncludeFolders(true).setMimeTypes('application/pdf');
    } else {
      v = new P.DocsView(P.ViewId.DOCS).setIncludeFolders(true).setMimeTypes(DRIVE_JSON_MIMES);
    }
    if (parentId && typeof v.setParent === 'function') v.setParent(parentId);
    if (label && typeof v.setLabel === 'function') v.setLabel(label);
    if (opts.query && typeof v.setQuery === 'function') v.setQuery(opts.query);
    return v;
  };
  const views = folders.length ? folders.map(f => makeView(f.id, f.label)) : [makeView(opts.parentId || '', '')];
  const defaultTitle = mode === 'folder' ? 'Choose a folder' : (mode === 'pdf' ? 'Choose the PDF' : (mode === 'any' ? 'Choose files' : 'Choose TeXidian files (.json)'));
  return new Promise((resolve) => {
    let builder = new P.PickerBuilder();
    views.forEach(v => { builder = builder.addView(v); });
    if (opts.multiple) builder = builder.enableFeature(P.Feature.MULTISELECT_ENABLED);
    const picker = builder
      .setOAuthToken(token)
      .setDeveloperKey(apiKey)
      .setAppId(projectNumber)
      .setOrigin(`${location.protocol}//${location.host}`)
      .setTitle(opts.title || defaultTitle)
      .setCallback((data) => {
        const action = data[P.Response.ACTION];
        if (action === P.Action.PICKED) {
          const docs = (data[P.Response.DOCUMENTS] || []).map(doc => ({ id: doc[P.Document.ID], name: doc[P.Document.NAME], parentId: (P.Document.PARENT_ID && doc[P.Document.PARENT_ID]) || '' }));
          resolve(opts.multiple ? docs : (docs[0] || null));
        } else if (action === P.Action.CANCEL) {
          resolve(opts.multiple ? [] : null);
        }
      })
      .build();
    picker.setVisible(true);
  });
}
