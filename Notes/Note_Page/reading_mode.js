// reading_mode.js — is the open note being read or edited?
// The floating toolbar's switch changes it; the blocks (later steps) follow it:
// reading = clean view, no editing; editing = click a block to change it.
// It sets "note-reading" on <body> and is remembered in this browser.

const READING_KEY = 'texidian_note_reading';
const readingListeners = new Set();

export function isReadingMode() {
  return document.body.classList.contains('note-reading');
}

// fn(isReading) runs when the mode changes
export function onReadingModeChange(fn) {
  readingListeners.add(fn);
  return () => readingListeners.delete(fn);
}

export function setReadingMode(on) {
  document.body.classList.toggle('note-reading', Boolean(on));
  try { localStorage.setItem(READING_KEY, on ? '1' : '0'); } catch (_) {}
  readingListeners.forEach((fn) => { try { fn(Boolean(on)); } catch (e) { console.error(e); } });
}

// The remembered mode (call when a note opens)
export function restoreReadingMode() {
  let on = false;
  try { on = localStorage.getItem(READING_KEY) === '1'; } catch (_) {}
  setReadingMode(on);
}
