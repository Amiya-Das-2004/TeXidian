# Decisions

One line per choice, with the reason. Newest first.

## Made

| Date | Decision | Why |
| :--- | :--- | :--- |
| 2026-12-20 | Rebuild from scratch on `main`, one file at a time | The old version was rushed and hard to follow |
| 2026-12-20 | `Notes` branch is reference only | Learn from it without copying its mess |
| 2026-12-20 | Two READMEs: `README.md` for visitors, `.claude/CLAUDE.md` for Claude | Keep people's and Claude's notes apart |
| 2026-12-20 | Host on GitHub Pages from `main` | Free, and the owner can use the app while it is built |
| 2026-12-20 | Plain HTML/CSS/JS, no build step | Easy to understand and to keep working |

## Open (to decide with the owner)

- **Where notes are saved.** Options: browser storage, a JSON file on the computer, Google Drive.
- **Old notes.** Should the new app open notes saved by the old version?
- **One-file app.** The old version could save itself as one HTML file. Do we still need that,
  now that the app is hosted online?
- **CSS.** Hand-written CSS, or Tailwind from a CDN like before?
