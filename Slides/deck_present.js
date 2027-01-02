// deck_present.js — Present (owner, 2026-12-31): the deck full screen, one slide at a time, scaled to the screen.
// → / Space / Page Down / click: next (first the slide's \pause steps, then the next slide) · ← / Page Up: back ·
// Home / End · Esc: leave. Too much on a slide shrinks to fit, as in the editor. Videos play inside the slide
// (their own controls); Desmos / 3D show their saved picture with ▶ to make them live.
// presentDeck(deck, startIndex)

import { renderSlide, fitSlide, shrinkSlideToFit, slideSteps, renderSectionPage, presentSequence } from './slide_render.js';
import { deckSlides } from './slides_data.js';

const PRESENT_CSS = `
  .deck-present { position: fixed; inset: 0; z-index: 10000; background: #000; display: flex; align-items: center; justify-content: center; cursor: default; }
  .deck-present-hold { position: relative; overflow: hidden; box-shadow: 0 0 40px rgba(0,0,0,0.6); }
  /* owner, 2027-01-02: no page box; a ✕ at the top only when the mouse reaches the top edge (like a video player) */
  .deck-present-top { position: fixed; left: 0; right: 0; top: 0; height: 64px; display: flex; align-items: center; justify-content: flex-end; padding: 0 18px;
    background: linear-gradient(rgba(0,0,0,0.55), transparent); opacity: 0; pointer-events: none; transition: opacity 0.2s; z-index: 2; }
  .deck-present.show-top .deck-present-top { opacity: 1; pointer-events: auto; }
  .deck-present-x { width: 42px; height: 42px; border-radius: 50%; border: 0; background: rgba(20,20,20,0.75); color: #fff; font: 600 22px system-ui;
    cursor: pointer; display: flex; align-items: center; justify-content: center; }
  .deck-present-x:hover { background: rgba(60,60,60,0.9); }
  .deck-present.is-idle { cursor: none; }
`;

export function presentDeck(deck, startIndex = 0) {
  if (!document.getElementById('deck-present-style')) {
    const st = document.createElement('style');
    st.id = 'deck-present-style';
    st.textContent = PRESENT_CSS;
    document.head.appendChild(st);
  }
  const slides = deckSlides(deck);
  // what is shown, in order: the slides and (\sectionpages) the section dividers before them
  const seq = presentSequence(deck);
  let pos = Math.max(0, seq.findIndex(e => !e.divider && e.slide === Math.max(0, Math.min(slides.length - 1, startIndex))));
  let step = 0;
  let at = seq[pos].slide;
  const wrap = document.createElement('div');
  wrap.className = 'deck-present';
  wrap.tabIndex = -1;
  wrap.innerHTML = `<div class="deck-present-hold"></div>
    <div class="deck-present-top"><button type="button" class="deck-present-x" data-p="exit" title="Leave (Esc)" aria-label="Leave the presentation">✕</button></div>`;
  document.body.appendChild(wrap);
  const hold = wrap.querySelector('.deck-present-hold');
  // the part of the screen you see (a zoomed page, or Chrome's "Desktop site", makes the page wider than the screen)
  const screenBox = () => {
    const v = window.visualViewport;
    if (v && !document.fullscreenElement) {
      Object.assign(wrap.style, { left: `${v.offsetLeft}px`, top: `${v.offsetTop}px`, width: `${v.width}px`, height: `${v.height}px`, right: 'auto', bottom: 'auto' });
      return { w: v.width, h: v.height };
    }
    Object.assign(wrap.style, { left: '', top: '', width: '', height: '', right: '', bottom: '' });
    return { w: window.innerWidth, h: window.innerHeight };
  };
  const draw = () => {
    hold.innerHTML = '';
    const e = seq[pos];
    at = e.slide;
    const el = e.divider ? renderSectionPage(deck, e.divider, e.progress) : renderSlide(deck, slides[at], at, { step });
    hold.appendChild(el);
    const box = screenBox();
    fitSlide(el, hold, box.w, box.h);
    shrinkSlideToFit(el);

  };
  const stepsAt = p2 => (seq[p2].divider ? 0 : slideSteps(deck, slides[seq[p2].slide]));
  const goPos = (p2, atStep = 0) => { const n = Math.max(0, Math.min(seq.length - 1, p2)); if (n !== pos || atStep !== step) { pos = n; step = atStep; draw(); } };
  const go = i => goPos(seq.findIndex(e => !e.divider && e.slide === i)); // (a slide by its number)
  const next = () => { if (step < stepsAt(pos)) { step++; draw(); } else if (pos < seq.length - 1) goPos(pos + 1, 0); };
  const back = () => { if (step > 0) { step--; draw(); } else if (pos > 0) goPos(pos - 1, stepsAt(pos - 1)); };
  const leave = () => {
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', draw);
    if (window.visualViewport) { window.visualViewport.removeEventListener('resize', draw); window.visualViewport.removeEventListener('scroll', draw); }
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
    else if (e.key === 'Home') { e.preventDefault(); goPos(0); }
    else if (e.key === 'End') { e.preventDefault(); goPos(seq.length - 1); }
  };
  const onFs = () => { if (!document.fullscreenElement && wrap.isConnected) leave(); };
  // click: the right half → forward, the left half → back (owner)
  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]');
    if (b) { e.stopPropagation(); leave(); return; }
    if (e.target.closest('video, button, a, input, .blk-dsm, .blk-3d, .blk-media')) return; // (their own clicks)
    const r = wrap.getBoundingClientRect();
    if (e.clientX < r.left + r.width / 2) back(); else next();
  });
  // the mouse at the top edge shows the ✕; still for a while → the pointer hides
  let idle = null;
  wrap.addEventListener('mousemove', (e) => {
    wrap.classList.toggle('show-top', e.clientY < wrap.getBoundingClientRect().top + 70);
    wrap.classList.remove('is-idle');
    clearTimeout(idle);
    idle = setTimeout(() => { wrap.classList.remove('show-top'); wrap.classList.add('is-idle'); }, 2500);
  });
  wrap.addEventListener('mouseleave', () => wrap.classList.remove('show-top'));
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', draw);
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', draw); window.visualViewport.addEventListener('scroll', draw); }
  draw();
  wrap.focus();
  if (wrap.requestFullscreen) wrap.requestFullscreen().then(() => { document.addEventListener('fullscreenchange', onFs); draw(); }).catch(() => {});
  return { leave, go: i => go(i), next, back, get at() { return at; }, get step() { return step; } };
}
