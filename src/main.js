// main.js — the start file of TeXidian.
// index.html loads only this file. It sets up the look, shows the loading
// page, draws the app inside the empty #root box, then hides the loading page.
// Later it will load the other modules (notes data, card view, editor …).

import { applyTheme } from './Theme/theme.js';
import { showLoadingScreen, hideLoadingScreen } from './loading_screen.js';
import { createThemeToggle } from './Theme/theme_toggle.js';
import './Notes_Data/notes_state.js';              // the open notes (window.NotesState)
import { startBrowserBackup } from './Notes_Data/browser_backup.js';

function startApp() {
  applyTheme();        // colours, fonts, light/dark
  showLoadingScreen(); // feather pen page while the app starts
  startBrowserBackup(); // keep a safety copy of unsaved work

  const root = document.getElementById('root');
  if (!root) return; // no box to draw in: nothing to do

  root.innerHTML = `
    <main style="padding: 32px clamp(12px, 3vw, 36px);">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px;">
        <h1>TeXidian</h1>
        <div id="top-buttons"></div>
      </div>
      <p class="muted">Your notes will appear here.</p>
    </main>
  `;
  root.querySelector('#top-buttons').appendChild(createThemeToggle());

  hideLoadingScreen(); // app is ready
}

startApp();
