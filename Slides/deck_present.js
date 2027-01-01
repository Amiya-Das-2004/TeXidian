// deck_present.js — Present (owner, 2026-12-31): the deck full screen, one slide at a time, scaled to the screen.
// → / Space / Page Down / click: next (first the slide's \pause steps, then the next slide) · ← / Page Up: back ·
// Home / End · Esc: leave. Too much on a slide shrinks to fit, as in the editor. Videos play inside the slide
// (their own controls); Desmos / 3D show their saved picture with ▶ to make them live.
// presentDeck(deck, startIndex)

import { renderSlide, fitSlide, shrinkSlideToFit, slideSteps } from './slide_render.js';
import { deckSlides } from './slides_data.js';

const PRESENT_CSS = `
  .deck-present { position: fixed; inset: 0; z-index: 10000; background: #000; display: flex; align-items: center; justify-content: center; cursor: default; }
  .deck-present-hold { position: relative; overflow: hidden; box-shadow: 0 0 40px rgba(0,0,0,0.6); }
  .deck-present-bar { position: fixed; right: 14px; bottom: 12px; display: flex; gap: 6px; align-items: center; opacity: 0; transition: opacity 0.2s;
    font: 600 12px var(--font-ui, system-ui); color: #ddd; }
  .deck-present:hover .deck-present-bar { opacity: 1; }
  .deck-present-bar button { height: 28px; min-width: 32px; padding: 0 10px; border-radius: 8px; border: 1px solid #555; background: rgba(30,30,30,0.85);
    color: #eee; font: inherit; cursor: pointer; }
  .deck-present-bar button:hover { border-color: #aaa; }
`;

export function presentDeck(deck, startIndex = 0) {
  if (!document.getElementById('deck-present-style')) {
    const st = document.createElement('style');
    st.id = 'deck-present-style';
    st.textContent = PRESENT_CSS;
    document.head.appendChild(st);
  }
  const slides = deckSlides(deck);
  let at = Math.max(0, Math.min(slides.length - 1, startIndex));
  let step = 0;
  const wrap = document.createElement('div');
  wrap.className = 'deck-present';
  wrap.tabIndex = -1;
  wrap.innerHTML = `<div class="deck-present-hold"></div>
    <div class="deck-present-bar"><button type="button" data-p="prev" title="Back (←)">‹</button><span class="deck-present-no"></span>
      <button type="button" data-p="next" title="Next (→)">›</button><button type="button" data-p="exit" title="Leave (Esc)">✕</button></div>`;
  document.body.appendChild(wrap);
  const hold = wrap.querySelector('.deck-present-hold');
  const draw = () => {
    hold.innerHTML = '';
    const el = renderSlide(deck, slides[at], at, { step });
    hold.appendChild(el);
    fitSlide(el, hold, window.innerWidth, window.innerHeight);
    shrinkSlideToFit(el);
    wrap.querySelector('.deck-present-no').textContent = `${at + 1} / ${slides.length}`;
  };
  const go = (i, atStep = 0) => { const n = Math.max(0, Math.min(slides.length - 1, i)); if (n !== at || atStep !== step) { at = n; step = atStep; draw(); } };
  const next = () => { if (step < slideSteps(deck, slides[at])) { step++; draw(); } else if (at < slides.length - 1) go(at + 1, 0); };
  const back = () => { if (step > 0) { step--; draw(); } else if (at > 0) go(at - 1, slideSteps(deck, slides[at - 1])); };
  const leave = () => {
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', draw);
    document.removeEventListener('fullscreenchange', onFs);
    wrap.remove();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };
  const onKey = (e) => {
    const typing = e.target && e.target.closest && e.target.closest('input, textarea, [contenteditable="true"], .dcg-container');
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); leave(); return; }
    if (typing) return;
    if (['ArrowRight', 'PageDown', ' ', 'Enter', 'ArrowDown'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); next(); }
    else if (['ArrowLeft', 'PageUp', 'Backspace', 'ArrowUp'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); back(); }
    else if (e.key === 'Home') { e.preventDefault(); go(0); }
    else if (e.key === 'End') { e.preventDefault(); go(slides.length - 1); }
  };
  const onFs = () => { if (!document.fullscreenElement && wrap.isConnected) leave(); };
  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]');
    if (b) { e.stopPropagation(); if (b.dataset.p === 'prev') back(); else if (b.dataset.p === 'next') next(); else leave(); return; }
    if (e.target.closest('video, button, a, input, .blk-dsm, .blk-3d, .blk-media')) return; // (their own clicks)
    next();
  });
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', draw);
  draw();
  wrap.focus();
  if (wrap.requestFullscreen) wrap.requestFullscreen().then(() => { document.addEventListener('fullscreenchange', onFs); draw(); }).catch(() => {});
  return { leave, go: i => go(i), next, back, get at() { return at; }, get step() { return step; } };
}
