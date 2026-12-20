// main.js — the start file of TeXidian.
// index.html loads only this file. It sets up the look, finds the empty
// #root box and draws the app inside it. Later it will load the other
// modules (notes data, card view, editor …) and start them in order.

import { applyTheme } from './theme.js';
import { showLoadingScreen, hideLoadingScreen } from './loading_screen.js';

function startApp() {
  applyTheme();        // colours, fonts, light/dark
  showLoadingScreen(); // feather pen page while the app starts

  const root = document.getElementById('root');
  if (!root) return; // no box to draw in: nothing to do

  root.innerHTML = `
    <main style="padding: 32px clamp(12px, 3vw, 36px);">
      <h1>TeXidian</h1>
      <p class="muted">Your notes will appear here.</p>
    </main>
  `;

  hideLoadingScreen(); // app is ready
}

startApp();
