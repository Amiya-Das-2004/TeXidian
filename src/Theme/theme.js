// theme.js — the basic look of TeXidian (same colours as the old app on the Notes branch).
// Adds one <style> tag to the page with the colours, fonts and spacing,
// and picks light or dark mode.
//
// Colours are CSS variables (names like --bg, --text). Every later file
// uses these names, so changing a colour here changes it everywhere.
// Later, Customization.json can override any of them.

const THEME_STORAGE_KEY = 'lh_theme'; // same key as the old app, so the choice carries over
const THEME_DEFAULT = 'dark';         // the old app starts in dark mode

const THEME_CSS = `
  /* ---------- Dark mode (default) ---------- */
  :root {
    --bg:             #0e1018;   /* page background */
    --bg-secondary:   #131521;
    --header-bg:      rgba(14, 16, 24, 0.85);
    --surface:        #181b27;   /* panels */
    --card:           #1c1f2e;   /* note cards */
    --card-hover:     #242840;
    --border:         #2a2e40;   /* thin lines */
    --border-light:   #353a52;
    --text:           #e8eaf2;   /* main text */
    --text-secondary: #a0a4b8;
    --text-dim:       #6b7088;   /* faint text */
    --accent:         #8b6dff;   /* buttons, links (purple) */
    --accent-hover:   #7c5cff;
    --accent-soft:    rgba(139, 109, 255, 0.1);
    --accent-glow:    rgba(139, 109, 255, 0.22);
    --brand:          #3db63f;   /* TeXidian logo green */

    --font-ui:   system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    --font-note: Georgia, "Times New Roman", serif;
    --font-code: ui-monospace, Menlo, Consolas, monospace;

    --radius-sm:  8px;
    --radius:     12px;
    --radius-lg:  16px;
    --transition: 0.2s cubic-bezier(0.4, 0, 0.2, 1);

    color-scheme: dark;
  }

  /* ---------- Light mode ---------- */
  :root[data-theme="light"] {
    --bg:             #f3f4f8;
    --bg-secondary:   #eaecf5;
    --header-bg:      rgba(243, 244, 248, 0.85);
    --surface:        #ffffff;
    --card:           #ffffff;
    --card-hover:     #f9faff;
    --border:         #e0e2ea;
    --border-light:   #ebeef4;
    --text:           #1a1d2e;
    --text-secondary: #555870;
    --text-dim:       #9499b0;
    --accent:         #4f6ef7;   /* blue in light mode */
    --accent-hover:   #3d5ce6;
    --accent-soft:    rgba(79, 110, 247, 0.1);
    --accent-glow:    rgba(79, 110, 247, 0.2);

    color-scheme: light;
  }

  /* ---------- Base page ---------- */
  * { box-sizing: border-box; margin: 0; padding: 0; }

  html, body { min-width: 250px; width: 100%; }

  body {
    background: var(--bg);
    color: var(--text);
    font-family: var(--font-ui);
    font-size: 16px;
    line-height: 1.5;
    min-height: 100vh;
  }

  #root {
    min-height: 100vh;
    width: 100%;
    display: flex;
    flex-direction: column;
  }

  a     { color: var(--accent); }
  code  { font-family: var(--font-code); }
  .muted { color: var(--text-secondary); }
`;

// The saved choice, else dark (like the old app).
function getStartTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  return saved === 'light' || saved === 'dark' ? saved : THEME_DEFAULT;
}

// The mode now shown: 'light' or 'dark'.
export function getTheme() {
  return document.documentElement.getAttribute('data-theme') || THEME_DEFAULT;
}

const themeListeners = new Set();

// fn(theme) runs after the theme changes (e.g. maths with light|dark colours draws itself again)
export function onThemeChange(fn) {
  themeListeners.add(fn);
  return () => themeListeners.delete(fn);
}

// Switch the page to 'light' or 'dark' and remember it.
export function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_STORAGE_KEY, theme);
  themeListeners.forEach((fn) => { try { fn(theme); } catch (e) { console.error(e); } });
}

// Flip between light and dark (for the switch button).
export function toggleTheme() {
  setTheme(getTheme() === 'dark' ? 'light' : 'dark');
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
