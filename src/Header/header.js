// header.js — the bar across the top of the app (same look as the old app's header).
//   left:  logo + "TeXidian"
//   right: Connect · Save · light/dark switch
// It stays fixed at the top; the page content starts below it (--header-height).

import { createLogo } from './logo.js';
import { createConnectButton } from './connect_button.js';
import { createSaveButton } from './save_button.js';
import { createThemeToggle } from './theme_toggle.js';

const HEADER_CSS = `
  :root { --header-height: 74px; }

  .app-header {
    position: fixed; top: 0; left: 0; right: 0; z-index: 70;
    background: var(--header-bg);
    backdrop-filter: blur(16px) saturate(160%);
    -webkit-backdrop-filter: blur(16px) saturate(160%);
  }
  .header-inner {
    height: var(--header-height);
    padding: 0 clamp(10px, 3vw, 32px);
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    border-bottom: 1px solid var(--border);
  }
  .header-left  { display: flex; align-items: center; flex-shrink: 0; min-width: 0; }
  .header-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }

  @media (max-width: 600px) { :root { --header-height: 66px; } .header-inner { padding: 0 12px; gap: 8px; } }
  @media (max-width: 440px) { :root { --header-height: 60px; } .header-inner { padding: 0 8px; gap: 6px; } .header-right { gap: 5px; } }
`;

// Makes the header and returns it (put it at the top of the page).
export function createHeader() {
  if (!document.getElementById('header-style')) {
    const style = document.createElement('style');
    style.id = 'header-style';
    style.textContent = HEADER_CSS;
    document.head.appendChild(style);
  }
  const header = document.createElement('header');
  header.className = 'app-header';
  header.innerHTML = '<div class="header-inner"><div class="header-left"></div><div class="header-right"></div></div>';
  header.querySelector('.header-left').appendChild(createLogo());
  header.querySelector('.header-right').append(createConnectButton(), createSaveButton(), createThemeToggle());
  return header;
}
