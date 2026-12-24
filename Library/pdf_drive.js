// pdf_drive.js — paper PDFs in your document folder on Google Drive (owner, 2026-12-24; library step 4b; the old
// app's J_Paper_PDFs/04_Drive_PDF_Link.js). The document folder's Drive part is the one chosen in the Connect
// menu (extra_folders.js). A paper keeps only the file's place: pdf.drive = { id, name } (Library.json).
//   · Find: looks through that Drive folder and its sub-folders. Google lets TeXidian see every file there only
//     with "Full folder search" on (Connect → Document folder); otherwise only files it already knows.
//   · Link: Google's file window (opens in the document folder, pre-searched with the paper's first author and
//     title words) — picking a file lets TeXidian read it.
//   · Read: the copy kept in this browser (pdf_cache.js) if there is one, else downloaded once and kept.
// driveDocFolder() · listDrivePdfs() → [{ id, name, path }] · pickDrivePdf(entry) → { id, name } | null ·
// readDrivePdf(pdf) → { file, fromCache } · refreshDrivePdf(pdf) → a newer File, or null

import { getExtraFolders } from '../src/Notes_Data/extra_folders.js';
import { ListDriveFolderChildren, ReadDriveFileBlob, GetDriveFileInfo } from '../Gdrive/drive_files.js';
import { driveListOptions } from '../Gdrive/drive_full_search.js';
import { PickFromDrive } from '../Gdrive/drive_picker.js';
import { paperSearchText } from './paper_name.js';
import { pdfCacheGet, pdfCachePut } from './pdf_cache.js';

const PDF_DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';

// The document folder in Drive: { id, name } or null
export function driveDocFolder() {
  const d = getExtraFolders().documents.drive;
  return d && d.id ? d : null;
}

// Every PDF TeXidian may see in that folder (and its sub-folders). From a click (may ask Google to sign in).
export async function listDrivePdfs() {
  const root = driveDocFolder();
  if (!root) return [];
  const out = [];
  const opts = driveListOptions({ interactive: true });
  const walk = async (id, prefix, depth) => {
    if (depth > 6) return;
    const kids = await ListDriveFolderChildren(id, opts);
    for (const k of kids) {
      if (k.mimeType === PDF_DRIVE_FOLDER_MIME) await walk(k.id, `${prefix}${k.name}/`, depth + 1);
      else if (k.mimeType === 'application/pdf' || /\.pdf$/i.test(k.name)) out.push({ id: k.id, name: k.name, path: `${prefix}${k.name}` });
    }
  };
  await walk(root.id, '', 0);
  return out;
}

// Google's file window, in the document folder, pre-searched for this paper → { id, name } or null
export async function pickDrivePdf(entry) {
  const root = driveDocFolder();
  const picked = await PickFromDrive('pdf', {
    title: `PDF for “${entry.key}”`,
    query: paperSearchText(entry),
    folders: root ? [{ id: root.id, label: root.name || 'Document folder' }] : [],
  });
  return picked ? { id: picked.id, name: picked.name } : null;
}

// The PDF as a File: the kept copy, else downloaded once (and kept)
export async function readDrivePdf(pdf) {
  const kept = await pdfCacheGet(pdf.id);
  if (kept && kept.blob) return { file: new File([kept.blob], pdf.name || kept.name || 'paper.pdf', { type: 'application/pdf' }), fromCache: true };
  const [blob, info] = await Promise.all([ReadDriveFileBlob(pdf.id, { interactive: true }), GetDriveFileInfo(pdf.id, { interactive: true }).catch(() => null)]);
  await pdfCachePut(pdf.id, blob, { modifiedTime: info ? info.modifiedTime : '', name: pdf.name });
  return { file: new File([blob], pdf.name || 'paper.pdf', { type: 'application/pdf' }), fromCache: false };
}

// In the background: Drive has a newer version than the kept copy? → download it, keep it, return it (else null).
// Only with a sign-in this tab already has (no Google window).
export async function refreshDrivePdf(pdf) {
  try {
    const kept = await pdfCacheGet(pdf.id);
    const info = await GetDriveFileInfo(pdf.id, { interactive: false });
    if (!kept || !info || !info.modifiedTime || info.modifiedTime === kept.modifiedTime) return null;
    const blob = await ReadDriveFileBlob(pdf.id, { interactive: false });
    await pdfCachePut(pdf.id, blob, { modifiedTime: info.modifiedTime, name: pdf.name });
    return new File([blob], pdf.name || 'paper.pdf', { type: 'application/pdf' });
  } catch (_) {
    return null; // offline / not signed in this tab: the kept copy is fine
  }
}
