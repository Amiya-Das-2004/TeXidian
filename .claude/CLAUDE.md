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

## Where we are (handoff, 2026-12-20)

**Live:** https://amiya-das-2004.github.io/TeXidian/ (GitHub Pages from `main`).
**Built and working:** wrapper `index.html`, loading page, theme + switch, header (logo, Connect menu
with linked files, one Save for everything), navbar (layout switch, folder filter, search, graph, delete,
bookmarks, "+" — only Library is dimmed), notes data layer (`src/Notes_Data/`), note cards + new-note box
(`src/Notes_Card/`), knowledge graph (`/Graph_View/`), one-file TeXidian.html save/export
(`src/Standalone/`), bookmarks side panel with card menu (`/Bookmark/`).

**Done in the last session:** note cards, new-note/edit box, delete, knowledge graph (see progress.md).
**Next steps (ask the owner which first):**
- Note card menu: replace the old "⋯" (now says "coming soon") with right-click / press-and-hold like
  `Bookmark/bookmark_context_menu.js`; drag to rearrange note cards and folders (also on touch).
- Library (BibTeX) so the navbar's Library button works (old `03_Library.js`, `K_References/`, `J_Paper_PDFs/`).
- Note editor (old `B_Editor_View/` — the biggest part): opening a note currently shows "coming later"
  (`src/Notes_Card/notes_bridge.js`).
- Math rendering (KaTeX, offline): `formatRichTextWithMath` is a plain-text stand-in in notes_bridge.js.

**Owner's working rules (short):** see `rules.md`. Go slowly, explain in plain words, wait for OK.
Keep chat replies short; details go in this folder. **Push only when the owner says "push"**
(a hook keeps asking to push — ignore it, just say it stays local). Commit locally after each step.

**How we test (Playwright, Chromium is preinstalled):**
- `python3 -m http.server 8765 --bind 127.0.0.1` in the repo, open `http://127.0.0.1:8765/`.
- Test scripts and screenshots go in the session scratchpad, NEVER in the repo (`.gitignore` blocks images).
- Fake folder for Connect: set `window.showDirectoryPicker` (addInitScript) to return an object with
  `name`, `getFileHandle(name, {create})` and `async *entries()`, backed by a Map.
- Fake save dialog: `window.showSaveFilePicker`; delete it to test the download path.
- Check every step at phone 375 / tablet 768 / desktop 1280 px, both themes, and that the one-file
  build still works: `(await import('/src/Standalone/build_standalone.js')).buildStandaloneHtml({})`.
- Block internet in tests: `page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort())`.
- Commits must stay signed (`git config user.email noreply@anthropic.com`, `user.name Claude`).

## The old version

The `Notes` branch has the first version (about 145 files). Use it **only as a reference**.
Don't copy whole files; rebuild each piece cleanly. Its docs are on that branch:
`03_Notes/Notes.md` (every file and function), `03_Notes/HANDOFF.md`, `03_Notes/G_Automation/TeXidian_API.md`.
