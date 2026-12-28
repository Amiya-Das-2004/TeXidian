# Acknowledgements

TeXidian stands on the work of many open-source projects. Thank you to all of them.
Each one keeps its own licence; the licence files travel with the copies in this repository.
TeXidian's own code is under the MIT licence.

## Included in TeXidian

| Project | What TeXidian uses it for | Licence | GitHub |
| :--- | :--- | :--- | :--- |
| **KaTeX** 0.19.1 (with the **mhchem** extension) | maths in notes, captions and tables | MIT | <https://github.com/KaTeX/KaTeX> · mhchem: <https://github.com/mhchem/mhchemParser> |
| **Mermaid** 13.0.0 | the Mermaid block (flowcharts, sequence diagrams …) | MIT | <https://github.com/mermaid-js/mermaid> |
| **three.js** | the 3D view block | MIT | <https://github.com/mrdoob/three.js> |
| **PDF.js** 6.5.438 (Mozilla) | the Library's PDF reader | Apache 2.0 | <https://github.com/mozilla/pdf.js> |
| **mp-tikz-wasm** v0.5.1 (real pdfTeX, LuaTeX, MetaPost, dvisvgm and BibTeX in the browser, with TeX Live's packages) | the TikZ block | LGPL-3.0 / GPL (each part: `TikZ_Engine/NOTICE.md`) | <https://github.com/jmckalex/mp-tikz-wasm> |
| **ffmpeg.wasm** (`@ffmpeg/core` 0.13.0) — **FFmpeg** with **x264** | "Convert to mp4" in the Video / GIF block | GPL-2.0-or-later (`FFmpeg/NOTICE.md`) | <https://github.com/ffmpegwasm/ffmpeg.wasm> · FFmpeg: <https://github.com/FFmpeg/FFmpeg> · x264: <https://code.videolan.org/videolan/x264> |

### Inside the TikZ engine (mp-tikz-wasm)

| Project | GitHub / source |
| :--- | :--- |
| TeX Live (pdfTeX, LuaTeX, kpathsea, BibTeX, makeindex, LaTeX, PGF/TikZ, pgfplots and the other packages) | <https://github.com/TeX-Live/texlive-source> · PGF/TikZ: <https://github.com/pgf-tikz/pgf> |
| LuaTeX | <https://github.com/TeX-Live/luatex> |
| dvisvgm | <https://github.com/mgieseki/dvisvgm> |
| MetaPost | <https://github.com/TeX-Live/texlive-source/tree/trunk/texk/web2c/mplibdir> |
| Emscripten (the tool that builds it for the browser) | <https://github.com/emscripten-core/emsdk> |

### Inside Mermaid's bundle

| Project | GitHub |
| :--- | :--- |
| D3 (d3-array, d3-format, d3-shape, d3-hierarchy, d3-sankey …) | <https://github.com/d3/d3> |
| DOMPurify | <https://github.com/cure53/DOMPurify> |
| sanitize-url | <https://github.com/braintree/sanitize-url> |
| venn.js | <https://github.com/upsetjs/venn.js> |
| fmin | <https://github.com/benfred/fmin> |
| ZenUML | <https://github.com/mermaid-js/zenuml-core> |

## Fonts (PDF export, TikZ)

Details and licence texts: `src/Export/PDF/Font_Licenses.md` and `TikZ_Engine/NOTICE.md`.

| Font | Licence | Source |
| :--- | :--- | :--- |
| Latin Modern (Roman, Mono) | GUST Font License | <https://www.gust.org.pl/projects/e-foundry/latin-modern> |
| TeX Gyre Termes, TeX Gyre Pagella | GUST Font License | <https://www.gust.org.pl/projects/e-foundry/tex-gyre> |
| Libertinus Serif | SIL Open Font License 1.1 | <https://github.com/alerque/libertinus> · package: <https://github.com/fontsource/font-files> |
| Bitstream Charter | Bitstream Charter licence | <https://github.com/chawyehsu/charter-webfont> |
| EB Garamond, Garamond-Math (TikZ engine, optional) | SIL Open Font License 1.1 | <https://github.com/octaviopardo/EBGaramond12> · <https://github.com/YuanshengZhao/Garamond-Math> |

## Small pieces of code and design

| What | Where in TeXidian | Licence | Source |
| :--- | :--- | :--- | :--- |
| Icon shapes (Feather Icons / Lucide style) | `src/Common/icons.js` | MIT / ISC | <https://github.com/feathericons/feather> · <https://github.com/lucide-icons/lucide> |
| cyrb53 hash (bryc) | `Notes/Image_Store/image_store.js` (picture ids) | public domain | <https://github.com/bryc/code> |

## Services TeXidian connects to (not included in the code)

| Service | For | Where |
| :--- | :--- | :--- |
| Desmos API (each person uses their own free key) | the Desmos block | <https://www.desmos.com/api> · terms: <https://www.desmos.com/api-terms> |
| Google Drive API, Google Picker, Google Identity Services | keeping notes in Google Drive | <https://developers.google.com/drive> |
| GitHub Pages | hosting the website | <https://pages.github.com> |

---

If a project is missing here, please open an issue — it will be added.
