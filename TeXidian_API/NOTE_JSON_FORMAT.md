# TeXidian note JSON — for any AI (or person) writing notes

Write a note in this JSON, then either
- **paste it:** copy it, then in TeXidian press **+** (New note) → **Paste**, or
- **save it as a notes file:** e.g. `Mathematics.json` in your notes folder, then Connect → **Notes** → choose that
  file. When you press Save, TeXidian writes the file again in its own (longer) format — that's normal.

  A file you put into **Google Drive yourself** (uploaded, or made by another app) can be read, but Google lets
  TeXidian change only files it made or that you pick once in Google's window: TeXidian asks you once —
  **Allow editing (pick it once)** or **Save as a new file**.

Either way the note is made with all its blocks. A full, working example with every block type:
[`example-note.json`](example-note.json).

TeXidian's Paste is forgiving: JSON inside a ```` ```json ```` box, words before or after it, trailing commas,
comments and Python-style `True` / `'quotes'` are all fine. Several notes at once: a list `[ {…}, {…} ]` or
`{ "notes": [ … ] }`. Instead of `blocks`, a note may give `"content": "…Markdown…"` (headings, `> [!note]` callouts,
`$$` maths, code fences, tables, ```` ```mermaid ```` become blocks).

## The file

One note, or several in a `"notes"` list:

```json
{ "notes": [ { "title": "Linear Algebra", "folder": "Mathematics", "blocks": [ … ] },
             { "title": "Calculus", "folder": "Mathematics", "blocks": [ … ] } ] }
```

Save it as UTF-8 (any editor does), with the `.json` ending.

## A note

```json
{
  "title": "Polarisation of light",
  "folder": "Optics",
  "tags": ["physics", "optics"],
  "blocks": [ … ]
}
```

| Field | | |
| :--- | :--- | :--- |
| `title` | text | the note's name (`[[title]]` links to it) |
| `folder` | text | its group (default `General`) |
| `tags` | list of text | optional |
| `blocks` | list | the note, top to bottom (below) |

Ids are not needed: TeXidian gives every note and block a fresh id.

## Blocks

| `type` | Fields | Notes |
| :--- | :--- | :--- |
| `heading` | `level` (1–6), `title` | Numbered 1, 1.1 … by the note's settings |
| `text` | `content` | Markdown: `**bold**`, `*italic*`, `==highlight==`, `` `code` ``, `- lists`, `1. lists`, `- [ ] tasks`, `[[Other note]]`, `[text](https://…)`, inline maths `$…$` |
| `equation` | `tex`, `numbered` (true / false), `tag` | Display maths, **without** `$$`. Refer to it in text: `$\eq{tag}$` → "Eq. 1" |
| `code` | `language` (`python`, `bash`, `javascript`, `latex`, `xml`, `plain` …), `code` | |
| `table` | `content` (a Markdown table, or LaTeX `\begin{tabular}…`), `numbered`, `tag` | `$\table{tag}$` → "Table 1" |
| `callout` | `env`, `title`, `children` (blocks) | `env`: Theorem, Lemma, Corollary, Proposition, Definition, Example, Remark, Note, Proof, Tip, Warning, Important, Info. `children` may not hold headings or callouts. `"collapsed": true` = folded. `"foldFrom": 2` = a fold line before the 2nd child: folded, the 1st child stays visible (a question) and the rest hide (the answer) |
| `columns` | `children` (blocks) | The children side by side (no headings, columns or 3D inside) |
| `mermaid` | `code`, `caption`, `tag` | A Mermaid diagram (flowchart, sequenceDiagram, pie …), drawn by TeXidian; `$\\omega$`, `$x^2$` in labels show as ω, x² |
| `tikz` | `code`, `caption`, `tag` | `\begin{tikzpicture}…\end{tikzpicture}` (`\usetikzlibrary{…}` lines may go first), drawn by TeXidian |
| `svg` | `code`, `caption`, `width` (10–100 %), `tag` | `<svg …>…</svg>` |
| `three` | `code`, `height` (px), `caption` | three.js: quick code gets `THREE`, `scene`, `camera`, `controls`, `lights` ready (`scene.add(…)`) |
| `image` | `url` (https://…), `caption`, `width` (10–100 %), `tag` | A web picture |

Figures (`image`, `tikz`, `svg`, `mermaid`, `three`) are numbered "Fig. 1, 2 …" unless `"numbered": false`;
refer to one with `$\fig{tag}$`.

## Citations

Cite a paper of the user's library inside maths: `$\cite{key}$`, several: `$\cite{key1, key2}$`. The note's
References list is made by itself. Keys must be in the library (TeXidian → Library); unknown keys show as [?].

## Common mistakes (seen in real files)

| Mistake | What happens | Write instead |
| :--- | :--- | :--- |
| Numbers in heading titles: `"title": "1. Matrices"` | TeXidian numbers headings itself → "1. 1. Matrices" | `"title": "Matrices"` |
| A heading inside a callout's `children` | Callouts can't hold headings: it becomes a **bold** line | Put headings outside callouts, or use the callout's `title` |
| `"collapsed": true` on every callout | Every callout opens folded (only its title shows; click it to open) | Use it only for callouts that should start folded |
| One line per `text` child (a worked example split into 10 text blocks) | Works, but is slow to edit | One `text` block with `\n` between lines (Markdown lists / paragraphs) |
| One backslash in LaTeX: `"\frac{a}{b}"` | `\f \n \t \b \r` turn into other characters (`\frac` loses its f), any other `\x` makes the JSON invalid | Double every backslash: `"\\frac{a}{b}"` |

## Writing JSON: backslashes

Inside JSON strings every LaTeX backslash is doubled: `"tex": "\\frac{a}{b}"`, `"content": "see $\\eq{malus}$"`.
New lines in `content` / `code` are `\n`.

## A prompt to give another AI

> Write my notes as JSON for the TeXidian app: `{ "title", "folder", "tags", "blocks": [...] }`. Block types:
> heading {level, title}; text {content: Markdown with $inline maths$}; equation {tex (no $$), numbered, tag};
> code {language, code}; table {content: Markdown table}; callout {env: Theorem/Definition/Example/Note/Tip/Warning…,
> title, children: [blocks, no headings]}; columns {children}; mermaid {code}; tikz {code}; svg {code}; image {url, caption}.
> Don't put numbers in heading titles (TeXidian numbers them). No headings inside callouts. Use "collapsed": true only
> for callouts that should start folded. Double every backslash in JSON strings. Give only the JSON.
