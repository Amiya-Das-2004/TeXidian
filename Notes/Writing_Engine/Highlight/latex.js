// latex.js — colours for LaTeX code (equation block now; later the code block's "LaTeX" language).
// highlightLatex(text) → HTML with <span class="hl-…">. The colours are below (LATEX_HIGHLIGHT_CSS);
// in the Customization step they become changeable (Customization.json).
//   \begin{…} \end{…} → hl-env · \commands → hl-cmd · \\ & ^ _ $ → hl-op · { } → hl-brace
//   [ ] ( ) → hl-bracket · numbers → hl-num · % comments → hl-comment

export const LATEX_HIGHLIGHT_CSS = `
  .hl-env { color: #c084fc; font-weight: 600; }
  .hl-cmd { color: #38bdf8; }
  .hl-op { color: #f472b6; }
  .hl-brace { color: #fbbf24; }
  .hl-bracket { color: #a3a3a3; }
  .hl-num { color: #4ade80; }
  .hl-comment { color: #6b7280; font-style: italic; }
  [data-theme="light"] .hl-env { color: #7c3aed; }
  [data-theme="light"] .hl-cmd { color: #0369a1; }
  [data-theme="light"] .hl-op { color: #be185d; }
  [data-theme="light"] .hl-brace { color: #b45309; }
  [data-theme="light"] .hl-bracket { color: #57534e; }
  [data-theme="light"] .hl-num { color: #15803d; }
  [data-theme="light"] .hl-comment { color: #6b7280; }
`;

function hlEscape(text) {
  return String(text).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}

const HL_TOKENS = /(%[^\n]*)|(\\(?:begin|end)\{[^}\n]*\})|(\\\\|\\[a-zA-Z@]+\*?|\\[^a-zA-Z\s])|([{}])|([[\]()])|(\d+(?:\.\d+)?)|([&^_$])/g;

export function highlightLatex(text) {
  let out = '';
  let last = 0;
  String(text).replace(HL_TOKENS, (m, comment, env, cmd, brace, bracket, num, op, at) => {
    out += hlEscape(text.slice(last, at));
    const cls = comment ? 'hl-comment' : env ? 'hl-env' : cmd ? (m === '\\\\' ? 'hl-op' : 'hl-cmd')
      : brace ? 'hl-brace' : bracket ? 'hl-bracket' : num ? 'hl-num' : 'hl-op';
    out += `<span class="${cls}">${hlEscape(m)}</span>`;
    last = at + m.length;
    return m;
  });
  return out + hlEscape(String(text).slice(last));
}
