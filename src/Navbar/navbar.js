// navbar.js — the green command bar under the header (same look as the old app's navbar).
//   left:   layout switch · folder filter ("ALL ▾")
//   centre: search box · knowledge graph
//   right:  delete · library · bookmarks · new note
// It stays fixed under the header; the page content starts below both
// (--navbar-height is kept up to date). Buttons for parts not built yet are dimmed.
// The look of every button lives here (the old app repeated it in each file).

import { createViewToggle } from './view_toggle.js';
import { createGroupFilter } from './group_filter.js';
import { createSearchBar } from './search_bar.js';
import { createGraphButton } from './graph_button.js';
import { createDeleteButton } from './delete_button.js';
import { createLibraryButton } from './library_button.js';
import { createBookmarksButton } from './bookmarks_button.js';
import { createAddButton } from './add_button.js';

const NAVBAR_CSS = `
  :root { --navbar-height: 66px; }

  .navbar-wrapper {
    position: fixed; top: var(--header-height); left: 0; right: 0; z-index: 60;
    padding: 10px clamp(10px, 3vw, 32px);
    background: var(--header-bg);
    backdrop-filter: blur(16px) saturate(160%);
    -webkit-backdrop-filter: blur(16px) saturate(160%);
  }

  /* ---------- the green bar (dark mode: neon green) ---------- */
  .navbar {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding: 8px 14px; border-radius: 14px;
    background: linear-gradient(135deg, #00ff87 0%, #00e676 26%, #10b981 65%, #059669 100%);
    border: 1px solid rgba(255, 255, 255, 0.4);
    box-shadow: 0 10px 30px -4px rgba(0, 255, 135, 0.42), 0 4px 12px rgba(0, 0, 0, 0.25),
                inset 0 1px 1px 0 rgba(255, 255, 255, 0.6);
  }
  .navbar-left, .navbar-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
  .navbar-center { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; margin: 0 4px; }

  /* ---------- buttons: dark glass ---------- */
  .nav-btn {
    position: relative;
    display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    height: 36px; min-width: 36px; padding: 0;
    border-radius: 9px; border: 1px solid rgba(0, 0, 0, 0.3);
    background: rgba(14, 18, 27, 0.88); color: #00ff87;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.12);
    font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; user-select: none;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  }
  .nav-btn svg { width: 16px; height: 16px; flex-shrink: 0; }
  .nav-btn:hover {
    background: #080b12; color: #ffffff; border-color: rgba(255, 255, 255, 0.35);
    transform: translateY(-1.5px);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35), 0 0 12px rgba(0, 255, 135, 0.5);
  }
  .nav-btn:active { transform: translateY(0); }
  .nav-btn.is-active {
    background: #ffffff; color: #047857; border-color: #ffffff;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35), 0 0 16px rgba(255, 255, 255, 0.7);
  }

  /* "+" new note: outlined green, fills on hover */
  .nav-btn.is-primary { background: #0c1018; border: 1.5px solid rgba(0, 255, 135, 0.7);
    box-shadow: 0 3px 12px rgba(0, 0, 0, 0.32), 0 0 12px rgba(0, 255, 135, 0.3); }
  .nav-btn.is-primary svg { width: 17px; height: 17px; }
  .nav-btn.is-primary:hover { background: #00ff87; color: #022b17; border-color: #00ff87;
    transform: translateY(-1.5px) scale(1.05); box-shadow: 0 6px 22px rgba(0, 0, 0, 0.45), 0 0 22px rgba(0, 255, 135, 0.8); }

  /* not built yet: dimmed, no hover lift */
  .nav-btn.is-soon { opacity: 0.45; cursor: default; }
  .nav-btn.is-soon:hover { transform: none; background: rgba(14, 18, 27, 0.88); color: #00ff87;
    border-color: rgba(0, 0, 0, 0.3); box-shadow: 0 2px 6px rgba(0, 0, 0, 0.22); }

  /* ---------- light mode: mint-jade bar, pearl buttons ---------- */
  [data-theme="light"] .navbar {
    background: linear-gradient(135deg, #d1fae5 0%, #a7f3d0 35%, #6ee7b7 75%, #34d399 100%);
    border: 1px solid rgba(255, 255, 255, 0.85);
    box-shadow: 0 10px 28px -4px rgba(16, 185, 129, 0.28), 0 4px 12px rgba(0, 0, 0, 0.05),
                inset 0 1px 2px rgba(255, 255, 255, 0.95);
  }
  [data-theme="light"] .nav-btn {
    background: rgba(255, 255, 255, 0.92); color: #047857;
    border: 1px solid rgba(16, 185, 129, 0.26);
    box-shadow: 0 2px 6px rgba(5, 150, 105, 0.1), inset 0 1px 0 rgba(255, 255, 255, 1);
  }
  [data-theme="light"] .nav-btn:hover {
    background: #ffffff; color: #065f46; border-color: #10b981;
    box-shadow: 0 5px 14px rgba(16, 185, 129, 0.28), 0 0 10px rgba(52, 211, 153, 0.25);
  }
  [data-theme="light"] .nav-btn.is-active { background: #059669; color: #ffffff; border-color: #059669;
    box-shadow: 0 4px 14px rgba(5, 150, 105, 0.35); }
  [data-theme="light"] .nav-btn.is-primary { background: linear-gradient(135deg, #059669 0%, #10b981 100%);
    color: #ffffff; border: 1px solid rgba(255, 255, 255, 0.45); box-shadow: 0 3px 12px rgba(16, 185, 129, 0.4); }
  [data-theme="light"] .nav-btn.is-primary:hover { background: linear-gradient(135deg, #047857 0%, #059669 100%);
    color: #ffffff; box-shadow: 0 6px 20px rgba(16, 185, 129, 0.55); }
  [data-theme="light"] .nav-btn.is-soon:hover { transform: none; background: rgba(255, 255, 255, 0.92); color: #047857;
    border-color: rgba(16, 185, 129, 0.26); box-shadow: 0 2px 6px rgba(5, 150, 105, 0.1); }
  [data-theme="light"] .nav-btn.is-primary.is-soon:hover { background: linear-gradient(135deg, #059669 0%, #10b981 100%); color: #ffffff; }

  /* ---------- smaller screens ---------- */
  @media (max-width: 600px) {
    .navbar-wrapper { padding: 8px 12px; }
    .navbar { gap: 6px; padding: 6px 10px; border-radius: 12px; }
    .navbar-left, .navbar-right, .navbar-center { gap: 5px; }
    .nav-btn { height: 32px; min-width: 32px; font-size: 11.5px; }
    .nav-btn svg { width: 14px; height: 14px; }
  }
  @media (max-width: 440px) { .navbar-wrapper { padding: 6px 8px; } .navbar { padding: 6px 8px; } }
  /* phones: search box gets its own row */
  @media (max-width: 520px) {
    .navbar { flex-wrap: wrap; }
    .navbar-center { order: 3; width: 100%; flex-basis: 100%; margin: 2px 0 0; }
  }
  @media (max-width: 340px) {
    .nav-btn { height: 28px; min-width: 28px; font-size: 10px; border-radius: 6px; }
    .nav-btn svg { width: 13px; height: 13px; }
  }
`;

// Makes the navbar and returns it (put it right after the header).
export function createNavbar() {
  if (!document.getElementById('navbar-style')) {
    const style = document.createElement('style');
    style.id = 'navbar-style';
    style.textContent = NAVBAR_CSS;
    document.head.appendChild(style);
  }
  const wrapper = document.createElement('div');
  wrapper.className = 'navbar-wrapper';
  wrapper.innerHTML = `
    <nav class="navbar" aria-label="Notes tools">
      <div class="navbar-left"></div>
      <div class="navbar-center"></div>
      <div class="navbar-right"></div>
    </nav>`;
  wrapper.querySelector('.navbar-left').append(createViewToggle(), createGroupFilter());
  wrapper.querySelector('.navbar-center').append(createSearchBar(), createGraphButton());
  wrapper.querySelector('.navbar-right').append(createDeleteButton(), createLibraryButton(), createBookmarksButton(), createAddButton());

  // keep --navbar-height equal to the real height (it grows when the search box wraps)
  const setHeight = () => {
    if (wrapper.offsetHeight > 0) document.documentElement.style.setProperty('--navbar-height', `${wrapper.offsetHeight}px`);
  };
  if (window.ResizeObserver) new ResizeObserver(setHeight).observe(wrapper);
  requestAnimationFrame(setHeight);
  return wrapper;
}
