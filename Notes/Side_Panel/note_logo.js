// note_logo.js — the note's logo at the top of the side panel (from the old app's 01_Sidebar_Logo.js;
// owner, 2026-12-24). Stored like the old app: note.logo = { type: 'auto' | 'image' | 'svg', shape:
// 'square' | 'circle', data } — old notes show their logo again.
//   auto  — the first letter of the title on a purple tile (the default)
//   image — a picture (file or pasted with Ctrl+V), made at most 256 px (data: a data URL)
//   svg   — pasted <svg> code; drawn as a picture (so code inside it never runs)
// ✎ (editing mode, on hover / always on touch screens) opens the box: preview, shape, source.

import { openDialog } from '../../src/Common/dialog.js';
import { showToast } from '../../src/Common/toast.js';

export const NOTE_LOGO_CSS = `
  .nlogo-card { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 10px 10px;
    border-radius: 12px; border: 1px solid var(--border); background: var(--card); margin-bottom: 14px; }
  .nlogo-edit { position: absolute; top: 8px; right: 8px; width: 26px; height: 26px; border-radius: 7px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text-secondary); cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
    opacity: 0; transition: opacity 0.2s; }
  .nlogo-card:hover .nlogo-edit, .nlogo-edit:focus-visible { opacity: 1; }
  @media (hover: none) { .nlogo-edit { opacity: 1; } }
  .nlogo-edit:hover { color: var(--accent); border-color: var(--accent); }
  .nlogo-pic { width: 64px; height: 64px; display: block; object-fit: cover; border: 1px solid var(--border); background: var(--surface); }
  .nlogo-pic.is-square { border-radius: 16px; } .nlogo-pic.is-circle { border-radius: 50%; }
  .nlogo-card .side-panel-title { text-align: center; }
  .nlogo-box { display: flex; flex-direction: column; gap: 12px; font-size: 13px; }
  .nlogo-preview { display: flex; justify-content: center; padding: 12px; border-radius: 10px; border: 1px solid var(--border); background: var(--card); }
  .nlogo-label { font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-secondary); margin-bottom: 6px; }
  .nlogo-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .nlogo-row button, .nlogo-src button { height: 34px; border-radius: 9px; border: 1px solid var(--border); background: var(--card); color: var(--text-secondary);
    font: 600 12px var(--font-ui); cursor: pointer; }
  .nlogo-row button.is-on, .nlogo-src button.is-on { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
  .nlogo-src { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .nlogo-drop { padding: 12px; border-radius: 9px; border: 1.5px dashed var(--border); text-align: center; color: var(--text-secondary); cursor: pointer; font-size: 12px; }
  .nlogo-drop:hover { border-color: var(--accent); color: var(--accent); }
  .nlogo-svg { width: 100%; box-sizing: border-box; min-height: 80px; padding: 8px; border-radius: 9px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 12px var(--font-code); resize: vertical; outline: none; }
  .nlogo-svg:focus { border-color: var(--accent); }
`;

function logoEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// The logo as an <img> (an SVG is drawn as a picture: nothing in it runs)
export function noteLogoHtml(note, logo = null) {
  const l = logo || (note && note.logo) || { type: 'auto', shape: 'square' };
  const shape = l.shape === 'circle' ? 'is-circle' : 'is-square';
  let src = '';
  if (l.type === 'image' && /^data:image\//.test(String(l.data || ''))) src = l.data;
  else if (l.type === 'svg' && /<svg[\s>]/i.test(String(l.data || ''))) src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(l.data)}`;
  else {
    const letter = logoEscape(((note && note.title) || 'N').trim().charAt(0).toUpperCase() || 'N');
    const rx = l.shape === 'circle' ? 50 : 24;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b6dff"/><stop offset="1" stop-color="#4f46e5"/></linearGradient></defs><rect width="100" height="100" rx="${rx}" fill="url(#g)"/><text x="50" y="66" font-family="Georgia, serif" font-size="52" font-weight="bold" fill="#fff" text-anchor="middle">${letter}</text></svg>`;
    src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  return `<img class="nlogo-pic ${shape}" src="${src}" alt="Note logo">`;
}

// A picture file → a data URL at most 256 px on its longer side
function logoShrink(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 256 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k));
        c.height = Math.max(1, Math.round(img.naturalHeight * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.9));
      };
      img.onerror = () => resolve('');
      img.src = reader.result;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

// The edit box. onSave(logo) — the caller stores it in the note
export function openNoteLogoBox(note, onSave) {
  const temp = { type: 'auto', shape: 'square', data: '', ...(note.logo || {}) };
  let box = null;
  const draw = () => {
    if (!box) return;
    box.querySelector('.nlogo-preview').innerHTML = noteLogoHtml(note, temp);
    box.querySelectorAll('[data-shape]').forEach(b => b.classList.toggle('is-on', b.dataset.shape === temp.shape));
    box.querySelectorAll('[data-src]').forEach(b => b.classList.toggle('is-on', b.dataset.src === temp.type));
    box.querySelector('.nlogo-imgpane').hidden = temp.type !== 'image';
    box.querySelector('.nlogo-svgpane').hidden = temp.type !== 'svg';
  };
  const takeFile = async (file) => {
    if (!file || !/^image\//.test(file.type)) return;
    if (file.type === 'image/svg+xml') { temp.type = 'svg'; temp.data = await file.text(); box.querySelector('.nlogo-svg').value = temp.data; draw(); return; }
    const data = await logoShrink(file);
    if (!data) { showToast('That picture could not be read', 'error'); return; }
    temp.type = 'image';
    temp.data = data;
    draw();
  };
  const onPaste = (e) => {
    const item = [...((e.clipboardData && e.clipboardData.items) || [])].find(i => i.type.startsWith('image/'));
    if (item) { e.preventDefault(); takeFile(item.getAsFile()); }
  };
  document.addEventListener('paste', onPaste);
  openDialog({
    title: 'Note logo',
    body: `<div class="nlogo-box">
      <div class="nlogo-preview"></div>
      <div><div class="nlogo-label">Shape</div><div class="nlogo-row">
        <button type="button" data-shape="square">Rounded square</button><button type="button" data-shape="circle">Circle</button></div></div>
      <div><div class="nlogo-label">Logo</div><div class="nlogo-src">
        <button type="button" data-src="auto">Title letter</button><button type="button" data-src="image">Image</button><button type="button" data-src="svg">SVG code</button></div></div>
      <div class="nlogo-imgpane" hidden><div class="nlogo-drop" data-pick>Choose a picture — or paste one (Ctrl+V)</div></div>
      <div class="nlogo-svgpane" hidden><textarea class="nlogo-svg" spellcheck="false" placeholder="<svg viewBox='0 0 100 100'>…</svg>">${temp.type === 'svg' ? logoEscape(temp.data || '') : ''}</textarea></div>
    </div>`,
    buttons: [
      { label: 'Cancel', onClick: () => document.removeEventListener('paste', onPaste) },
      { label: 'Save', primary: true, onClick: () => {
        document.removeEventListener('paste', onPaste);
        if (temp.type === 'svg' && !/<svg[\s>]/i.test(temp.data || '')) { showToast('That is not SVG code — the title letter is kept', 'error'); temp.type = 'auto'; temp.data = ''; }
        if (temp.type === 'image' && !temp.data) { temp.type = 'auto'; }
        onSave(temp.type === 'auto' ? { type: 'auto', shape: temp.shape, data: '' } : { ...temp });
      } },
    ],
    onDismiss: () => document.removeEventListener('paste', onPaste),
    onOpen: (b) => {
      box = b;
      b.addEventListener('click', (e) => {
        const shape = e.target.closest('[data-shape]');
        const src = e.target.closest('[data-src]');
        if (shape) { temp.shape = shape.dataset.shape; draw(); }
        if (src) { temp.type = src.dataset.src; if (temp.type === 'svg') temp.data = b.querySelector('.nlogo-svg').value.trim(); draw(); }
        if (e.target.closest('[data-pick]')) {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = 'image/png,image/jpeg,image/webp,image/svg+xml';
          input.onchange = () => takeFile(input.files[0]);
          input.click();
        }
      });
      b.querySelector('.nlogo-svg').addEventListener('input', (e) => { temp.data = e.target.value.trim(); draw(); });
      draw();
    },
  });
}
