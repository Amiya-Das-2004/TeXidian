// theme_toggle.js — the light/dark switch button (same look as the old app).
// Shows a moon in dark mode and a sun in light mode. A click flips the mode
// and remembers it (through theme.js).
//
// Use: someBox.appendChild(createThemeToggle());

import { getTheme, toggleTheme } from './theme.js';

const TOGGLE_SUN_ICON = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="5" />
    <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
  </svg>`;

const TOGGLE_MOON_ICON = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>`;

const TOGGLE_CSS = `
  /* While switching, turn off all fades so the whole page changes at once */
  .theme-switching, .theme-switching *,
  .theme-switching *::before, .theme-switching *::after { transition: none !important; }

  .icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-secondary);
    cursor: pointer;
    transition: all var(--transition);
    font-family: inherit;
    user-select: none;
  }
  .icon-btn:hover {
    color: var(--text);
    border-color: var(--accent);
    background: var(--card);
    box-shadow: 0 0 10px var(--accent-glow);
  }
  .icon-btn svg { width: 18px; height: 18px; flex-shrink: 0; }

  /* Smaller on small screens */
  @media (max-width: 440px) {
    .icon-btn { width: 32px; height: 32px; }
    .icon-btn svg { width: 15px; height: 15px; }
  }
  @media (max-width: 360px) {
    .icon-btn { width: 28px; height: 28px; border-radius: 6px; }
    .icon-btn svg { width: 13px; height: 13px; }
  }
`;

// Set the icon and tooltip to match the current mode.
function toggleShowCurrent(btn) {
  const isLight = getTheme() === 'light';
  const label = isLight ? 'Light mode (click for dark)' : 'Dark mode (click for light)';
  btn.innerHTML = isLight ? TOGGLE_SUN_ICON : TOGGLE_MOON_ICON;
  btn.title = label;
  btn.setAttribute('aria-label', label);
}

// Make the switch button.
export function createThemeToggle() {
  if (!document.getElementById('theme-toggle-style')) {
    const style = document.createElement('style');
    style.id = 'theme-toggle-style';
    style.textContent = TOGGLE_CSS;
    document.head.appendChild(style);
  }

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'icon-btn theme-toggle-btn';
  toggleShowCurrent(btn);

  btn.addEventListener('click', () => {
    const html = document.documentElement;
    html.classList.add('theme-switching');
    toggleTheme();
    // every switch button on the page shows the new mode
    document.querySelectorAll('.theme-toggle-btn').forEach(toggleShowCurrent);
    // turn fades back on after the page has repainted
    requestAnimationFrame(() => requestAnimationFrame(() => html.classList.remove('theme-switching')));
  });

  return btn;
}
