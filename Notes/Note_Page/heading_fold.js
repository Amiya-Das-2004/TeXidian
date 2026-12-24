// heading_fold.js — fold a heading in the note, like Obsidian (owner, 2026-12-24): the ▾ beside a heading hides
// everything under it, up to the next heading of the same or a higher level (an H2 folds its H3s too).
//   · Shown when you point at the heading (always, faintly, on touch screens); a folded heading keeps its ▸ and
//     shows "…" after its title. Works while reading and while editing.
//   · Only how you see the note: nothing in the note changes. Remembered per note in this browser.
//   · A link to a block inside a folded part (…&goto=<block>) opens the fold. The PDF always prints everything.
// Runs after every drawing of the note ('texidian-blocks-drawn', block_editor.js).

import { openNoteId } from './note_page.js';

const FOLD_KEY = 'texidian-folds-';

const FOLD_CSS = `
  .blk-hwrap { position: relative; }
  .blk-fold { position: absolute; left: -24px; top: 50%; transform: translateY(-50%); width: 20px; height: 20px; padding: 0; border: 0;
    border-radius: 5px; background: none; color: var(--text-dim); cursor: pointer; opacity: 0; transition: opacity 0.15s, background 0.15s;
    display: inline-flex; align-items: center; justify-content: center; font-size: 13px; line-height: 1; z-index: 2; }
  .blk-fold::before { content: ''; border: 5px solid transparent; border-top: 7px solid currentColor; border-bottom: 0; transform: translateY(2px); transition: transform 0.15s; }
  .blk-hwrap:hover > .blk-fold, .blk-item:hover .blk-fold, .blk-fold:focus-visible { opacity: 0.85; }
  .blk-fold:hover { background: var(--accent-soft); color: var(--accent); }
  .blk-hwrap.is-folded > .blk-fold { opacity: 0.85; }
  .blk-hwrap.is-folded > .blk-fold::before { transform: rotate(-90deg) translateX(-2px); }
  .blk-hwrap.is-folded > .blk-heading:not(.blk-hnum)::after { content: ' …'; color: var(--text-dim); font-weight: 600; }
  @media (hover: none) { .blk-fold { opacity: 0.45; } }
  @media (max-width: 600px) { .blk-fold { left: -19px; width: 18px; } }
  .blk-list > .is-folded-away { display: none !important; }
`;

function foldStyle() {
  if (document.getElementById('blk-fold-style')) return;
  const st = document.createElement('style');
  st.id = 'blk-fold-style';
  st.textContent = FOLD_CSS;
  document.head.appendChild(st);
}

function foldRead(noteId) {
  try { return new Set(JSON.parse(localStorage.getItem(FOLD_KEY + noteId) || '[]')); } catch (_) { return new Set(); }
}

function foldWrite(noteId, set) {
  try {
    if (set.size) localStorage.setItem(FOLD_KEY + noteId, JSON.stringify([...set]));
    else localStorage.removeItem(FOLD_KEY + noteId);
  } catch (_) { /* (private mode: folds last until the page closes) */ }
}

// A top-level child of the list → its heading wrap (or null)
function foldHeadingOf(child) {
  if (child.classList.contains('blk-hwrap')) return child;
  if (child.classList.contains('blk-item')) return child.querySelector(':scope > .blk-hwrap');
  return null;
}

function foldLevel(wrap) {
  const m = /\bis-h([1-6])\b/.exec(wrap.className);
  return m ? Number(m[1]) : 1;
}

function foldApply() {
  const noteId = openNoteId();
  const list = document.querySelector('.note-page .blk-list');
  if (!noteId || !list) return;
  foldStyle();
  const folded = foldRead(noteId);
  const kids = [...list.children];
  // a link to a block inside a folded part opens it
  const goto = (/[?&]goto=([^&]+)/.exec(location.hash) || [])[1];
  let hideUnder = 0; // > 0: hiding until a heading of this level or higher
  let openedForGoto = false;
  const ranges = []; // [wrap id, [children]]
  kids.forEach((child) => {
    const wrap = foldHeadingOf(child);
    if (wrap) {
      const level = foldLevel(wrap);
      if (hideUnder && level <= hideUnder) hideUnder = 0;
      const id = wrap.getAttribute('data-block-id') || (wrap.querySelector('[data-block-id]') || {}).getAttribute?.('data-block-id') || '';
      if (!wrap.querySelector(':scope > .blk-fold')) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'blk-fold';
        b.contentEditable = 'false';
        wrap.prepend(b);
      }
      const btn = wrap.querySelector(':scope > .blk-fold');
      btn.dataset.fold = id;
      const isFolded = folded.has(id);
      wrap.classList.toggle('is-folded', isFolded);
      btn.title = isFolded ? 'Unfold: show what is under this heading' : 'Fold: hide what is under this heading';
      btn.setAttribute('aria-label', btn.title);
      btn.setAttribute('aria-expanded', isFolded ? 'false' : 'true');
      child.classList.toggle('is-folded-away', Boolean(hideUnder));
      if (hideUnder) ranges[ranges.length - 1][1].push(child);
      if (isFolded && !hideUnder) { hideUnder = level; ranges.push([id, []]); }
      return;
    }
    child.classList.toggle('is-folded-away', Boolean(hideUnder));
    if (hideUnder) ranges[ranges.length - 1][1].push(child);
  });
  if (goto) {
    ranges.forEach(([id, hidden]) => {
      if (hidden.some(c => c.matches(`[data-block-id="${CSS.escape(goto)}"]`) || c.querySelector(`[data-block-id="${CSS.escape(goto)}"]`))) { folded.delete(id); openedForGoto = true; }
    });
    if (openedForGoto) { foldWrite(noteId, folded); foldApply(); }
  }
}

// ---------- once for the page ----------
window.addEventListener('texidian-blocks-drawn', () => requestAnimationFrame(foldApply));
window.addEventListener('hashchange', () => setTimeout(foldApply, 50));
document.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest && e.target.closest('.note-page .blk-fold');
  if (!btn) return;
  e.preventDefault(); // (the heading is not put into editing)
  e.stopPropagation();
  const noteId = openNoteId();
  const id = btn.dataset.fold;
  if (!noteId || !id) return;
  const folded = foldRead(noteId);
  if (folded.has(id)) folded.delete(id); else folded.add(id);
  foldWrite(noteId, folded);
  foldApply();
}, true);
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.note-page .blk-fold')) { e.preventDefault(); e.stopPropagation(); } }, true);
document.addEventListener('keydown', (e) => {
  const btn = e.target.closest && e.target.closest('.note-page .blk-fold');
  if (btn && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }
});
