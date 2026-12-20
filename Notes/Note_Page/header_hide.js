// header_hide.js — the header on the note page (owner's design).
// - Scrolling the note DOWN slides the header away; scrolling UP brings it back.
// - A collapse button (at the right of the header) hides the header and keeps it hidden;
//   a small tab at the top right brings it back. The choice is remembered in this browser.
// Only while a note is open: startHeaderHide(scroller) turns it on, stopHeaderHide() off.
// It sets classes on <body>: "header-hidden" (scrolled away) and "header-collapsed" (button).

import { icon } from '../../src/Common/icons.js';

const HIDE_KEY = 'texidian_header_collapsed';
const HIDE_MIN_SCROLL = 60; // the header stays while near the top of the note
const HIDE_STEP = 8;        // ignore tiny scroll movements

const HIDE_CSS = `
  .app-header { transition: transform 0.25s ease; }
  body.header-hidden .app-header,
  body.header-collapsed .app-header { transform: translateY(-100%); }

  .header-collapse-btn, .header-show-tab {
    display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
    border: 1px solid var(--border); background: var(--surface); color: var(--text-secondary);
    transition: color var(--transition), border-color var(--transition);
  }
  .header-collapse-btn { width: 36px; height: 36px; border-radius: var(--radius-sm); }
  .header-collapse-btn svg { transform: rotate(180deg); }               /* chevron up */
  .header-collapse-btn:hover, .header-show-tab:hover { color: var(--text); border-color: var(--accent); }
  .header-show-tab {
    position: fixed; top: 0; right: clamp(10px, 3vw, 32px); z-index: 75;
    width: 44px; height: 22px; border-top: none; border-radius: 0 0 10px 10px;
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.25);
  }
  body:not(.header-collapsed) .header-show-tab { display: none; }
  @media (max-width: 440px) { .header-collapse-btn { width: 32px; height: 32px; } }
`;

let hideScroller = null;
let hideLastTop = 0;
let hideButton = null;
let hideTab = null;

function hideEnsureStyle() {
  if (document.getElementById('header-hide-style')) return;
  const style = document.createElement('style');
  style.id = 'header-hide-style';
  style.textContent = HIDE_CSS;
  document.head.appendChild(style);
}

function hideSetCollapsed(on) {
  document.body.classList.toggle('header-collapsed', on);
  try { localStorage.setItem(HIDE_KEY, on ? '1' : '0'); } catch (_) {}
}

function hideOnScroll() {
  const top = hideScroller.scrollTop;
  if (Math.abs(top - hideLastTop) < HIDE_STEP) return;
  document.body.classList.toggle('header-hidden', top > hideLastTop && top > HIDE_MIN_SCROLL);
  hideLastTop = top;
}

export function startHeaderHide(scroller) {
  stopHeaderHide();
  hideEnsureStyle();
  hideScroller = scroller;
  hideLastTop = scroller.scrollTop;
  scroller.addEventListener('scroll', hideOnScroll, { passive: true });

  if (!hideButton) {
    hideButton = document.createElement('button');
    hideButton.type = 'button';
    hideButton.className = 'header-collapse-btn';
    hideButton.title = 'Hide the header';
    hideButton.setAttribute('aria-label', 'Hide the header');
    hideButton.innerHTML = icon('chevronDown', 16);
    hideButton.addEventListener('click', () => hideSetCollapsed(true));

    hideTab = document.createElement('button');
    hideTab.type = 'button';
    hideTab.className = 'header-show-tab';
    hideTab.title = 'Show the header';
    hideTab.setAttribute('aria-label', 'Show the header');
    hideTab.innerHTML = icon('chevronDown', 14);
    hideTab.addEventListener('click', () => hideSetCollapsed(false));
  }
  const right = document.querySelector('.app-header .header-right');
  if (right) right.appendChild(hideButton);
  document.body.appendChild(hideTab);
  let collapsed = false;
  try { collapsed = localStorage.getItem(HIDE_KEY) === '1'; } catch (_) {}
  document.body.classList.toggle('header-collapsed', collapsed);
}

export function stopHeaderHide() {
  if (hideScroller) hideScroller.removeEventListener('scroll', hideOnScroll);
  hideScroller = null;
  if (hideButton) hideButton.remove();
  if (hideTab) hideTab.remove();
  document.body.classList.remove('header-hidden', 'header-collapsed'); // the cards page always shows the header
}
