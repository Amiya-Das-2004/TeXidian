// math_engine.js — the one door for drawing maths. Everything that shows maths calls renderMath().
// Engine: KaTeX 0.19.1, stored inside TeXidian (offline). Other engines (e.g. Temml, for more maths
// styles) can be added here later; nothing else needs to change (decided with the owner).
// - Macros: math_macros.js. Add-ons such as \cancelto: math_addons.js.
// - \textcolor{#dc2626|#f87171}{…}: two colours = light mode | dark mode (from the old app).
// - Links: \href{https://…}{text} and \url{https://…} work (only http/https).
// - A mistake shows the raw TeX in red, with KaTeX's message when you point at it.

import { getKatex } from './katex_loader.js';
import { getMathMacros } from './math_macros.js';
import { startMathAddons } from './math_addons.js';
import { getTheme } from '../../../src/Theme/theme.js';

export const MATH_ENGINE = 'katex';

const MATH_CSS = `
  .fmt-math .katex { font-size: 1.05em; }
  .blk-eq-view .katex-display { margin: 0.2em 0; }
  .blk-eq-view .katex { font-size: 1.12em; }
  .math-error { color: #ef4444; font-family: var(--font-code); font-size: 0.9em; white-space: pre-wrap; }
  .tx-math-cite, .tx-math-ref { color: #38bdf8; }
  .katex a { color: var(--accent); }
`;

function mathEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// Light|dark colour pairs → the one for the current theme
function mathPrepare(tex) {
  const dark = getTheme() === 'dark';
  return String(tex).replace(/(#[0-9a-fA-F]{3,8}|[a-zA-Z]+)\|(#[0-9a-fA-F]{3,8}|[a-zA-Z]+)(?=\})/g, (_, light, darkC) => (dark ? darkC : light));
}

const mathTrust = (ctx) => ctx.command === '\\htmlClass'
  || ((ctx.command === '\\href' || ctx.command === '\\url') && /^https?:/i.test(ctx.url || ''));

let mathStarted = false;

// TeX → HTML (a string). display = a centred block equation.
export function renderMath(tex, opts = {}) {
  return renderMathResult(tex, opts).html;
}

// TeX → { html, error } — error is KaTeX's message when the TeX has a mistake (else '')
export function renderMathResult(tex, { display = false } = {}) {
  const katex = getKatex();
  if (!mathStarted) {
    mathStarted = true;
    const style = document.createElement('style');
    style.id = 'math-engine-style';
    style.textContent = MATH_CSS;
    document.head.appendChild(style);
    startMathAddons();
  }
  try {
    const html = katex.renderToString(mathPrepare(tex), {
      displayMode: display, throwOnError: true, trust: mathTrust, strict: 'ignore', output: 'htmlAndMathml',
      macros: getMathMacros(katex, mathPrepare),
    });
    return { html, error: '' };
  } catch (e) {
    const error = String(e.message || 'Maths error').replace(/^KaTeX parse error:\s*/, '');
    return { html: `<span class="math-error" title="${mathEscape(error)}">${mathEscape(display ? tex : `$${tex}$`)}</span>`, error };
  }
}
