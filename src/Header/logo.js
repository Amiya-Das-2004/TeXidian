// logo.js — the TeXidian logo at the left of the header.
// A green line drawing of an open book with a feather quill on the right page,
// then the name "TeXidian" ("TeX" in green) and "PERSONAL NOTES" under it.
// Same style as the old app's logo, a bit smaller.

const LOGO_GREEN = '#22c55e';
const LOGO_GREEN_HOVER = '#16a34a';

// The picture (48×32 grid), line drawing: an open book seen slightly from the front
// (curved pages, stacked page edges, the cover under them) and a feather quill
// standing on the right page with its nib on the paper.
// The quill is drawn pointing straight up from its nib tip, then tilted 44° and made a bit bigger.
// A clip keeps the feather's stripes (barbs) inside its outline.
const LOGO_MARK_SVG = `
  <svg viewBox="0 0 48 32" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <defs>
      <clipPath id="logo-vane-clip">
        <path d="M0 -4.5 C-4.2 -8 -4.6 -15 0.2 -20.5 C3.2 -15 3 -8.5 0 -4.5 Z"/>
      </clipPath>
    </defs>
    <!-- book: two pages -->
    <path d="M24 12 C19 8 11 7 5 9 L3 23 C10 22 18 23 24 26 Z" stroke-width="1.3"/>
    <path d="M24 12 C29 8 37 7 43 9 L45 23 C38 22 30 23 24 26 Z" stroke-width="1.3"/>
    <!-- stacked page edges -->
    <path d="M3 23 L2.2 24.8 C10 24 18 25 24 27.8 C30 25 38 24 45.8 24.8 L45 23" stroke-width="1"/>
    <!-- cover -->
    <path d="M2.2 24.8 L1.2 26.8 C10 26.2 18 27.4 24 30.2 C30 27.4 38 26.2 46.8 26.8 L45.8 24.8" stroke-width="1.3"/>
    <!-- spine -->
    <path d="M24 12 L24 26" stroke-width="1"/>
    <!-- feather quill -->
    <g transform="translate(28.6 22) rotate(44) scale(1.2)">
      <!-- background behind the feather, so page lines don't show through -->
      <path d="M0 -4.5 C-4.2 -8 -4.6 -15 0.2 -20.5 C3.2 -15 3 -8.5 0 -4.5 Z" fill="var(--bg)" stroke="none"/>
      <!-- stripes (barbs) -->
      <g clip-path="url(#logo-vane-clip)" stroke-width="0.6">
        <path d="M0 -6 l-4 -2.4 M0 -8.2 l-4 -2.4 M0 -10.4 l-4 -2.4 M0 -12.6 l-4 -2.4 M0 -14.8 l-4 -2.4 M0.1 -17 l-4 -2.4"/>
        <path d="M0 -7 l3.2 -2.4 M0 -9.2 l3.2 -2.4 M0 -11.4 l3.2 -2.4 M0 -13.6 l3.2 -2.4 M0.1 -15.8 l3.2 -2.4"/>
      </g>
      <!-- feather outline -->
      <path d="M0 -4.5 C-4.2 -8 -4.6 -15 0.2 -20.5 C3.2 -15 3 -8.5 0 -4.5 Z" stroke-width="1"/>
      <!-- shaft and nib -->
      <path d="M0 -1.6 L0 -4.5 Q0.15 -12 0.2 -20.5" stroke-width="0.9"/>
      <path d="M0 0 L-0.75 -1.9 L0.75 -1.9 Z" fill="currentColor" stroke-width="0.6"/>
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
  .logo-mark svg { width: 45px; height: 30px; display: block; overflow: visible; }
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
    .logo-mark svg { width: 36px; height: 24px; }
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
