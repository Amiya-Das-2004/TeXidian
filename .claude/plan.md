# Build plan

One step at a time. Each step ends with a working app. Order can change with the owner's OK.

Legend: `[ ]` to do · `[~]` in progress · `[x]` done

## ⏳ Still to do — everything open, small items first (updated 2026-12-23)

### 1. Waiting on the owner
- [x] Try Google Drive on the live site with the own TeXidian folder (owner tested, 2026-12-23)
- [x] The texidian-notes skill: owner handles it
- [ ] Optional: add `…/auth/drive.readonly` under Data access in Google Cloud (for Full folder search)
- [x] Pasting an SVG → "Plain picture" or "Editable SVG" (SVG block built 2026-12-24)
- [x] Grid cells keep their own small captions; no caption → no empty space (done 2026-12-23)

### 2. Small fixes and checks
- [ ] Check on real phones / tablets: dragging (note cards, folder tiles), the bottom toolbar above the keyboard (bookmark group reordering: owner tested OK)
- [x] "Restore your unsaved work?" box — 2026-12-24 (lasting copy per notes file, survives closing the tab)
- [ ] Library and Customization changes counted on the Save button (with those steps)
- [x] Maths everywhere: note card descriptions + properties and callout titles now draw $maths$ / **bold** (captions of images, grid cells and tables already did) — 2026-12-24
- [x] Note cards: new (+), rename (edit box), delete (trash / select several), search (title, folder, tags, description, block text), folders (ALL ▾ list), tags — all already working (old line was out of date)
- [ ] Export / import of the 4 files (Notes, Bookmarks, Library, Customization)

### 3. Toolbar and settings (floating toolbar buttons still dimmed)
- [ ] Numbering settings in the toolbar (heading / figure / equation / table / callout styles in one place; the numbers and tags already work)
- [x] Macros (equation / TikZ macros per notes file) — ∑ Macros window done 2026-12-24
- [ ] Font and text size
- [ ] Customization window (gear): code highlighter colours, callout styles, fonts, toolbar, changeable shortcut keys
- [ ] Callout styles page (old 04_Callout_Styles_Page.js: colours, symbols, numbered, own types)
- [x] Library button (with the BibTeX library) — 2026-12-24
- [ ] Later maybe: Temml for more maths font styles (behind Math/math_engine.js)

### 4. Note tools
- [x] Outline in the side panel (from the headings, foldable) + the note's logo — done 2026-12-24
- [x] Select several blocks; copy / paste blocks between notes — 2026-12-24
- [x] Export a note as HTML / PDF — HTML done 2026-12-24 (one note: card ⋯; a group: ⤓ beside its name; read-only file with links + graph); PDF copied from the old app 2026-12-24 (owner will ask for changes to its dialog one by one)

### 5. Blocks still to build
- [x] Columns (done 2026-12-24: one row; blocks stay normal while editing; side by side when reading if there is room)
- [x] TikZ (drawing engine) — mp-tikz-wasm v0.5.1 installed and tested 2026-12-24
- [ ] 3D views (three.js)
- [ ] (TeXidianAPI + the skill get these block types when they are built)

### 6. Research and connections
- [~] BibTeX library and `\cite{}` (Library.json; the document folder is where PDFs are looked for) — library step 1 done 2026-12-24 (Library/: store, BibTeX parser, Library window, buttons); steps 1–4 done 2026-12-24; next: step 5 extras (one at a time)
- [x] References list at the end of a note — 2026-12-24
- [x] Paper PDFs (find in the document folder, computer first then Drive; open beside the note) — 2026-12-24
  ↳ Full plan: "Library plan" section below (proposed 2026-12-24, waiting for the owner's OK)
- [ ] Graph view of the [[links]] (check what is left of the shared-tags → links change)
- [ ] TeXidianAPI: columns (setColumnBlocks), tikz blocks, library / references / PDF calls (as in the old API v5); the skill text too
- [ ] Later maybe: a local MCP server for Claude (option B; the in-page API is option A, done)

### 7. Extras
- [ ] Share

## Phase 0 — Setup
- [x] Project memory (`.claude/`) and visitor `README.md`

## Phase 1 — A page that opens
- [x] `index.html`: wrapper page (title, tab icon, loads `src/main.js`)
- [x] `src/main.js`: the start file that draws the app
- [x] Basic look: colours, fonts, light/dark theme (`src/Theme/theme.js`)
- [x] Loading page: small page icon + feather pen writing, shimmering text (`src/loading_screen.js`)
- [x] Theme colours same as the old app (dark default)
- [x] Light/dark switch button (sun/moon, like the old app) — `src/Theme/theme_toggle.js`

## Phase 2 — Notes data
- [x] Notes file format: fill missing fields, keep unknown ones (`notes_format.js`)
- [x] Notes state: the list of notes in memory, unsaved count (`notes_state.js`)
- [x] Safety copy in the browser tab (`browser_backup.js`)
- [x] Pick the TeXidian folder; read/write the JSON files (`folder_storage.js`)
- [x] Header: logo, Connect (menu + linked files), Save (unsaved number), theme switch — `src/Header/`
- [x] Save with nothing connected → one-file TeXidian.html with the data inside; export that data into a folder later — `src/Standalone/`
- [ ] "Restore your unsaved work?" box (uses the safety copy)
- [x] Navbar look + layout switch, folder filter, search (`src/Navbar/`); other buttons dimmed
- [x] Bookmarks side panel: old Bookmarks code in `/Bookmark/`, opened from the navbar; saved with the one Save button
- [x] Bookmark card menu: right-click (laptop) / press and hold (phone, tablet)
- [ ] Check drag on real phones/tablets (bookmarks, note cards, folder tiles)
- [x] Connect menu: 4 files with red/green dots, default names connect by themselves
- [x] "Connect old files": join old combined files and single files (notes, bookmarks, library, customization, copied notes) into the 4 files (merge: skip exact copies, same name+group → "name-v2")
- [ ] Library and Customization changes count on the Save button (when those steps are built)
- [x] Google Drive (the Connect menu's first choice when hosted) — Gdrive/, 2026-12-23
- [ ] `Notes*.json` · `Library.json` · `Customization.json` · `Bookmarks.json`
- [ ] Export / import

## Phase 3 — Note cards
- [x] Note cards, new-note/edit box, select + delete, knowledge graph (old code wired in)
- [x] Library button — 2026-12-24
- [x] New-note and new-bookmark boxes open empty (no grey hints, nothing pre-filled)
- [x] Drag note cards to rearrange within a folder (mouse, like bookmarks)
- [x] Folder list like the bookmark group list: tiles, search, columns, drag folders to rearrange
- [x] Note cards can be dragged on touch screens (like bookmark cards)
- [x] Note card menu ("⋯", right-click, press and hold): Export HTML/PDF (dimmed), Copy note, Duplicate; Paste in the "+" box
- [ ] Export as HTML / PDF (needs the note editor to draw the note)
- [x] New, rename, delete note
- [x] Search, folders, tags

## Phase 4 — The note editor (agreed with the owner, 2026-12-20)
Lives in a new `/Notes/` folder at the repo root (outside `src/`). Note cards stay in `src/Notes_Card/`.
```
Notes/
├── Note_Page/         the frame: open a note, back, title + details bar, cover picture, note space
├── Side_Panel/        LEFT panel like the old one: logo/cover, outline (headings), open/close
├── Floating_Toolbar/  bottom dock: back, side panel, reading mode, fonts, size, macros, numbering, citation style
├── Blocks/            Block_Frame/ (shared: hover, select, move/duplicate/delete) + one folder per kind:
│                      Text/ Heading/ Equation/ Code/ Table/ Image/ Callout/ Columns/ TikZ/ Three_D/
├── Writing_Engine/    math (KaTeX), formatting (**bold**, lists), numbering, undo
├── Image_Store/       pictures saved once inside the notes file
└── Block_Ops/         select several blocks, copy / cut / paste / move to another note
```
Cover: each note can have a picture/logo at the top, like a cover. Shown only inside the note
(top of the note page and the side panel), not on the cards.
Writing (agreed): the page looks and feels like one long text; underneath, each paragraph / heading /
equation is still its own block (old notes keep opening). Typed shortcuts turn a line into a block:
"# " … "###### " → heading 1–6 (like Obsidian) · "$$" → equation · "```" → code · "- " / "1. " → lists
(stay text) · "> " → callout · "//" → small menu of all blocks [REMOVED 2026-12-22, owner] (a single "/" stays normal text, it is
used in maths) · paste a picture → image. Enter = new line; Backspace at the start of an empty line
joins it to the line above.
Owner's details (2026-12-20):
- An empty note shows one blank text block with a grey hint "Type here" (a hint is wanted HERE).
- Typing "$$" in a text block: an equation block appears there, the text block splits around it, and
  an empty text block appears below the equation (no need to pick blocks from a menu each time).
- Ctrl+Enter in any block moves to the next block; in a text block it makes a new text block below
  and moves the cursor there.
- The floating toolbar ends with a "?" button: a pop-up listing all these shortcuts.
Pace (owner): slow and steady, one block at a time; each block is refined before the next.

Order (engines placed by the owner, 2026-12-20):
- [x] 1. Note page: click a card → the note opens (title, back, empty note space). Owner's details: the
      header hides itself while scrolling down (comes back scrolling up) and has a collapse button;
      the note has its own scrollbar on the right; clicking the logo goes back to the cards;
      the floating toolbar also has a back button. Notes page: the green navbar may scroll
      away; the bookmarks bar must not.
- [x] 2. Side panel shell (left; opens and closes)
- [x] 3. Floating toolbar shell (back, side panel, reading/editing switch, ? shortcuts)
- [x] 4. Blocks shown read-only: text and headings
- [x] 5. Typing: edit text; "#"…"######" + space → headings; Enter, Ctrl+Enter, Backspace join;
      changes count on Save
- [x] 6. Formatting engine: **bold**, *italic*, <u>underline</u>, ==highlight==, ~~strike~~, `code`,
      lists, links. Shown formatted like Obsidian: the raw markdown is visible only on the line where
      the cursor is, or the lines you select; every other line stays formatted. Keys: Ctrl+B bold,
      Ctrl+I italic, Ctrl+U underline, Ctrl+Shift+H highlight, Ctrl+Shift+X strike — later changeable
      in Customization.json (owner).
- [x] 7. Math engine (KaTeX, offline) + macros: $…$ in text, equation block, "$$" shortcut.
      In a text block, typing "$" or "\" gives inline maths ready: "$|$" or "$\|$" (cursor inside).
      No suggestion list (owner).
- [x] 8. Owner's redesign (2026-12-21), like the old Notes branch editor, in this order:
  - [x] 8a. Edit mode looks block-like (each block visible); reading mode stays smooth (no block look).
        A gap between blocks with a "+" that opens the block menu (the "//" shortcut was removed 2026-12-22).
        Empty note = one empty text block. "#" makes a heading block like the old one, with an empty
        text block below it.
  - [x] 8b. Move / duplicate / delete blocks + undo / redo (Ctrl+Z / Ctrl+Y)
  - [x] 8b+. Owner's look after comparing with the old app (2026-12-21):
        [x] A. Gaps: "+ Add block" only on hover (phones: only next to the block being edited); clicking it
           opens the old in-place PICKER ROW (Heading, Text, Equation, Code, Table, Picture, Callout,
           Columns, TikZ, 3D; × to close) — ONE "Heading" button. ("//" removed 2026-12-22.)
        [x] B. Editing: keep the small floating bar (↑ ↓ duplicate delete) + a ✓ that ends editing. No cards.
           Headings: a small "H1 ▾" button in front picks H1–H6; "#"/"##" typing still works.
           Heading numbering format & the old heading options → the Customization window, saved in the
           notes file (they can differ per notes file).
        [x] C. B I U S buttons in the bottom floating toolbar; one more button there pops up the formatting
           keys just above it.
        [x] F. Equations in reading mode: no card.
  - [x] 8c. Editing an equation (later code, table …): the block's editing box is FIXED just under the
        header; the page can't scroll until Ctrl+Enter or the ✓ button. Inside: the equation on top, the
        code below, with line numbers and LaTeX colours. No drag-to-resize handle: the code area grows
        as you type until the screen is full, then scrolls inside. "Pop out" / "Reattach" like the old one.
  - [x] 8d. Pasting Markdown / LaTeX into a text block splits it into blocks like the old app:
        headings (# …, \section{} …), equations ($$…$$, \[…\], \begin{equation|align|gather}…),
        code (```…```) and tables (| a | b |) — code/table become their blocks once those exist.
- [x] 8e. Owner's next requests (2026-12-21, done 2026-12-22):
      - [x] Inline maths preview (done 2026-12-22, `Writing_Engine/Math/math_preview.js`): while the cursor is inside $…$ in a text/heading block, a temporary strip
        appears just ABOVE that block showing the drawn maths as you type; it disappears when you leave
        the maths (Enter jumps out). Use inlineSpanAt() + renderMathResult().
      - [x] Mistakes must never turn the correct part red (math_engine.js renderMathKeep): keep the last good drawing (faded + amber badge)
        also after editing ends and for inline $…$; for multi-line equations (\\ rows / aligned) draw row
        by row so only the broken row is marked.
- [x] 9. Image store and image block (owner 2026-12-22: same file format as the old app, clean code; all old features, refreshed look)
      - [x] 9a. Picture store (`Notes/Image_Store/image_store.js`): old format, only used pictures saved
      - [x] 9b. Paste / upload / drop + quality box each time: Original (exact) or Smaller (`image_input.js`)
      - [x] 9c. Picture block: caption, width (handle, − +), border, replace; paste a copied picture in text → picture block
      - [x] 9d. Picture grid: several pictures in one block (rows × columns, sizes, merge cells, sub-captions)
      - [ ] Later (owner, to review): pasting an SVG asks "Plain picture" or "Editable SVG". Plain → stored like a
            PNG/JPG; Editable → an SVG block whose code can be edited, like TikZ. (Now: SVGs are stored as plain pictures.)
- [x] (done 2026-12-22) Interconnected notes — [[links]] between notes, and a graph like Obsidian's
      - New folder outside src: `Interconnected_Notes/` (name confirmed by the owner).
      - Rebuilt from the old app (Notes branch, 03_Notes/): Writing_Engine/Link_Parser.js ([[Note]] and
        [[Note^block]] parsing), Text_Block/Wiki_Link_Autocomplete.js (typing [[ suggests notes; ^ then
        suggests blocks), Text_Block/Wiki_Link_Popup.js (click a link → the note in a floating reader
        panel; Ctrl+click → new tab), E_Note_Ops/02_Wiki_Link_Rewrite.js (links follow moved / renamed
        notes and blocks). Owner asked to copy the old code; same file format ([[Title]], [[Title^id]]).
      - Graph view (/Graph_View/, now built from shared TAGS): edges from [[links]] instead (only a link
        makes an edge), like Obsidian. ⚠ This changes how the working graph looks — owner agreed:
        LINKS ONLY, the shared-tag lines are removed.
      - Note page: the [[wiki]] chip already shows (inline_format.js); it becomes a real link.
- [x] 10. Code (highlighter), table (parser), callout, columns, then TikZ (engine) and 3D — one at a time (all done: code, table, callout, columns, TikZ, 3D — 2026-12-24)
      [x] 10a. Code block — done 2026-12-22 (custom highlighters = 10b):
        - Same fields and behaviour as the old app's Code_Block.js: { type: 'code', title (default "Code"),
          language, code } (old `content` read too); pasted code kept exactly; a header with the title and a
          Copy button (reading mode: only Copy); dark header in both themes, body follows the theme.
        - Editing: the shared code editor (line numbers, colours, grows then scrolls), Tab = spaces.
        - The strip (common: #n, ↑ ↓ duplicate delete ✓) + for code: a language drop-down (Plain, Python,
          Bash, LaTeX = built-in, offline) and a "Custom…" button to make a highlighter (a built-in one +
          extra words with colours), saved in Customization.json.
        - The old app used highlight.js from the internet; ours is built in, so it works offline.
      [x] 10d. Callout block (done 2026-12-22, old app's L_Callouts/ types, numbering, look). Later: the Callout styles page
            (old 04_Callout_Styles_Page.js: colours, symbols, numbered, own types) and the numbering settings (step 11);
            blocks docked inside a callout (old members/rows) come with the Columns step.
      [x] 10c. Table block (done 2026-12-22, old app's code: parser, templates)
      [x] 10b. Custom highlighters: "Custom…" in the language menu; a small store for Customization.json (done 2026-12-22).
      Where settings live (owner OK'd 2026-12-22): Customization.json = things for the app and every
      notes file (code highlighters + colours, callout styles, fonts, toolbar); Notes.json = things that
      belong to one notes file and change how its notes are numbered / drawn (heading numbering style like
      the old app, equation / figure numbering, macros).
      Code colours (owner): built-in, offline highlighters for Python, Bash and LaTeX first (rebuilt
      from the old Code_Highlighter.js). Their colours can be changed. Own highlighters can be made
      from a built-in one + extra words with colours (e.g. "Julia" = Python + extra words). Saved in
      Customization.json; edited in a Customization window opened by a gear button in the note's
      floating toolbar (details planned later).
- [~] 11. Numbering engine (equations, figures, callouts, headings) + the rest of the toolbar: (numbers + tags for headings, figures, equations, tables, callouts done; the toolbar's numbering settings left)
      fonts, size, macros, numbering, citation style
- [x] 12. Outline in the side panel (from the headings, foldable); the note's logo (cover) — done 2026-12-24
- [ ] 13. Select several blocks, copy / paste between notes
- [ ] 14. Export as HTML / PDF
Temml (more maths styles: Libertinus, Noto Sans …) can be added later behind Math/math_engine.js.
Later engines: BibTeX parser with the Library (Phase 6); [[wiki link]] parser (Phase 7).

## Phase 5 — Writing tools
(Math, code, table, image, callouts are now in Phase 4, steps 7–11.)

## Phase 6 — Research tools
- [ ] BibTeX library and `\cite{}`
- [ ] References list
- [ ] Paper PDFs

## Phase 7 — Connections
- [x] `[[Wiki links]]` — Interconnected_Notes/
- [ ] Graph view

## Phase 8 — Extras (one at a time, owner picks)
- [ ] TikZ · 3D views · PDF export · Share  (Google Drive and the Automation API: done, Gdrive/ and TeXidian_API/)


## Library plan (proposed 2026-12-24 — waiting for the owner's OK; from the old app's K_References, J_Paper_PDFs, N_PDF_Reader)

Step 1 ✔ Library window (Library/): papers in Library.json, your own groups, cards, Add / Edit / Move / Delete.

Step 2 ✔ (2026-12-24) — Citations in notes
- Write `\cite{key}` (or `\cite{a,b}`) in text, callouts, tables, captions (also inside $…$ as before).
- Typing `\cite{` opens a small list of your papers (search by key, title, author); Enter puts the key in.
- Shown as [1] / [1, 3] or (Einstein et al., 1935); an unknown key shows [?] in red.
- Click a citation → a small card: title, authors, year, journal; Open PDF · DOI · Copy key · Go to reference.
- Style per note: the floating toolbar's # (Numbering) gets a "Citations" part: Numbered / Author, year /
  Author, title. Saved in the note; new notes: Numbered. Numbers follow the order of first citation in that note.

Step 3 ✔ (2026-12-24) — References at the end of a note
- Automatic list of only the papers the note cites (not a block); same numbers as the citations.
  Numbered → IEEE-like in cited order; Author, year → APA-like, alphabetical.
- Settings in the same # popup: heading ("References"), show DOI / link, text size.
- Each reference: Open PDF / DOI; shows in reading mode (and later in the PDF export).

Step 4 ✔ (2026-12-24) — Paper PDFs and the reader (4a computer folder + reader; 4b Google Drive + the kept copy)
- Where: the document folder already connected (computer and / or Google Drive, sub-folders too).
- Matching: the old naming scheme "(Shekhar_&_Pillai_et_al)_Title_Words.pdf" (tolerant), or link a PDF by hand.
  Saved in the paper: pdf = { local path, driveId, name } (Library.json).
- Library cards: a PDF chip (Computer / Drive / Missing / none); bar button "Find PDFs" (scans the folder);
  card ⋯: Link PDF, Unlink.
- Opening, fastest first: computer folder (instant, offline) → Drive (downloaded once with your sign-in,
  then kept in this browser's storage so it reopens instantly and offline; a newer Drive version
  replaces it) → DOI page → web link.
- TeXidian's own PDF reader: PDF.js (Mozilla, Apache-2.0) copied into Library/ like three.js, loaded only
  when a PDF opens. Opens beside the note (resizable side panel, the note stays editable) or in a floating
  window; also New tab / Download. Fast on big papers (pages drawn as they come near), zoom, find text,
  select and copy.
- One-file HTML: opens the PDF in the browser's own viewer (no reader inside it).

Step 5 — Extras (one at a time)
- ✔ (2026-12-24) In the reader: highlights, "copy a link to this spot" (paste into a note → opens the PDF there).
- ✔ (2026-12-24) Snip a picture from a PDF into the note.
- Export .bib (whole library / only what a note cites). Add a paper from its DOI (internet needed).
- TeXidianAPI + skill: library, citations and PDF calls.

## 💭 Ideas to discuss — NOT started (owner, 2026-12-27). Temporary plan: we discuss each in detail, one after the other, before any building.

### Idea 1 — Slides (a Beamer-level presenter, no LaTeX template fights)
Build order (agreed 2026-12-31): [x] 1. decks + slides + Present — redone 2027-01-01 as the TeXidian slide language (one code per slide, Slide / Code switch, \pause already works) · [ ] 2. themes, style designer, templates in Customization.json · [ ] 3. step-by-step reveals, sections + contents slide, footer, References · [ ] 4. HTML export that presents itself, then the API and skill.
Decided: each deck keeps its own style; Customization.json holds only templates (saving / using one needs it on the website); decks work without it.
What the owner described:
- The notes "+" (add) button gets a switch: **Note** / **Slide**. Note → a note (as now); Slide → a slide deck.
- Deck cards look like note cards; a small **Note** / **Slide** label tells them apart (place not decided — maybe beside the ⋯ button).
- A deck can be **copied**, but there is no Duplicate.
- Export: **HTML** (not PDF).
- A deck has two kinds of page, both designable and Beamer-looking: the **title (front) page** and the **normal page**.
- A **Present** button (full-screen show).
- Blocks work on slides, but **freely placed and resized**: in one slide window, Add block, then drag and arrange anywhere (image, 3D, …).
- Title-page and normal-page styles are kept in **Customization.json**. Hosted page: no Customization file connected → no slides (warning). Single-file TeXidian.html / exported HTML: everything inside the HTML, no JSON, no warning (owner's standing rule, saved in memory).
Media — pictures, GIFs, videos (agreed with the owner, 2026-12-28):
- Default: the media is kept INSIDE the JSON (like pictures today: once, in "assets", the block holds "asset:<hash>").
- Per media, the user can choose instead: "Keep in my access folder" — for very large files (videos). The file goes
  into the access folder (computer or Google Drive; Connect menu → access folder, already built: extra_folders.js),
  the note keeps only its name / Drive id, and it still plays INSIDE the note / slide.
- Hosted page: the access-folder choice needs that folder connected (else the box says so). Single-file TeXidian.html:
  everything inside the HTML, no warning (owner's rule).
- Why not "read one note / append changes": a JSON has no table of contents (the whole file is read to find a note),
  Google Drive can only replace a whole file, and Chrome saves a fresh copy each time (crash-safe). So the fix for
  slow, big files is to keep big media OUT of the JSON. Later idea, not agreed: one file per note (like Obsidian).
- Settled (owner, 2026-12-28): TeXidian suggests the access folder for media over 10 MB. All video types plus GIF are
  accepted (it plays what the browser can play — mp4, webm, ogg, mov in most; others show a plain message).
  PDF: a picture of one frame — the user can pick a frame ("use this frame"); if not chosen, the first frame.
  HTML export: the video is put INSIDE the HTML before exporting (also one kept in the access folder), so the file
  plays on its own.
- Deck basics agreed (owner, 2026-12-28): decks live in Notes.json as notes marked "slides" (card label "Slide");
  16:9 by default, 4:3 per deck; each block keeps its place and size as a share of the slide (snap to a grid and to
  other blocks, front / back); two page kinds — title page and normal page (title bar, free area, footer).
Open questions for later:
- Data: where decks live (Notes.json with type 'slides', or their own file), and what one slide holds (blocks with x / y / w / h).
- Slide size (16:9, 4:3), grid / snap, layering (front / back), text size on slides.
- The style designer: what can be set (colours, title bar, footer, logo, fonts, page numbers, section names) and the Beamer themes to start from.
- Present mode: keys, slide numbers, step-by-step reveals (Beamer \pause), presenter notes, phone use.
- Which blocks make sense on a slide (Desmos / 3D live while presenting?), and figure numbers / citations on slides.
- Exported HTML: one file that presents on its own.

### Idea 2 — Import / Export window (a new design, not the old app's)
What the owner described:
- An **Import / Export** button opens a window: **Import** on the left, **Export** on the right.
- Import side: "choose a file to import"; below it a **Paste the code** button with the file type written in a box beside it; on the right an **Import as block** checkbox, and when ticked a drop-down **Import as** (SVG, 3D, TikZ picture, …).
- The pasted code is the user's own (e.g. written by an AI): a small converter that turns a file into TeXidian blocks. Example: a **.vtu** file → a 3D (three.js) block, by turning the VTU data into three.js code.
- Export side: the same idea backwards — the user's own JavaScript turns a TeXidian note into any file (zip, LaTeX, Markdown, Word …) and decides how each block looks.
Open questions for later:
- Safety: the user's code runs in the page — where it runs (a sandbox, a Web Worker), what it may touch, and how it is kept (Customization.json? per file type?).
- The shape the code receives and returns (a note's JSON in, blocks / a file out), and a small guide + examples to give an AI.
- Saving converters for reuse, and naming them by file type (.vtu, .md, .docx …).
- How it sits with today's Markdown / JSON paste and the HTML / PDF exports.
