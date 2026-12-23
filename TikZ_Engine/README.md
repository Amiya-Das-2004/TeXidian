# TikZ engine

TeXidian draws TikZ diagrams with **mp-tikz-wasm** by J. McKenzie Alexander
(<https://github.com/jmckalex/mp-tikz-wasm>). It runs the real pdfTeX, LuaTeX and dvisvgm
from TeX Live 2025 in the browser, so TikZ works the same as in Overleaf. That covers every TikZ
library, plus pgfplots, tikz-cd, tikz-3dplot, circuitikz, chemfig, spath3, tikzfill, tcolorbox and
graph drawing. The site serves the engine itself, from `TikZ_Engine/dist/`.

## Installing or updating it

1. On GitHub, open this repository's **Actions** tab.
2. Pick **Install the TikZ engine** and click **Run workflow**. Leave the version empty to get the newest.
3. Wait for it to finish (a few minutes). It saves the engine into this folder on `main`, and the site
   updates on its own.

If the run fails at "Save to main": go to **Settings → Actions → General → Workflow permissions**,
choose **Read and write permissions**, save, and run it again.

## Licences

The engine is free software: LGPL-3.0 for its own code, GPL for the TeX programs, and LPPL plus
free font licences for the TeX files. The full texts are in `LICENSE`, `NOTICE.md` and `licenses/`
(copied in by the action). The source code is at the release named in `VERSION.txt`.

The Ghostscript part (AGPL, only needed for PSTricks) is left out.

## What TeXidian keeps

Each TikZ block saves its finished picture in the note. Reading a note never needs the engine or
the internet. The engine is loaded only when a diagram's code changes.
