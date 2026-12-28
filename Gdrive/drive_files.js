/**
 * drive_files.js — copied from the old app's H_Google_Drive/03_Drive_Files.js (+ folders: find / create).
 * The few Google Drive REST calls the data file needs (Drive API v3, plain fetch):
 * list TeXidian's JSON files, read metadata / content, overwrite, create.
 * With the drive.file scope Google only shows files TeXidian created (or opened) itself — that
 * is why a notes file is first put into Drive *from* TeXidian ("Save my notes to Google Drive").
 * Every call takes a fresh token from drive_auth.js; a 401 drops the cached token once and
 * retries with a new one (popup when `interactive`).
 */

import { GetDriveToken, ForgetDriveToken } from './drive_auth.js';

const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const DRIVE_FILE_FIELDS = 'id,name,modifiedTime,size,trashed,parents';

async function driveFetch(url, init = {}, { interactive = true, extraScopes = [] } = {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await GetDriveToken({ interactive, extraScopes });
    if (!token) throw new Error('Google Drive needs one click to sign in again.');
    const res = await fetch(url, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` } });
    if (res.status === 401 && attempt === 0) { ForgetDriveToken(); continue; }
    if (!res.ok) {
      let detail = '';
      try { detail = ((await res.json()).error || {}).message || ''; } catch (_) {}
      if (res.status === 404) throw new Error('That file is no longer in your Google Drive (or TeXidian has no access to it).');
      throw new Error(`Google Drive: ${detail || res.status + ' ' + res.statusText}`);
    }
    return res;
  }
  throw new Error('Google Drive refused the sign-in.');
}

function driveFileInfo(f) {
  return { id: f.id, name: f.name, modifiedTime: f.modifiedTime, lastModified: Date.parse(f.modifiedTime) || 0, size: Number(f.size) || 0, trashed: Boolean(f.trashed), parentId: (Array.isArray(f.parents) && f.parents[0]) || '' };
}

/** TeXidian's JSON files in Drive, newest first. */
export async function ListDriveJsonFiles() {
  const q = encodeURIComponent("trashed = false and (mimeType = 'application/json' or name contains '.json')");
  const res = await driveFetch(`${DRIVE_API}?q=${q}&orderBy=modifiedTime desc&pageSize=50&fields=files(${DRIVE_FILE_FIELDS})&spaces=drive`);
  return ((await res.json()).files || []).map(driveFileInfo);
}

export async function GetDriveFileInfo(fileId, opts) {
  const res = await driveFetch(`${DRIVE_API}/${encodeURIComponent(fileId)}?fields=${DRIVE_FILE_FIELDS}`, {}, opts);
  return driveFileInfo(await res.json());
}

export async function ReadDriveFileText(fileId, opts) {
  const res = await driveFetch(`${DRIVE_API}/${encodeURIComponent(fileId)}?alt=media`, {}, opts);
  return res.text();
}

/** The file's bytes as a Blob (e.g. a paper PDF for the in-app viewer). */
export async function ReadDriveFileBlob(fileId, opts) {
  const res = await driveFetch(`${DRIVE_API}/${encodeURIComponent(fileId)}?alt=media`, {}, opts);
  return res.blob();
}

/** Overwrites the file's content (Drive keeps earlier versions in its version history). */
export async function UpdateDriveFileText(fileId, text) {
  const res = await driveFetch(`${DRIVE_UPLOAD_API}/${encodeURIComponent(fileId)}?uploadType=media&fields=${DRIVE_FILE_FIELDS}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: text
  });
  return driveFileInfo(await res.json());
}

/** May TeXidian change this file? With drive.file Google lets it change only files it made or that were picked in
 *  Google's window (owner, 2026-12-26: a Mathematics.json put in Drive by hand could be read — Full folder search —
 *  but not saved). An empty metadata change asks Google without changing anything. → true / false */
export async function CanWriteDriveFile(fileId) {
  const token = await GetDriveToken({ interactive: false });
  if (!token) return true; // (can't ask now: Save will tell)
  const res = await fetch(`${DRIVE_API}/${encodeURIComponent(fileId)}?fields=id`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}',
  });
  return res.ok || (res.status !== 403 && res.status !== 404);
}

/** Is this error Google refusing TeXidian write access to a file? */
export function isDriveNoWriteError(e) {
  return /has not granted|insufficient(File)?Permissions|write access|appNotAuthorized|not have permission|403/i.test(String((e && e.message) || e));
}

/** Creates `name` (in My Drive, or in folderId) with this content. */
export async function CreateDriveJsonFile(name, text, folderId = '') {
  const boundary = 'texidian' + Math.random().toString(36).slice(2);
  const meta = { name, mimeType: 'application/json', ...(folderId ? { parents: [folderId] } : {}) };
  const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${text}\r\n--${boundary}--`;
  const res = await driveFetch(`${DRIVE_UPLOAD_API}?uploadType=multipart&fields=${DRIVE_FILE_FIELDS}`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body
  });
  return driveFileInfo(await res.json());
}

/** Uploads a binary file (e.g. a PDF) as `name` into folderId (My Drive when empty). */
export async function CreateDriveBinaryFile(name, blob, mimeType = 'application/octet-stream', folderId = '') {
  const boundary = 'texidian' + Math.random().toString(36).slice(2);
  const meta = { name, mimeType, ...(folderId ? { parents: [folderId] } : {}) };
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n`,
    `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`, blob, `\r\n--${boundary}--`
  ]);
  const res = await driveFetch(`${DRIVE_UPLOAD_API}?uploadType=multipart&fields=${DRIVE_FILE_FIELDS}`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body
  });
  return driveFileInfo(await res.json());
}

/** Uploads a LARGE file (e.g. a video for a Media block; owner, 2026-12-28) into folderId with Google's resumable
 *  upload (the multipart one above is for small files, about 5 MB). The second step needs no token: Google's upload
 *  address is the permission. */
export async function CreateDriveLargeFile(name, blob, mimeType = 'application/octet-stream', folderId = '') {
  const meta = { name, mimeType, ...(folderId ? { parents: [folderId] } : {}) };
  const start = await driveFetch(`${DRIVE_UPLOAD_API}?uploadType=resumable&fields=${DRIVE_FILE_FIELDS}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mimeType, 'X-Upload-Content-Length': String(blob.size) },
    body: JSON.stringify(meta),
  });
  const at = start.headers.get('Location');
  if (!at) throw new Error('Google Drive did not give an upload address.');
  const res = await fetch(at, { method: 'PUT', headers: { 'Content-Type': mimeType }, body: blob });
  if (!res.ok) throw new Error(`Google Drive: the upload stopped (${res.status} ${res.statusText}).`);
  return driveFileInfo(await res.json());
}

/**
 * Files and folders directly inside folderId: [{ id, name, mimeType }].
 * opts: { extraScopes, interactive } — listing folders the user did not pick file by file needs
 * the read-only metadata scope (J_Paper_PDFs "Find PDFs").
 */
export async function ListDriveFolderChildren(folderId, opts = {}) {
  const out = [];
  let pageToken = '';
  do {
    const q = encodeURIComponent(`'${String(folderId).replace(/'/g, "\\'")}' in parents and trashed = false`);
    const res = await driveFetch(`${DRIVE_API}?q=${q}&pageSize=1000&fields=nextPageToken,files(id,name,mimeType)&spaces=drive${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`, {}, opts);
    const json = await res.json();
    (json.files || []).forEach(f => out.push({ id: f.id, name: f.name, mimeType: f.mimeType }));
    pageToken = json.nextPageToken || '';
  } while (pageToken);
  return out;
}

const DRIVE_FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';

/** A folder TeXidian made (or was given) with this name in My Drive: { id, name } or null. */
export async function FindDriveFolder(name) {
  const q = encodeURIComponent(`mimeType = '${DRIVE_FOLDER_MIME_TYPE}' and name = '${String(name).replace(/'/g, "\\'")}' and trashed = false`);
  const res = await driveFetch(`${DRIVE_API}?q=${q}&pageSize=10&fields=files(id,name)&spaces=drive`);
  const f = ((await res.json()).files || [])[0];
  return f ? { id: f.id, name: f.name } : null;
}

/** Makes a folder (in My Drive, or in parentId): { id, name }. */
export async function CreateDriveFolder(name, parentId = '') {
  const res = await driveFetch(`${DRIVE_API}?fields=id,name`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ name, mimeType: DRIVE_FOLDER_MIME_TYPE, ...(parentId ? { parents: [parentId] } : {}) })
  });
  const f = await res.json();
  return { id: f.id, name: f.name };
}

/** The folder's name (null when gone / trashed / not shared with TeXidian). */
export async function GetDriveFolderInfo(folderId, opts) {
  try {
    const res = await driveFetch(`${DRIVE_API}/${encodeURIComponent(folderId)}?fields=id,name,trashed`, {}, opts);
    const f = await res.json();
    return f.trashed ? null : { id: f.id, name: f.name };
  } catch (_) { return null; }
}
