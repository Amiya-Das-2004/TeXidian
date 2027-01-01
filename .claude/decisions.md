# Decisions

One line per choice, with the reason. Newest first.

## Made

| Date | Decision | Why |
| :--- | :--- | :--- |
| 2026-12-20 | Theme: simple light/dark switch like the old app; starts dark if nothing is saved | Owner's choice |
| 2026-12-20 | Data in separate JSON files, all kept in one TeXidian folder (see list below) | Changing one never affects the others; one folder = one permission |
| 2026-12-20 | The old Bookmarks tab will be merged into TeXidian (`Bookmarks.json`) | One app for notes, papers and links |

### Data files

| File | Holds |
| :--- | :--- |
| `Customization.json` | Only the colours/look the user changed; app defaults cover the rest |
| `Library.json` | Citations (BibTeX), PDF locations, and links to paper/image folders (local or Google Drive) |
| `Bookmarks.json` | Saved web links (the old Bookmarks tab) |
| `Notes1.json`, `Notes2.json` … | Notes; many files allowed; all share one `Library.json` |

Each file has a version number. The same parts can also live inside the one-file HTML.

### Table of all decisions

| Date | Decision | Why |
| :--- | :--- | :--- |
| 2026-12-20 | Bookmark actions live in a card menu (right-click / press and hold 0.5 s): Open in new tab, Copy link, Edit, Delete; no buttons on the cards. Shift + right-click = the browser's own menu (for "open in tab group") | Owner's design; a web page can't use browser tab groups |
| 2026-12-20 | Note cards will get the same: drag to rearrange (cards + folders) and the same kind of card menu | Owner wants the same as bookmarks |
| 2026-12-20 | The header's Save button saves ALL files (notes, bookmarks, later library + customization). No other Save buttons | Owner's rule |
| 2026-12-20 | Bookmarks code lives in `/Bookmark/` (outside `src/`), copied from the old tab; only start + data files adapted | Owner's choice; keep the old code as it was |
| 2026-12-20 | Bookmarks panel: right side, under header + navbar (navbar button can close it); width follows the screen up to 780 px; 3–5 cards per row; starts empty | Owner's design |
| 2026-12-20 | Navbar = old green bar; buttons for parts not built yet stay visible but dimmed | Owner's choice |
| 2026-12-20 | Bookmarks get a navbar button that opens a large side panel from the RIGHT (the notes outline is on the left) | Owner's plan to merge the Bookmarks tab |
| 2026-12-20 | Save, nothing connected → TeXidian.html with all data inside (app + storage). Save, connected → only the linked .json (HTML is just the app) | Owner's design |
| 2026-12-20 | Repeated HTML saves overwrite the same file (Chrome/Edge), only when nothing is connected | Avoid "TeXidian (1).html" piles (old Issue 4) |
| 2026-12-20 | Export from HTML into a folder that already has the file → new `…-from-HTML.json`, linked; nothing overwritten | Owner's choice (a) |
| 2026-12-20 | The HTML builder follows imports from `src/main.js` (no hand-kept file list) and refuses duplicate top-level names | Old app's lists were easy to forget |
| 2026-12-20 | Logo = the owner's own SVG as given; in dark mode the cover is dark grey and the nib light with a black hole and slit | Owner's design; black parts would vanish on the dark header |
| 2026-12-20 | No Import/Export buttons in the header | Files are linked through Connect instead |
| 2026-12-20 | Connect menu, 1st choice: file + Brave without folder access → "Allow folder access in Brave"; file otherwise → "Host this page locally" (commands for the user's OS, port 8080); web address → "Connect to Google Drive". 2nd choice always: "Select a folder on this computer" | Owner's design: show only the step that fits |
| 2026-12-20 | Brave's settings page can't be opened by a web page: the help box gives the address with a Copy button | Browser security rule |
| 2026-12-20 | Once connected, the menu lists 4 linked files (any names): Notes, Library, Customization, Bookmarks. Links are remembered per folder in this browser | Owner's design; names don't matter |
| 2026-12-20 | Save glows (accent colour + glow) only while there are unsaved changes; amber number on it. Not connected → opens the Connect menu | Owner's design |
| 2026-12-20 | Shared small pieces live in `src/Common/` (icons, dialog, toast) | One home for helpers |
| 2026-12-20 | Layers: header 70 · menus 150 · dialogs 200 · toasts 400 · loading page 500 | Same order as the old app |
| 2026-12-20 | Notes files get `formatVersion: 2` (old app files = 1) | Future versions know how to update them |
| 2026-12-20 | Old files' `bibliography` / `citationStyle` stay in the notes file until the Library step moves them to `Library.json` | Don't lose citations before the library exists |
| 2026-12-20 | Keep the old global names `window.NotesState`, `SaveNotesState`, `GetNotesUnsavedChangesCount` | The texidian-notes Claude skill uses them |
| 2026-12-20 | Notes files in the folder are any `Notes*.json` (e.g. `Notes.json`, `Notes1.json`) | Simple rule to find them |
| 2026-12-20 | Safety copy in the tab's sessionStorage, without images; asked before restoring | Same as the old app; can't mix with other files |
| 2026-12-20 | Code in `src/` is grouped in folders by job, named like `Theme/`; folders are made only when needed. `main.js` and `loading_screen.js` stay in `src/` | Easier to find files as the app grows |
| 2026-12-20 | One layout that adjusts to any screen (no separate mobile version); desktop first; touch-friendly buttons, nothing hover-only. Every step is checked at phone 375 px, tablet 768 px, desktop 1280 px | Settled once, so we don't need to think about it again |
| 2026-12-20 | Heavy tools (PDF side panel, TikZ editing) may be simpler on phones | They are mainly used on a computer |
| 2026-12-20 | Phones can't connect to a folder: there, notes open via Google Drive or download | Browser limit on phones |
| 2026-12-20 | Loading page stays at least 1.5 s (`LOADING_MIN_MS`) | Otherwise it would flash too fast to see |
| 2026-12-20 | Loading art drawn with SVG + CSS, no image files | Works offline and in the one-file HTML |
| 2026-12-20 | Fonts: the computer's own fonts (no Google Fonts for now) | Work offline; the old EB Garamond needed internet |
| 2026-12-20 | Colours as CSS variables in `src/Theme/theme.js`, same names and values as the old app (purple accent in dark, blue in light); logo green kept as `--brand` | Same look as before; one place to change it |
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



- Should `[[links]]` between notes work across different notes files?

## 2026-12-20 — Empty "new" boxes
Owner's choice: the new-note and new-bookmark boxes have no grey hint text and nothing typed in advance. A new note with no folder still goes to "General".

## 2026-12-20 — Notes folder list like bookmarks
Owner's choice: the notes "ALL ▾" folder list works like the bookmark group list (tiles, search, column count, drag to reorder), not a plain list. Card and folder dragging is mouse only for now; touch comes later. A new order of notes or folders counts as an unsaved change so it is never lost.

## 2026-12-20 — Note card menu
Owner's order: Export as HTML, Export as PDF, Copy note, Duplicate. No Move (Edit does it). Export items stay dimmed until the note editor exists, because drawing a note needs it. Copy note = the whole note as JSON on the clipboard (with its pictures), pasted with a Paste button in the "+" box, so a note can be moved between notes files. One shared menu file (`src/Common/popup_menu.js`) for notes and bookmarks (rule: no copies of helpers).

## 2026-12-20 — Notes and bookmarks stay in separate files
Owner's choice. The old app's combined .json (NotesData, Bookmarks, LandingPageData…) is only read: linking it as the notes file loads its notes into `Notes.json` (or `Notes-from-<old name>.json` if Notes.json exists); as the bookmarks file, into `Bookmarks.json`. `writeJsonFile` refuses to write into such a file, so its other parts are never lost. A new notes or bookmarks file is created in the folder as soon as it is chosen, and starts empty.

## 2026-12-20 — Connect menu: 4 files, red/green
Owner's design. One folder (Google Drive later) holds 4 separate files: Notes, Bookmarks, Library, Customization. Names are the owner's choice; Notes.json / Bookmarks.json (Bookmark.json) / Library.json / Customization.json (Customisation.json) connect by themselves. A missing file stays red until the owner clicks it (nothing is created without asking). The header dot is green only when all 4 are connected. Old combined file: a "Connect old file" choice splits it into the 4 files; exact copies are skipped; same name + same group but different → the old one is kept as "name-v2"; it all counts as unsaved changes until Save (library/customization counts come with those steps).

## 2026-12-20 — Note editor layout
Owner's choice: the editor goes in `/Notes/` (outside `src/`), split into Note_Page, Side_Panel (left, with the outline, like the old one), Floating_Toolbar, Blocks (one folder per kind), Writing_Engine, Image_Store, Block_Ops. Note cards stay in `src/Notes_Card/`. Each note can have a cover picture/logo at the top, shown only inside the note. The page should feel like one long text, with typed shortcuts making special blocks (details being discussed). Full order in plan.md, Phase 4.

## 2026-12-20 — Writing in a note
Owner agreed: one continuous page with typed shortcuts (list in plan.md, Phase 4); headings 1–6 like Obsidian (old notes use 1–3). Each block is built and refined one at a time, no rushing.

## 2026-12-20 — Block shortcuts (owner)
"//" opens the block menu (a single "/" stays text, used in maths). Empty note = one text block with a grey "Type here" hint. "$$" in text makes an equation block, splits the text, and adds an empty text block below. Ctrl+Enter = next block (new text block after a text block). Toolbar "?" lists the shortcuts.

## 2026-12-20 — Text block (owner)
Live preview like Obsidian: only the cursor's line (or the selected lines) shows raw markdown. Typing "$" or "\" in text gives "$|$" / "$\|$" ready (no suggestion list). Keys: Ctrl+B / I / U, Ctrl+Shift+H highlight, Ctrl+Shift+X strike; to be changeable in Customization.json later.

## 2026-12-20 — Code colours and Customization (owner)
Customization window: gear button in the note's floating toolbar (details later). Built-in highlighters (offline): Python, Bash, LaTeX for now; colours changeable. Own highlighters = a built-in one + extra words with colours (e.g. Julia from Python), kept in Customization.json. The old Notes branch is the reference; rebuild more robustly.

## 2026-12-21 — Maths engine: KaTeX (owner)
Compared KaTeX 0.19.1, MathJax 4.1.3 (11 font styles, heavier) and Temml 0.14.1 (MathML, any maths font). Owner chose KaTeX: old notes were made with it, same look in every browser, fast, classic (Computer/Latin Modern) look. Stored offline as text (`katex_source.js`, made by `Tools/make_katex_source.py` — rerun by hand to update; no build step). All maths goes through `Math/math_engine.js`, so Temml can be added later for extra styles. \cancelto is a maths add-on (macro + CSS + layout JS) with a default in `math_addons.js`; in the Customization step it moves to Customization.json where the owner can change or replace it.

## 2026-12-21 — Editor redesign (owner)
Edit mode shows blocks (old design, "+" in the gaps opens the block menu); reading mode stays smooth. Equation/code editing box is fixed under the header and the page doesn't scroll until Ctrl+Enter / ✓; equation on top, code below with line numbers + LaTeX colours; grows to the screen height then scrolls inside (no resize handle); Pop out / Reattach. Pasting Markdown/LaTeX splits into blocks (headings, equations, code, tables). Order 8a → 8d.

## 2026-12-21 — Editor look, after running the old app (owner)
Keep the old in-place block picker row (one Heading button), hover-only gaps, the small floating action bar + ✓ (no cards), an "H1 ▾" level button on headings, B I U S in the bottom toolbar (+ a pop-up keys bar), no card around equations in reading mode. Heading numbering and other heading options go to the Customization window, saved in the notes file. Old app screenshots: run the Notes branch with Tailwind (@tailwindcss/browser) and KaTeX 0.16.9 served locally (both from the npm registry).

## 2026-12-21 — Lists, headings, Enter in formats (owner)
List types chosen from a dropdown (bullet marks • ○ ■ ▸ – ➔ ✦ ◆; numbering 1. a. A. i. I.), stored as typed marks like the old app. One way per task: heading level only via the H ▾ button (no "#" marks inside a heading). Enter inside an inline format jumps out first. No formatting inside $maths$ or `code`.

## 2026-12-21 — Pop out inside TeXidian; side panel on big screens (owner)
A separate browser window always shows its address bar, so "Pop out" is a docked panel inside the page (phones: bottom; laptops: right or bottom by choice). The side panel stays open beside the note on very large screens (≥ 1400 px), sliding elsewhere. Equation mistakes show the old app's amber "LaTeX incomplete" badge over the last good drawing.

- 2026-12-22 — Maths mistakes: one place decides how they look (`renderMathKeep` in math_engine.js). The "last good" drawing is remembered by TeX text (broken TeX → good TeX), not by block, so it works for equations and inline $…$ alike and survives redraws; it is not saved in the notes file. Mistakes are amber, never red.
- 2026-12-22 — Pictures (owner): keep the old file format (assets + "asset:<hash>", same hash) so old files open; code rebuilt cleanly. Quality asked every time (Original = exact bytes, or Smaller). Unused pictures are dropped from the file on save but kept in memory for undo. SVG "plain or editable" choice is planned for later.
- 2026-12-22 — Block bar in the gap above the block (owner chose it over a card header or a side rail): never covers typing; may cover the end of the block above. Formatting buttons live there, not in the bottom toolbar. "+ Add block" only under the block being written in. "//" shortcut removed.
- 2026-12-22 (later) — Replaced the small bar with a one-line floating tool strip above the edited block (owner); it may cover the end of the block above. It sticks at the top of the screen; the edited block can't be scrolled off screen. Equations edited in place (no pinning, no cover).
- 2026-12-22 — Heading numbering copied from the old app (note.autoNumbering in Notes.json, same styles and joining rule), extended to H1–H6. Strip: floats above text blocks; inside the block for headings, equations and pictures (owner). Equation TeX wraps.
- 2026-12-22 — Customization.json (owner OK'd): app-wide settings (code highlighters now; callout styles, fonts, toolbar later). Changes write to the file at once (no Save), re-reading it first. Notes.json keeps per-notes-file things (heading numbering, macros).
- 2026-12-22 — Connect menu: folder first (only 2 choices until then), then the 4 files. Own highlighters only with a connected Customization file (no 'kept for this visit').
- 2026-12-22 — Own colours: one pick per row from the theme's readable half; the other theme = mirror lightness (owner). Stored color (dark) + colorLight.
- 2026-12-22 — [[links]]: old app's code copied into Interconnected_Notes/ (owner: copy, don't rewrite). Graph edges from links only (tags dropped, owner agreed). Tags shown only on cards. Rename rewrites links.
- 2026-12-22 — Text colour: \textcolor{light|dark}{…} (same convention as the maths); used colours per note in note.textColors (Notes.json). List types in one menu.
- 2026-12-22 — One shared panel for pop-outs (equation TeX, link reader): float or attach left/right/bottom; attached = part of the page (note makes room). One panel at a time.
- 2026-12-22 — Figures: old app's fields (allowNumbering, tag, note.figureNumbering), caption "Fig: N: …", $\fig{tag}$ links; numbering per note in Notes.json.
- 2026-12-22 — No built-in table templates; a guide in the ? box instead. Own table templates live in Customization.json (need the file connected).
- 2026-12-22 — Equation numbers: two levels only (equation, line); the old app's 3rd level (blank-line parts) dropped — use separate equation blocks. Line numbers come from \label{} inside the TeX; KaTeX's \tag in align*/gather* draws them.
- 2026-12-22 — Callouts have no writing area: they hold the note's blocks (members, kept right after the callout in note.blocks, drawn inside). Old callout text → a text block inside. One under another only; side by side is the Columns block.
- 2026-12-22 — Google Drive: the site's owner makes the Google keys once (they live in Gdrive/drive_config.js, used only on the site's address); everyone else just signs in. Self-hosters / localhost: "Use my own Client ID" (browser only). Keys never go into notes files. Permission drive.file only. A Drive folder is used like a computer folder (same 4 files).
- 2026-12-23 — Drive permission: everyone drive.file; "Full folder search" asks drive.readonly only on a click (owner and allowed users); a refusal is detected and TeXidian stays on drive.file ("Add existing files"). Document / access folders: optional, a computer AND a Drive folder each. The API (window.TeXidianAPI) will live in TeXidian_API/ outside src.
- 2026-12-24 — Live preview changed (owner): from "the cursor's whole line raw" to "only the piece the cursor touches shows its code"; a selection stays drawn and the clipboard gets the raw text.
- 2026-12-24 — Selections: drawn while being made; when finished they show the code of every piece they touch (so a plain copy is exact). Chosen by the owner over "always drawn + special copy".
- 2026-12-24 — Columns: one row; members stay normal blocks (tagged while editing, never side by side while editing); side by side only when reading and each column gets ≥ 220 px.
- 2026-12-24 — TikZ engine: mp-tikz-wasm (real TeX Live 2025, closest to Overleaf) instead of the old TikZJax; hosted on our own site (copied by a GitHub action), not a CDN. Pictures saved in the note (owner). Shown on white paper in dark mode too.
- 2026-12-24 — 3D: three.js r188 copied into the app (not a CDN); code runs in a sandboxed iframe so pasted code can't reach notes; Quick JS (old app's) and whole-web-page code both work; pictures saved like images.
- 2026-12-24 — Pasted SVGs: the owner chooses each time (Editable SVG block or plain picture). SVG blocks are shown as <img> so scripts inside an SVG never run.
- 2026-12-24 — SVG / 3D colour picker shows every colour (not the theme's half like text colours): those pictures are drawn on white paper / their own background in both themes.
- 2026-12-24 — Library.json is written at once on each change (like Customization.json), not on the Save button; old notes files' papers are read and moved into Library.json (the notes file is left as it is).
- 2026-12-24 — Library: papers grouped by the owner's own group names; citation style and numbering are chosen per note (not in the library). Popup menus sit above dialogs (z-index 250).
- 2026-12-24 — Citations are written inside maths ($\cite{key}$, like $\fig{tag}$); style per note (note.citationStyle, default Numbered), numbers by first citation in that note, counting only papers in the library.
- 2026-12-24 — PDFs: Library.json keeps only where a paper's PDF is (path in the document folder), never the PDF. PDF.js is our own copy (files on the site, loaded on demand); the one-file HTML falls back to the browser's viewer.
- 2026-12-24 — Drive PDFs: downloaded once and kept in the browser's own storage (IndexedDB, up to 800 MB, least recently opened removed first), never in Library.json; the computer folder is tried first.
- 2026-12-24 — Linking a PDF looks only inside the document folder (and its sub-folders): TeXidian's own list, not the browser's / Google's file windows, which can reach outside it.
- 2026-12-24 — PDF highlights / links live in Library.json (by the paper's key), never in the PDF; a link in a note is a plain Markdown link with a pdf:key#id address.
- 2026-12-24 — Unsaved-work copy: IndexedDB, one per notes file; restoring never writes the file (it comes back as unsaved changes).
- 2026-12-24 — HTML export = the one-file build with only the chosen notes, opening read-only (links, graph, citations work; links to other notes become plain text).
- 2026-12-24 — PDF export prints a copy of the note as drawn in reading mode (not a second renderer). The 830 KB fonts are loaded by dynamic import only when a PDF is made, so the one-file build and HTML exports stay small; there the PDF falls back to serif.
- 2026-12-24 — Macros are global (one set in Notes.json for all notes), edited in a floating window. TikZ file lines are part of each picture's key, so pictures redraw after the lines change.
- 2026-12-25 — Mermaid: our own copy of the library (no CDN), loaded only to draw; each block keeps its last good SVG (like TikZ), shown as an <img> on white paper; ```mermaid fences become Mermaid blocks (other fences stay code blocks).
- 2026-12-26 — Notes have their own folder (computer or Drive, any folder), chosen in the Connect menu; Library, Bookmarks and Customization stay in the main folder. No notes file opens by itself: folder, then file (both remembered).
- 2026-12-26 — Desmos: official API with each person's own free key (in their Customization.json, never in code or shared HTML); saved state + SVG picture so reading / PDF / offline work; fallback = Desmos's official embed link. Framing desmos.com pages otherwise is not allowed by their terms.
- 2026-12-27 — PDF keeps the note's own colours (owner), in light-theme shades; the earlier "no colours" LaTeX look is dropped for colours only. No box around inline code or code blocks; no left bar on callouts.
- 2026-12-27 — PDF margins: four mm boxes on A4 instead of named choices; A4 default = 30 mm (owner's LaTeX article choice). "Word break" switch: off = no hyphen splitting. Code blocks: light grey shade, no border.
- 2026-12-27 — Single-file TeXidian.html: no "connect a JSON file" boxes or messages (owner's rule); its data lives inside the HTML. Exception: the Desmos key is never put in the HTML — on that page it stays in the browser (localStorage).
- 2026-12-28 — FFmpeg (ffmpeg.wasm, GPL) is included in its own folder with its licence and source links, as a separate program in a worker; TeXidian's code stays MIT. The single-file page loads it from the website (35 MB). Owner asked for ACKNOWLEDGEMENTS.md listing every project used.
- 2026-12-31 — Slides: a deck is a note (kind 'slides') with its slides list and its blocks in note.blocks (slide + box in %), so saving, pictures, videos, search and Drive work unchanged. Each deck owns its style; templates only in Customization.json. Callouts / columns on slides later.
- 2027-01-01 — Slides are written in a TeXidian slide language (Beamer-like), one code per slide, with a Slide / Code switch; no free dragging (owner). Files are named in the deck and kept in the notes file (or access folder). Text sizes use LaTeX's names in all text.
