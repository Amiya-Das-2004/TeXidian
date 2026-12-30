# TeXidian automation API (`window.TeXidianAPI`, version 9)

Version 9 (2026-12-30): Desmos and Video / GIF (`media`) blocks, `addMediaFromAccess`, and the callout fold line (`setCalloutFold`).

For scripts and assistants that drive TeXidian in a browser tab — for example **Claude in Chrome**
with the `texidian-notes` skill. Rebuilt for the new app; the names follow the old app's API (version 5,
`Notes` branch, `03_Notes/G_Automation/`) where the feature exists. Source: `TeXidian_API/texidian_api.js`.

Every call uses the app's own code (block shapes, the picture store, the unsaved counter) and redraws the
open note. **Changes are unsaved until the user presses Save (Ctrl+S)**, like any edit.

## Stable globals (do not rename)

| Global | Use |
| :--- | :--- |
| `window.NotesState` | The open notes: `{ notes: [{ id, title, folder, tags, blocks: [...] }], ... }` |
| `window.SaveNotesState()` | Call after changing `NotesState` directly (counts as an unsaved change) |
| `window.initNotesApp()` | Redraw the open note |
| `window.GetNotesUnsavedChangesCount()` | Number of unsaved changes |
| `window.TeXidianAPI` | The calls below |

## Notes and blocks

`noteRef` = a note id, its exact title, or its title in any letter case (or the note object).
`at` = `'end'` (default) · `'start'` · an index · `{ after: blockId }` · `{ before: blockId }` (after a callout =
after the blocks inside it). Insert calls return `{ noteId, index, ids }`.

| Call | Does |
| :--- | :--- |
| `listNotes()` | `[{ id, title, folder, blocks }]` (block count only) |
| `getNote(noteRef)` | The note object (with `blocks`) |
| `addNote({ title, folder, tags })` | A new note → `{ id, title }` |
| `openNote(noteRef)` | Shows the note on screen |
| `blockTypes()` | `['text','heading','equation','code','table','image','block','tikz','svg','three','mermaid','desmos','media','columns']` (`block` = callout; also accepted: `'callout'`) |
| `createNewBlock(type, options)` | One new block (not inserted) |
| `insertBlock(noteRef, blockOrArray, at, { render })` | Inserts block(s); blocks without `id` get one |
| `addBlock(noteRef, type, options, at)` | Create + insert |
| `updateBlock(noteRef, blockId, patch)` | Changes fields (`null` removes one; `id` / `type` stay) |
| `removeBlock(noteRef, blockId)` | `true` when removed |
| `moveBlock(noteRef, blockId, at)` | Moves a block (a callout / Columns block brings its blocks) |
| `addMarkdown(noteRef, markdown, at)` | Markdown / LaTeX (Obsidian too: `#` headings, `> [!note]` callouts, `$$` maths, ``` code, ```mermaid, tables) → blocks, as pasting it does |
| `addNoteFromText(text, { title, folder })` | A new note from Markdown or JSON (as the "+" box's Paste) → `{ id, title, blocks }` |
| `rerender()` · `unsavedChanges()` | Redraw · the unsaved count |

Options per type (all optional): text `{ content }` (markdown + `$maths$`) · heading `{ title, level }` (1–6) ·
equation `{ tex, numbered, tag }` · code `{ code, language, title }` · table `{ content, numbered, tag }`
(LaTeX or Markdown; caption: `\caption{…}` inside) · image `{ url, caption, width (10–100 %), tag, numbered, border }` ·
callout `{ env, title, content, collapsible }` · tikz `{ code, caption, tag, numbered }` (drawn by the app, on the website) ·
svg `{ code, caption, width, tag, numbered }` · mermaid `{ code, caption, width, tag, numbered }` (drawn by the app) ·
three `{ code, caption, height, width }` (three.js quick code or a web page) · columns `{}` (then `setColumnsBlocks`) ·
desmos `{ tool, expressions, link, caption, tag, numbered, height, showList }` — `tool`: `graphing` (default), `3d`, `geometry`,
`scientific`, `fourfunction`; `expressions`: LaTeX lines like `['y=x^2', 'y=\\sin x']`, drawn when the graph first opens (it needs the
user's own Desmos key; then the graph and its picture are kept in the note); `link`: a desmos.com graph link shown with Desmos's
embed view when there is no key · media `{ src, name, mime, caption, tag, numbered, width (20–100 %), loop, muted }` — `src`: a
`data:video/…` / `data:image/gif` text (kept inside the notes file) or a web address; for a file in the access folder use
`addMediaFromAccess`.

## Callouts

A callout holds blocks of the note (one under another); they are kept right after it in `note.blocks`
and listed in `callout.members`. A callout's `content` becomes a text block inside it.
Headings, callouts (and later 3D / columns) can't go inside.

| Call | Does |
| :--- | :--- |
| `setCalloutBlocks(noteRef, calloutId, blockIds)` | Exactly these blocks inside (they move right after it); `[]` empties it |
| `addToCallout(noteRef, calloutId, blockIds)` | Adds blocks, keeping what is inside |
| `setCalloutFold(noteRef, calloutId, blockId, { collapsed })` | The fold line: when the callout is folded, the blocks above `blockId` stay visible (a question) and `blockId` and the ones after it hide (the answer). Makes it collapsible; `blockId: null` removes the line; `collapsed: true` starts it folded |
| `calloutTypes()` | `[{ name, icon, numbered, custom, light, dark }]` |
| `setColumnsBlocks(noteRef, columnsId, blockIds)` | These blocks side by side in a Columns block (they move right after it); not headings, Columns or 3D |

## Library and citations (Library.json)

Cite in text as `$\cite{key}$` (several: `$\cite{a, b}$`); the note's References list follows by itself.

| Call | Does |
| :--- | :--- |
| `listPapers(query)` | `[{ key, title, author, year, group, pdf }]` (all when no query) |
| `getPaper(key)` | The whole entry (+ `label`, e.g. "(Sigmund, 2001)"), or `null` |
| `addBibtex(bibtex, { group, replace })` | Adds BibTeX entries → `{ added, replaced, skipped, keys }` (same key: skipped unless `replace`) |
| `paperGroups()` · `citationStyles()` | The groups · `[{ key: 'numeric' \| 'authoryear' \| 'authortitle', label, example }]` |
| `setNoteCitations(noteRef, { style, references: { hidden, links, heading } })` | A note's citation style and References list |

## Macros (Notes.json, for every note)

| Call | Does |
| :--- | :--- |
| `getMacros()` | `{ equation, tikz }` (the ∑ Macros window's two tabs) |
| `setMacros({ equation, tikz })` | Replaces one or both |
| `addMacro(line, 'equation' \| 'tikz')` | Adds one line (`'already there'` if it is) |

## Suggestions (what to write in links, citations and references)

The same suggestions the app shows while typing (`[[`, `\cite{`, `\fig{` …, `](`): use them to write exact names.

| Call | Does |
| :--- | :--- |
| `suggest(kind, query, noteRef)` | `[{ label, hint, put }]`; `put` is the exact text to write. `kind`: `'notes'` (for `[[put]]`), `'papers'` (`$\cite{put}$`), `'fig'` / `'eq'` / `'table'` / `'tags'` (`$\fig{put}$`, `$\eq{put}$`, `$\table{put}$` — the tags of `noteRef`, default the open note), `'links'` (`[text](put)`: bookmarks + links already in notes) |
| `noteTags(noteRef)` | `{ figures, equations, tables }`: the tags a note uses |

## Export

| Call | Does |
| :--- | :--- |
| `exportHtml(noteRefs, title)` | Downloads the notes as one read-only HTML file |

## Folders and files (the user connects them: Connect menu)

The **access folder** (images and files for Claude) and the **document folder** (PDFs, documents) can each
be a folder on the computer and / or in Google Drive. The computer one is looked in first.
Folders can only be connected by the user (a click); errors say which menu item to use.

| Call | Does |
| :--- | :--- |
| `accessFolderStatus()` / `documentFolderStatus()` | `{ computer: { name, ready } \| null, drive: { name, ready } \| null, help }` |
| `listAccessFiles({ images })` / `listInboxImages()` | `[{ name, where: 'computer' \| 'drive', size?, lastModified?, id? }]`, computer first |
| `listDocumentFiles()` | The same for the document folder |
| `readAccessFile(name)` / `readDocumentFile(name)` | The file (a `File`) |

Google Drive folders show the files TeXidian made or the user added (**Add existing files**); with
**Full folder search** on, every file in them.

## Images

Calls return `{ noteId, index, ids, blockId, asset }`. Pictures are stored once in the notes file
(`url: 'asset:<hash>'`), the smaller copy when it is clearly smaller (no question asked).

| Call | Does |
| :--- | :--- |
| `addImageFromAccess(noteRef, fileName, { caption, width, tag, numbered, at })` | From the access folder (old name: `addImageFromInbox`) |
| `addMediaFromAccess(noteRef, fileName, { caption, width, tag, numbered, loop, muted, at })` | A video / GIF from the access folder → a Video / GIF block. Up to 10 MB it is kept inside the notes file; bigger, the block plays it from the access folder → `{ …, kept }`. Videos a browser can't play (.avi …): the user presses Convert to mp4 in the block |
| `addImageFromDataUrl(noteRef, dataUrl, opts)` | From a `data:` URL (PNG, JPEG, SVG …) |
| `addImageFromClipboard(noteRef, opts)` | The picture the user copied (the browser may ask once) |

## Not in the API yet

PDF export (it needs the print window: the user clicks Export as PDF), linking PDFs to papers, callout styles and
numbering settings.

## Note JSON (for other AIs)

[`NOTE_JSON_FORMAT.md`](NOTE_JSON_FORMAT.md) describes the JSON any AI can write for a note (every block type, citations,
a prompt to give the AI); [`example-note.json`](example-note.json) is a full working example. Paste it with
**+** (New note) → **Paste**, or call `TeXidianAPI.addNoteFromText(json)`.

## The Claude skill

`texidian-notes-skill.md` (this folder) is the `texidian-notes` skill updated for this API: paste it into the
plugin's `SKILL.md` on claude.ai.
