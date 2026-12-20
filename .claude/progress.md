# Progress

Newest first. One short entry per step.

## 2026-12-20
- Added `src/theme.js`: colours, fonts and spacing as named CSS variables; light and dark mode. Starts with your saved choice, else your computer's setting. `main.js` now calls it. Tested both modes.
- Added `src/main.js`: the start file. Draws a title and "Your notes will appear here." into the page. Tested: works, no errors.
- Added `index.html`: only a wrapper. Title, tab icon (same logo as before), an empty box, and one line that loads `src/main.js`. Tested: title and icon work; shows "TeXidian is loading…" until `main.js` exists.
- Decided: hand-written CSS, modular JS, keep unknown fields in old notes.
- Started the rebuild on `main` (it was empty).
- Read the old docs on the `Notes` branch.
- Added `README.md` (for visitors) and this `.claude/` folder (project memory).
- Live site is set up on GitHub Pages; it shows 404 until `index.html` exists.
