# TeXidian — read this first

This folder is the project's memory. Claude Code loads this file automatically.

## Files in this folder

| File | What it holds |
| :--- | :--- |
| `CLAUDE.md` | This guide |
| `project.md` | What TeXidian is and what it should do |
| `rules.md` | How the owner wants us to work. **Follow these.** |
| `plan.md` | The build order, step by step |
| `files.md` | Every file in the app and its job |
| `progress.md` | What has been built so far |
| `decisions.md` | Choices made, and the reasons |
| `lessons.md` | Problems found in the old version, so we don't repeat them |

## Start of every session

1. Read `rules.md`, then `progress.md` and `plan.md`.
2. Find the next step in `plan.md`.
3. Explain it to the owner in plain words and wait for an OK.

## End of every step

- Add a line to `progress.md`.
- Add or update the file in `files.md`.
- Tick the step in `plan.md`.
- Add to `decisions.md` if we chose something new.

## Where we are (handoff, 2026-12-21)

**Live:** https://amiya-das-2004.github.io/TeXidian/ (GitHub Pages from `main`).
**Built:** everything up to plan.md Phase 4 step 8 (note page, side panel, floating toolbar, blocks:
text / heading / equation, formatting + KaTeX maths engines, block look, undo/redo, pinned equation
editor with docked pop-out, paste splitting). Details: progress.md (newest first).
**Google Drive:** built (Gdrive/), site keys in DRIVE_SITE_KEYS; document / access folders + Full folder search built (2026-12-23). window.TeXidianAPI v6 built (TeXidian_API/). Open: the owner's API key gave "developer key is invalid" in Google's picker (Cloud settings).
**Open items:** the "Still to do" list at the top of plan.md (owner's list, small items first).
**Next:** owner installs the TikZ engine (Actions → Install the TikZ engine), then check real drawings; then 3D (plan.md step 10; Columns + TikZ block done 2026-12-24); the Callout styles page later. Table and callout blocks are done. Ask the owner before starting.

**Owner's working rules (short):** see `rules.md`. Go slowly, explain in plain words, wait for OK.
Keep chat replies short; details go in this folder. **Commit after each step and push to `main`
right away, without asking** (owner's rule from 2026-12-20).

**How we test (Playwright, Chromium is preinstalled):**
- `python3 -m http.server 8765 --bind 127.0.0.1` in the repo, open `http://127.0.0.1:8765/`.
- Test scripts and screenshots go in the session scratchpad, NEVER in the repo (`.gitignore` blocks images).
- Fake folder for Connect: set `window.showDirectoryPicker` (addInitScript) to return an object with
  `name`, `getFileHandle(name, {create})` and `async *entries()`, backed by a Map.
- Fake save dialog: `window.showSaveFilePicker`; delete it to test the download path.
- Check every step at phone 375 / tablet 768 / desktop 1280 px, both themes, and that the one-file
  build still works: `(await import('/src/Standalone/build_standalone.js')).buildStandaloneHtml({})`, saved to a
  file and OPENED from file:// (the app must show; a page error means it's broken).
- Block internet in tests: `page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort())`.
- Commits must stay signed (`git config user.email noreply@anthropic.com`, `user.name Claude`).

## The old version

The `Notes` branch has the first version (about 145 files). Use it **only as a reference**.
Don't copy whole files; rebuild each piece cleanly. Its docs are on that branch:
`03_Notes/Notes.md` (every file and function), `03_Notes/HANDOFF.md`, `03_Notes/G_Automation/TeXidian_API.md`.
