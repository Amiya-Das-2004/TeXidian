// toast.js — a short message at the bottom of the screen that goes away by itself.
// Use: showToast('Saved to Notes.json')  or  showToast('Could not save', 'error')

const TOAST_CSS = `
  .tx-toast {
    position: fixed; left: 50%; bottom: 24px; z-index: 400;   /* toasts: 400, above everything */
    transform: translateX(-50%);
    max-width: calc(100vw - 32px);
    padding: 10px 16px; border-radius: var(--radius-sm);
    background: var(--card); color: var(--text);
    border: 1px solid var(--border); box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
    font-size: 13.5px; font-weight: 500;
    animation: tx-toast-in 0.2s ease;
  }
  .tx-toast.is-error { border-color: #ef4444; }
  @keyframes tx-toast-in { from { opacity: 0; transform: translate(-50%, 8px); } }
`;

export function showToast(message, kind = 'ok', ms = 2600) {
  if (!document.getElementById('tx-toast-style')) {
    const style = document.createElement('style');
    style.id = 'tx-toast-style';
    style.textContent = TOAST_CSS;
    document.head.appendChild(style);
  }
  document.querySelectorAll('.tx-toast').forEach(t => t.remove()); // one message at a time
  const toast = document.createElement('div');
  toast.className = 'tx-toast' + (kind === 'error' ? ' is-error' : '');
  toast.setAttribute('role', 'status');
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), ms);
}
