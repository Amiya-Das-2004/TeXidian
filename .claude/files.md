# File map

Every file in the app and what it does. Update this after each step.

```
TeXidian/
├── index.html            ← wrapper page: title, tab icon, empty #root box, loads src/main.js
├── README.md             ← for visitors
├── .gitignore            ← keeps images (test screenshots) out of the repo
├── .claude/              ← project memory (this folder)
├── Interconnected_Notes/  ← [[links]] between notes (from the old app's code, adapted)
│   ├── link_parser.js       ← splitWikiInner(), resolveWikiTarget(name), extractOutgoingLinks(note), buildGraphData(notes)
│   ├── link_autocomplete.js ← typing [[ suggests notes, then ^ suggests blocks: maybeShowWikiAutocomplete(el), handleWikiAutocompleteKeydown(e, el)
│   ├── link_popup.js        ← openWikiNotePopup(id, blockRef): floating reader panel; click handling for a.notes-wikilink
│   └── link_rewrite.js      ← RewriteWikiLinks(), renameWikiLinks(note, old, new): links follow moved / renamed notes
├── Graph_View/           ← knowledge graph (old C_Graph_View, only imports changed)
│   ├── Graph_Data.js, Graph_Physics.js, Graph_View.js ← old
│   └── graph_page.js        ← NEW: createGraphPage(); styles for the old Tailwind class names
├── Bookmark/             ← the old Bookmarks tab, copied from the Notes branch, shown in a side panel
│   ├── 00_State.js          ← bookmarks in memory (window.BookmarkState); ADAPTED: reads BookmarksData, ApplyBookmarksData(), loads once
│   ├── 02_Navbar.js         ← the red bookmark bar (old, unchanged except: its height goes on the panel)
│   ├── 02_Navbar/01_View.js, 02_Sort_Groups.js, 03_Check_Links.js ← old, unchanged
│   ├── 03_Add_Edit_Delete.js ← old add/edit box, unchanged
│   ├── 04_Bookmark_Cards.js ← old cards, unchanged
│   ├── Bookmarks.js         ← REWRITTEN start file: draws bar + cards + box into the panel
│   ├── bookmarks_panel.js   ← NEW: the right side panel; 3–5 cards per row by panel width
│   ├── bookmark_context_menu.js ← NEW: card menu (right-click / press and hold); uses src/Common/popup_menu.js
│   └── bookmarks_storage.js ← NEW: load/save the linked Bookmarks file; HTML data; linkBookmarksFile(name); reads old combined files
├── Tools/
│   └── make_katex_source.py ← run by hand to store a new KaTeX version (makes Notes/Writing_Engine/Math/katex_source.js)
├── Notes/                ← the note editor (built step by step, see plan.md Phase 4)
│   ├── Note_Page/
│   │   ├── note_route.js    ← address #Notes?id=… → open the note page; back/logo → cards
│   │   ├── note_page.js     ← the page: title, folder, tags, note space; own scrollbar; openNotePage(note), closeNotePage()
│   │   ├── header_hide.js   ← header slides away when scrolling down; collapse button + "show" tab
│   │   └── reading_mode.js  ← reading or editing: isReadingMode(), setReadingMode(on), onReadingModeChange(fn); body.note-reading
│   ├── Blocks/
│   │   ├── block_editor.js  ← typing across blocks: mountBlockEditor(holder, note, {editable}), joins, splits, "#" → heading, save (0.3 s); block actions; undoNote()/redoNote()
│   │   ├── Block_Frame/
│   │   │   ├── block_bar.js     ← makeBlockBar(block, ctx, number, {inside, extra}), BLOCK_BAR_CSS: the edited block's tool strip — block number, ↑ ↓ duplicate delete ✓; text: B I U S, highlight, code, $x$, lists, task (floats above); heading: numbering on/off, style, level (row inside); equation / picture: row inside (picture's tools in it)
│   │   │   ├── edit_focus.js    ← startEditFocus(), refreshEditFocus(): marks the edited block .is-active, places its strip (follows scrolling, sticks to the top), keeps the block from scrolling off screen
│   │   │   └── dock_panel.js    ← openDockPanel({title, content, kind, defaultSide, buttons, onClose}): a panel that floats or is attached left / right / bottom (the note makes room; resize by its divider; remembered per kind); used by the equation's Pop out and the [[link]] reader; dockPanelBox()
│   │   ├── block_list.js    ← renderBlockList(blocks, ctx), isTypingBlock(); edit mode: .blk-item boxes + .blk-gap "+ Add block"; later kinds = dashed label
│   │   ├── block_menu.js    ← BLOCK_KINDS, createBlockPicker({title, onPick, onClose}) — the in-place picker row ("+" gaps and "//")
│   │   ├── Equation/equation_block.js ← renderEquationBlock(block, ctx): drawn equation; click → pinned editor (equation on top, TeX below), Pop out
│   │   ├── Callout/callout_members.js ← which blocks may be inside a callout; calloutTidy (before each drawing), calloutUnits (moves)
│   │   ├── Callout/callout_picker.js  ← "Add blocks" window: choose the blocks inside a callout
│   │   ├── Callout/callout_block.js ← renderCalloutBlock(block, ctx), CALLOUT_BLOCK_CSS: callout (type, title, text drawn like a text block); strip: type ▾, title
│   │   ├── Callout/callout_types.js ← old app's 01_Callout_Types.js: GetCalloutTypes(), GetCalloutType(), Set…Style … (styles in Customization.json `calloutStyles`; old vaultMeta.calloutStyles read)
│   │   ├── Callout/callout_numbering.js (headings, figures, equations: equationNumbers / equationRows / two-level styles) ← old app's 02_Callout_Numbering.js: ComputeCalloutNumbers(), GetCalloutNumbering(note), Set/GetActive… (note.calloutNumbering)
│   │   ├── Callout/callout_render.js ← old app's 03_Callout_Render.js: CalloutBoxHTML(), CalloutHeadHTML(), CalloutStyleVars()
│   │   ├── Callout/callout_icons.js ← CALLOUT_ICON_NAMES, calloutIcon(name, size) (old app's symbols)
│   │   ├── Table/table_block.js     ← renderTableBlock(block, ctx), TABLE_CSS, renderTableHtml(code): table drawn from LaTeX / Markdown; editing in the code editor; strip: Border, Templates, Save as template
│   │   ├── Table/table_parser.js    ← old app's Table_Parser.js: parseLatexTabular(), parseMarkdownTable(), splitRowCells() …
│   │   ├── Table/table_templates.js ← own table templates only (Customization.json "tableTemplates"; old notes-file / browser ones still read)
│   │   ├── Table/table_guide.js     ← TABLE_GUIDE examples, tableGuideHtml(preview), TABLE_GUIDE_CSS: how to write tables (shown in the ? box's Tables tab)
│   │   ├── Table/table_templates_box.js ← openTableTemplates({onInsert, preview, onCancel}), openSaveTableTemplate(code) (old logic, new look)
│   │   ├── Code/code_custom_dialog.js ← openCodeCustomDialog(), codeCustomList(): own highlighters (built-in base + words with colours) in Customization.json `codeHighlighters`
│   │   ├── Code/code_block.js       ← renderCodeBlock(block, ctx), CODE_BLOCK_CSS: code card (title, language, Copy; line numbers + colours); editing in the shared code editor; language button in the strip
│   │   ├── Image/image_block.js     ← renderImageBlock(block, ctx), IMAGE_CSS: picture block — empty drop zone (Upload / paste / drop), width (handle, − +), Border, Grid on/off, Replace, caption
│   │   ├── Image/image_grid.js      ← the picture grid (old format): normalizeImageGrid(), drawImageGrid(), drawGridTools(), gridAction() (cols/rows, Fill/Fit, Same sizes, merge/unmerge, upload/clear/size), gridChoose(), gridPutPictures(), gridDragLine(), sizeImageGrid()
│   │   ├── Text/text_block.js       ← renderTextBlock(block, ctx): one .blk-line per line, cursor's line raw / others formatted; keys, lists, tasks, paste; "Type here" hint
│   │   └── Heading/heading_block.js ← renderHeadingBlock(block, ctx): "## " marks shown while editing; edit mode wraps it with an "H1 ▾" level button; headingLevel(), headingRaw()
│   ├── Image_Store/
│   │   ├── image_store.js   ← pictures once each in NotesState.assets, blocks hold "asset:<hash>" (old format): putImage(), imageUrl(), imageData(), imagesForSave(), forEachBlockImage(); moves old inline pictures on load
│   │   └── image_input.js   ← imagesFromFiles(files) (quality box: Original / Smaller), imageFilesIn(clipboardData|dataTransfer), chooseImageFiles()
│   ├── Writing_Engine/
│   │   ├── caret.js         ← readLines(el), getSelectionOffsets(el), setCaret(el, pos), caretOnEdgeRow(el, edge); formatted lines via data-raw / data-r; textareas too
│   │   ├── inline_format.js ← formatInline(text, base), formatLine(line), lineShape(line); FORMAT_CSS
│   │   ├── code_editor.js   ← createCodeEditor({value, label, highlight, onInput, onKeyDown, wrap}): textarea + coloured copy + line numbers, grows; wrap = long lines wrap (numbers follow)
│   │   ├── Highlight/code_highlight.js ← highlightCode(text, language, customList), codeLanguageInfo(), CODE_LANGUAGES (Plain, Python, Bash, LaTeX), CODE_HIGHLIGHT_CSS
│   │   ├── Highlight/latex.js ← highlightLatex(text), LATEX_HIGHLIGHT_CSS (to be changeable in Customization)
│   │   ├── paste_split.js   ← splitPastedText(text): pasted Markdown / LaTeX → text / heading / equation pieces
│   │   ├── numbering.js     ← headingNumbers(note) → id → '1.2. ', headingNumberStyle(note, level), formatNumber(n, style), NUMBER_STYLES_LIST (old app's rules; note.autoNumbering)
│   │   ├── latex_menu.js    ← attachLatexMenu(textarea, {kind}): right-click in equation / table code — Format code (formatLatexCode), wrap the selection, table helpers
│   │   ├── note_history.js  ← createNoteHistory(): undo / redo lists (block_editor records: typing bursts + block changes)
│   │   ├── format_keys.js   ← FORMAT_KEYS table (Ctrl+B/I/U, Ctrl+Shift+H/X), formatForKey(e), toggleFormat(); FORMAT_TOOLS + toggleLineFormat() for the toolbar
│   │   └── Math/            ← the maths engine (KaTeX now; Temml can be added later here)
│   │       ├── math_engine.js  ← renderMath(tex, {display}) / renderMathResult() → {html, error} — the one door; light|dark colours; links; renderMathKeep() + rememberGoodMath(): mistakes never red (last good drawing faded, or row by row, else amber)
│   │       ├── math_preview.js ← the maths preview strip: while the cursor is in $…$ (text/heading), shows the drawn maths just above the block; mistakes → last good drawing faded + amber badge
│   │       ├── katex_loader.js ← getKatex(): runs the stored KaTeX + mhchem, adds its CSS (fonts inside)
│   │       ├── katex_source.js ← GENERATED (Tools/make_katex_source.py): KaTeX 0.19.1 JS, mhchem JS, CSS with woff2 fonts
│   │       ├── math_macros.js  ← getMathMacros(): built-ins + notes file globalMacros.equation + add-ons
│   │       └── math_addons.js  ← default add-ons (\cancelto: macro + CSS + arrow layout JS); later from Customization.json
│   ├── Floating_Toolbar/
│   │   ├── floating_toolbar.js ← bottom dock: Back, Side panel, Reading/Editing, (Macros, Font, Size, Library, PDF, Numbering dimmed), ?; stays above the phone keyboard
│   │   └── shortcuts_help.js   ← the "?" pop-up, two tabs: Shortcuts (typing, formatting, moving keys) · Tables (how to write tables, Copy)
│   └── Side_Panel/
│       └── side_panel.js        ← left drawer (≥ 1400 px: stays open beside the note): note title, Outline (empty for now); resizable 260–600 px; open/close/toggleSidePanel(), setSidePanelNote(note), restoreSidePanel()
└── src/                  ← all app code (modules)
    ├── main.js           ← start file: header + page, loading page, safety copy
    ├── loading_screen.js ← loading page: page icon with a feather pen writing + shimmering text
    ├── Customization/need_customization.js ← withCustomizationFile(what, then): "Customization file needed" box (connect / create), then runs `then`
    ├── Customization/customization_store.js ← Customization.json in memory: startCustomization(), getCustomization(key), setCustomization(key, value) (writes the linked file at once, keeps its other settings), getCustomizationData(), onCustomizationChange(fn)
    ├── Common/           ← small pieces used everywhere (half_colour_picker.js: openHalfColourPicker({anchor, color, onPick}), mirrorColour(hex), colourForTheme(hex, theme), hexToHsl, hslToHex)
    │   ├── icons.js        ← all icons (inline SVG)
    │   ├── dialog.js       ← pop-up box in the middle of the screen
    │   ├── toast.js        ← short message at the bottom
    │   └── popup_menu.js   ← small card menu + right-click / press-and-hold (notes and bookmarks)
    ├── Theme/
    │   └── theme.js        ← colours, fonts, light/dark mode
    ├── Header/           ← the bar at the top
    │   ├── header.js         ← puts the pieces together (fixed at the top)
    │   ├── logo.js           ← the owner's SVG logo (green quill + nib over a book; dark parts follow the theme), "TeXidian", "PERSONAL NOTES"
    │   ├── connect_button.js ← "Connect" button (green only when all 4 files are connected) + menu: 4 file rows with red/green dots
    │   ├── connect_help.js   ← help boxes: Brave folder access, host locally, Google Drive, no folder access
    │   ├── link_file_dialog.js ← choose which file is the Notes / Library / Customization / Bookmarks file
    │   ├── save_button.js    ← Save with unsaved number; glows only when there are unsaved changes; Ctrl+S
    │   └── theme_toggle.js   ← sun/moon switch
    ├── Navbar/           ← the green command bar under the header (same look as the old app)
    │   ├── navbar.js          ← the bar + the look of all its buttons; sets --navbar-height
    │   ├── nav_button.js      ← makes one button; "soon" = dimmed, click says "coming in a later step"
    │   ├── view_toggle.js     ← grid / list layout (remembered)          [works]
    │   ├── group_filter.js    ← "ALL ▾" button; remembers the chosen folder [works]
    │   ├── folder_menu.js     ← its window: folder tiles, search, columns, drag to reorder [works]
    │   ├── search_bar.js      ← search box, 180 ms wait, Esc clears       [works]
    │   ├── graph_button.js    ← cards ⇄ knowledge graph                  [works]
    │   ├── delete_button.js   ← delete ticked note cards (red + count)   [works]
    │   ├── library_button.js  ← BibTeX library                           [dimmed]
    │   ├── bookmarks_button.js ← opens/closes the bookmarks side panel   [works]
    │   └── add_button.js      ← "+" new-note box                         [works]
    ├── Notes_Card/       ← note cards + new-note box (old code, wired in through a bridge)
    │   ├── notes_cards.js       ← NEW: the page area — cards or graph; redraws on changes; createNotesArea(), openNewNoteBox(), setGraphMode()
    │   ├── notes_bridge.js      ← NEW: old names → our navbar (view, folder, search), FilterNotesByQuery, plain-text formatRichTextWithMath stand-in
    │   ├── notes_card_drag.js   ← NEW: drag cards (mouse) to a new place in their folder; enableNoteCardDrag(container)
    │   ├── note_card_menu.js    ← NEW: card menu (⋯ / right-click / hold): Export HTML/PDF (dimmed), Copy note, Duplicate
    │   ├── note_copies.js       ← NEW: copy a whole note to the clipboard, paste it, duplicate it
    │   ├── note_paste_button.js ← NEW: "Paste" in the "+" box (falls back to a paste box)
    │   ├── 02_Notes_Card.js     ← old cards (only imports changed)
    │   ├── 06_Add_Edit_Button.js ← old new-note / edit-note box (imports changed; OnModalUpdate → OnNoteModalUpdate)
    │   ├── 05_Delete_Button.js  ← old selection + delete (import changed; uses the navbar button id notes-delete-btn)
    │   ├── 02_Utils.js          ← old helpers (import added)
    │   └── 04_Icons.js          ← old icon set Icon(name, {size}) (ICON_PATHS → NOTE_ICON_PATHS)
    ├── Old_File/         ← "Connect old files": join old combined / single .json files into the 4 files
    │   ├── merge_rules.js     ← mergeOldItems(): skip exact copies, same name + group → "name-v2"; mergeBaseName()
    │   └── old_file_import.js ← connectOldFile(): pick files (several), find their parts, join into notes/bookmarks/library/customization, summary
    ├── Standalone/       ← the one-file TeXidian.html (app + data inside)
    │   ├── embedded_data.js   ← the 4 data sections inside the HTML; loads notes on start
    │   ├── build_standalone.js ← builds TeXidian.html: follows imports from main.js, joins all files
    │   ├── html_save.js       ← Save when nothing is connected (Chrome/Edge: same file each time)
    │   └── export_embedded.js ← "Export … from this HTML" into the connected folder
    └── Notes_Data/       ← notes in memory, safety copy, the TeXidian folder
        ├── notes_format.js   ← what a notes file looks like; fixes old/broken files
        ├── notes_state.js    ← the open notes (window.NotesState), add/change/delete, unsaved count
        ├── browser_backup.js ← safety copy of unsaved work in the browser tab
        └── folder_storage.js ← the TeXidian folder: connect, linked files, read/write JSON, save; never writes an old combined file
```

## Files

| File | Job | Loads |
| :--- | :--- | :--- |
| `index.html` | The page the browser opens. Holds no app code. | `src/main.js` |
| `src/main.js` | Start file: look, loading page, notes inside the HTML, safety copy, header, page body. | `Theme/theme.js`, `loading_screen.js`, `Notes_Data/notes_state.js`, `Notes_Data/browser_backup.js`, `Standalone/embedded_data.js`, `Header/header.js`, `Navbar/navbar.js` |
| `src/loading_screen.js` | `showLoadingScreen()` / `hideLoadingScreen()` (at least 1.5 s). | — |
| `src/Common/icons.js` | `icon(name, size)` → SVG string. Names: save, sun, moon, folder, cloud, server, shield, copy, file, code, clipboard, sidebar, arrowLeft, eye, sigma, type, textSize, hash, help, external, layers, edit, grid, list, filter, chevronDown, search, graph, trash, book, bookmark, plus, upload, check, close, image, heading, listNumbered. | — |
| `src/Common/dialog.js` | `openDialog({ title, body, buttons, onOpen, onDismiss })`; `copyRow(text)` = code line with Copy button. Layer 200. | `icons.js` |
| `src/Common/toast.js` | `showToast(message, kind, ms)`; one at a time. Layer 400. | — |
| `src/Theme/theme.js` | Page styles, same colours as the old app. `applyTheme()`, `getTheme()`, `setTheme(t)`, `toggleTheme()`. | — |
| `src/Header/header.js` | `createHeader()`: fixed bar, logo left; Connect · Save · theme right. Sets `--header-height`. Layer 70. | logo, connect_button, save_button, theme_toggle |
| `src/Header/logo.js` | `createLogo()`; click = home. | — |
| `src/Header/connect_button.js` | `createConnectButton()`, `openConnectMenu(chip)`. Menu: "Export … from this HTML" + linked files (when connected), then 1st choice (Brave help / host locally / Google Drive, by situation) and "Select a folder". Layer 150. | icons, toast, folder_storage, connect_help, link_file_dialog, Standalone/export_embedded |
| `src/Header/connect_help.js` | `showBraveHelp`, `showHostLocallyHelp` (Windows/macOS/Linux commands, port 8080), `showDriveComingSoon`, `showNoFolderHelp`; `detectOs`, `isBrave`. | dialog |
| `src/Header/link_file_dialog.js` | `openLinkFileDialog(role)`: list the folder's .json files or make a new one. | dialog, toast, folder_storage |
| `src/Header/save_button.js` | `createSaveButton()`: THE one Save for everything. Number = notes + bookmarks changes; glow only when > 0; Ctrl/Cmd+S. Connected → linked notes file + linked bookmarks file (if changed); not connected → TeXidian.html. Sets `window.MarkUnsavedChanges`, `GetUnsavedChangesCount`, `HasUnsavedChanges` (used by the bookmark code). | icons, toast, notes_state, folder_storage, Standalone/html_save, Bookmark/00_State, Bookmark/bookmarks_storage |
| `src/Header/theme_toggle.js` | `createThemeToggle()`: sun/moon, click flips light/dark. | Theme/theme.js, icons |
| `src/Notes_Data/notes_format.js` | `normalizeNotesFile(json)`, `normalizeNote`, `newNote`, `newNotesFile`, `parseNotesText(text)`, `DEFAULT_GLOBAL_MACROS`. | — |
| `src/Notes_Data/notes_state.js` | `NotesState` (= `window.NotesState`); `loadNotes`, `getNote`, `addNote`, `updateNote`, `deleteNote`; `SaveNotesState()`; `GetNotesUnsavedChangesCount()`; `markNotesSaved()`; `onNotesChange(fn)`. | notes_format |
| `src/Notes_Data/browser_backup.js` | `startBrowserBackup()`, `getBackupToRestore()`, `readBackup()`, `clearBackup()`. | notes_state |
| `src/Notes_Data/folder_storage.js` | Folder: `pickFolder`, `reconnectFolder`, `connectFolder`, `getConnection`, `onConnectionChange`, `getRememberedFolderName`. Files: `listJsonFiles`, `listNotesFiles`, `readJsonFile`, `writeJsonFile`, `openNotesFile`, `saveNotesFile`, `linkFile(role, name)`, `saveToConnectedFolder`. Other browsers: `openJsonByUpload`, `downloadJson`. | notes_state, notes_format |
| `src/Standalone/embedded_data.js` | `EMBEDDED_IDS` (NotesData, LibraryData, BookmarksData, CustomizationData); `readEmbedded(kind)`, `hasEmbedded(kind)`, `loadEmbeddedNotes()`, `embeddedFingerprint(kind)`, `jsonForScript(data)`. | notes_state |
| `src/Standalone/build_standalone.js` | `buildStandaloneHtml(data)` → full HTML text; `isStandalonePage()`. Stops if two files share a top-level name. Inside a saved HTML it reuses its own script `#texidian-app`. | embedded_data |
| `src/Standalone/html_save.js` | `saveHtmlFile()`: builds and writes TeXidian.html (remembered file per page address, or download). | notes_state, embedded_data, build_standalone |
| `src/Standalone/export_embedded.js` | `kindsToExport()`, `exportEmbedded(kind)`: writes data from the HTML into the folder (new `…-from-HTML.json` if the file exists) and links it. | embedded_data, folder_storage |
| `src/Navbar/navbar.js` | `createNavbar()`: fixed under the header (layer 60), green gradient bar (mint in light mode), shared `.nav-btn` look (`is-primary`, `is-active`, `is-soon`). Phones: search on its own row. | all Navbar files |
| `src/Navbar/nav_button.js` | `createNavButton({ iconName, title, soon, primary, onClick })`. | icons, toast |
| `src/Navbar/view_toggle.js` | `createViewToggle()`, `getCardView()` ('grid'/'list'), `onCardViewChange(fn)`. Key `texidian_card_view`. | icons |
| `src/Navbar/group_filter.js` | `createGroupFilter()`, `getActiveGroup()` ('ALL' or a folder), `onGroupChange(fn)`. Opens folder_menu.js. | icons, notes_state, folder_menu |
| `src/Theme/theme.js` (add) | `onThemeChange(fn)`: runs after light/dark switches. | — |
| `src/Common/popup_menu.js` | `openPopupMenu({ title, items, x, y, onPick })` (items can be dimmed with a hint), `closePopupMenu()`, `attachCardMenu(container, { selector, onOpen })`. Layer 150. | icons |
| `src/Notes_Card/note_card_menu.js` | `openNoteMenu(note, x, y)`, `OpenNoteActionsMenu(anchor, note)` (the "⋯"), `attachNoteCardMenu(container)`. | popup_menu, toast, notes_state, note_copies |
| `src/Notes_Card/note_copies.js` | `noteToCopyText(note)` (JSON: `{ kind: 'texidian-note', version, note, assets }`), `copyNoteToClipboard(note)`, `pasteNoteFromText(text)`, `duplicateNote(id)`. New note/block ids; ids inside the note follow. | notes_state, notes_format |
| `src/Notes_Card/note_paste_button.js` | `addNotePasteButton()`: Paste in the "+" box header (hidden in edit mode). | icons, toast, dialog, note_copies, 06_Add_Edit_Button |
| `src/Navbar/folder_menu.js` | `openFolderMenu({ button, getActive, onPick })`, `closeFolderMenu()`, `isFolderMenuOpen()`. Tiles, search, columns, drag → `NotesState.folders`. Layer 150. | notes_state |
| `src/Notes_Card/notes_card_drag.js` | `enableNoteCardDrag(container)`: drag cards (mouse) inside their folder → `NotesState.notes` order. | notes_state |
| `src/Navbar/search_bar.js` | `createSearchBar()`, `getSearchQuery()`, `onSearchChange(fn)`. | icons |
| `src/Navbar/graph_button.js`, `delete_button.js`, `library_button.js`, `add_button.js` | One dimmed button each, for now. | nav_button |
| `src/Navbar/bookmarks_button.js` | `createBookmarksButton()`: toggles the bookmarks panel; pressed look while open. | nav_button, Bookmark/bookmarks_panel |
| `Bookmark/00_State.js` | Old file. `BookmarkState` (+ `window.`), `LoadBookmarkState()` (once, from `#BookmarksData`), `SaveBookmarkState()`, `GetBookmarksUnsavedChangesCount()`, `CaptureBookmarkBaseline()`, NEW `ApplyBookmarksData(json)`. | — |
| `Bookmark/Bookmarks.js` | `initBookmarksApp(container)` (also `window.`): bar + cards + add/edit box inside the panel; attaches the card menu once. | 00_State, 02_Navbar, 03_Add_Edit_Delete, 04_Bookmark_Cards, bookmark_context_menu, src/Common/toast |
| `Bookmark/bookmarks_panel.js` | `openBookmarksPanel()`, `closeBookmarksPanel()`, `toggleBookmarksPanel()`, `isBookmarksPanelOpen()`, `onBookmarksPanelChange(fn)`. Panel: right side, under header + navbar, width min(780 px, screen − 40 px), layers 90/95; title "Bookmarks"; container queries: 3 cols (<560 px), 4, 5 (≥700 px). Esc / click outside closes. | Bookmarks.js |
| `Bookmark/bookmark_context_menu.js` | `attachBookmarkContextMenu(container, { getBookmark, onEdit, onDelete })`: menu on right-click, or press and hold 0.5 s on touch; Open in new tab · Copy link · Edit · Delete. Shift + right-click = browser's own menu. Layer 150. | src/Common/icons, toast |
| `Bookmark/bookmarks_storage.js` | `getBookmarksData()`, `markBookmarksSaved()`, `saveBookmarksToConnectedFolder()`; loads the linked bookmarks file on connect/link; warns before closing with unsaved bookmarks. | 00_State, src/Notes_Data/folder_storage |
| `src/Notes_Card/*` | (see tree) Old code from `Notes:03_Notes/A_Notes_Card_View/` (+ `02_Utils.js`, `E_Note_Ops/05_Note_Menu.js`), pasted unchanged. Its imports point to old paths, so nothing imports it yet. See CLAUDE.md "Next step". | (old paths) |

## Gdrive/ (Google Drive; outside src)
| File | Job |
| :--- | :--- |
| `Gdrive/README.md` | One-time Google Cloud setup for the site's owner; who sees what |
| `Gdrive/drive_config.js` | DRIVE_SITE_KEYS (site's keys, its address only) · driveKeys / setDriveOwnKeys ("Use my own Client ID", localStorage) |
| `Gdrive/drive_auth.js` | Google sign-in (GIS), access token in sessionStorage (~1 h) — old 02_Drive_Auth.js |
| `Gdrive/drive_files.js` | Drive REST: list / read / write / create files; Find / Create / Get folder — old 03_Drive_Files.js |
| `Gdrive/drive_folder.js` | makeDriveFolder: a Drive folder as a FileSystemDirectoryHandle; remembered folder |
| `Gdrive/drive_picker.js` | Google's picker window — old 06_Drive_Picker.js |
| `Gdrive/drive_connect.js` | connectGoogleDrive, chooseDriveFolder, driveMenuState (Connect menu) |
| `Gdrive/drive_full_search.js` | turnOnFullSearch (drive.readonly on a click, detects refusal), driveListOptions |
| `Gdrive/drive_setup_help.js` | openDriveSetup: the setup helper + own keys boxes |

## Document / access folders
| File | Job |
| :--- | :--- |
| `src/Notes_Data/extra_folders.js` | the document and access folders: a computer folder and / or a Drive folder each; saved in Library.json / Customization.json and the browser |
| `src/Header/extra_folder_dialog.js` | "Connect document / access folder" box: computer · Google Drive · Add existing files · Full folder search |

## TeXidian_API/ (outside src)
| File | Job |
| :--- | :--- |
| `TeXidian_API/texidian_api.js` | window.TeXidianAPI v6 for scripts / Claude in Chrome (+ the old stable globals) |
| `TeXidian_API/README.md` | Every call, options, folders, images |
| `TeXidian_API/texidian-notes-skill.md` | The texidian-notes Claude skill, updated for API v6 (to paste into the plugin) |

| `Notes/Side_Panel/note_logo.js` | the note's logo (note.logo: title letter / image / SVG; square / circle) + its edit box |
| `Notes/Blocks/Columns/columns_block.js` | the Columns block: editing card (width bar, Choose blocks, Widths, Equal); reading: side by side when there is room |
| `Notes/Blocks/Columns/columns_members.js` | which blocks are columns; columnsTidy (before each drawing); blockUnits (↑ ↓ moves groups) |
| `Notes/Blocks/TikZ/tikz_block.js` | the TikZ block: saved picture, code editor, Draw, size, caption, strip (Fig No., Tag, templates) |
| `Notes/Blocks/TikZ/tikz_engine.js` | loads mp-tikz-wasm from TikZ_Engine/dist only when needed; tikzDocument (wraps code), tikzKey, tikzDraw (one at a time) |
| `Notes/Blocks/TikZ/tikz_templates.js` | your TikZ templates (Customization.json "tikzTemplates") |
| `Notes/Blocks/TikZ/tikz_guide.js` | the "?" box's TikZ tab: 13 examples drawn by the engine, with Copy |
| `TikZ_Engine/README.md` | how to install / update the engine, licences (the engine files arrive in TikZ_Engine/dist via the action) |
| `.github/workflows/install-tikz-engine.yml` | GitHub action: copies mp-tikz-wasm's release into TikZ_Engine/ on main |
| `.nojekyll` | GitHub Pages serves every file as it is (the engine's files) |
| `Notes/Blocks/TikZ/Guide_Pictures/*.svg` | the Help box's TikZ example pictures, named by tikzKey(code) |
| `Tools/make_tikz_guide_pictures.js` | redraws those pictures with the engine (needs the local server + Playwright) |
| `Notes/Blocks/Three_D/three_block.js` | the 3D view block: saved picture, live run, size handles, code editor, strip |
| `Notes/Blocks/Three_D/three_frame.js` | runs the code in a sandboxed iframe with our three.js (import map); quick scene or web page; snapshot / reset |
| `Notes/Blocks/Three_D/three_templates.js` | your 3D templates (Customization.json "threeTemplates") |
| `Notes/Blocks/Three_D/three_guide.js` | the "?" box's 3D tab (examples + ready pictures) |
| `Notes/Blocks/Three_D/lib/` | our copy of three.js r188 (+ a few addons), MIT |
| `Notes/Blocks/Three_D/Guide_Pictures/*.webp` | the 3D tab's example pictures |
| `Tools/make_three_guide_pictures.js` | remakes those pictures |
| `Notes/Blocks/SVG/svg_block.js` | the SVG block: editable SVG code, live picture, Format, size, caption, strip |
| `Notes/Blocks/SVG/svg_templates.js` | your SVG templates (Customization.json "svgTemplates") |
| `Notes/Writing_Engine/code_format.js` | Format code for JavaScript / HTML (the 3D block): indents by brackets and tags |
| `Notes/Blocks/SVG/svg_guide.js` | the "?" box's SVG tab: 10 examples, pictures drawn from their code, Copy |
| `Library/library_store.js` | the library in memory: Library.json read / write, old notes' papers, citation style, citeLabel |
| `Library/bibtex_parser.js` | reads BibTeX (the old app's parser; each entry keeps its own text) |
| `Library/library_window.js` | the Library window: search, style, add BibTeX with preview, edit, delete, copy cite |
| `Library/need_library.js` | "Library file needed": the Library opens only with Library.json linked (not in the one-file HTML) |
| `Library/cite_render.js` | citations in a note: keys, per-note numbers and style, the shown text ([1] / (Einstein, 1935)) |
| `Library/cite_autocomplete.js` | typing \cite{ suggests papers from the library |
| `Library/cite_card.js` | a click on a citation shows a card about the paper(s) |
| `Library/reference_format.js` | a note's reference list as data: IEEE-like (numbered) / APA-like (author styles) text |
| `Library/references_section.js` | draws the References list after a note's last block; per-note settings; Go to reference |
| `Library/pdfjs/` | our copy of PDF.js 6.5.438 (Apache-2.0) |
| `Library/paper_name.js` | the PDF naming scheme and tolerant file-name matching (old app) |
| `Library/pdf_files.js` | the document folder's PDFs: list, find for a paper, read, path of a chosen file |
| `Library/pdf_open.js` | open a paper's PDF (folder → DOI → link), Link / Unlink PDF, Find PDFs |
| `Library/pdf_reader.js` | TeXidian's PDF reader in the dock panel (lazy pages, text layer, zoom, page jump) |
| `Library/pdf_drive.js` | paper PDFs in the Drive document folder: list, pick, read (kept copy first), refresh |
| `Library/pdf_cache.js` | Drive PDFs kept in this browser (IndexedDB, 800 MB limit, Clear stored PDFs) |
| `Library/pdf_choose.js` | "Link PDF…": choose a paper's PDF from the document folder only (computer + Drive, sub-folders) |
| `Library/pdf_marks.js` | PDF highlights and links to a spot: the data (Library.json pdfAnnotations), link text, link style |
| `Library/pdf_links.js` | a [link](pdf:key#id) in a note opens the paper at that spot |
| `Notes/Blocks/Block_Ops/block_select.js` | select several blocks: marks, the bar (Copy / Cut / Duplicate / Move / Delete), keys, paste |
| `Notes/Blocks/Block_Ops/block_clipboard.js` | TeXidian's block clipboard (blocks + pictures, across notes and tabs) and their text |
| `Notes/Blocks/Block_Ops/block_clone.js` | copies of blocks for a note: fresh ids, members, tag / label renames |
| `src/Export/html_export.js` | Export as HTML: one note or a group → a read-only one-file HTML |
| `src/Export/read_only.js` | an exported HTML opens read-only (reading mode locked, editing controls hidden) |
| `src/Export/PDF/pdf_dialog.js` | the Export as PDF dialog (fonts, size, margins, page breaks, title) — copied from the old app |
| `src/Export/PDF/pdf_print.js` | one note → hidden print copy + LaTeX-look print CSS → the browser's Save as PDF |
| `src/Export/PDF/pdf_fonts.js` | the five PDF fonts + mono; loads pdf_font_data.js only when needed |
| `src/Export/PDF/pdf_font_data.js` | the embedded fonts (WOFF2, base64, 830 KB; licences in Font_Licenses.md) |
| `Notes/Blocks/Block_Frame/block_breakable.js` | the "Breakable" switch (may this block continue on the next PDF page?) |
| `Notes/Macros/macros_window.js` | the ∑ Macros window: maths \\newcommand + TikZ lines for all notes (Notes.json globalMacros) |
| `Notes/Note_Page/heading_fold.js` | fold a heading in the note (▾ hides what is under it), remembered per note in the browser |
| `src/Notes_Card/note_json_paste.js` | the + box's Paste: reads JSON from other AIs forgivingly (fences, small mistakes, many note / block shapes) |
| `Notes/Blocks/Mermaid/mermaid_block.js` | the Mermaid block: picture + code (like TikZ: the last good picture is kept) |
| `Notes/Blocks/Mermaid/mermaid_engine.js` | loads Mermaid (lib/) when needed, draws one diagram at a time, colours Mermaid code |
| `Notes/Blocks/Mermaid/mermaid_guide.js` | the ? box's Mermaid tab: 10 examples (pictures in Guide_Pictures/) |
| `Notes/Blocks/Mermaid/lib/` | Mermaid 13.0.0 (mermaid.min.js, LICENSE, THIRD_PARTY_NOTICES) |
| `Tools/make_mermaid_guide_pictures.js` | draws the Mermaid examples' pictures once (run after changing an example) |
| `TeXidian_API/NOTE_JSON_FORMAT.md` | the note JSON any AI can write (block types, citations, a prompt) |
| `TeXidian_API/example-note.json` | a full example note with every block type (tested with the + box's Paste) |
| `src/Header/notes_folder_dialog.js` | "Where is your notes folder?": main folder / this computer / Google Drive (notes have their own folder) |
| `src/Header/drive_write_access.js` | a Drive notes file TeXidian may read but not save: Allow editing (pick it once) / Save as a new file |
| `Notes/Writing_Engine/suggest.js` | suggestions while typing anywhere in a note: [[notes, \\cite{papers, \\fig/\\eq/\\table{tags, ](links |
| `Notes/Writing_Engine/unicode_math.js` | simple LaTeX maths → symbols (ω, x², v₁, ≤ …) for Mermaid labels, SVG text and 3D code |
| `Desmos/desmos_block.js` | the Desmos block: live calculator (own key) or a pasted desmos.com link; saved state + picture |
| `Desmos/desmos_api.js` | loads Desmos's calculator kit with the person's own key, once |
| `Desmos/desmos_key.js` | the Desmos key box; key kept in Customization.json, stripped from shared HTML files |
| `Desmos/desmos_guide.js` | the ? box's Desmos tab: get your free key, where it is kept, don't share it |
| `Notes/Blocks/Media/media_block.js` | the Video / GIF block: choose / drop, player, frame for PDF, strip |
| `Notes/Blocks/Media/media_files.js` | where media lives: inside the notes file (≤ 10 MB) or the access folder; puts it inside HTML files |
| `FFmpeg/ffmpeg_convert.js` | Convert to mp4 inside the browser (FFmpeg in a background worker) |
| `FFmpeg/lib/` | the ffmpeg.wasm program (GPL; licence + notice in FFmpeg/) |
| `ACKNOWLEDGEMENTS.md` | every open-source project TeXidian uses, with GitHub links and licences |
| `Notes/Blocks/Callout/callout_fold.js` | "Fold here" line in a collapsible callout: blocks above stay visible when folded |
| `Slides/slides_data.js` | a slide deck's data: new deck, slides, block boxes, copy / paste slides |
| `Slides/slide_render.js` | draws one slide at true size (editor, strip pictures, Present); slide CSS |
| `Slides/deck_editor.js` | the deck editor: strip, Slide / Code switch, + File, Present |
| `Slides/deck_present.js` | Present: full-screen slides, keys and clicks |
| `Slides/slide_code.js` | the TeXidian slide language: one slide's code → blocks (columns, callouts, \pause), errors |
| `Slides/slides_guide.js` | the ? box's Slides tab: the slide language and an example |

| `Slides/slide_templates.js` | Slide templates: save a deck's look (title page's look lines + logos + shape) to Customization.json, use one in another deck, remove |
