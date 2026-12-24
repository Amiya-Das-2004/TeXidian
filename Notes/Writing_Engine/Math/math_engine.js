// math_engine.js — the one door for drawing maths. Everything that shows maths calls renderMath().
// Engine: KaTeX 0.19.1, stored inside TeXidian (offline). Other engines (e.g. Temml, for more maths
// styles) can be added here later; nothing else needs to change (decided with the owner).
// - Macros: math_macros.js. Add-ons such as \cancelto: math_addons.js.
// - \textcolor{#dc2626|#f87171}{…}: two colours = light mode | dark mode (from the old app).
// - Links: \href{https://…}{text} and \url{https://…} work (only http/https).
// - A mistake never turns correct maths red (owner, step 8e): renderMathKeep() shows the last good
//   drawing (faded) when it knows one, draws a many-row equation row by row so only the broken row
//   is marked, and otherwise shows the TeX in amber. KaTeX's message is given back for the badge.

import { getKatex } from './katex_loader.js';
import { getMathMacros } from './math_macros.js';
import { startMathAddons } from './math_addons.js';
import { getTheme } from '../../../src/Theme/theme.js';

export const MATH_ENGINE = 'katex';

const MATH_CSS = `
  .fmt-math .katex { font-size: 1.05em; }
  .blk-eq-view .katex-display { margin: 0.2em 0; }
  .blk-eq-view .katex { font-size: 1.12em; }
  .math-error { color: #d97706; font-family: var(--font-code); font-size: 0.9em; white-space: pre-wrap; }
  [data-theme="light"] .math-error { color: #b45309; }
  .math-last { opacity: 0.6; }
  .math-row-bad { outline: 1px dashed rgba(245, 158, 11, 0.6); outline-offset: 2px; border-radius: 4px; }
  .math-inline-warn { color: #f59e0b; font: 700 0.75em var(--font-ui); vertical-align: super; margin-left: 1px; cursor: help; }
  [data-theme="light"] .math-inline-warn { color: #b45309; }
  .tx-math-cite, .tx-math-ref, .note-fig-citation, .tx-cite { color: #38bdf8; }
  .tx-cite { cursor: pointer; }
  .tx-cite.is-missing { color: #ef4444; }
  .note-fig-citation { cursor: pointer; }
  .note-fig-citation.is-missing { color: var(--text-dim); }
  .katex a { color: var(--accent); }
`;

function mathEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// \fig{tag} → "[Fig. 3]" for the open note's figure with that tag (the block editor tells us the tags:
// setActiveFigureTags); a click on it goes to the figure (reading mode; editing: Ctrl+click). Old app's way.
let mathFigureTags = new Map(); // tag → { label, blockId }
export function setActiveFigureTags(map) {
  mathFigureTags = map instanceof Map ? map : new Map();
}
// \eq{tag} → "Eq. 2" / "Eq. 2a" (a line's \label), \eqref{tag} → "(2)" — the open note's equations
// (setActiveEquationTags); a click goes to the equation, like figures (owner, 2026-12-22)
let mathEquationTags = new Map(); // tag → { label, blockId }
export function setActiveEquationTags(map) {
  mathEquationTags = map instanceof Map ? map : new Map();
}
function mathEqRefs(tex) {
  return String(tex).replace(/\\(eqref|eq)\{\s*([a-zA-Z0-9_\-.:]+)\s*\}/g, (m, kind, rawTag) => {
    const norm = rawTag.toLowerCase();
    const hit = mathEquationTags.get(norm);
    const num = hit && hit.label ? hit.label : rawTag;
    const text = kind === 'eqref' ? `(${num})` : `Eq. ${num}`;
    return `\\htmlData{eq-target=${norm}}{\\htmlClass{note-fig-citation${hit && hit.label ? '' : ' is-missing'}}{\\text{${text}}}}`;
  });
}
// \table{tag} → "Table 2" (setActiveTableTags), a click goes to the table (owner, 2026-12-22)
let mathTableTags = new Map();
export function setActiveTableTags(map) {
  mathTableTags = map instanceof Map ? map : new Map();
}
function mathTableRefs(tex) {
  return String(tex).replace(/\\table\{\s*([a-zA-Z0-9_\-.:]+)\s*\}/g, (m, rawTag) => {
    const norm = rawTag.toLowerCase();
    const hit = mathTableTags.get(norm);
    const text = `Table ${hit && hit.label ? hit.label : rawTag}`;
    return `\\htmlData{tab-target=${norm}}{\\htmlClass{note-fig-citation${hit && hit.label ? '' : ' is-missing'}}{\\text{${text}}}}`;
  });
}
function mathFigRefs(tex) {
  return mathTableRefs(mathEqRefs(tex)).replace(/\\fig\{\s*([a-zA-Z0-9_\-.:]+)\s*\}/g, (m, rawTag) => {
    const norm = rawTag.toLowerCase();
    const hit = mathFigureTags.get(norm);
    const text = hit && hit.label ? `Fig. ${hit.label}` : `Fig. ${rawTag}`; // (no brackets: owner)
    return `\\htmlData{fig-target=${norm}}{\\htmlClass{note-fig-citation${hit ? '' : ' is-missing'}}{\\text{${text}}}}`;
  });
}

// $\cite{key}$ / $\cite{a,b}$ → "[1]", "[1–3]", "(Einstein et al., 1935)" — the open note's citations
// (Library/cite_render.js, set by the block editor: setActiveCitations); a click opens a small card about the
// paper(s) (setCiteClickHandler; reading mode: a click, editing: Ctrl+click). Library step 2 (owner, 2026-12-24).
let mathCiteLabel = null; // (keys) → { text, missing }
let mathCiteClick = null; // (keys, element) → opens the card
export function setActiveCitations(fn) {
  mathCiteLabel = typeof fn === 'function' ? fn : null;
}
export function setCiteClickHandler(fn) {
  mathCiteClick = typeof fn === 'function' ? fn : null;
}
function mathCiteRefs(tex) {
  return String(tex).replace(/\\cite\{([^{}]*)\}/g, (m, raw) => {
    const keys = raw.split(',').map(k => k.trim()).filter(Boolean);
    if (!keys.length) return m;
    const res = mathCiteLabel ? mathCiteLabel(keys) : { text: `[${keys.join(', ')}]`, missing: false };
    const shown = res.text.replace(/[\\{}$%#_&^~]/g, c => (c === '\\' ? '' : c === '~' ? ' ' : c === '^' ? '' : `\\${c}`));
    const data = keys.map(k => k.replace(/[^A-Za-z0-9_:.\-]/g, '')).join('+');
    return `\\htmlData{cite-keys=${data}}{\\htmlClass{tx-cite${res.missing ? ' is-missing' : ''}}{\\text{${shown}}}}`;
  });
}

// Light|dark colour pairs → the one for the current theme
function mathPrepare(tex) {
  const dark = getTheme() === 'dark';
  return mathCiteRefs(mathFigRefs(tex)).replace(/(#[0-9a-fA-F]{3,8}|[a-zA-Z]+)\|(#[0-9a-fA-F]{3,8}|[a-zA-Z]+)(?=\})/g, (_, light, darkC) => (dark ? darkC : light));
}

const mathTrust = (ctx) => ctx.command === '\\htmlClass' || ctx.command === '\\htmlData'
  || ((ctx.command === '\\href' || ctx.command === '\\url') && /^https?:/i.test(ctx.url || ''));

let mathStarted = false;

// TeX → HTML (a string). display = a centred block equation.
export function renderMath(tex, opts = {}) {
  const { html, error } = renderMathKeep(tex, opts);
  return error ? `${html}<span class="math-inline-warn" title="LaTeX incomplete: ${mathEscape(error)}">⚠</span>` : html;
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
    document.addEventListener('click', mathFigClick, true);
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

// ---------- mistakes: keep what was right ----------

// TeX with a mistake → the last TeX that drew well before it (filled while typing; this visit only)
const mathLastGood = new Map();
const MATH_LAST_GOOD_MAX = 300;

// Remember that `badTex` was typed right after `goodTex` (so the good drawing can stand in for it)
export function rememberGoodMath(badTex, goodTex) {
  if (!badTex || !goodTex || badTex === goodTex) return;
  mathLastGood.delete(badTex);
  mathLastGood.set(badTex, goodTex);
  if (mathLastGood.size > MATH_LAST_GOOD_MAX) mathLastGood.delete(mathLastGood.keys().next().value);
}

// The body of a many-row equation: rows split at "\\" (not inside { } or an inner \begin…\end),
// and the \begin{env}{args} around them, if any. null when there is only one row.
function mathRows(tex) {
  let body = String(tex).trim();
  let env = '';
  let args = '';
  const m = /^\\begin\{([a-zA-Z]+\*?)\}((?:\{[^{}]*\})*)/.exec(body);
  if (m) {
    env = m[1]; args = m[2];
    body = body.slice(m[0].length);
    const end = body.lastIndexOf(`\\end{${env}}`);
    if (end >= 0) body = body.slice(0, end);
  }
  // split at "\\"; braces count unless they never close (a row being typed), then only \begin…\end do
  const mathSplitAt = (countBraces) => {
    const rows = [];
    let depth = 0;
    let inner = 0;
    let start = 0;
    for (let i = 0; i < body.length; i++) {
      const c = body[i];
      if (c === '\\') {
        if (body.startsWith('\\begin{', i)) inner++;
        else if (body.startsWith('\\end{', i)) inner = Math.max(0, inner - 1);
        else if (body[i + 1] === '\\' && depth === 0 && inner === 0) { rows.push(body.slice(start, i)); start = i + 2; i++; continue; }
        i++;
      } else if (countBraces && c === '{') depth++;
      else if (countBraces && c === '}') depth = Math.max(0, depth - 1);
    }
    rows.push(body.slice(start));
    return { rows, closed: depth === 0 };
  };
  let { rows, closed } = mathSplitAt(true);
  if (!closed) rows = mathSplitAt(false).rows;
  if (rows.length < 2) return null;
  return { env, args, rows };
}

// TeX → { html, error }, never red over correct maths (see the top of this file).
// lastGoodTex: the caller's own last good TeX for this spot (e.g. the equation being typed).
export function renderMathKeep(tex, { display = false, lastGoodTex = '' } = {}) {
  const res = renderMathResult(tex, { display });
  if (!res.error) return res;
  const good = mathLastGood.get(tex) || lastGoodTex;
  if (good && good !== tex) {
    const g = renderMathResult(good, { display });
    if (!g.error) {
      rememberGoodMath(tex, good);
      return { html: `<span class="math-last">${g.html}</span>`, error: res.error };
    }
  }
  const split = display ? mathRows(tex) : null;
  if (split) {
    let firstError = '';
    const html = split.rows.map((row) => {
      const rowTex = split.env ? `\\begin{${split.env}}${split.args}${row}\\end{${split.env}}` : row;
      const r = renderMathResult(rowTex, { display: true });
      if (!r.error) return `<div class="math-row">${r.html}</div>`;
      if (!firstError) firstError = r.error;
      return `<div class="math-row math-row-bad" title="${mathEscape(r.error)}"><span class="math-error">${mathEscape(row.trim())}</span></div>`;
    }).join('');
    return { html, error: firstError || res.error };
  }
  return res; // nothing good known: the TeX in amber
}

// A click on "[Fig. 3]": scroll to that figure and mark it briefly (reading mode: a click; editing: Ctrl+click)
function mathFigClick(e) {
  const cite = e.target.closest && e.target.closest('[data-cite-keys]');
  if (cite && mathCiteClick) {
    if (cite.closest('[contenteditable="true"]') && !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    e.stopPropagation();
    mathCiteClick(cite.getAttribute('data-cite-keys').split('+').filter(Boolean), cite);
    return;
  }
  const ref = e.target.closest && e.target.closest('[data-fig-target], [data-eq-target], [data-tab-target]');
  if (!ref) return;
  const editing = Boolean(ref.closest('[contenteditable="true"]'));
  if (editing && !(e.ctrlKey || e.metaKey)) return;
  const kind = ref.hasAttribute('data-eq-target') ? 'eq' : (ref.hasAttribute('data-tab-target') ? 'tab' : 'fig');
  const tag = ref.getAttribute(`data-${kind}-target`);
  const fig = document.querySelector(kind === 'fig' ? `.note-page [data-fig-tag="${CSS.escape(tag)}"]` : `.note-page [data-${kind}-tags~="${CSS.escape(tag)}"]`);
  if (!fig) return;
  e.preventDefault();
  e.stopPropagation();
  fig.scrollIntoView({ block: 'center', behavior: 'smooth' });
  fig.style.outline = '2px solid #38bdf8';
  fig.style.outlineOffset = '4px';
  fig.style.borderRadius = '8px';
  setTimeout(() => { fig.style.outline = ''; fig.style.outlineOffset = ''; }, 1800);
}
