// logo.js — the TeXidian logo at the left of the header.
// A green open notebook with a solid feather quill writing on the left page,
// then the name "TeXidian" ("TeX" in green) and "PERSONAL NOTES" under it.
// Same style as the old app's logo, a bit smaller.

const LOGO_GREEN = '#22c55e';
const LOGO_GREEN_HOVER = '#16a34a';

// The picture (24×24 grid): an open notebook, and a solid feather quill standing on
// the LEFT page, nib down, with a little line of ink. The feather is drawn pointing
// straight up from its nib tip, then tilted 24° and placed on the page.
// A mask cuts the thin shaft line and small notches out of the feather, so the
// page shows through them (like a real feather's split barbs).
const LOGO_MARK_SVG = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <defs>
      <mask id="logo-feather-cut" maskUnits="userSpaceOnUse" x="-6" y="-18" width="12" height="20">
        <rect x="-6" y="-18" width="12" height="20" fill="#fff"/>
        <!-- shaft line -->
        <path d="M0.05 -3.4 Q0.4 -9 0.5 -14.2" stroke="#000" stroke-width="0.5" fill="none"/>
        <!-- notches along the edges -->
        <g stroke="#000" stroke-width="0.45">
          <line x1="-3.2" y1="-8.6" x2="-1.6" y2="-7.5"/>
          <line x1="-2.9" y1="-11.6" x2="-1.3" y2="-10.6"/>
          <line x1="2.3" y1="-9.8" x2="1.0" y2="-8.7"/>
          <line x1="2.0" y1="-6.8" x2="0.8" y2="-5.8"/>
        </g>
      </mask>
    </defs>
    <!-- open notebook -->
    <path d="M2 6h6a4 4 0 0 1 4 4v11a3 3 0 0 0-3-3H2z" stroke-width="1.8"/>
    <path d="M22 6h-6a4 4 0 0 0-4 4v11a3 3 0 0 1 3-3h7z" stroke-width="1.8"/>
    <!-- ink line written by the quill -->
    <path d="M5.2 16.9 q0.8 -0.9 1.6 0 t1.6 0 t1.4 -0.2" stroke-width="0.8"/>
    <!-- feather quill (solid) -->
    <g transform="translate(4.9 16.6) rotate(24)">
      <!-- thin gap around the feather, so the notebook lines don't touch it -->
      <path d="M0 -3 C-3.6 -6 -3.8 -11.2 0.6 -15.6 C3 -11.4 2.6 -6 0 -3 Z" fill="var(--bg)" stroke="var(--bg)" stroke-width="1.4"/>
      <path d="M0 0 L0 -3.4" stroke-width="0.9"/>                                     <!-- quill tip -->
      <path d="M0 -3 C-3.6 -6 -3.8 -11.2 0.6 -15.6 C3 -11.4 2.6 -6 0 -3 Z"
            fill="currentColor" stroke="none" mask="url(#logo-feather-cut)"/>         <!-- feather -->
    </g>
  </svg>`;

const LOGO_CSS = `
  .logo-btn {
    display: flex; align-items: center; gap: 12px;
    border: none; background: none; padding: 0; margin: 0;
    color: inherit; font-family: inherit; cursor: pointer; user-select: none;
  }
  .logo-mark {
    display: flex; flex-shrink: 0;
    color: ${LOGO_GREEN};
    transition: transform var(--transition), color var(--transition);
  }
  .logo-mark svg { width: 34px; height: 34px; display: block; overflow: visible; }
  .logo-btn:hover .logo-mark { color: ${LOGO_GREEN_HOVER}; transform: scale(1.05); }

  .logo-name { display: flex; flex-direction: column; line-height: 1; text-align: center; }
  .logo-title {
    font-size: 21px; font-weight: 800; letter-spacing: -0.02em;
    color: var(--text); white-space: nowrap;
  }
  .logo-title .logo-tex { color: ${LOGO_GREEN}; }
  .logo-subtitle {
    margin-top: 3px;
    font-size: 8px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;
    color: var(--text-secondary); opacity: 0.65; white-space: nowrap;
  }

  /* smaller screens */
  @media (max-width: 440px) {
    .logo-btn { gap: 8px; }
    .logo-mark svg { width: 28px; height: 28px; }
    .logo-title { font-size: 17px; }
    .logo-subtitle { font-size: 7px; }
  }
  @media (max-width: 360px) {
    .logo-subtitle { display: none; }
  }
`;

// Makes the logo button. A click goes to the start page (the note cards).
export function createLogo() {
  if (!document.getElementById('logo-style')) {
    const style = document.createElement('style');
    style.id = 'logo-style';
    style.textContent = LOGO_CSS;
    document.head.appendChild(style);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'logo-btn';
  btn.title = 'TeXidian — home';
  btn.innerHTML = `
    <span class="logo-mark">${LOGO_MARK_SVG}</span>
    <span class="logo-name">
      <span class="logo-title"><span class="logo-tex">TeX</span>idian</span>
      <span class="logo-subtitle">Personal notes</span>
    </span>`;
  btn.addEventListener('click', () => { location.hash = ''; window.scrollTo({ top: 0, behavior: 'smooth' }); });
  return btn;
}
