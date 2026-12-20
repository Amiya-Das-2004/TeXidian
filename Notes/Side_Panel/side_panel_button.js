// side_panel_button.js — the round button that opens and closes the side panel.
// It floats at the top-left of the note page; while the panel is open it sits just
// right of the panel's edge (so it can close it again). Shown only while a note is open.
// (The floating toolbar, step 3, gets a side panel button too.)

import { icon } from '../../src/Common/icons.js';
import { toggleSidePanel, onSidePanelChange, isSidePanelOpen } from './side_panel.js';

const SIDE_BTN_CSS = `
  .side-panel-btn {
    position: fixed; z-index: 66; left: 12px; top: calc(var(--header-height) + 12px);
    width: 34px; height: 34px; border-radius: 50%; cursor: pointer;
    display: inline-flex; align-items: center; justify-content: center;
    border: 1px solid var(--border); background: var(--surface); color: var(--text);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
    transition: left 0.25s cubic-bezier(0.4, 0, 0.2, 1), top 0.25s ease, color var(--transition), border-color var(--transition);
  }
  .side-panel-btn:hover, .side-panel-btn.is-on { color: var(--accent); border-color: var(--accent); }
  body.header-hidden .side-panel-btn, body.header-collapsed .side-panel-btn { top: 12px; }
  body.side-panel-open .side-panel-btn { left: calc(min(var(--side-panel-width, 300px), 100vw - 48px) + 8px); }
  body:not(.note-open) .side-panel-btn { display: none; }
`;

let sideBtn = null;

// The button (made once; put it on the page with document.body.appendChild)
export function getSidePanelButton() {
  if (sideBtn) return sideBtn;
  if (!document.getElementById('side-panel-btn-style')) {
    const style = document.createElement('style');
    style.id = 'side-panel-btn-style';
    style.textContent = SIDE_BTN_CSS;
    document.head.appendChild(style);
  }
  sideBtn = document.createElement('button');
  sideBtn.type = 'button';
  sideBtn.className = 'side-panel-btn';
  sideBtn.title = 'Side panel';
  sideBtn.setAttribute('aria-label', 'Side panel');
  sideBtn.innerHTML = icon('sidebar', 17);
  sideBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleSidePanel(); });
  const show = () => {
    sideBtn.classList.toggle('is-on', isSidePanelOpen());
    sideBtn.setAttribute('aria-expanded', isSidePanelOpen() ? 'true' : 'false');
  };
  onSidePanelChange(show);
  show();
  return sideBtn;
}
