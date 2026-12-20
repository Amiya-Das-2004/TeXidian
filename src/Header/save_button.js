// save_button.js — the Save button in the header.
// - A small number on it shows how many unsaved changes there are.
// - It glows only while there is such a number (the old one glowed all the time).
// - Click or Ctrl+S (Cmd+S on Mac): saves into the linked notes file of the connected
//   folder. If nothing is connected yet, the Connect menu opens instead.

import { icon } from '../Common/icons.js';
import { showToast } from '../Common/toast.js';
import { GetNotesUnsavedChangesCount, onNotesChange } from '../Notes_Data/notes_state.js';
import { getConnection, saveToConnectedFolder } from '../Notes_Data/folder_storage.js';
import { openConnectMenu } from './connect_button.js';

const SAVE_CSS = `
  .save-btn {
    position: relative;
    display: inline-flex; align-items: center; justify-content: center;
    height: 36px; min-width: 44px; padding: 0 14px;
    border-radius: var(--radius-sm); border: 1px solid var(--border);
    background: var(--surface); color: var(--text-secondary);
    font: inherit; cursor: pointer; user-select: none;
    transition: all var(--transition);
  }
  .save-btn:hover { color: var(--text); border-color: var(--accent); }
  .save-btn:active { transform: translateY(1px); }

  /* glow only while there are unsaved changes */
  .save-btn.has-unsaved {
    color: #fff; background: var(--accent); border-color: var(--accent);
    box-shadow: 0 0 14px var(--accent-glow);
  }
  .save-btn.has-unsaved:hover { background: var(--accent-hover); }

  .save-badge {
    position: absolute; top: -6px; right: -6px;
    min-width: 17px; height: 17px; padding: 0 4px;
    display: none; align-items: center; justify-content: center;
    border-radius: 9999px; border: 2px solid var(--surface);
    background: #f59e0b; color: #0e1018;
    font-size: 10px; font-weight: 800; line-height: 1;
    box-shadow: 0 0 10px rgba(245, 158, 11, 0.7);
    pointer-events: none;
  }
  .save-btn.has-unsaved .save-badge { display: flex; animation: save-badge-pop 0.22s cubic-bezier(0.175, 0.885, 0.32, 1.275); }
  @keyframes save-badge-pop { from { transform: scale(0.35); opacity: 0; } }

  @media (max-width: 440px) {
    .save-btn { height: 32px; min-width: 36px; padding: 0 9px; }
  }
`;

let saveBusy = false;

// Save now (button or Ctrl+S)
async function saveNow() {
  if (saveBusy) return;
  if (!getConnection().folder) {
    const chip = document.querySelector('.connect-chip');
    if (chip) openConnectMenu(chip);
    showToast('Choose where to save first');
    return;
  }
  saveBusy = true;
  try {
    const name = await saveToConnectedFolder();
    showToast(`Saved to ${name}`);
  } catch (e) {
    console.error(e);
    showToast(`Could not save: ${e.message || e}`, 'error', 4000);
  } finally {
    saveBusy = false;
  }
}

// Show the current number of unsaved changes on the button
function saveShowCount(btn) {
  const count = GetNotesUnsavedChangesCount();
  btn.classList.toggle('has-unsaved', count > 0);
  btn.querySelector('.save-badge').textContent = count > 99 ? '99+' : String(count);
  btn.title = count > 0 ? `Save — ${count} unsaved change${count === 1 ? '' : 's'} (Ctrl+S)` : 'Save (Ctrl+S)';
}

export function createSaveButton() {
  if (!document.getElementById('save-style')) {
    const style = document.createElement('style');
    style.id = 'save-style';
    style.textContent = SAVE_CSS;
    document.head.appendChild(style);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'save-btn';
  btn.setAttribute('aria-label', 'Save');
  btn.innerHTML = `${icon('save', 16)}<span class="save-badge" aria-hidden="true"></span>`;
  btn.addEventListener('click', saveNow);

  // keep the number up to date (at most once per frame)
  let pending = false;
  const refresh = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; saveShowCount(btn); });
  };
  onNotesChange(refresh);
  saveShowCount(btn);
  return btn;
}

// Ctrl+S / Cmd+S saves instead of the browser's "save page"
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 's') {
    e.preventDefault();
    saveNow();
  }
});
