# Progress

Newest first. One short entry per step.

## 2026-12-20
- Folder list ("ALL ▾") now looks and works like the bookmark group list (owner's choice): folder tiles with note counts, a search box, a column count (− n +), × to close. Drag a tile (mouse) to put folders in a new order; the cards page follows it and Save lights up (a new folder order counts as 1 unsaved change). ALL stays first. New file `src/Navbar/folder_menu.js`; `group_filter.js` is now only the button. Tested at 3 sizes, both themes; one-file build OK.
- Note cards can be dragged (mouse) to a new place inside their folder, like bookmarks: other cards slide aside, the order is kept and Save lights up (a new order now counts as 1 unsaved change). Cards can't be dragged into another folder; with a search on, hidden notes keep their places. New file `src/Notes_Card/notes_card_drag.js`. Tested at 3 sizes.
- New-note and new-bookmark boxes now open empty: no grey hints, no pre-filled "General" folder, no pre-filled bookmark group. An empty folder still saves as "General". The edit boxes still show the saved values. The logo box still fills itself in after a link is typed. Tested at 3 sizes; one-file build OK.
- Note cards working (old code via `src/Notes_Card/notes_bridge.js`): cards by folder, grid/list, folder filter, search, "+" new-note box, edit box, tick + delete. Knowledge graph copied to `/Graph_View/` and opened by the navbar graph button. Card "⋯" and opening a note say "coming later"; descriptions show math as plain text for now. Library button still dimmed. Tested; one-file build OK.
- Pasted the old note cards, new-note box, delete/selection, note menu and helpers into `src/Notes_Card/` (unchanged, not wired). Wrote a handoff in `CLAUDE.md` for the next session.
- Bookmark menu: removed "Open all in this group". Shift + right-click now shows the browser's own menu (Chrome: "Open link in new tab in group"), since pages can't use tab groups.
- Bookmark cards: the edit/delete buttons on each card are hidden; a menu opens on right-click (laptop) or press and hold (phone/tablet): Open in new tab, Open all in this group, Copy link, Edit, Delete. Fixed: a quick second right-click was ignored. Tested with mouse and touch.
- Bookmarks merged in: the old Bookmarks modules copied into `/Bookmark/` (bar, cards, add/edit box unchanged). New right side panel under the navbar: title "Bookmarks", red bar, then bookmarks (empty at first). Panel width follows the screen (max 780 px); 3 cards per row when narrow (smaller logos), 4, then 5 at full size. One Save saves notes AND bookmarks (HTML, or linked Notes/Bookmarks files). Connecting a folder loads its Bookmarks file. Tested: 3 sizes, both themes, add + save + reopen, folder save.
- Added the navbar (`src/Navbar/`), copied from the old green bar (dark + light). Working: layout switch (grid/list), "ALL ▾" folder list with counts, search box (events ready for the note cards). Dimmed with "coming soon": graph, delete, library, new note, and a new Bookmarks button (owner's idea: a large side panel from the right). Tested at 3 sizes, both themes; the one-file build still works.
- Logo dark mode: book cover is now a little dark grey (#5a606b) instead of light; the nib's hole and slit are black.
- New logo from the owner's SVG (blue quill + pen nib over a closed book, red bookmark), pasted as given. Book cover and pen nib follow the theme: dark in light mode, light in dark mode (`--logo-cover`, `--logo-nib-*` in `logo.js`). Gradient ids prefixed `logo-`. The old dark-mode glow was removed.
- Added `src/Standalone/`: Save with nothing connected builds TeXidian.html (app + notes, library, bookmarks, customization sections) — Chrome/Edge overwrite the same file, others download. A saved HTML opens with its notes and can save itself again. Once a folder is connected, "Export notes from this HTML" writes them to the folder (`Notes-from-HTML.json` if a notes file exists) and links it. Connected Save writes only the .json. Tested: source save, reopen from disk, save again, export to full/empty folder, connected save.
- Logo is now the owner's own SVG (blue feather quill on a black book with a blue bookmark). Its white background square was removed and the view cropped. Dark mode adds a faint light edge so the black book shows. 37×40 px (30×32 on phones).
- Logo redrawn from the owner's picture: green line drawing of an open book (curved pages, page edges, cover) with a striped feather quill standing on the right page. 45×30 px.
- Logo quill redrawn like the owner's picture: solid feather on the left page, thin see-through shaft line and notches, small ink line at the nib.
- Added the header (`src/Header/`): new logo (notebook + feather quill with fountain-pen nib, smaller), "TeXidian / PERSONAL NOTES", Connect (red dot; menu changes with the situation; once a folder is connected it lists the Notes, Library, Customization and Bookmarks files), Save (unsaved number, glows only then, Ctrl+S), sun/moon switch. Moved the switch into `Header/`. Added `src/Common/` (icons, dialog, toast). Tested at 3 sizes and with a test folder: connect, link a file, save.
- Added `src/Notes_Data/` with 4 files: notes file format, notes in memory, browser safety copy, TeXidian folder. No buttons yet (they come later). Tested with the old app's demo note (42 blocks) and broken files: old notes load, unknown fields kept, unsaved count right, safety copy works, save + reopen gives the same notes.
- Moved `theme.js` and `theme_toggle.js` into a new `src/Theme/` folder. Loading screen stays in `src/`.
- Loading text is now "TeXidian is loading…", shown below the writing animation.
- Decided: one layout for all screens, checked at 3 sizes every step (see `decisions.md`).
- First push to `main` (owner asked). Live site works: loading page, title, switch button.
- Added `src/theme_toggle.js`: the sun/moon switch, same look as the old one. Moon = dark, sun = light; click flips and remembers. Shown top-right for now. Tested: click, reload keeps the choice.
- `src/theme.js` now uses the old app's exact colours and variable names; dark by default; added `getTheme()` and `toggleTheme()` for the switch button. Loading page uses the new names; feather stays logo green.
- Planned the data files: `Customization.json`, `Library.json`, `Bookmarks.json`, `Notes*.json` in one folder (see `decisions.md`).
- Loading pen is now a small green feather quill with a slight hand wiggle; ink is in the text colour.
- Redid the loading page in a small, quiet style (owner didn't like the notebook): a page icon where a tiny pen writes three green lines, plus "Loading your notes…" with a soft shimmer. In one row in the middle of the screen.
- Made the loading picture small, like a logo (about 110×70 px). Size is one number: `LOADING_SCALE` in `src/loading_screen.js`.
- Added `src/loading_screen.js`: a loading page where a green feather pen writes three lines in an open notebook, the ink fades, and it writes again. Shown for at least 1.5 s, then fades out. Follows light/dark. Still for people who turn off motion. `main.js` shows it at start and hides it when ready.
- Added `src/theme.js`: colours, fonts and spacing as named CSS variables; light and dark mode. Starts with your saved choice, else your computer's setting. `main.js` now calls it. Tested both modes.
- Added `src/main.js`: the start file. Draws a title and "Your notes will appear here." into the page. Tested: works, no errors.
- Added `index.html`: only a wrapper. Title, tab icon (same logo as before), an empty box, and one line that loads `src/main.js`. Tested: title and icon work; shows "TeXidian is loading…" until `main.js` exists.
- Decided: hand-written CSS, modular JS, keep unknown fields in old notes.
- Started the rebuild on `main` (it was empty).
- Read the old docs on the `Notes` branch.
- Added `README.md` (for visitors) and this `.claude/` folder (project memory).
- Live site is set up on GitHub Pages; it shows 404 until `index.html` exists.
