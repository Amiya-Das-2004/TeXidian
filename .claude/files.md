# File map

Every file in the app and what it does. Update this after each step.

```
TeXidian/
├── index.html            ← wrapper page: title, tab icon, empty #root box, loads src/main.js
├── README.md             ← for visitors
├── .gitignore            ← keeps images (test screenshots) out of the repo
├── .claude/              ← project memory (this folder)
└── src/                  ← all app code (modules)
    ├── main.js           ← start file: header + page, loading page, safety copy
    ├── loading_screen.js ← loading page: page icon with a feather pen writing + shimmering text
    ├── Common/           ← small pieces used everywhere
    │   ├── icons.js        ← all icons (inline SVG)
    │   ├── dialog.js       ← pop-up box in the middle of the screen
    │   └── toast.js        ← short message at the bottom
    ├── Theme/
    │   └── theme.js        ← colours, fonts, light/dark mode
    ├── Header/           ← the bar at the top
    │   ├── header.js         ← puts the pieces together (fixed at the top)
    │   ├── logo.js           ← the owner's SVG logo (quill + nib over a book; dark parts follow the theme), "TeXidian", "PERSONAL NOTES"
    │   ├── connect_button.js ← red/green dot "Connect" + its menu
    │   ├── connect_help.js   ← help boxes: Brave folder access, host locally, Google Drive, no folder access
    │   ├── link_file_dialog.js ← choose which file is the Notes / Library / Customization / Bookmarks file
    │   ├── save_button.js    ← Save with unsaved number; glows only when there are unsaved changes; Ctrl+S
    │   └── theme_toggle.js   ← sun/moon switch
    ├── Navbar/           ← the green command bar under the header (same look as the old app)
    │   ├── navbar.js          ← the bar + the look of all its buttons; sets --navbar-height
    │   ├── nav_button.js      ← makes one button; "soon" = dimmed, click says "coming in a later step"
    │   ├── view_toggle.js     ← grid / list layout (remembered)          [works]
    │   ├── group_filter.js    ← "ALL ▾" folder list with note counts      [works]
    │   ├── search_bar.js      ← search box, 180 ms wait, Esc clears       [works]
    │   ├── graph_button.js    ← knowledge graph                          [dimmed]
    │   ├── delete_button.js   ← delete selected notes                    [dimmed]
    │   ├── library_button.js  ← BibTeX library                           [dimmed]
    │   ├── bookmarks_button.js ← bookmarks side panel (right)            [dimmed]
    │   └── add_button.js      ← "+" new note                             [dimmed]
    ├── Standalone/       ← the one-file TeXidian.html (app + data inside)
    │   ├── embedded_data.js   ← the 4 data sections inside the HTML; loads notes on start
    │   ├── build_standalone.js ← builds TeXidian.html: follows imports from main.js, joins all files
    │   ├── html_save.js       ← Save when nothing is connected (Chrome/Edge: same file each time)
    │   └── export_embedded.js ← "Export … from this HTML" into the connected folder
    └── Notes_Data/       ← notes in memory, safety copy, the TeXidian folder
        ├── notes_format.js   ← what a notes file looks like; fixes old/broken files
        ├── notes_state.js    ← the open notes (window.NotesState), add/change/delete, unsaved count
        ├── browser_backup.js ← safety copy of unsaved work in the browser tab
        └── folder_storage.js ← the TeXidian folder: connect, linked files, read/write JSON, save
```

## Files

| File | Job | Loads |
| :--- | :--- | :--- |
| `index.html` | The page the browser opens. Holds no app code. | `src/main.js` |
| `src/main.js` | Start file: look, loading page, notes inside the HTML, safety copy, header, page body. | `Theme/theme.js`, `loading_screen.js`, `Notes_Data/notes_state.js`, `Notes_Data/browser_backup.js`, `Standalone/embedded_data.js`, `Header/header.js`, `Navbar/navbar.js` |
| `src/loading_screen.js` | `showLoadingScreen()` / `hideLoadingScreen()` (at least 1.5 s). | — |
| `src/Common/icons.js` | `icon(name, size)` → SVG string. Names: save, sun, moon, folder, cloud, server, shield, copy, file, grid, list, filter, chevronDown, search, graph, trash, book, bookmark, plus, upload, check, close. | — |
| `src/Common/dialog.js` | `openDialog({ title, body, buttons, onOpen })`; `copyRow(text)` = code line with Copy button. Layer 200. | `icons.js` |
| `src/Common/toast.js` | `showToast(message, kind, ms)`; one at a time. Layer 400. | — |
| `src/Theme/theme.js` | Page styles, same colours as the old app. `applyTheme()`, `getTheme()`, `setTheme(t)`, `toggleTheme()`. | — |
| `src/Header/header.js` | `createHeader()`: fixed bar, logo left; Connect · Save · theme right. Sets `--header-height`. Layer 70. | logo, connect_button, save_button, theme_toggle |
| `src/Header/logo.js` | `createLogo()`; click = home. | — |
| `src/Header/connect_button.js` | `createConnectButton()`, `openConnectMenu(chip)`. Menu: "Export … from this HTML" + linked files (when connected), then 1st choice (Brave help / host locally / Google Drive, by situation) and "Select a folder". Layer 150. | icons, toast, folder_storage, connect_help, link_file_dialog, Standalone/export_embedded |
| `src/Header/connect_help.js` | `showBraveHelp`, `showHostLocallyHelp` (Windows/macOS/Linux commands, port 8080), `showDriveComingSoon`, `showNoFolderHelp`; `detectOs`, `isBrave`. | dialog |
| `src/Header/link_file_dialog.js` | `openLinkFileDialog(role)`: list the folder's .json files or make a new one. | dialog, toast, folder_storage |
| `src/Header/save_button.js` | `createSaveButton()`; number of unsaved changes; glow only when > 0; Ctrl/Cmd+S. Connected → saves the linked notes file; not connected → saves TeXidian.html. | icons, toast, notes_state, folder_storage, Standalone/html_save |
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
| `src/Navbar/group_filter.js` | `createGroupFilter()`, `getActiveGroup()` ('ALL' or a folder), `onGroupChange(fn)`. Menu layer 150. | icons, notes_state |
| `src/Navbar/search_bar.js` | `createSearchBar()`, `getSearchQuery()`, `onSearchChange(fn)`. | icons |
| `src/Navbar/graph_button.js`, `delete_button.js`, `library_button.js`, `bookmarks_button.js`, `add_button.js` | One dimmed button each, for now. | nav_button |
