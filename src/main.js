// main.js — the start file of TeXidian.
// index.html loads only this file. It finds the empty #root box
// and draws the app inside it. Later it will load the other modules
// (styles, notes data, card view, editor …) and start them in order.

function startApp() {
  const root = document.getElementById('root');
  if (!root) return; // no box to draw in: nothing to do

  root.innerHTML = `
    <main>
      <h1>TeXidian</h1>
      <p>Your notes will appear here.</p>
    </main>
  `;
}

startApp();
