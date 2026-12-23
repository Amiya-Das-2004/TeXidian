// drive_config.js — which Google keys TeXidian uses for Google Drive (from the old app's
// H_Google_Drive/01_Drive_Config.js; owner's plan, 2026-12-22).
//
// 1. The SITE's keys (DRIVE_SITE_KEYS below): made once by the site's owner (Gdrive/README.md, or the
//    guide behind the "?" of the key box) and used ONLY on the site's own address (DRIVE_SITE_KEYS.origins).
//    Everyone who opens that site just signs in with their own Google account — each person sees only
//    their own Drive. These keys open nothing by themselves (no Drive, no files, no account); Google
//    also refuses them on any address not listed in the Google Cloud project.
// 2. "Use my own Client ID": anyone hosting TeXidian elsewhere (or testing on localhost) pastes their
//    own Client ID (and, for the folder window, API key + project number) — kept in THIS browser only
//    (localStorage, per address), never in a notes file or in the code.
// Own keys win over the site's keys.
// Google sign-in works only from http(s) pages, never from a file opened from disk.

export const DRIVE_SITE_URL = 'https://amiya-das-2004.github.io/TeXidian/'; // "File offline" links here

// ---- The site's keys (owner's Google Cloud project, 2026-12-23; setup: Gdrive/README.md) ----
// Public by design (every "Sign in with Google" page has them): they work only on the origins listed in
// the Cloud project, and the API key only for the Google Picker API on the site.
export const DRIVE_SITE_KEYS = {
  origins: ['https://amiya-das-2004.github.io'], // used only on these addresses
  clientId: '859507843153-622b6u9732mk6361ovua1177eeeres41.apps.googleusercontent.com',
  apiKey: 'AIzaSyDCKf_BNuIJEfMcGM0HbhDvLCNaDpx83NU',
  projectNumber: '859507843153',
};

const DRIVE_OWN_KEY = 'texidian-google-drive-own';

// True when Google sign-in can work on this page (http / https, not a file opened from disk)
export function driveCapableOrigin() {
  return typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:');
}

// The keys typed into "Use my own Client ID" (this browser): { clientId, apiKey, projectNumber }
export function driveOwnKeys() {
  let k = null;
  try { k = JSON.parse(localStorage.getItem(DRIVE_OWN_KEY) || 'null'); } catch (_) { k = null; }
  return { clientId: String((k && k.clientId) || '').trim(), apiKey: String((k && k.apiKey) || '').trim(), projectNumber: String((k && k.projectNumber) || '').trim() };
}

function driveSiteKeysHere() {
  const here = typeof location !== 'undefined' ? location.origin : '';
  return DRIVE_SITE_KEYS.origins.includes(here) ? DRIVE_SITE_KEYS : null;
}

// The keys in use here: { clientId, apiKey, projectNumber, from: 'own' | 'site' | '' }
export function driveKeys() {
  const own = driveOwnKeys();
  if (own.clientId) return { ...own, from: 'own' };
  const site = driveSiteKeysHere();
  if (site && site.clientId) return { clientId: site.clientId, apiKey: site.apiKey || '', projectNumber: site.projectNumber || '', from: 'site' };
  return { clientId: '', apiKey: '', projectNumber: '', from: '' };
}

export function driveClientId() {
  return driveKeys().clientId;
}

// Google's folder window (drive_picker.js) also needs the API key and project number
export function driveHasPickerKeys() {
  const k = driveKeys();
  return Boolean(k.apiKey && k.projectNumber);
}

// Save "Use my own Client ID" (empty clientId = forget them). Returns an error message, or ''.
export function setDriveOwnKeys({ clientId = '', apiKey = '', projectNumber = '' } = {}) {
  const id = String(clientId).trim();
  const key = String(apiKey).trim();
  const num = String(projectNumber).trim();
  if (id && !/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(id)) return 'That does not look like a Client ID (it ends in .apps.googleusercontent.com).';
  if (key && !/^AIza[0-9A-Za-z_-]{30,}$/.test(key)) return 'That does not look like an API key (it starts with "AIza").';
  if (num && !/^[0-9]{6,15}$/.test(num)) return 'The project number is digits only (Cloud console → project settings).';
  try {
    if (id) localStorage.setItem(DRIVE_OWN_KEY, JSON.stringify({ clientId: id, apiKey: key, projectNumber: num }));
    else localStorage.removeItem(DRIVE_OWN_KEY);
  } catch (_) { return 'This browser blocks saving settings.'; }
  return '';
}
