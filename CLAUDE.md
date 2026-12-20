# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Local_HUB / TeXidian: an offline-first personal workspace in **pure vanilla JS (ES modules), with no build step,
no npm and no frameworks**. Tailwind (v3 Play CDN), KaTeX and the TikZ engine come from CDNs. The heavy libraries
(three.js, PDF.js) are embedded as text in generated files. There are five workspaces: `01_Landing_Page/`,
`02_Bookmarks/`, `03_Notes/` (**TeXidian**, the main focus on the `Notes` branch), `04_Professors/`, `05_R&D/`.
Shared UI lives in `00_Components/`.

**Read the folder's mental-map `.md` before you open its source files.** Don't scan the whole repo. Each map has
the file tree, the imports and function tables with line ranges: `00_Components/Components.md`,
`01_Landing_Page/Landing_Page.md`, `02_Bookmarks/Bookmarks.md`, `03_Notes/Notes.md`, `04_Professors/Professors.md`,
`05_R&D/R&D.md`. For Notes work, also read `03_Notes/HANDOFF.md` (owner's rules, what's done, known gaps, test
recipes) and `03_Notes/Notes_Issues_And_Fixes.md`. `Prompt.md` is the owner's full agent guidebook.

## Running

No build, lint or test commands exist. ES modules don't load over `file://`, so serve the repo:

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

- All-in-one source shell: `http://127.0.0.1:8765/Index.html`. It uses hash routing (`#bookmarks`, …), and its
  head holds every data vault.
- Single-tab source shells: `03_Notes/Tab_Notes/Notes.html` (TeXidian), `02_Bookmarks/01_Tab_Bookmarks/Bookmarks.html`,
  `04_Professors/06_Tab_Professors/Professor.html`, `05_R&D/06_Tab_RD/R&D.html`. Each sets `window.__LOCALHUB_PAGE__`
  and holds only its own vault.

Testing is done by hand with Playwright (Chromium is preinstalled). The setup that has worked (details in HANDOFF.md):
- Route the CDNs to local copies, because the sandbox can't reach them. Use Tailwind **v3** (`tailwindcss-cdn@3.4.10`);
  v4 lays the page out differently and hides real bugs.
- For WebGL (3D blocks), launch with `--use-angle=swiftshader --enable-unsafe-swiftshader`. To render real PDFs,
  launch with `{ channel: 'chromium' }`.
- Always also test the built standalone over `file://`.

## Architecture essentials

- **Self-saving DOM vaults.** User data lives in `<script type="application/json" id="NotesData|Bookmarks|ProfessorsData|RDData|LandingPageData">`
  inside the HTML. Save serializes the in-memory state (`window.NotesState`, `BookmarkState`, …) back into the page
  and downloads a new `.html`. Export/Import: the all-in-one shell uses one `Local_HUB_DATA.json`. Single-tab shells use
  `<Tab>_DATA.json`, and a tab's `Tab_Import_Export_Handler.js` also accepts the full file and takes its own slice.
  Notes can also live in one external JSON data file (`03_Notes/D_Data_File/`, File System Access API or Google Drive
  via `H_Google_Drive/`).
- **The in-browser bundlers build `Standalone/*.html`.** `00_Components/05_Save_Button.js` (all-in-one) and each
  `Tab_Save_Handler.js` (single tab) fetch every module, strip `import`/`export`, and concatenate each workspace into
  one flat function scope. Consequences:
  - **Every top-level identifier must be unique within a bundle group**, across all of that group's files. Prefix
    private helpers (e.g. `refsXxx`, `coXxx`).
  - **A new module must be registered in the bundler file lists**: `componentFiles` / `landingFiles` / `bookmarkFiles` /
    `noteFiles` / `professorFiles` / `rdFiles` in `05_Save_Button.js`, and also `tabModuleFiles` in the tab's `Tab_Save_Handler.js`
    (for Notes: `03_Notes/Tab_Notes/Tab_Save_Handler.js`).
  - **Never hand-edit `Standalone/` files**; they are build outputs. To rebuild `Standalone/TeXidian.html`, open
    `03_Notes/Tab_Notes/Notes.html` on the local server, run `SaveNotesStandalone()`, and copy only the bundled
    `<script type="module">` into the existing standalone. That keeps its head, styles and data.
- **Notes state (`03_Notes/00_State.js`).** `normalizeNotesPayload` and `sanitizeNote` keep only the fields they know.
  A new top-level field or note field must be added there, or it is lost on load. New data must also feed the
  unsaved-changes fingerprints. Images are stored once by content hash (`asset:<hash>`, `Writing_Engine/Asset_Store.js`).
- **Notes layout.** Lettered feature folders: `A_Notes_Card_View`, `B_Editor_View` (block editor;
  `01_Blocks/Block_Dispatcher.js` routes the block types), `C_Graph_View`, `D_Data_File`, `E_Note_Ops`, `F_Share`,
  `G_Automation`, `H_Google_Drive`, `I_PDF_Export`, `J_Paper_PDFs`, `K_References`, `L_Callouts`, `M_Three_View`,
  `N_PDF_Reader`. Core engines (BibTeX, math, TikZ, numbering, history) are in `Writing_Engine/`.
  `M_Three_View/01_Three_Lib_Source.js` and `N_PDF_Reader/01_PdfJs_Source.js` are generated (from npm `three@0.160.0`
  and `pdfjs-dist@4.10.38`); don't edit them. The PDF.js worker must stay a classic worker, because module workers
  from blob URLs fail on `file://`.
- **Public API.** The `texidian-notes` Claude skill depends on `window.NotesState`, `SaveNotesState`, `initNotesApp`,
  `GetNotesUnsavedChangesCount` and `window.TeXidianAPI` (documented in `03_Notes/G_Automation/TeXidian_API.md`).
  Never rename or remove them; only add. Tell the owner when the API changes.
- **UI conventions.** Use inline SVG icons from `03_Notes/04_Icons.js`, never emoji as icons. Stacking order: modals
  200, menus 150/300, dialogs over modals 300, toasts 400.

## Owner's working rules (from Prompt.md / HANDOFF.md)

- Notes work happens on the `Notes` branch and only in `03_Notes/`, plus the shared files it needs in
  `00_Components/` and `Standalone/TeXidian.html`. Merges to `main` are manual squashes of Notes files only.
- **After every code change, update the folder's `.md` map**: tree, imports, and function tables with accurate
  line ranges. Also update `HANDOFF.md` and `TeXidian_API.md` when relevant.
- Keep one file per job. Put shared helpers in one canonical home (`00_Components/` or the workspace's `*_Utils.js`)
  and never duplicate them. Keep the single-file philosophy: no loose asset folders.
- Old notes must keep opening as before. Keep the Save button's behaviour.
- For larger changes: read the code, give a short plain-language plan, and wait for the owner's OK. Work in phases
  (change → test in a browser, both source page and standalone → update docs → commit). Keep replies short and
  low on jargon. Don't write walkthrough or changelog documents.
