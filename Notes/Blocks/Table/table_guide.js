// table_guide.js — how to write a table (owner, 2026-12-22; replaces the old built-in templates). Shown in
// the "?" box's "Tables" tab (Floating_Toolbar/shortcuts_help.js): one small example per idea — what it
// does, its code with a Copy button, and the table it draws. Every example is drawn by the table reader
// (table_parser.js), so what you see is what that code gives.

export const TABLE_GUIDE = [
  ['Markdown table', 'Rows of cells between "|". The second line (---) separates the header; ":--" left, ":-:" centre, "--:" right.',
    '| Item | Qty | Price |\n| :-- | :-: | --: |\n| Pens | 4 | 2.50 |\n| Ink | 1 | 9.00 |'],
  ['LaTeX table', '\\begin{tabular}{lcr} — one letter per column: l left, c centre, r right. "&" goes to the next cell, "\\\\" ends a row.',
    '\\begin{tabular}{lcr}\n  Name & Count & Value \\\\\n  Alpha & 3 & 1.5 \\\\\n  Beta  & 7 & 2.0 \\\\\n\\end{tabular}'],
  ['Lines', '"|" between the column letters draws vertical lines; \\hline draws a line across.',
    '\\begin{tabular}{|l|c|r|}\n  \\hline\n  Name & Count & Value \\\\\n  \\hline\n  Alpha & 3 & 1.5 \\\\\n  Beta  & 7 & 2.0 \\\\\n  \\hline\n\\end{tabular}'],
  ['Book style', '\\toprule, \\midrule, \\bottomrule: thick top and bottom lines, a thin one under the header.',
    '\\begin{tabular}{lcc}\n  \\toprule\n  Law & Field & Equation \\\\\n  \\midrule\n  Gauss & Electric & $\\nabla \\cdot \\mathbf{E} = \\rho / \\varepsilon_0$ \\\\\n  Faraday & Induction & $\\nabla \\times \\mathbf{E} = -\\partial_t \\mathbf{B}$ \\\\\n  \\bottomrule\n\\end{tabular}'],
  ['One cell across columns', '\\multicolumn{2}{c}{text}: the cell spans 2 columns, centred.',
    '\\begin{tabular}{|l|c|c|}\n  \\hline\n  & \\multicolumn{2}{c|}{Sales} \\\\\n  \\hline\n  Region & Q1 & Q2 \\\\\n  \\hline\n  North & 240 & 285 \\\\\n  \\hline\n\\end{tabular}'],
  ['One cell down rows', '\\multirow{2}{*}{text}: the cell spans 2 rows (leave that cell empty in the next row). \\cline{2-3}: a line under columns 2 to 3.',
    '\\begin{tabular}{|l|l|r|}\n  \\hline\n  \\multirow{2}{*}{Fruit} & Apple & 3 \\\\\n  \\cline{2-3}\n  & Pear & 5 \\\\\n  \\hline\n\\end{tabular}'],
  ['Maths, bold and italic', '$…$ for maths in a cell; \\textbf{…} bold, \\textit{…} italic (or **bold**, *italic*).',
    '\\begin{tabular}{lc}\n  \\textbf{Rule} & \\textbf{Formula} \\\\\n  Power & $\\frac{d}{dx} x^n = n x^{n-1}$ \\\\\n  \\textit{Chain} & $\\frac{d}{dx} f(g(x)) = f\'(g(x))\\, g\'(x)$ \\\\\n\\end{tabular}'],
  ['Colours', '\\rowcolor{colour} colours a row; \\cellcolor{colour} one cell.',
    '\\begin{tabular}{|c|c|}\n  \\hline\n  \\rowcolor{gray!20} $p$ & $\\neg p$ \\\\\n  \\hline\n  T & \\cellcolor{red!20} F \\\\\n  F & \\cellcolor{green!20} T \\\\\n  \\hline\n\\end{tabular}'],
  ['Fixed column widths', 'p{3cm}: a column 3 cm wide (also mm, pt, px); long text wraps inside it.',
    '\\begin{tabular}{|p{3cm}|p{6cm}|}\n  \\hline\n  Name & Description \\\\\n  \\hline\n  Alpha & A longer text that wraps inside its 6 cm column \\\\\n  \\hline\n\\end{tabular}'],
  ['Widths as parts of the page', 'p{0.3\\linewidth}: 30 % of the width (here 30 : 70).',
    '\\begin{tabular}{|p{0.3\\linewidth}|p{0.7\\linewidth}|}\n  \\hline\n  Name & Description \\\\\n  \\hline\n  Alpha & Takes 70 % of the width \\\\\n  \\hline\n\\end{tabular}'],
  ['Equal columns, full width', '\\begin{tabularx}{\\linewidth}{…} with X columns: they share the whole width equally.',
    '\\begin{tabularx}{\\linewidth}{|X|X|X|}\n  \\hline\n  A & B & C \\\\\n  \\hline\n\\end{tabularx}'],
  ['Unequal shares (ratio)', '>{\\hsize=0.67\\hsize}X: this X column\'s share; the shares add up to the number of X columns (0.67 + 1.33 = 2 → 1 : 2).',
    '\\begin{tabularx}{\\linewidth}{|>{\\hsize=0.67\\hsize}X|>{\\hsize=1.33\\hsize}X|}\n  \\hline\n  Short & Wide \\\\\n  \\hline\n\\end{tabularx}'],
  ['A caption', 'Put the tabular inside \\begin{table} … \\end{table} with \\caption{…}.',
    '\\begin{table}\n  \\caption{Measured values}\n  \\begin{tabular}{lr}\n    Mass & 2.0 kg \\\\\n    Speed & 3.1 m/s \\\\\n  \\end{tabular}\n\\end{table}'],
];

export const TABLE_GUIDE_CSS = `
  .tg-box { display: flex; flex-direction: column; gap: 12px; }
  .tg-item { border: 1px solid var(--border); border-radius: 10px; padding: 10px; background: var(--card); }
  .tg-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
  .tg-head b { font: 700 13px var(--font-ui); color: var(--text); }
  .tg-head button { height: 24px; padding: 0 10px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface); color: var(--text-secondary); font: 600 11px var(--font-ui); cursor: pointer; }
  .tg-head button:hover { border-color: var(--accent); color: var(--accent); }
  .tg-what { font: 12px var(--font-ui); color: var(--text-secondary); margin-bottom: 8px; }
  .tg-pair { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; align-items: start; }
  @media (max-width: 640px) { .tg-pair { grid-template-columns: 1fr; } }
  .tg-code { margin: 0; padding: 8px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); font: 11.5px/1.5 var(--font-code);
    color: var(--text-secondary); white-space: pre-wrap; overflow-x: auto; }
  .tg-out { min-width: 0; font-size: 13px; }
`;

function guideEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// The guide's HTML. preview(code) → the drawn table's HTML. Copy buttons carry data-guide-copy="<index>".
export function tableGuideHtml(preview) {
  return `<div class="tg-box">${TABLE_GUIDE.map(([name, what, code], i) => `<div class="tg-item">
      <div class="tg-head"><b>${guideEscape(name)}</b><button type="button" data-guide-copy="${i}">Copy</button></div>
      <div class="tg-what">${guideEscape(what)}</div>
      <div class="tg-pair"><pre class="tg-code">${guideEscape(code)}</pre><div class="tg-out blk-table-view">${preview(code)}</div></div></div>`).join('')}</div>`;
}
