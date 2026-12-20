// delete_button.js — deletes the selected note cards (tick the box on a card to select it).
// Uses the old selection + delete code (src/Notes_Card/05_Delete_Button.js), which finds this
// button by its old id "notes-delete-btn" and turns it red with a count while cards are selected.

import { icon } from '../Common/icons.js';
import { DeleteSelectedNotes, UpdateDeleteButtonState } from '../Notes_Card/05_Delete_Button.js';

const DELETE_CSS = `
  #notes-delete-btn[disabled] { opacity: 0.45; cursor: default; transform: none; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.22); }
  #notes-delete-btn.active {
    background: #ef4444; color: #ffffff; border-color: #f87171; padding: 0 10px;
    box-shadow: 0 4px 16px rgba(239, 68, 68, 0.6), 0 0 8px rgba(0, 0, 0, 0.3);
    animation: nav-delete-pulse 1.8s infinite cubic-bezier(0.4, 0, 0.6, 1);
  }
  #notes-delete-btn.active:hover { background: #dc2626; }
  @keyframes nav-delete-pulse {
    0%, 100% { box-shadow: 0 4px 16px rgba(239, 68, 68, 0.6); }
    50% { box-shadow: 0 4px 24px rgba(239, 68, 68, 0.9), 0 0 12px rgba(255, 255, 255, 0.4); }
  }
  #notes-delete-btn-label { font-size: 12px; font-weight: 700; }
`;

export function createDeleteButton() {
  if (!document.getElementById('nav-delete-style')) {
    const style = document.createElement('style');
    style.id = 'nav-delete-style';
    style.textContent = DELETE_CSS;
    document.head.appendChild(style);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'nav-btn';
  btn.id = 'notes-delete-btn';
  btn.setAttribute('aria-label', 'Delete selected notes');
  btn.innerHTML = `${icon('trash', 16)}<span id="notes-delete-btn-label" style="display:none"></span>`;
  btn.addEventListener('click', () => { if (!btn.hasAttribute('disabled')) DeleteSelectedNotes(() => {}); });
  requestAnimationFrame(() => UpdateDeleteButtonState()); // starts disabled (nothing selected)
  return btn;
}
