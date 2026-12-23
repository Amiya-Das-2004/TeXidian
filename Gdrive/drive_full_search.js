// drive_full_search.js — "Full folder search" (owner, 2026-12-23): an extra Google permission, asked for
// only when someone presses the button (Google's incremental sign-in).
// Everyone signs in with drive.file (TeXidian sees only the files it made or that were picked in Google's
// window). Full folder search adds drive.readonly: TeXidian can then see every file already in a chosen
// folder. Google decides who gets it (the app's owner; others only if the Cloud project allows them —
// see Gdrive/README.md). TeXidian checks Google's answer: granted → on; refused / unticked / window
// closed → stays off (use "Add existing files"). Remembered in this browser.

import { GetDriveToken, GetCachedDriveToken } from './drive_auth.js';

export const DRIVE_READ_ALL_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const DRIVE_FULL_KEY = 'texidian-drive-full-search';

export function driveFullSearchOn() {
  try { return localStorage.getItem(DRIVE_FULL_KEY) === '1'; } catch (_) { return false; }
}

function driveFullSearchSet(on) {
  try { if (on) localStorage.setItem(DRIVE_FULL_KEY, '1'); else localStorage.removeItem(DRIVE_FULL_KEY); } catch (_) {}
}

// From a click. → { ok, message }
export async function turnOnFullSearch() {
  try {
    await GetDriveToken({ interactive: true, extraScopes: [DRIVE_READ_ALL_SCOPE] }); // rejects when not granted
    driveFullSearchSet(true);
    return { ok: true, message: 'Full folder search is on' };
  } catch (e) {
    driveFullSearchSet(false);
    return { ok: false, message: 'Full folder search isn\'t available for this account — use “Add existing files”.' };
  }
}

export function turnOffFullSearch() {
  driveFullSearchSet(false);
}

// Options for listing a folder: with the extra permission when it is on (and this tab has it, or a click
// can ask) — else only drive.file
export function driveListOptions({ interactive = false } = {}) {
  if (!driveFullSearchOn()) return { interactive };
  if (!interactive && !GetCachedDriveToken([DRIVE_READ_ALL_SCOPE])) return { interactive }; // not in this tab yet
  return { interactive, extraScopes: [DRIVE_READ_ALL_SCOPE] };
}
