// dock_panel.js — one panel that can FLOAT (a movable window) or be ATTACHED to the LEFT, RIGHT or
// BOTTOM of the note (owner, 2026-12-22). Used by the equation's "Pop out" (its TeX) and by [[links]]
// (the linked note's reader, Interconnected_Notes/link_popup.js).
// - Attached, it is part of the page, not a window over it: the note makes room (it gets narrower /
//   shorter, nothing is covered), the panel has the page's colour, no shadow, and a thin divider you
//   can drag to make it wider / taller. A docked side panel (outline) on the left is kept beside it.
// - Floating: drag it by its title bar, resize it from its corner.
// - The place and the sizes are remembered per use (kind). Phones / narrow screens: Float or Bottom.
// - It stays above a phone's on-screen keyboard. Only one panel at a time (a new one replaces it).
// openDockPanel({ title, content, kind, defaultSide, buttons: [{ label, title, onClick }], onClose })
//   → { close(), body } · dockPanelBox() → { side, rect } or null

const DOCK_WIDE = 900;          // narrower screens: Float or Bottom only
const DOCK_MIN = 220;           // smallest width / height when attached
const DOCK_SIDES = [['float', 'Float', 'A window you can move'], ['left', 'Left', 'Attach on the left'],
  ['right', 'Right', 'Attach on the right'], ['bottom', 'Bottom', 'Attach along the bottom']];

const DOCKP_CSS = `
  .blk-dock-panel { position: fixed; z-index: 65; display: flex; flex-direction: column; background: var(--bg); color: var(--text); }
  /* attached: part of the page — its colour, a divider on the inner edge, no shadow */
  .blk-dock-panel.is-left { top: var(--dockp-top, 74px); bottom: 0; left: var(--dockp-left, 0px); width: var(--dockp-w, 420px); border-right: 1px solid var(--border); }
  .blk-dock-panel.is-right { top: var(--dockp-top, 74px); bottom: 0; right: 0; width: var(--dockp-w, 420px); border-left: 1px solid var(--border); }
  .blk-dock-panel.is-bottom { left: 0; right: 0; bottom: 0; height: var(--dockp-h, 40vh); border-top: 1px solid var(--border); padding-bottom: 62px; }
  .blk-dock-panel.is-left, .blk-dock-panel.is-right { padding-bottom: 66px; }
  /* floating: a window */
  .blk-dock-panel.is-float { border: 1px solid var(--border); border-radius: 14px; overflow: hidden; resize: both;
    background: var(--card); box-shadow: 0 24px 64px rgba(0, 0, 0, 0.45); min-width: 280px; min-height: 180px;
    max-width: calc(100vw - 16px); max-height: calc(100vh - 16px); }
  .blk-dock-head { display: flex; align-items: center; gap: 6px; padding: 6px 10px; flex-shrink: 0; user-select: none;
    font: 700 12px var(--font-ui); color: var(--text); border-bottom: 1px solid var(--border); }
  .blk-dock-panel:not(.is-float) .blk-dock-head { background: var(--surface); }
  .blk-dock-panel.is-float .blk-dock-head { cursor: grab; background: var(--surface); }
  .blk-dock-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .blk-dock-sides { display: inline-flex; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; flex-shrink: 0; }
  .blk-dock-sides button { height: 22px; padding: 0 8px; border: none; border-left: 1px solid var(--border); background: var(--card);
    color: var(--text-secondary); font: 600 10.5px var(--font-ui); cursor: pointer; }
  .blk-dock-sides button:first-child { border-left: none; }
  .blk-dock-sides button.is-on { background: var(--accent-soft); color: var(--accent); }
  .blk-dock-btn { height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--card);
    color: var(--text-secondary); font: 600 11px var(--font-ui); cursor: pointer; flex-shrink: 0; }
  .blk-dock-btn:hover, .blk-dock-sides button:hover { color: var(--accent); }
  .blk-dock-body { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: auto; }
  .blk-dock-body > .cde { display: flex !important; flex: 1; margin: 8px; }
  .blk-dock-grip { position: absolute; z-index: 2; background: transparent; touch-action: none; }
  .blk-dock-grip:hover, .blk-dock-grip.is-drag { background: color-mix(in srgb, var(--accent) 45%, transparent); }
  .is-left > .blk-dock-grip { top: 0; bottom: 0; right: -3px; width: 6px; cursor: col-resize; }
  .is-right > .blk-dock-grip { top: 0; bottom: 0; left: -3px; width: 6px; cursor: col-resize; }
  .is-bottom > .blk-dock-grip { left: 0; right: 0; top: -3px; height: 6px; cursor: row-resize; }
  .is-float > .blk-dock-grip { display: none; }
  @media (max-width: ${DOCK_WIDE - 1}px) { .blk-dock-sides [data-side="left"], .blk-dock-sides [data-side="right"] { display: none; } }
  /* the note makes room for an attached panel */
  body.dockp-left .note-page { left: calc(var(--dockp-left, 0px) + var(--dockp-w, 420px)) !important; }
  body.dockp-right .note-page { right: var(--dockp-w, 420px); }
  body.dockp-bottom .note-page { bottom: var(--dockp-h, 40vh); }
  /* the notes home page (green bar + cards) makes room too (owner, 2026-12-24: a PDF docked there covered the bar) */
  body.dockp-right .navbar-wrapper { right: var(--dockp-w, 420px); }
  body.dockp-right .notes-area { margin-right: var(--dockp-w, 420px); }
  body.dockp-left .navbar-wrapper { left: calc(var(--dockp-left, 0px) + var(--dockp-w, 420px)); }
  body.dockp-left .notes-area { margin-left: calc(var(--dockp-left, 0px) + var(--dockp-w, 420px)); }
  body.dockp-bottom .notes-area { padding-bottom: var(--dockp-h, 40vh); }
`;

let dockPanel = null;

function dockpStore(key, value) {
  try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch (_) {}
  return null;
}

function dockpSide(kind, fallback) {
  let side = dockpStore(`texidian_dock_side_${kind}`) || fallback;
  if (!DOCK_SIDES.some(([k]) => k === side)) side = fallback;
  if (window.innerWidth < DOCK_WIDE && (side === 'left' || side === 'right')) side = 'bottom';
  return side;
}

// Put the panel (and the room the note gives it) in place
function dockpPlace() {
  if (!dockPanel) return;
  const { kind, fallback } = dockPanel._opts;
  const side = dockpSide(kind, fallback);
  const root = document.documentElement;
  DOCK_SIDES.forEach(([k]) => dockPanel.classList.toggle(`is-${k}`, k === side));
  dockPanel.querySelectorAll('[data-side]').forEach(b => b.classList.toggle('is-on', b.dataset.side === side));
  ['left', 'right', 'bottom'].forEach(k => document.body.classList.toggle(`dockp-${k}`, k === side));
  const header = document.querySelector('.app-header');
  const top = header && !document.body.classList.contains('header-hidden') && !document.body.classList.contains('header-collapsed')
    ? header.getBoundingClientRect().bottom : 0;
  root.style.setProperty('--dockp-top', `${Math.max(0, top)}px`);
  // a docked side panel (outline) on the left stays beside it
  const sideDocked = document.body.classList.contains('side-docked') && document.body.classList.contains('side-panel-open');
  root.style.setProperty('--dockp-left', sideDocked ? getComputedStyle(root).getPropertyValue('--side-panel-width') || '300px' : '0px');
  const w = Math.max(DOCK_MIN, Math.min(window.innerWidth * 0.6, Number(dockpStore(`texidian_dock_w_${kind}`)) || 440));
  const h = Math.max(DOCK_MIN * 0.8, Math.min(window.innerHeight * 0.7, Number(dockpStore(`texidian_dock_h_${kind}`)) || window.innerHeight * 0.4));
  root.style.setProperty('--dockp-w', `${Math.round(w)}px`);
  root.style.setProperty('--dockp-h', `${Math.round(h)}px`);
  if (side === 'float') {
    const f = JSON.parse(dockpStore(`texidian_dock_float_${kind}`) || 'null') || {};
    const fw = Math.min(f.w || 560, window.innerWidth - 16);
    const fh = Math.min(f.h || Math.round(window.innerHeight * 0.6), window.innerHeight - 16);
    Object.assign(dockPanel.style, {
      width: `${fw}px`, height: `${fh}px`,
      left: `${Math.max(8, Math.min(f.x != null ? f.x : window.innerWidth - fw - 32, window.innerWidth - fw - 8))}px`,
      top: `${Math.max(8, Math.min(f.y != null ? f.y : Math.max(8, top + 16), window.innerHeight - 60))}px`,
    });
  } else {
    Object.assign(dockPanel.style, { width: '', height: '', left: '', top: '' });
  }
  const vv = window.visualViewport;
  const hidden = vv ? Math.max(0, window.innerHeight - (vv.offsetTop + vv.height)) : 0;
  dockPanel.style.bottom = side === 'bottom' && hidden > 40 ? `${hidden}px` : '';
  window.dispatchEvent(new Event('texidian-dock-panel')); // the edited block's strip is placed again
}

export function dockPanelBox() {
  return dockPanel ? { side: dockpSide(dockPanel._opts.kind, dockPanel._opts.fallback), rect: dockPanel.getBoundingClientRect() } : null;
}

// Drag the title bar (floating) or the divider (attached)
function dockpDrag(panel) {
  const { kind } = panel._opts;
  panel.querySelector('.blk-dock-head').addEventListener('pointerdown', (e) => {
    if (!panel.classList.contains('is-float') || e.target.closest('button')) return;
    e.preventDefault();
    const r = panel.getBoundingClientRect();
    const offX = e.clientX - r.left;
    const offY = e.clientY - r.top;
    const move = (ev) => {
      panel.style.left = `${Math.max(8, Math.min(window.innerWidth - 120, ev.clientX - offX))}px`;
      panel.style.top = `${Math.max(8, Math.min(window.innerHeight - 60, ev.clientY - offY))}px`;
    };
    const up = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      const b = panel.getBoundingClientRect();
      dockpStore(`texidian_dock_float_${kind}`, JSON.stringify({ x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }));
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
  });
  // a floating panel resized from its corner: remember the size
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => {
      if (!panel.classList.contains('is-float') || !panel.isConnected) return;
      const b = panel.getBoundingClientRect();
      if (b.width && b.height) dockpStore(`texidian_dock_float_${kind}`, JSON.stringify({ x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }));
    }).observe(panel);
  }
  const grip = panel.querySelector('.blk-dock-grip');
  grip.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    grip.classList.add('is-drag');
    const move = (ev) => {
      if (panel.classList.contains('is-bottom')) {
        dockpStore(`texidian_dock_h_${kind}`, String(Math.round(window.innerHeight - ev.clientY)));
      } else {
        const left = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dockp-left')) || 0;
        const w = panel.classList.contains('is-right') ? window.innerWidth - ev.clientX : ev.clientX - left;
        dockpStore(`texidian_dock_w_${kind}`, String(Math.round(w)));
      }
      dockpPlace();
    };
    const up = () => { grip.classList.remove('is-drag'); grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
  });
}

export function openDockPanel({ title = 'Writing', content, kind = 'writing', defaultSide = 'bottom', buttons = [], onClose = () => {} }) {
  if (dockPanel) dockPanel._close();
  if (!document.getElementById('dockp-style')) {
    const style = document.createElement('style');
    style.id = 'dockp-style';
    style.textContent = DOCKP_CSS;
    document.head.appendChild(style);
  }
  const panel = document.createElement('section');
  panel.className = 'blk-dock-panel';
  panel.setAttribute('aria-label', title);
  panel._opts = { kind, fallback: defaultSide };
  panel.innerHTML = `<div class="blk-dock-grip" title="Drag to resize"></div>
    <div class="blk-dock-head"><span class="blk-dock-title"></span>
      <span class="blk-dock-sides" role="group" aria-label="Where">${DOCK_SIDES.map(([k, l, t]) => `<button type="button" data-side="${k}" title="${t}">${l}</button>`).join('')}</span>
      ${buttons.map((b, i) => `<button type="button" class="blk-dock-btn" data-btn="${i}" title="${b.title || ''}">${b.label}</button>`).join('')}</div>
    <div class="blk-dock-body"></div>`;
  panel.querySelector('.blk-dock-title').textContent = title;
  const body = panel.querySelector('.blk-dock-body');
  if (content) body.appendChild(content);
  panel.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); }); // keep the cursor
  panel.addEventListener('click', (e) => {
    const side = e.target.closest('[data-side]');
    if (side) { dockpStore(`texidian_dock_side_${kind}`, side.dataset.side); dockpPlace(); return; }
    const b = e.target.closest('[data-btn]');
    if (b && buttons[Number(b.dataset.btn)]) buttons[Number(b.dataset.btn)].onClick(close);
  });
  document.body.appendChild(panel);
  dockPanel = panel;
  dockpDrag(panel);

  const vv = window.visualViewport;
  function close() {
    if (panel._closed) return;
    panel._closed = true;
    panel.remove();
    if (dockPanel === panel) {
      dockPanel = null;
      ['left', 'right', 'bottom'].forEach(k => document.body.classList.remove(`dockp-${k}`));
    }
    window.removeEventListener('resize', dockpPlace);
    if (vv) { vv.removeEventListener('resize', dockpPlace); vv.removeEventListener('scroll', dockpPlace); }
    window.dispatchEvent(new Event('texidian-dock-panel'));
    onClose();
  }
  panel._close = close;
  window.addEventListener('resize', dockpPlace);
  if (vv) { vv.addEventListener('resize', dockpPlace); vv.addEventListener('scroll', dockpPlace); }
  dockpPlace();
  return { close, body, panel };
}

// The page changed around it (header hidden, side panel opened …): place it again
if (typeof window !== 'undefined') {
  window.addEventListener('scroll', () => { if (dockPanel) dockpPlace(); }, true);
}
