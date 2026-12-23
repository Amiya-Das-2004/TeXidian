// tikz_guide.js — TikZ examples for the "?" box's TikZ tab (owner, 2026-12-24): each one says what it shows,
// its code with a Copy button, and its picture drawn by the TikZ engine (tikz_engine.js) when the tab
// opens — one after another; pictures are kept while the page is open. Without the engine (not installed,
// offline, a file opened from the computer) only the code shows.

import { tikzDraw, tikzEngineState } from './tikz_engine.js';
import { tikzPictureHtml } from './tikz_block.js';

// [name, what it shows, code]
export const TIKZ_GUIDE = [
  ['Lines, shapes and colours', 'Coordinates in cm; draw, fill, a grid, colour mixes like blue!30.',
    '\\begin{tikzpicture}\n  \\draw[step=0.5, gray!30] (0,0) grid (4,2);\n  \\draw[thick, blue] (0,0) rectangle (1.5,1.5);\n  \\fill[red!40] (3,1) circle (0.7);\n  \\draw[->, thick] (0,0) -- (4,2);\n\\end{tikzpicture}'],
  ['Nodes, labels and positioning', 'Named nodes, placed next to each other, joined by arrows (positioning, arrows.meta).',
    '\\usetikzlibrary{positioning, arrows.meta}\n\\begin{tikzpicture}[box/.style={draw, rounded corners, fill=yellow!20, minimum width=2cm}]\n  \\node[box] (a) {Idea};\n  \\node[box, right=1.5cm of a] (b) {Draft};\n  \\node[box, below=1cm of b] (c) {Note};\n  \\draw[-Stealth, thick] (a) -- (b);\n  \\draw[-Stealth, thick] (b) -- node[right] {edit} (c);\n\\end{tikzpicture}'],
  ['Maths in pictures', 'Labels take $…$ maths; foreach repeats.',
    '\\begin{tikzpicture}\n  \\draw[->] (-0.2,0) -- (3.2,0) node[right] {$x$};\n  \\draw[->] (0,-0.2) -- (0,2.2) node[above] {$y$};\n  \\foreach \\x in {1,2,3} \\draw (\\x,0.08) -- (\\x,-0.08) node[below] {$\\x$};\n  \\draw[thick, purple, domain=0:3, samples=50] plot (\\x, {0.2*\\x*\\x});\n  \\node at (2,1.8) {$y=\\frac{x^2}{5}$};\n\\end{tikzpicture}'],
  ['Plots (pgfplots)', 'An axis with plotted functions and a legend.',
    '\\begin{tikzpicture}\n  \\begin{axis}[width=7cm, height=4.5cm, axis lines=middle, xlabel=$x$, ylabel=$y$, legend pos=north west]\n    \\addplot[blue, thick, domain=-2:2] {x^2};\n    \\addplot[red, thick, domain=-2:2] {x^3};\n    \\legend{$x^2$, $x^3$}\n  \\end{axis}\n\\end{tikzpicture}'],
  ['3D surface (pgfplots)', 'addplot3 with surf draws a surface.',
    '\\begin{tikzpicture}\n  \\begin{axis}[width=7cm, view={60}{30}, colormap/viridis]\n    \\addplot3[surf, domain=-2:2, samples=21] {exp(-x^2-y^2)};\n  \\end{axis}\n\\end{tikzpicture}'],
  ['Commutative diagram (tikz-cd)', 'Arrows between objects, with labels.',
    '\\begin{tikzcd}\n  A \\arrow[r, "f"] \\arrow[d, "g"\'] & B \\arrow[d, "h"] \\\\\n  C \\arrow[r, "k"\'] & D\n\\end{tikzcd}'],
  ['Circuit (circuitikz)', 'Electrical parts placed along lines.',
    '\\begin{circuitikz}\n  \\draw (0,0) to[battery1, l=$V$] (0,2)\n        to[R, l=$R$] (3,2)\n        to[C, l=$C$] (3,0) -- (0,0);\n\\end{circuitikz}'],
  ['Molecule (chemfig)', 'Chemical structures from a short code.',
    '\\chemfig{*6((=O)-N(-CH_3)-*5(-N=-N(-CH_3)-=)--(=O)-N(-H_3C)-)}'],
  ['Trees', 'child { … } builds a tree.',
    '\\begin{tikzpicture}[level distance=1.2cm, level 1/.style={sibling distance=2.4cm}, level 2/.style={sibling distance=1.2cm}, every node/.style={circle, draw, fill=teal!15}]\n  \\node {1}\n    child { node {2} child { node {4} } child { node {5} } }\n    child { node {3} child { node {6} } };\n\\end{tikzpicture}'],
  ['Shading and decorations', 'Ball shading; a snake line and a brace (decorations).',
    '\\usetikzlibrary{decorations.pathmorphing, decorations.pathreplacing}\n\\begin{tikzpicture}\n  \\shade[ball color=blue!60] (0,0) circle (0.8);\n  \\draw[decorate, decoration=snake, thick] (1.5,0) -- (4,0);\n  \\draw[decorate, decoration={brace, amplitude=6pt}] (1.5,0.4) -- node[above=6pt] {width} (4,0.4);\n\\end{tikzpicture}'],
  ['Intersections and calc', 'Find where two paths cross; compute points with ($…$).',
    '\\usetikzlibrary{intersections, calc}\n\\begin{tikzpicture}\n  \\draw[name path=c] (0,0) circle (1.2);\n  \\draw[name path=l] (-2,-0.5) -- (2,1);\n  \\fill[red, name intersections={of=c and l, name=p}] (p-1) circle (2pt) (p-2) circle (2pt);\n  \\draw[dashed] (p-1) -- ($(p-1)!0.5!(p-2)$) node[above] {mid};\n\\end{tikzpicture}'],
  ['Graph drawing (LuaTeX)', 'Automatic layouts; the engine switches to LuaTeX by itself.',
    '\\usetikzlibrary{graphs, graphdrawing}\n\\usegdlibrary{trees}\n\\begin{tikzpicture}\n  \\graph[tree layout, nodes={draw, circle}] { a -> {b -> {d, e}, c -> f} };\n\\end{tikzpicture}'],
  ['A whole Overleaf document', 'Paste a standalone document as it is.',
    '\\documentclass[tikz, border=4pt]{standalone}\n\\usetikzlibrary{arrows.meta}\n\\begin{document}\n\\begin{tikzpicture}\n  \\draw[-{Latex[length=3mm]}, very thick, orange] (0,0) arc (0:270:1);\n\\end{tikzpicture}\n\\end{document}'],
];

export const TIKZ_GUIDE_CSS = `
  .tkg-out { display: flex; align-items: center; justify-content: center; min-height: 60px; }
  .tkg-out .blk-tikz-paper { max-width: 100%; box-sizing: border-box; padding: 6px; border-radius: 8px; background: #fff; line-height: 0; }
  .tkg-out .blk-tikz-paper img { display: block; max-width: 100%; height: auto; }
  .tkg-wait { font: italic 11.5px var(--font-ui); color: var(--text-dim); text-align: center; }
`;

const TIKZ_GUIDE_DRAWN = new Map(); // example index → svg

function tkgEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function tkgNoEngineText() {
  const st = tikzEngineState();
  if (st === 'offline-file') return 'Pictures are drawn on the website (not in a file opened from the computer).';
  if (st === 'missing') return 'The TikZ engine is not installed on this site yet.';
  return 'Drawing…';
}

// The tab's HTML: Copy buttons carry data-tikz-copy="<index>"; pictures go in [data-tikz-out="<index>"]
export function tikzGuideHtml() {
  return `<div class="tg-box">${TIKZ_GUIDE.map(([name, what, code], i) => `<div class="tg-item">
      <div class="tg-head"><b>${tkgEscape(name)}</b><button type="button" data-tikz-copy="${i}">Copy</button></div>
      <div class="tg-what">${tkgEscape(what)}</div>
      <div class="tg-pair"><pre class="tg-code">${tkgEscape(code)}</pre><div class="tg-out tkg-out" data-tikz-out="${i}">${TIKZ_GUIDE_DRAWN.has(i) ? tikzPictureHtml(TIKZ_GUIDE_DRAWN.get(i)) : `<span class="tkg-wait">${tkgEscape(tkgNoEngineText())}</span>`}</div></div></div>`).join('')}</div>`;
}

// Draw the examples into the open tab (one at a time; stops when the box closes)
export async function tikzGuideDraw(box) {
  for (let i = 0; i < TIKZ_GUIDE.length; i++) {
    if (!box.isConnected) return;
    const out = box.querySelector(`[data-tikz-out="${i}"]`);
    if (!out || TIKZ_GUIDE_DRAWN.has(i)) continue;
    if (['missing', 'offline-file'].includes(tikzEngineState())) { out.innerHTML = `<span class="tkg-wait">${tkgEscape(tkgNoEngineText())}</span>`; continue; }
    const res = await tikzDraw(TIKZ_GUIDE[i][2]);
    if (res.svg) { TIKZ_GUIDE_DRAWN.set(i, res.svg); out.innerHTML = tikzPictureHtml(res.svg); }
    else out.innerHTML = `<span class="tkg-wait">${tkgEscape(res.missing || res.offline ? tkgNoEngineText() : `Not drawn: ${res.error}`)}</span>`;
  }
}
