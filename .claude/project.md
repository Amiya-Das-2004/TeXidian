# Project

## What TeXidian is

A notes app for study and research, like **Overleaf + Obsidian** in one page.
It runs fully in the browser. No account, no server, no install.

## Who it's for

The owner: an engineering student who writes notes with math, diagrams and paper citations.
The owner is not a web developer, so the code must stay simple and well explained.

## Where it lives

| What | Where |
| :--- | :--- |
| Code | `main` branch of `Amiya-Das-2004/TeXidian` |
| Live app | https://amiya-das-2004.github.io/TeXidian/ (GitHub Pages, from `main`) |
| Old version | `Notes` branch (reference only) |

## Goals

- **Simple:** plain HTML, CSS and JavaScript. No frameworks, no build step.
- **Yours:** notes are saved to a file the owner keeps.
- **Offline-friendly:** works once loaded, even without internet.
- **Usable while built:** every step leaves a working app on the live site.

## Features (from the old version)

These are the features the rebuild aims for. The order is in `plan.md`.

**Core**
- Note cards: create, search, filter by folder and tag
- Block editor: text, headings, code, tables, images
- Save, export and import of notes

**Writing**
- LaTeX math (KaTeX), global macros
- Callouts (Theorem, Proof, Note …) with numbering
- Numbering of equations, figures and callouts
- Markdown-style text, task checkboxes

**Research**
- BibTeX library, `\cite{}` with autocomplete
- Automatic References list per note
- Paper PDFs: open, highlight, link into notes

**Connections**
- `[[Wiki links]]` between notes and blocks
- Knowledge graph view

**Extras**
- TikZ diagrams
- 3D views (three.js)
- PDF export with LaTeX fonts
- Share one note as read-only HTML
- Google Drive data file
- Automation API for Claude (`window.TeXidianAPI`)
