# Decisions

One line per choice, with the reason. Newest first.

## Made

| Date | Decision | Why |
| :--- | :--- | :--- |
| 2026-12-20 | Loading page stays at least 1.5 s (`LOADING_MIN_MS`) | Otherwise it would flash too fast to see |
| 2026-12-20 | Loading art drawn with SVG + CSS, no image files | Works offline and in the one-file HTML |
| 2026-12-20 | Fonts: the computer's own fonts (no Google Fonts for now) | Work offline; the old EB Garamond needed internet |
| 2026-12-20 | Colours as CSS variables in `src/theme.js`; green `#3db63f` accent | One place to change the look; same green as the old logo |
| 2026-12-20 | Theme saved under `lh_theme`, as in the old app | Keeps the old choice |
| 2026-12-20 | `index.html` is only a wrapper; all HTML, CSS and JS are made by modules | One place for code; easy to merge into one file later |
| 2026-12-20 | Modules live in `src/`; the start file is `src/main.js` | Keeps the root folder clean |
| 2026-12-20 | JavaScript in modules (many small files that import each other) | Easy to read; works on the hosted site (GitHub Pages) |
| 2026-12-20 | The one-file HTML is made by merging all modules into one page | Modules don't load from a file opened off the disk; one merged file does |
| 2026-12-20 | Hand-written CSS, kept inside the app | Works offline and in the downloaded HTML |
| 2026-12-20 | Extra unknown fields in old notes are kept untouched | Deleting them lost data in the old version |
| 2026-12-20 | Notes can be saved in browser storage, a JSON file, or Google Drive — user picks | Different users need different places |
| 2026-12-20 | Old notes must open. On load, check each field: fill missing ones with defaults | Old files may lack newer fields |
| 2026-12-20 | Keep "save the app as one HTML file" | The owner wants a copy that works without the website |
| 2026-12-20 | Rebuild from scratch on `main`, one file at a time | The old version was rushed and hard to follow |
| 2026-12-20 | `Notes` branch is reference only | Learn from it without copying its mess |
| 2026-12-20 | Two READMEs: `README.md` for visitors, `.claude/CLAUDE.md` for Claude | Keep people's and Claude's notes apart |
| 2026-12-20 | Host on GitHub Pages from `main` | Free, and the owner can use the app while it is built |
| 2026-12-20 | Plain HTML/CSS/JS, no build step | Easy to understand and to keep working |

## Open (to decide with the owner)

- None right now.
