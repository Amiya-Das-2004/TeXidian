// dock_panel.js — "Pop out": a block's writing area moves into a panel docked to the side of TeXidian
// (owner's choice: inside the page, no browser address bar). Phones: along the bottom. Laptops and big
// screens: on the RIGHT or along the BOTTOM — the "Right / Bottom" buttons switch it (remembered).
// The block keeps only its result (e.g. the drawn equation); "Reattach" (or ✓ / Esc / Ctrl+Enter in the
// block) puts the writing area back. It stays above a phone's on-screen keyboard.
// openDockPanel({ title, content, onClose }) → { close() } · dockPanelBox() → its screen box or null

const DOCK_SIDE_KEY = 'texidian_popout_side';
const DOCK_WIDE = 900; // narrower screens: always the bottom

const DOCKP_CSS = `
  .blk-dock-panel { position: fixed; z-index: 65; display: flex; flex-direction: column; background: var(--surface);
    border: 1px solid var(--accent); box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.35); }
  .blk-dock-panel.is-bottom { left: 0; right: 0; bottom: 0; height: 42vh; border-radius: 14px 14px 0 0; padding-bottom: 66px; }
  .blk-dock-panel.is-right { top: var(--dockp-top, 74px); right: 0; bottom: 0; width: min(46vw, 640px); border-radius: 14px 0 0 0; padding-bottom: 72px; }
  .blk-dock-head { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-bottom: 1px solid var(--border);
    font: 700 12px var(--font-ui); color: var(--text); flex-shrink: 0; }
  .blk-dock-head .grow { flex: 1; }
  .blk-dock-head button { height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--card);
    color: var(--text-secondary); font: 600 11px var(--font-ui); cursor: pointer; }
  .blk-dock-head button:hover, .blk-dock-head button.is-on { border-color: var(--accent); color: var(--accent); }
  .blk-dock-body { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 8px; }
  .blk-dock-body > .cde { display: flex !important; flex: 1; margin: 0; }
  @media (max-width: ${DOCK_WIDE - 1}px) { .blk-dock-side { display: none; } }
`;

let dockPanel = null;

function dockpSide() {
  if (window.innerWidth < DOCK_WIDE) return 'bottom';
  try { return localStorage.getItem(DOCK_SIDE_KEY) === 'right' ? 'right' : 'bottom'; } catch (_) { return 'bottom'; }
}

function dockpPlace() {
  if (!dockPanel) return;
  const side = dockpSide();
  dockPanel.classList.toggle('is-right', side === 'right');
  dockPanel.classList.toggle('is-bottom', side === 'bottom');
  dockPanel.querySelectorAll('[data-side]').forEach(b => b.classList.toggle('is-on', b.dataset.side === side));
  const header = document.querySelector('.app-header');
  const top = header && !document.body.classList.contains('header-hidden') && !document.body.classList.contains('header-collapsed')
    ? header.getBoundingClientRect().bottom : 0;
  dockPanel.style.setProperty('--dockp-top', `${Math.max(0, top)}px`);
  const vv = window.visualViewport;
  const hidden = vv ? Math.max(0, window.innerHeight - (vv.offsetTop + vv.height)) : 0;
  dockPanel.style.bottom = side === 'bottom' && hidden > 40 ? `${hidden}px` : '';
  window.dispatchEvent(new Event('texidian-dock-panel')); // the edited block's strip is placed again
}

export function dockPanelBox() {
  return dockPanel ? { side: dockpSide(), rect: dockPanel.getBoundingClientRect() } : null;
}

export function openDockPanel({ title = 'Writing', content, onClose = () => {} }) {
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
  panel.innerHTML = `
    <div class="blk-dock-head"><span></span><span class="grow"></span>
      <button type="button" class="blk-dock-side" data-side="right" title="Dock on the right">Right</button>
      <button type="button" class="blk-dock-side" data-side="bottom" title="Dock along the bottom">Bottom</button>
      <button type="button" data-reattach title="Put the writing back into the block">Reattach</button></div>
    <div class="blk-dock-body"></div>`;
  panel.querySelector('.blk-dock-head span').textContent = title;
  panel.querySelector('.blk-dock-body').appendChild(content);
  panel.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); }); // keep the cursor
  panel.addEventListener('click', (e) => {
    const side = e.target.closest('[data-side]');
    if (side) { try { localStorage.setItem(DOCK_SIDE_KEY, side.dataset.side); } catch (_) {} dockpPlace(); }
    if (e.target.closest('[data-reattach]')) close();
  });
  document.body.appendChild(panel);
  dockPanel = panel;

  const vv = window.visualViewport;
  function close() {
    if (panel._closed) return;
    panel._closed = true;
    panel.remove();
    if (dockPanel === panel) dockPanel = null;
    window.removeEventListener('resize', dockpPlace);
    if (vv) { vv.removeEventListener('resize', dockpPlace); vv.removeEventListener('scroll', dockpPlace); }
    window.dispatchEvent(new Event('texidian-dock-panel'));
    onClose();
  }
  panel._close = close;
  window.addEventListener('resize', dockpPlace);
  if (vv) { vv.addEventListener('resize', dockpPlace); vv.addEventListener('scroll', dockpPlace); }
  dockpPlace();
  return { close };
}
