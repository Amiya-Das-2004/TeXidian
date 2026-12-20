# File map

Every file in the app and what it does. Update this after each step.

```
TeXidian/
├── index.html        ← wrapper page: title, tab icon, empty #root box, loads src/main.js
├── README.md         ← for visitors
├── .claude/          ← project memory (this folder)
└── src/              ← all app code (modules)
    ├── main.js       ← start file: draws the app into #root
    ├── loading_screen.js ← loading page: small page icon with a feather pen writing + shimmering text
    ├── Theme/            ← everything about light/dark and colours
    │   ├── theme.js        ← colours, fonts, light/dark mode
    │   └── theme_toggle.js ← sun/moon switch button
    └── Notes_Data/       ← notes in memory, safety copy, the TeXidian folder
        ├── notes_format.js   ← what a notes file looks like; fixes old/broken files
        ├── notes_state.js    ← the open notes (window.NotesState), add/change/delete, unsaved count
        ├── browser_backup.js ← safety copy of unsaved work in the browser tab
        └── folder_storage.js ← pick the TeXidian folder; read/write its JSON files
```

## Files

| File | Job | Loads |
| :--- | :--- | :--- |
| `index.html` | The page the browser opens. Holds no app code. | `src/main.js` |
| `src/main.js` | Start file. Sets the look, shows the loading page, starts the safety copy, draws the app (title + switch button), hides the loading page. | `src/Theme/theme.js`, `src/loading_screen.js`, `src/Theme/theme_toggle.js`, `src/Notes_Data/notes_state.js`, `src/Notes_Data/browser_backup.js` |
| `src/Theme/theme_toggle.js` | `createThemeToggle()` makes the sun/moon button; click flips light/dark. | `src/Theme/theme.js` |
| `src/loading_screen.js` | `showLoadingScreen()` puts the animated page on top; `hideLoadingScreen()` fades it out (after at least 1.5 s). | — |
| `src/Theme/theme.js` | Page styles, same colours as the old app. `applyTheme()` starts the saved mode (else dark); `getTheme()`, `setTheme(t)`, `toggleTheme()`. | — |
| `src/Notes_Data/notes_format.js` | `normalizeNotesFile(json)` makes any notes file complete (fills missing fields, keeps unknown ones); `normalizeNote`, `newNote`, `newNotesFile`, `parseNotesText(text)`; `DEFAULT_GLOBAL_MACROS`. | — |
| `src/Notes_Data/notes_state.js` | `NotesState` (also `window.NotesState`); `loadNotes`, `getNote`, `addNote`, `updateNote`, `deleteNote`; `SaveNotesState()` after any change; `GetNotesUnsavedChangesCount()`; `markNotesSaved()`; `onNotesChange(fn)`. Warns before closing with unsaved changes. | `notes_format.js` |
| `src/Notes_Data/browser_backup.js` | `startBrowserBackup()` keeps a copy of unsaved work in sessionStorage (no images); `getBackupToRestore()`, `readBackup()`, `clearBackup()`. | `notes_state.js` |
| `src/Notes_Data/folder_storage.js` | `pickFolder()`, `reconnectFolder()`, `listNotesFiles(dir)`, `readJsonFile` / `writeJsonFile`, `openNotesFile` / `saveNotesFile`; for other browsers `openJsonByUpload()`, `downloadJson()`. | `notes_state.js`, `notes_format.js` |
