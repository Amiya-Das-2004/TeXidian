// theme.js — the basic look of TeXidian.
// Adds one <style> tag to the page with the colours, fonts and spacing,
// and picks light or dark mode.
//
// Colours are CSS variables (names like --bg, --text). Every later file
// uses these names, so changing a colour here changes it everywhere.

const THEME_STORAGE_KEY = 'lh_theme'; // same key as the old app, so the choice carries over

const THEME_CSS = `
  /* ---------- Light mode (default) ---------- */
  :root {
    --bg:        #ffffff;   /* page background */
    --surface:   #f6f7f9;   /* cards, panels */
    --border:    #e3e5e8;   /* thin lines */
    --text:      #1c1e21;   /* main text */
    --muted:     #6b7280;   /* secondary text */
    --accent:    #3db63f;   /* TeXidian green */
    --accent-text: #ffffff; /* text on the green */

    --font-ui:   system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --font-note: Georgia, "Times New Roman", serif;
    --font-code: ui-monospace, Menlo, Consolas, monospace;

    --radius: 8px;
    --gap:    16px;

    color-scheme: light;
  }

  /* ---------- Dark mode ---------- */
  :root[data-theme="dark"] {
    --bg:        #16181c;
    --surface:   #1f2227;
    --border:    #2e3238;
    --text:      #e6e7e9;
    --muted:     #9aa0a8;
    --accent:    #4cc94e;
    --accent-text: #0b1a0b;

    color-scheme: dark;
  }

  /* ---------- Base page ---------- */
  *, *::before, *::after { box-sizing: border-box; }

  html, body {
    margin: 0;
    background: var(--bg);
    color: var(--text);
    font-family: var(--font-ui);
    font-size: 16px;
    line-height: 1.5;
  }

  #root {
    max-width: 960px;
    margin: 0 auto;
    padding: calc(var(--gap) * 2) var(--gap);
  }

  h1, h2, h3 { line-height: 1.2; margin: 0 0 var(--gap); }
  p          { margin: 0 0 var(--gap); }
  a          { color: var(--accent); }
  code       { font-family: var(--font-code); }
  .muted     { color: var(--muted); }
`;

// Light or dark: the saved choice, else the computer's own setting.
function getStartTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// Switch the page to 'light' or 'dark' and remember it.
export function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_STORAGE_KEY, theme);
}

// Add the styles to the page (only once) and apply the start theme.
export function applyTheme() {
  if (!document.getElementById('texidian-theme')) {
    const style = document.createElement('style');
    style.id = 'texidian-theme';
    style.textContent = THEME_CSS;
    document.head.appendChild(style);
  }
  document.documentElement.setAttribute('data-theme', getStartTheme());
}
