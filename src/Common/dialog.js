// dialog.js — a simple pop-up box in the middle of the screen.
// Use:
//   openDialog({
//     title: 'Host this page locally',
//     body: '<p>Some HTML…</p>',
//     buttons: [{ label: 'Done', primary: true }]   // each button closes the box
//   });
// Code shown with copyRow('text') gets a Copy button.
// onOpen(box, close) runs once the box is shown, to add your own click handling.
// onDismiss() runs when the box is closed WITHOUT a button (Esc, click outside).

import { icon } from './icons.js';

const DIALOG_CSS = `
  .tx-dialog-backdrop {
    position: fixed; inset: 0; z-index: 200;            /* dialogs: 200 */
    background: rgba(0, 0, 0, 0.45);
    display: flex; align-items: center; justify-content: center;
    padding: 16px;
  }
  .tx-dialog {
    width: 100%; max-width: 520px; max-height: calc(100vh - 32px); overflow: auto;
    background: var(--card); color: var(--text);
    border: 1px solid var(--border); border-radius: var(--radius);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
    padding: 20px; font-size: 14px; line-height: 1.55;
  }
  .tx-dialog h2 { font-size: 17px; margin-bottom: 12px; }
  .tx-dialog p, .tx-dialog ol { margin-bottom: 10px; }
  .tx-dialog ol { padding-left: 20px; }
  .tx-dialog .tx-note { color: var(--text-secondary); font-size: 13px; }
  .tx-dialog code { background: var(--bg-secondary); padding: 1px 5px; border-radius: 4px; font-size: 12.5px; }
  .tx-copy-row {
    display: flex; align-items: center; gap: 8px; margin: 0 0 12px;
    background: var(--bg-secondary); border: 1px solid var(--border); border-radius: var(--radius-sm);
    padding: 8px 8px 8px 12px;
  }
  .tx-copy-row code { flex: 1; background: none; padding: 0; word-break: break-all; font-size: 12.5px; }
  .tx-btn {
    display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px;
    border-radius: var(--radius-sm); border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: inherit; font-size: 13px; font-weight: 600;
    cursor: pointer; transition: all var(--transition); white-space: nowrap;
  }
  .tx-btn:hover { border-color: var(--accent); }
  .tx-btn.is-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .tx-btn.is-primary:hover { background: var(--accent-hover); }
  .tx-dialog-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
`;

function dialogStyle() {
  if (document.getElementById('tx-dialog-style')) return;
  const style = document.createElement('style');
  style.id = 'tx-dialog-style';
  style.textContent = DIALOG_CSS;
  document.head.appendChild(style);
}

function dialogEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// A line of code (or a link) with a Copy button
export function copyRow(text) {
  return `<div class="tx-copy-row"><code>${dialogEscape(text)}</code>
    <button type="button" class="tx-btn" data-copy="${dialogEscape(text)}">${icon('copy', 14)} Copy</button></div>`;
}

// Opens the box. Returns a function that closes it.
// buttons: [{ label, primary, onClick }]; any button closes the box after onClick.
export function openDialog({ title, body, buttons = [{ label: 'Close', primary: true }], onOpen = null, onDismiss = null }) {
  dialogStyle();
  const backdrop = document.createElement('div');
  backdrop.className = 'tx-dialog-backdrop';
  backdrop.innerHTML = `
    <div class="tx-dialog" role="dialog" aria-modal="true" aria-label="${dialogEscape(title)}">
      <h2>${dialogEscape(title)}</h2>
      ${body}
      <div class="tx-dialog-actions">
        ${buttons.map((b, i) => `<button type="button" class="tx-btn${b.primary ? ' is-primary' : ''}" data-btn="${i}">${dialogEscape(b.label)}</button>`).join('')}
      </div>
    </div>`;

  const close = () => {
    backdrop.remove();
    document.removeEventListener('keydown', onKey);
  };
  const dismiss = () => { close(); if (typeof onDismiss === 'function') onDismiss(); };
  const onKey = (e) => { if (e.key === 'Escape') dismiss(); };

  backdrop.addEventListener('click', async (e) => {
    if (e.target === backdrop) { dismiss(); return; }        // click outside the box
    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      try { await navigator.clipboard.writeText(copyBtn.getAttribute('data-copy')); } catch (_) {}
      copyBtn.innerHTML = `${icon('check', 14)} Copied`;
      setTimeout(() => { copyBtn.innerHTML = `${icon('copy', 14)} Copy`; }, 1500);
      return;
    }
    const btn = e.target.closest('[data-btn]');
    if (btn) {
      const def = buttons[Number(btn.getAttribute('data-btn'))];
      close();
      if (def && typeof def.onClick === 'function') def.onClick();
    }
  });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(backdrop);
  const first = backdrop.querySelector('.tx-btn.is-primary') || backdrop.querySelector('.tx-btn');
  if (first) first.focus();
  if (typeof onOpen === 'function') onOpen(backdrop.querySelector('.tx-dialog'), close);
  return close;
}
