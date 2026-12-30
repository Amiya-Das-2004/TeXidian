# Lessons from the old version

Things that went wrong or were tricky on the `Notes` branch. Check this before building a feature.

## Data
- **Unknown fields were dropped on load.** The loader kept only fields it knew, so new data vanished.
  → Design the data format up front and keep one place that reads and writes it.
- **Images inside every block made files huge** and broke crash recovery (browser storage holds ~5 MB).
  → Store each image once, by its content hash, and refer to it (`asset:<hash>`).
- **Every Save downloaded a new copy** (`Notes (1).html`, `Notes (2).html` …).
  → Prefer saving in place to one data file.
- **Unsaved changes were not always counted** (e.g. library edits).
  → Every new kind of data must count as an unsaved change.

## Code
- **Bundling all files into one scope** meant every top-level name had to be unique,
  and every new file had to be added to two lists. Easy to forget.
  → Avoid that bundler if we can; GitHub Pages can load modules directly.
- **Too many files changed per feature**, so it was hard to see what changed.
  → One file per step.

## Libraries
- **TikZ:** an old local engine (~25 MB) crashed on `\usepackage`. Newer `@drgrice1/tikzjax` from a CDN worked.
  Save each diagram's SVG so notes open without recompiling.
- **PDF.js:** its worker must be a classic worker; module workers from blob URLs fail on `file://`.
- **three.js:** browsers allow only a few 3D views at once. Pause off-screen views, free removed ones.

## Testing
- Test with the same Tailwind version the app uses (v3 and v4 lay out pages differently).
- Headless Chromium needs `--use-angle=swiftshader --enable-unsafe-swiftshader` for 3D,
  and `{ channel: 'chromium' }` to show real PDFs.

## Not yet carried over (do when the block exists)
- Old Columns blocks stored children inside `cols`; the old app moved them out (`members`/`rows`). Do this in the Columns block step.
- Old heading levels could be numbers; the old app changed them to `h1`–`h3`. Do this in the Heading block step.
- Old images were stored inside blocks; the old app moved them to `assets`. Do this in the Image block step.

## Rules for code, because of the one-file HTML builder
- Every top-level name (function, const, let, class) must be unique across ALL files — the builder stops if not. Prefix private helpers with the file's topic (e.g. `connectCloseMenu`).
- Only plain relative imports: `import { a } from './x.js'` or `import './x.js'`. No `import x as y`, no `export default`, no dynamic `import()` of app files.
- Top-level declarations start at the beginning of the line (no indent), so the builder can see them.
- Not tested with a real Chrome yet: the remembered HTML file across saves (needs the real save dialog).

## Old Bookmarks code (now in /Bookmark/)
- Its "check links" button never checked anything: it waits 1.2 s and says all links are fine. To do properly later (or remove).
- Its group dropdown and add/edit box add page-wide click listeners each time they are drawn; the panel draws them once (again only when a Bookmarks file is loaded).
- Its old CSS sized cards by the SCREEN width; the panel overrides that by the PANEL width (container queries in bookmarks_panel.js).

## When adapting pasted old code (Bookmark/, Notes_Card/)
- Old files set page-wide things (`--navbar-height`, `:root` colours, `body` styles) — move them onto the
  part's own box, or the rest of the app breaks.
- Old code adds page-wide click listeners each time it draws; draw once, or attach once.
- Old styles sized things by SCREEN width; inside panels use container queries.
- Run the one-file build after wiring: it stops on duplicate top-level names (e.g. two `escapeHtml`).

## One-file build needs unique names
The TeXidian.html build joins all files, so two files must not use the same top-level name (e.g. two `MENU_CSS`). The build stops with "Two files use the same name". Give each file its own prefix (e.g. `noteMenu…`).

## Colours inside a maths macro
In a \newcommand body "#" means "argument", so `\textcolor{#dc2626}` breaks the macro. math_macros.js writes colours as `##dc2626` when reading definitions. The old app had the same problem.

## A hidden box can't take the cursor
The equation's TeX box is hidden until it is being edited; give it the "is-editing" class BEFORE calling focus(), or focus does nothing.

## Layers inside the note page
The note page is its own layer (fixed, z-index 50), so anything that must sit just under a pinned block (the cover) has to be put INSIDE the note page, not on <body>, or it covers the block.

## A fixed toolbar has no offsetParent
`el.offsetParent` is null for position:fixed elements, so it can't tell whether the dock is shown; use getBoundingClientRect().height.

- 2026-12-23 — "The one-file build works" must mean: the built TeXidian.html OPENS from file:// and shows the app — not only that buildStandaloneHtml() returned text. The build's checks (name clashes, export stripping) had gaps that only showed when the file was opened.

- 2026-12-24 — TikZ engine install: `find -name '*.map' -delete` also deleted TeX's font maps (fonts/map/*.map) and the root .gitignore (*.png) dropped tcolorbox's textures, so the engine could not start. Delete only *.js.map / *.mjs.map; TikZ_Engine/** is excepted in .gitignore. Always test the real engine after installing.
- 2026-12-24 — The one-file build's name check reads lines that start with `const …` inside template strings (e.g. example code) as app code, so two files' examples clash. Keep example code as an array of lines (three_block.js starters).

- 2026-12-24 — A new feature's CSS class (`blk-pick`) clashed with an existing one in another file and broke the add-block menu. Before naming a class, grep the whole repo for it; test the existing features that sit near the new one (here the + Add block menu).

- 2026-12-25 — A textarea drawn over a coloured copy must have identical letter widths: bold / italic token styles in the copy made wrapped lines break differently and the cursor sat off its line. Keep only colours in the overlay.

- 2026-12-25 — A CSS rule meant for the words inside an overlay (`.cde-hl *`) was also given to the overlay itself (`.cde-hl`) and zeroed its padding: every code box drifted. Test overlay alignment (padding / width / height of both layers) after any change to code_editor.js CSS.

- 2026-12-26 — folder_storage.js must not import the paste code (note_json_paste.js → block_editor → … → folder_storage): the loop made a module run before its own variables existed and the app didn't start. Use a hook set by the other side (setNotesFileFixer).
- 2026-12-26 — A format documented for Paste must also open as a notes file: test both ways with the same JSON.

- 2026-12-26 — Google Drive with drive.file: TeXidian can only WRITE files it created or that were picked in Google's Picker. Full folder search (drive.readonly) makes other files readable, not writable. Check before the user edits, and offer the Picker or a new file.

- 2026-12-26 — A new block type must survive a full Save → page reload test (a real file, reopened), not only the in-page note. The notes-file tidier (note_json_paste.js) dropped unknown types; it now keeps them, but still add each new type to JP_NATIVE_TYPES. And a block with its own undo (Desmos) must not let Ctrl+Z reach the note's undo.
- 2026-12-28 — A block that keeps a picture or file as "asset:…" must be listed in image_store.js forEachBlockImage, or the save drops its data (Desmos pictures were lost this way). Check the saved FILE, not the page, in tests.
- 2026-12-30 — Block ids must be unique across the whole notes file: the unsaved count, callout / Columns lists and links all go by id. Anything that brings blocks in (old files, paste, API) must give new ids when one is taken.
