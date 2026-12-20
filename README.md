# TeXidian

A notes app for study and research, in the spirit of **Overleaf + Obsidian**.
Write notes with math, diagrams, tables and citations, all in your browser.

> **Status:** being rebuilt from scratch, one file at a time.
> The earlier version lives on the [`Notes`](../../tree/Notes) branch.

## Use it

Open the live app: **https://amiya-das-2004.github.io/TeXidian/**

No install, no account. Your notes stay on your own computer.

## What it will do

- **Notes as blocks:** text, headings, math, code, tables, images, callouts
- **LaTeX math** that renders as you type
- **Citations** from a BibTeX library, with an automatic References list
- **Links between notes** (`[[Note name]]`) and a graph of how notes connect
- **Diagrams** with TikZ, and 3D views
- **Save to one file** that you keep, copy or back up anywhere
- **Export to PDF** with a LaTeX look

Features are added step by step. See [`.claude/plan.md`](.claude/plan.md) for the order.

## How it is built

- Plain HTML, CSS and JavaScript. No frameworks, no build step, no npm.
- Hosted for free on GitHub Pages from the `main` branch.

## For developers

Run it locally (needed because the code uses JavaScript modules):

```bash
python3 -m http.server 8765
```

Then open `http://localhost:8765/`.

Project notes, rules and the build plan are in [`.claude/`](.claude/).

## License

MIT
