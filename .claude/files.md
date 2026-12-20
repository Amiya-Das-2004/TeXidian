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
    └── Theme/            ← everything about light/dark and colours
        ├── theme.js        ← colours, fonts, light/dark mode
        └── theme_toggle.js ← sun/moon switch button
```

## Files

| File | Job | Loads |
| :--- | :--- | :--- |
| `index.html` | The page the browser opens. Holds no app code. | `src/main.js` |
| `src/main.js` | Start file. Sets the look, shows the loading page, draws the app (title + switch button), hides the loading page. | `src/Theme/theme.js`, `src/loading_screen.js`, `src/Theme/theme_toggle.js` |
| `src/Theme/theme_toggle.js` | `createThemeToggle()` makes the sun/moon button; click flips light/dark. | `src/Theme/theme.js` |
| `src/loading_screen.js` | `showLoadingScreen()` puts the animated page on top; `hideLoadingScreen()` fades it out (after at least 1.5 s). | — |
| `src/Theme/theme.js` | Page styles, same colours as the old app. `applyTheme()` starts the saved mode (else dark); `getTheme()`, `setTheme(t)`, `toggleTheme()`. | — |
