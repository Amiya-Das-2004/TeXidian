// side_panel.js — the side panel on the LEFT of the note page (like the old app's outline drawer).
// It slides in over the note, under the header (and moves up when the header hides).
// Inside, from the top: the note's title, then "Outline" (the list of headings comes in step 7;
// the note's logo/cover in step 7 too).
// - Width: 300 px at first; drag its right edge to make it 260–600 px wide (remembered);
//   double-click the edge to go back to 300. On phones it is never wider than the screen
//   minus a strip, so there is always somewhere to tap to close it.
// - Opens and closes with the floating toolbar's side panel button; a click outside it or Esc
//   closes it too.
// - Very large screens (≥ 1400 px wide): it stays open BESIDE the note (the note moves right; no dark
//   cover, no closing by clicking outside) — owner's choice. Closing it there is remembered.

const SIDE_WIDTH_KEY = 'texidian_side_panel_width';
const SIDE_CLOSED_KEY = 'texidian_side_panel_closed'; // on very large screens: closed on purpose
const SIDE_DOCK_MIN = 1400;
const SIDE_WIDTH = { start: 300, min: 260, max: 600 };

const SIDE_CSS = `
  .side-panel-backdrop {
    position: fixed; left: 0; right: 0; bottom: 0; top: var(--header-height); z-index: 64;
    background: rgba(0, 0, 0, 0.3); opacity: 0; pointer-events: none;
    transition: opacity 0.2s ease, top 0.25s ease;
  }
  .side-panel {
    position: fixed; left: 0; bottom: 0; top: var(--header-height); z-index: 65;
    width: min(var(--side-panel-width, ${SIDE_WIDTH.start}px), calc(100vw - 48px));
    display: flex; flex-direction: column;
    background: var(--surface); color: var(--text);
    border-right: 1px solid var(--border);
    transform: translateX(-105%); visibility: hidden; /* closed: no shadow peeking in at the left edge */
    transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), top 0.25s ease, visibility 0s linear 0.25s;
  }
  body.header-hidden .side-panel, body.header-collapsed .side-panel,
  body.header-hidden .side-panel-backdrop, body.header-collapsed .side-panel-backdrop { top: 0; }
  body.side-panel-open .side-panel { transform: none; visibility: visible; box-shadow: 18px 0 48px rgba(0, 0, 0, 0.3); transition-delay: 0s; }
  body.side-panel-open .side-panel-backdrop { opacity: 1; pointer-events: auto; }
  /* very large screens: beside the note */
  body.side-docked .side-panel-backdrop { display: none; }
  body.side-docked.side-panel-open .side-panel { box-shadow: none; }
  body.side-docked.side-panel-open .note-page { left: var(--side-panel-width, 300px); }
  .note-page { transition: top 0.25s ease, left 0.25s cubic-bezier(0.4, 0, 0.2, 1); }

  .side-panel-body {
    flex: 1; overflow-y: auto; overflow-x: hidden; padding: 20px 18px 40px;
    scrollbar-width: thin; scrollbar-color: var(--border) transparent;
  }
  .side-panel-title { margin: 0; font-size: 16px; font-weight: 800; line-height: 1.3; overflow-wrap: anywhere; }
  .side-panel-head {
    margin: 22px 0 8px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em;
    text-transform: uppercase; color: var(--text-dim);
  }
  .side-panel-outline { min-height: 40px; }

  /* the right edge: drag to resize, double-click to reset */
  .side-panel-resizer {
    position: absolute; top: 0; right: -3px; bottom: 0; width: 7px; cursor: col-resize; touch-action: none;
  }
  .side-panel-resizer:hover, .side-panel-resizer.is-dragging { background: var(--accent); opacity: 0.5; }
`;

let sideEl = null;
let sideBackdrop = null;
const sideListeners = new Set();

function sideEscape(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function sideSetWidth(px, remember) {
  const w = Math.round(Math.min(SIDE_WIDTH.max, Math.max(SIDE_WIDTH.min, px)));
  document.documentElement.style.setProperty('--side-panel-width', `${w}px`);
  if (remember) { try { localStorage.setItem(SIDE_WIDTH_KEY, String(w)); } catch (_) {} }
}

function sideStartResize(resizer) {
  resizer.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    resizer.setPointerCapture(e.pointerId);
    resizer.classList.add('is-dragging');
    const move = (ev) => sideSetWidth(ev.clientX, false);
    const up = (ev) => {
      resizer.classList.remove('is-dragging');
      resizer.removeEventListener('pointermove', move);
      resizer.removeEventListener('pointerup', up);
      resizer.removeEventListener('pointercancel', up);
      sideSetWidth(ev.clientX, true);
    };
    resizer.addEventListener('pointermove', move);
    resizer.addEventListener('pointerup', up);
    resizer.addEventListener('pointercancel', up);
  });
  resizer.addEventListener('dblclick', () => {
    try { localStorage.removeItem(SIDE_WIDTH_KEY); } catch (_) {}
    sideSetWidth(SIDE_WIDTH.start, false);
  });
}

function sideBuild() {
  if (sideEl) return;
  if (!document.getElementById('side-panel-style')) {
    const style = document.createElement('style');
    style.id = 'side-panel-style';
    style.textContent = SIDE_CSS;
    document.head.appendChild(style);
  }
  let saved = 0;
  try { saved = Number(localStorage.getItem(SIDE_WIDTH_KEY)) || 0; } catch (_) {}
  sideSetWidth(saved || SIDE_WIDTH.start, false);

  sideBackdrop = document.createElement('div');
  sideBackdrop.className = 'side-panel-backdrop';
  sideBackdrop.addEventListener('click', () => closeSidePanel());

  sideEl = document.createElement('aside');
  sideEl.className = 'side-panel';
  sideEl.setAttribute('aria-label', 'Side panel');
  sideEl.innerHTML = `
    <div class="side-panel-body">
      <h2 class="side-panel-title"></h2>
      <div class="side-panel-head">Outline</div>
      <nav class="side-panel-outline" aria-label="Outline"></nav>
    </div>
    <div class="side-panel-resizer" title="Drag to resize (double-click to reset)"></div>`;
  sideStartResize(sideEl.querySelector('.side-panel-resizer'));
  document.body.append(sideBackdrop, sideEl);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isSidePanelOpen() && !sideDocked() && !document.querySelector('.tx-dialog, .tx-menu')) closeSidePanel();
  });
  window.addEventListener('resize', sideUpdateDocked);
  sideUpdateDocked();
}

function sideDocked() {
  return window.innerWidth >= SIDE_DOCK_MIN;
}

// Large ↔ small screen: beside the note, or sliding over it
function sideUpdateDocked() {
  const was = document.body.classList.contains('side-docked');
  const now = sideDocked();
  document.body.classList.toggle('side-docked', now);
  if (was && !now) closeSidePanel({ remember: false });
}

// When a note opens: on a very large screen the panel is open (unless you closed it there)
export function restoreSidePanel() {
  sideBuild();
  let closedOnPurpose = false;
  try { closedOnPurpose = localStorage.getItem(SIDE_CLOSED_KEY) === '1'; } catch (_) {}
  if (sideDocked() && !closedOnPurpose) openSidePanel({ remember: false });
}

// Fill the panel for this note (call when a note opens or changes)
export function setSidePanelNote(note) {
  sideBuild();
  sideEl.querySelector('.side-panel-title').innerHTML = sideEscape(note ? (note.title || 'Untitled Note') : '');
}

export function isSidePanelOpen() {
  return document.body.classList.contains('side-panel-open');
}

// fn(isOpen) runs when the panel opens or closes
export function onSidePanelChange(fn) {
  sideListeners.add(fn);
  return () => sideListeners.delete(fn);
}

function sideNotify() {
  const open = isSidePanelOpen();
  sideListeners.forEach((fn) => { try { fn(open); } catch (e) { console.error(e); } });
}

export function openSidePanel({ remember = true } = {}) {
  sideBuild();
  document.body.classList.add('side-panel-open');
  if (remember && sideDocked()) { try { localStorage.setItem(SIDE_CLOSED_KEY, '0'); } catch (_) {} }
  sideNotify();
}

// remember = false when the app closes it (leaving the note, a smaller window), not you
export function closeSidePanel({ remember = true } = {}) {
  if (!isSidePanelOpen()) return;
  document.body.classList.remove('side-panel-open');
  if (remember && sideDocked()) { try { localStorage.setItem(SIDE_CLOSED_KEY, '1'); } catch (_) {} }
  sideNotify();
}

export function toggleSidePanel() {
  if (isSidePanelOpen()) closeSidePanel();
  else openSidePanel();
}
