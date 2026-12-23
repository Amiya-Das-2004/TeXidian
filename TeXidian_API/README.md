# TeXidian automation API (`window.TeXidianAPI`, version 6)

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
| `blockTypes()` | `['text','heading','equation','code','table','image','block']` (`block` = callout; also accepted: `'callout'`) |
| `createNewBlock(type, options)` | One new block (not inserted) |
| `insertBlock(noteRef, blockOrArray, at, { render })` | Inserts block(s); blocks without `id` get one |
| `addBlock(noteRef, type, options, at)` | Create + insert |
| `updateBlock(noteRef, blockId, patch)` | Changes fields (`null` removes one; `id` / `type` stay) |
| `removeBlock(noteRef, blockId)` | `true` when removed |
| `rerender()` · `unsavedChanges()` | Redraw · the unsaved count |

Options per type (all optional): text `{ content }` (markdown + `$maths$`) · heading `{ title, level }` (1–6) ·
equation `{ tex, numbered, tag }` · code `{ code, language, title }` · table `{ content, numbered, tag }`
(LaTeX or Markdown; caption: `\caption{…}` inside) · image `{ url, caption, width (10–100 %), tag, numbered, border }` ·
callout `{ env, title, content, collapsible }`.

## Callouts

A callout holds blocks of the note (one under another); they are kept right after it in `note.blocks`
and listed in `callout.members`. A callout's `content` becomes a text block inside it.
Headings, callouts (and later 3D / columns) can't go inside.

| Call | Does |
| :--- | :--- |
| `setCalloutBlocks(noteRef, calloutId, blockIds)` | Exactly these blocks inside (they move right after it); `[]` empties it |
| `addToCallout(noteRef, calloutId, blockIds)` | Adds blocks, keeping what is inside |
| `calloutTypes()` | `[{ name, icon, numbered, custom, light, dark }]` |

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
| `addImageFromDataUrl(noteRef, dataUrl, opts)` | From a `data:` URL (PNG, JPEG, SVG …) |
| `addImageFromClipboard(noteRef, opts)` | The picture the user copied (the browser may ask once) |

## Not in version 6 yet

The library (BibTeX, PDF links, references), TikZ, 3D, columns, callout styles and numbering settings come
back with their steps in the new app.

## The Claude skill

`texidian-notes-skill.md` (this folder) is the `texidian-notes` skill updated for this API: paste it into the
plugin's `SKILL.md` on claude.ai.
