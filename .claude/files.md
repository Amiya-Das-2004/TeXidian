# File map

Every file in the app and what it does. Update this after each step.

```
TeXidian/
├── index.html        ← wrapper page: title, tab icon, empty #root box, loads src/main.js
├── README.md         ← for visitors
├── .claude/          ← project memory (this folder)
└── src/              ← all app code (modules)
    └── main.js       ← start file: draws the app into #root
```

## Files

| File | Job | Loads |
| :--- | :--- | :--- |
| `index.html` | The page the browser opens. Holds no app code. | `src/main.js` |
| `src/main.js` | Start file. Finds `#root` and draws the app. Will load the other modules. | — |
