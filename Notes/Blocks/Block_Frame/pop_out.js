// pop_out.js — "Pop out": the code of a block opens in a small separate window (like the old app).
// Typing there goes straight into the note; closing that window (or "Reattach") brings the writing
// back into the block. If the browser blocks the window, the caller is told (returns null).
// openPopOut({ title, text, onInput(text), onClose() }) → { close(), setText(text) } or null

export function openPopOut({ title = 'TeXidian', text = '', onInput = () => {}, onClose = () => {} }) {
  const win = window.open('', `texidian-pop-${Date.now()}`, 'popup,width=720,height=460');
  if (!win) return null;
  const css = getComputedStyle(document.documentElement);
  const v = (name, fallback) => (css.getPropertyValue(name) || fallback).trim();
  win.document.title = title;
  win.document.body.innerHTML = '<textarea spellcheck="false" wrap="off"></textarea>';
  const style = win.document.createElement('style');
  style.textContent = `
    html, body { margin: 0; height: 100%; background: ${v('--bg', '#0b0d14')}; }
    textarea { box-sizing: border-box; width: 100%; height: 100%; padding: 14px 16px; border: none; outline: none; resize: none;
      background: ${v('--bg-secondary', '#131521')}; color: ${v('--text', '#e8eaf2')};
      font: 14px/1.6 ${v('--font-code', 'monospace')}; tab-size: 2; }`;
  win.document.head.appendChild(style);
  const ta = win.document.querySelector('textarea');
  ta.value = text;
  ta.focus();
  ta.addEventListener('input', () => onInput(ta.value));
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); onInput(ta.value); }
  });
  let closed = false;
  const finish = () => { if (closed) return; closed = true; clearInterval(watch); onClose(); };
  const watch = setInterval(() => { if (win.closed) finish(); }, 400);
  win.addEventListener('pagehide', finish);
  return {
    close: () => { if (!win.closed) win.close(); finish(); },
    setText: (t) => { if (!win.closed && ta.value !== t) ta.value = t; },
  };
}
