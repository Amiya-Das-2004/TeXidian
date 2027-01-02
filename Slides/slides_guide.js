// slides_guide.js — the ? Help box's Slides tab (owner, 2027-01-01): the TeXidian slide language, with an example.

export const SLIDES_GUIDE_CSS = `
  .sg { display: flex; flex-direction: column; gap: 10px; font: 13px/1.55 var(--font-ui); color: var(--text); }
  .sg h4 { margin: 6px 0 0; font: 700 13px var(--font-ui); }
  .sg table { border-collapse: collapse; width: 100%; font-size: 12.5px; }
  .sg td { border-top: 1px solid var(--border); padding: 5px 8px 5px 0; vertical-align: top; }
  .sg td:first-child { white-space: nowrap; }
  .sg code, .sg pre { font: 12px var(--font-code); background: var(--surface); border-radius: 5px; }
  .sg code { padding: 1px 5px; }
  .sg pre { margin: 0; padding: 10px 12px; overflow-x: auto; white-space: pre; }
`;

const SG_ROWS = [
  ['<code>\\title{…}</code>', 'The slide title (on the title page: the talk\'s title). Title page also: <code>\\subtitle{}</code> <code>\\author{}</code> <code>\\institute{}</code> <code>\\date{\\today}</code>'],
  ['<b>Every slide\'s look</b> (in the title page\'s code)', '<code>\\header{left}{centre}{right}</code> the band at the top · <code>\\footer{left}{centre}{right}</code> the bottom · in them: <code>\\insertauthor</code> <code>\\inserttitle</code> <code>\\insertshorttitle</code> <code>\\insertdate</code> <code>\\insertinstitute</code> <code>\\insertsection</code> <code>\\insertslidetitle</code> <code>\\insertframenumber</code> <code>\\inserttotalframenumber</code> (and text, maths, sizes) · <code>\\footer{}{}{}</code> = no footer · <code>\\titlestyle[align=center, bar=fill, color=#2f5aa8, size=\\Large]</code> (bar: line / fill / none) · <code>\\shorttitle{…}</code>'],
  ['More look (title page)', '<code>\\sectionpages</code> a divider with the section name and a thin progress bar before every <code>\\section</code> (Present) · <code>\\slidecolors[accent=#192d69, text=#000, background=#fff, bgtop=#fff, bgbottom=#e4e9f1]</code> · <code>\\footerstyle[fill=#b9cae2, to=#dee6f1, color=#192d69, bold]</code> a footer strip · <code>\\titlestyle[from=#c8d3e4, to=#ecf0f6, textcolor=#000, logo=file, logoright=file]</code> a shaded title bar with logos · <code>\\titlegraphic[left, height=90]{file}</code> logos on the title page'],
  ['Templates', '<b>Template ▾</b> (top bar) → <b>Save this look as a template</b>: keeps the title page\'s look lines (<code>\\slidecolors \\titlestyle \\footerstyle \\header \\footer \\titlegraphic \\sectionpages</code>), their logos and the slide shape, in Customization.json. In another deck: <b>Template ▾ → its name</b> puts that look in; the title, authors and slides stay.'],
  ['Plain slides', '<code>\\plain</code> no header / footer on this slide · <code>\\noframenumbering</code> not counted (the numbers skip it, the total leaves it out) — Beamer\'s <code>[plain, noframenumbering]</code>'],
  ['Outline', '<code>\\tableofcontents</code> — the deck\'s sections, numbered'],
  ['Beamer boxes', '<code>\\begin{block}{Title}</code> (blue) · <code>alertblock</code> (red) · <code>exampleblock</code> (green) … <code>\\end{block}</code>'],
  ['Centring', '<code>\\centering</code> (the whole slide) · <code>\\begin{center}</code> … <code>\\end{center}</code> (also <code>flushleft</code>, <code>flushright</code>)'],
  ['<code>\\section{…}</code>', 'This slide starts a section (for the contents slide and sidebar themes)'],
  ['Text', 'As in notes: <code>$maths$</code>, <code>**bold**</code>, <code>*italic*</code>, <code>&lt;u&gt;u&lt;/u&gt;</code>, <code>- lists</code>, <code>1. lists</code>, <code>[[links]]</code>, <code>\\cite{key}</code>. A blank line = a new paragraph'],
  ['Sizes', '<code>{\\Large text}</code> or <code>\\Large{text}</code> — <code>\\tiny \\scriptsize \\footnotesize \\small \\normalsize \\large \\Large \\LARGE \\huge \\Huge</code>'],
  ['<code>$$ … $$</code>', 'An equation (also <code>\\[ … \\]</code>; several lines allowed)'],
  ['<code>\\pause</code>', 'What follows appears on the next click when presenting'],
  ['<code>\\image[width=60%, caption={…}]{name}</code>', 'A picture: add the file with <b>+ File</b> or drop it onto the code (or a web address)'],
  ['<code>\\video[width=80%, loop, muted]{name}</code>', 'A video or GIF, added the same way; plays in the slide'],
  ['<code>\\desmos[height=380, tool=3d]{y=x^2; y=2x}</code>', 'A Desmos graph (your own Desmos key)'],
  ['<code>\\begin{columns}</code> <code>\\column{0.5}</code> … <code>\\end{columns}</code>', 'Side by side: each <code>\\column{share}</code> starts a column'],
  ['<code>\\begin{theorem}{Title}</code> … <code>\\end{theorem}</code>', 'A callout box: theorem, lemma, definition, example, note, proof, tip, warning … (your own types too)'],
  ['<code>\\begin{itemize}</code> <code>\\item</code> …', 'Beamer lists work too (and <code>enumerate</code>)'],
  ['<code>\\begin{code}[python]</code> … <code>\\end{code}</code>', 'Code with colours'],
  ['<code>\\begin{table}</code> … <code>\\end{table}</code>', 'A table: Markdown rows or LaTeX <code>tabular</code>'],
  ['<code>\\begin{tikzpicture}</code> … ', 'A TikZ drawing (as in the TikZ block); also <code>mermaid</code>, <code>svg</code>, <code>three</code>'],
  ['Numbers', 'Counted over the whole deck. Figures / tables: <code>[label=name]</code> (or <code>[numbered]</code>) → "Fig. 2: caption". Equations: <code>\\label{name}</code> inside <code>$$ … $$</code> → (3). Callouts of a numbered type: "Theorem 1". In any text: <code>$\\fig{name}$</code> <code>$\\eq{name}$</code> <code>$\\table{name}$</code> <code>\\cite{key}</code>'],
  ['<code>% …</code>', 'A comment line'],
];

const SG_EXAMPLE = String.raw`\title{Stress and strain}
The stress is $\sigma = E\varepsilon$, with **bold** and {\Large a big point}.
- first item
- second item
\pause
$$ \sigma(x,t) = E\,\partial_x u $$
\begin{columns}
  \column{0.5}
  \image[caption={Set-up}]{setup.png}
  \column{0.5}
  \video[loop, muted]{wave.mp4}
\end{columns}`;

export function slidesGuideHtml() {
  const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  return `<div class="sg">
    <p style="margin:0">A <b>Slides</b> deck (+ → Slides) is written like Beamer, in TeXidian's own short language. Each slide has its
      <b>own code</b>: switch <b>Slide | Code</b> at the top; wide screens show the slide beside the code, live. <b>⛶ Present</b> (or F5)
      shows it full screen: → / click = next (first the <code>\\pause</code> steps), ← = back, Esc = leave.</p>
    <h4>Example slide</h4><pre>${esc(SG_EXAMPLE)}</pre>
    <h4>Everything you can write</h4>
    <table>${SG_ROWS.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
    <h4>Good to know</h4>
    <ul style="margin:0;padding-left:20px">
      <li><b>Autocomplete</b> while typing the code: <code>\\</code> → the commands (with their braces), <code>\\begin{</code> → the environments (with their
        <code>\\end</code>), <code>\\image{</code> / <code>\\video{</code> → this deck's files, <code>\\fig{</code> <code>\\eq{</code> → the labels, <code>\\cite{</code> → your papers,
        <code>[[</code> → your notes. ↑ ↓ choose · Enter / Tab put it in · Esc closes.</li>
      <li>Too much on one slide → it shrinks to fit; below half size it says <b>overfull</b>.</li>
      <li>Mistakes are listed under the code in plain words; click one to jump to its line. The other slides keep showing.</li>
      <li>Pictures and videos are kept in your notes file (videos over 10 MB may go to your access folder). Right-click a slide in the
        strip to copy / paste it — also into another deck.</li>
    </ul>
  </div>`;
}
