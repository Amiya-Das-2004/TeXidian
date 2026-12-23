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

## Google Drive

On the live site: **Connect → Connect to Google Drive**, then sign in with your Google account.
Your files go into a **TeXidian** folder in **your own** Drive. TeXidian can see only the files it
creates there, never the rest of your Drive.

- **A downloaded TeXidian.html** (opened as a file) can't sign in to Google — Google allows sign-in only
  from web addresses. Connect → Connect to Google Drive shows the two ways: open the live site, or host
  the file on your computer (the box shows the exact commands for Windows, macOS or Linux, with the
  file's folder filled in). On Windows, Python is needed (`py --version`; install with
  `winget install Python.Python.3.12`).
- **On your own computer (localhost) or your own website**, Google needs keys made for that address:
  see *Host it yourself* below.

## Host it yourself

TeXidian is plain files: copy the repository and serve it from any web address (GitHub Pages, your own
server, or your computer with `python3 -m http.server 8765`).

Google Drive on your own copy needs **your own** Google keys (the live site's keys work only on its
address):

1. Follow the steps in [`Gdrive/README.md`](Gdrive/README.md), using **your** address
   (e.g. `https://you.github.io` or `http://localhost:8765`) as the Authorized JavaScript origin.
2. In TeXidian: **Connect → Connect to Google Drive** opens the **Google keys** box: paste the Client ID,
   API key and project number (the **?** in its corner shows the same steps with direct links).
   They stay in your browser only. Change them later with the ⚙ next to Google Drive.
   Never paste the "Client secret": a web page must not have one.

Or put them in `Gdrive/drive_config.js` (`DRIVE_SITE_KEYS`, with your address in `origins`) so that
everyone using your copy just signs in.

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
