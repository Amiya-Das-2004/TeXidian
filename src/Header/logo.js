// logo.js — the TeXidian logo at the left of the header.
// The owner's logo (blue quill and pen nib over a book; dark parts follow the theme),
// then the name "TeXidian" ("TeX" in green) and "PERSONAL NOTES" under it.
// Same style as the old app's logo, a bit smaller.

const LOGO_GREEN = '#22c55e';

// The picture: the owner's own logo (feather quill and pen nib over a closed
// book with a red bookmark), pasted in as given. Small changes:
//  - the quill is green, the same green as "TeX" (#22c55e, with a lighter and a darker shade) — owner's choice;
//  - the gradient ids got a "logo-" prefix, so they can't clash with other pictures;
//  - the book cover and the pen nib use theme colours (--logo-…, set below): in dark
//    mode the cover is dark grey, the nib light with a black hole and slit.
// The view is cropped to the drawing.
const LOGO_MARK_SVG = `
  <svg viewBox="26 6 152 168" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="logo-grad-b" x1="100%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#22c55e"/><stop offset="65%" stop-color="#2bcc66"/><stop offset="100%" stop-color="#16a34a"/></linearGradient>
      <linearGradient id="logo-grad-a" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#fff"/><stop offset="100%" stop-color="#e6eef0"/></linearGradient>
      <linearGradient id="logo-grad-c" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" style="stop-color: var(--logo-nib-1)"/><stop offset="50%" style="stop-color: var(--logo-nib-2)"/><stop offset="100%" style="stop-color: var(--logo-nib-3)"/></linearGradient>
    </defs>
    <path d="M48 109h100l11.5 24.5c.7 1.5-.3 2.5-2 2.5H48c-8 0-12.5 4.2-12.5 10S40 156 48 156h108.5c1.5 0 2.5 1 2.5 2.5 0 1-1 2-2.5 2H47c-11.5 0-18-6.7-18-16 0-6.5 3-12 7.5-18z" style="fill: var(--logo-cover)"/>
    <path d="M48 136h107.5v19.5H48c-6.8 0-11.5-4-11.5-9.7 0-5.8 4.7-9.8 11.5-9.8" fill="url(#logo-grad-a)"/>
    <path d="M48 140.5h106.5m-109.5 5h109.5m-108.5 5h108.5" stroke="#d2dcde" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M149 136h7.5v19.5H149Z" fill="#2e2e2e" opacity=".18"/>
    <path d="M50.6 149.6a2.3 2.3 0 0 1 2.3-2.3h13.8a2.3 2.3 0 0 1 2.3 2.3v19.582c0 1.403-1.586 2.22-2.728 1.404l-6.472-4.623-6.472 4.623c-1.142.816-2.728 0-2.728-1.404Z" fill="#c00"/>
    <path d="M174 11c-2 13-9 25-19 33-9 7-19 9-28 9l14 3c-9 11-23 19-37 23l7 3C99 92 84 97 69 96c2-12 9-24 20-35l-11 4c4-12 11-23 21-31l-5 10c9-11 20-19 32-24l-2 7c14-11 31-16 50-16" fill="url(#logo-grad-b)"/>
    <path d="M79 81c1 3 2 5 3 7 8-2 16-4 24-5-11 10-24 14-37 13 2-6 5-11 10-15" fill="#1fb457"/>
    <path d="M164 16c-30 16-61 39-85 68-6 7-13 17-18.8 26.2l4.6 3C71 103.5 78 93 84 85c23-27 52-50 80-69" fill="#d3f8e0"/>
    <g transform="rotate(213.7 44.49 58.58)">
      <rect x="-5.5" y="21" width="11" height="4.5" rx="1.5" fill="#22c55e"/>
      <path d="M0 0c2.2 6 6.8 11 7.5 16.5l-2 5h-11l-2-5C-6.8 11-2.2 6 0 0Z" fill="url(#logo-grad-c)" style="stroke: var(--logo-nib-edge)" stroke-width=".6"/>
      <path style="stroke: var(--logo-nib-hole)" stroke-linecap="round" d="M0 .8v10.7"/>
      <circle cy="12.5" r="1.8" style="fill: var(--logo-nib-hole)"/>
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
    transition: transform var(--transition);
  }
  .logo-mark svg { width: 37px; height: 41px; display: block; }
  .logo-btn:hover .logo-mark { transform: scale(1.05); }
  /* logo colours that follow the theme: dark parts in light mode, light parts in dark mode */
  :root {
    --logo-cover: #070808;
    --logo-nib-1: #3b4248; --logo-nib-2: #1c2024; --logo-nib-3: #070808; --logo-nib-edge: #ffffff; --logo-nib-hole: #d3f8e0;
  }
  :root[data-theme="dark"] {
    --logo-cover: #5a606b;   /* a little dark grey */
    --logo-nib-1: #ffffff; --logo-nib-2: #d5dbe1; --logo-nib-3: #a9b1ba; --logo-nib-edge: #0e1018; --logo-nib-hole: #070808;
  }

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
    .logo-mark svg { width: 30px; height: 32px; }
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
