// logo.js — the TeXidian logo at the left of the header.
// A green open notebook with a feather quill (fountain-pen nib) writing on it,
// then the name "TeXidian" ("TeX" in green) and "PERSONAL NOTES" under it.
// Same style as the old app's logo, a bit smaller.

const LOGO_GREEN = '#22c55e';
const LOGO_GREEN_HOVER = '#16a34a';

// The picture (24×24 grid). The quill is drawn pointing straight up from its nib tip,
// then turned 40° and placed so the tip touches the right page.
const LOGO_MARK_SVG = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <!-- open notebook -->
    <path d="M2 6h6a4 4 0 0 1 4 4v11a3 3 0 0 0-3-3H2z" stroke-width="1.8"/>
    <path d="M22 6h-6a4 4 0 0 0-4 4v11a3 3 0 0 1 3-3h7z" stroke-width="1.8"/>
    <!-- feather quill with a fountain-pen nib -->
    <g transform="translate(15.2 15.6) rotate(38)">
      <path d="M0 0 L-1.5 -3.4 Q0 -4.4 1.5 -3.4 Z" fill="currentColor" stroke="none"/>            <!-- nib -->
      <line x1="0" y1="-0.9" x2="0" y2="-2.9" stroke="var(--bg)" stroke-width="0.5"/>               <!-- nib slit -->
      <path d="M0 -5.2 C-3.6 -8.4 -3.4 -13.6 0 -17 C2.9 -13.6 3 -8.4 0 -5.2 Z" fill="currentColor" fill-opacity="0.35" stroke-width="1.1"/> <!-- feather -->
      <line x1="0" y1="-4.2" x2="0" y2="-16" stroke-width="1"/>                                     <!-- shaft -->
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
