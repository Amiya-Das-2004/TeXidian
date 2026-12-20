# Build plan

One step at a time. Each step ends with a working app. Order can change with the owner's OK.

Legend: `[ ]` to do · `[~]` in progress · `[x]` done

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
- [ ] Google Drive (the Connect menu's first choice when hosted)
- [ ] `Notes*.json` · `Library.json` · `Customization.json` · `Bookmarks.json`
- [ ] Export / import

## Phase 3 — Note cards
- [x] Note cards, new-note/edit box, select + delete, knowledge graph (old code wired in)
- [ ] Library button (needs the BibTeX library step)
- [x] New-note and new-bookmark boxes open empty (no grey hints, nothing pre-filled)
- [x] Drag note cards to rearrange within a folder (mouse, like bookmarks)
- [x] Folder list like the bookmark group list: tiles, search, columns, drag folders to rearrange
- [x] Note cards can be dragged on touch screens (like bookmark cards)
- [x] Note card menu ("⋯", right-click, press and hold): Export HTML/PDF (dimmed), Copy note, Duplicate; Paste in the "+" box
- [ ] Export as HTML / PDF (needs the note editor to draw the note)
- [ ] New, rename, delete note
- [ ] Search, folders, tags

## Phase 4 — The editor
- [ ] Open a note, list of blocks
- [ ] Text block
- [ ] Heading block
- [ ] Add, move, delete blocks

## Phase 5 — Writing tools
- [ ] Math (KaTeX) and macros
- [ ] Code, table, image blocks
- [ ] Callouts and numbering

## Phase 6 — Research tools
- [ ] BibTeX library and `\cite{}`
- [ ] References list
- [ ] Paper PDFs

## Phase 7 — Connections
- [ ] `[[Wiki links]]`
- [ ] Graph view

## Phase 8 — Extras (one at a time, owner picks)
- [ ] TikZ · 3D views · PDF export · Share · Google Drive · Automation API
