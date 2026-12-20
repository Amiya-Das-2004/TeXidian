# Decisions

One line per choice, with the reason. Newest first.

## Made

| Date | Decision | Why |
| :--- | :--- | :--- |
| 2026-12-20 | Notes can be saved in browser storage, a JSON file, or Google Drive — user picks | Different users need different places |
| 2026-12-20 | Old notes must open. On load, check each field: fill missing ones with defaults | Old files may lack newer fields |
| 2026-12-20 | Keep "save the app as one HTML file" | The owner wants a copy that works without the website |
| 2026-12-20 | Rebuild from scratch on `main`, one file at a time | The old version was rushed and hard to follow |
| 2026-12-20 | `Notes` branch is reference only | Learn from it without copying its mess |
| 2026-12-20 | Two READMEs: `README.md` for visitors, `.claude/CLAUDE.md` for Claude | Keep people's and Claude's notes apart |
| 2026-12-20 | Host on GitHub Pages from `main` | Free, and the owner can use the app while it is built |
| 2026-12-20 | Plain HTML/CSS/JS, no build step | Easy to understand and to keep working |

## Open (to decide with the owner)

- **Extra fields in old notes.** Drop them, or keep them untouched? (Claude suggests: keep — dropping caused lost data before.)
- **CSS.** Hand-written CSS inside the page, or Tailwind from a CDN?
