// tikz_engine.js — draws TikZ with mp-tikz-wasm (owner, 2026-12-24): the real pdfTeX / LuaTeX + dvisvgm of
// TeX Live 2025 compiled for the browser (github.com/jmckalex/mp-tikz-wasm, LGPL / GPL; its licences are in
// TikZ_Engine/). So TikZ, every TikZ library, pgfplots, tikz-cd, tikz-3dplot, circuitikz, chemfig, spath3,
// graph drawing (LuaTeX, picked by itself) … work as in Overleaf.
//   · The engine lives on this site: TikZ_Engine/dist/ (put there by the "Install the TikZ engine" GitHub
//     action, TikZ_Engine/README.md). Loaded only when a diagram has to be drawn; the browser keeps its
//     files (≈ 5 MB for the first diagram), so later drawings are quick.
//   · Every TikZ block keeps its last good picture (tikz_block.js), so reading a note never needs it.
//   · Diagrams are drawn one at a time.
// tikzDocument(code) → the whole LaTeX document · tikzKey(code) → the picture's key (code changed?)
// tikzDraw(code) → { svg } or { error, line } · tikzEngineState() → 'unknown' | 'ready' | 'missing' | 'offline-file'
//   · The notes file's TikZ lines (∑ Macros window: \usetikzlibrary, \tikzset …) go before every picture's own
//     lines; they are part of the key, so after they change each picture is drawn again once.

import { NotesState } from '../../../src/Notes_Data/notes_state.js';

const TIKZ_ENGINE_PATH = 'TikZ_Engine/dist/index.js';
let tikzEngine = null; // Promise of the MetaPost object
let tikzQueue = Promise.resolve();
let tikzState = 'unknown';

export function tikzEngineState() {
  if (location.protocol === 'file:') return 'offline-file';
  return tikzState;
}

// A whole document stays as written. Otherwise: lines before the picture that belong in the preamble
// (\usepackage, \usetikzlibrary, \tikzset, \definecolor, \newcommand …) go there; the packages a picture
// obviously needs are added (pgfplots for axis, tikz-cd, circuitikz, chemfig, tikz-3dplot).
const TIKZ_PREAMBLE_LINE = /^\s*\\(usepackage|RequirePackage|usetikzlibrary|usepgflibrary|usepgfplotslibrary|usegdlibrary|tikzset|pgfplotsset|definecolor|colorlet|newcommand|renewcommand|providecommand|DeclareMathOperator|def|let|tdplotsetmaincoords|ctikzset|setchemfig|pgfdeclare\w*|newlength|setlength)\b/;

// The notes file's TikZ lines (globalMacros.tikz, the ∑ Macros window): before every picture (owner, 2026-12-24)
function tikzFilePreamble() {
  const t = NotesState.globalMacros && typeof NotesState.globalMacros.tikz === 'string' ? NotesState.globalMacros.tikz : '';
  return t.replace(/\r\n?/g, '\n').trim();
}

export function tikzDocument(code) {
  const src = String(code || '').replace(/\r\n?/g, '\n');
  if (/\\documentclass/.test(src)) return src;
  const filePre = tikzFilePreamble();
  const lines = src.split('\n');
  const pre = [];
  const body = [];
  let inBody = false;
  let depth = 0; // a preamble command running over several lines ({ … })
  lines.forEach((line) => {
    if (!inBody && (depth > 0 || TIKZ_PREAMBLE_LINE.test(line) || /^\s*(%.*)?$/.test(line))) {
      pre.push(line);
      const clean = line.replace(/\\[{}]/g, '').replace(/%.*/, '');
      depth += (clean.match(/\{/g) || []).length - (clean.match(/\}/g) || []).length;
      if (depth < 0) depth = 0;
      return;
    }
    inBody = true;
    body.push(line);
  });
  let text = body.join('\n').trim();
  const all = src;
  const has = re => re.test(all);
  const ownPicture = /^\s*(\\begin\{(tikzcd|circuitikz)\}|\\chemfig\b|\\schemestart\b)/.test(text);
  const isPicture = ownPicture || /\\begin\{tikzpicture\}|\\tikz\b/.test(text);
  if (!isPicture && text) text = `\\begin{tikzpicture}\n${text}\n\\end{tikzpicture}`;
  const need = [];
  const wants = (pkg, re) => { if (has(re) && !new RegExp(`\\\\usepackage(\\[[^\\]]*\\])?\\{[^}]*\\b${pkg}\\b`).test(all)) need.push(pkg); };
  wants('pgfplots', /\\begin\{(axis|semilogxaxis|semilogyaxis|loglogaxis|polaraxis|groupplot)\}|\\addplot/);
  wants('tikz-cd', /\\begin\{tikzcd\}/);
  wants('circuitikz', /\\begin\{circuitikz\}|\\ctikzset/);
  wants('chemfig', /\\chemfig\b|\\schemestart\b/);
  wants('tikz-3dplot', /\\tdplot/);
  wants('amsmath', /\\(text|align|dfrac|tfrac|binom)\b/);
  const compat = need.includes('pgfplots') && !/\\pgfplotsset\{[^}]*compat/.test(all) ? ['\\pgfplotsset{compat=1.18}'] : [];
  return [
    ownPicture ? '\\documentclass[border=2pt]{standalone}\n\\usepackage{tikz}' : '\\documentclass[tikz,border=2pt]{standalone}',
    ...(need.length ? [`\\usepackage{${need.join(',')}}`] : []),
    ...compat,
    ...(filePre ? [filePre] : []),
    ...pre.filter(l => l.trim()),
    '\\begin{document}',
    text,
    '\\end{document}',
  ].join('\n');
}

// The picture's key: the drawn document (a small hash), so a picture is redrawn only when its code changed
export function tikzKey(code) {
  const s = `mptikz1|${tikzDocument(code)}`;
  let h1 = 0x811c9dc5;
  let h2 = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = (Math.imul(h2, 31) + c) >>> 0;
  }
  return `${h1.toString(36)}${h2.toString(36)}${s.length.toString(36)}`;
}

function tikzLoad() {
  if (tikzEngine) return tikzEngine;
  const url = new URL(TIKZ_ENGINE_PATH, document.baseURI).href;
  tikzEngine = (async () => {
    const lib = await import(url);
    const MetaPost = lib.MetaPost || (lib.default && lib.default.MetaPost);
    const mp = await MetaPost.create({ tex: 'latex', cache: 'indexeddb', prefetch: ['latex'], logLevel: 'silent', timeoutMs: 60000 });
    tikzState = 'ready';
    return mp;
  })();
  tikzEngine.catch(() => { tikzState = 'missing'; tikzEngine = null; });
  return tikzEngine;
}

// TeX's messages → one short line (and the line of your code it points at, when it says)
function tikzError(result) {
  const d = (result && Array.isArray(result.diagnostics) ? result.diagnostics : []).find(x => x.severity === 'error') || null;
  const msg = d ? String(d.message || '').trim() : '';
  const log = String((result && (result.texLog || result.log)) || '');
  const bang = log.split('\n').find(l => l.startsWith('! ')) || '';
  const missing = (msg + log).match(/File `([^']+\.(sty|tex|code\.tex))' not found/);
  if (missing) return { error: `The package / library file “${missing[1]}” is not in the engine.`, line: 0 };
  const text = msg || bang.replace(/^!\s*/, '') || 'TeX stopped with an error.';
  return { error: text.split('\n')[0].slice(0, 300), line: d && d.line ? d.line : 0 };
}

export function tikzDraw(code) {
  const job = tikzQueue.then(async () => {
    if (location.protocol === 'file:') return { error: 'Drawing needs the website (or a local server): a file opened from the computer can\'t run the TikZ engine. Saved pictures still show.', offline: true };
    let mp;
    try { mp = await tikzLoad(); } catch (err) {
      return { error: navigator.onLine === false
        ? 'You are offline — the TikZ engine can\'t load. Saved pictures still show.'
        : 'The TikZ engine is not installed on this site yet (see TikZ_Engine/README.md).', missing: true };
    }
    try {
      const doc = tikzDocument(code);
      const result = await mp.latex(doc, { engine: 'auto', fonts: 'paths' });
      if (result && result.status !== 'error' && result.status !== 'fatal' && result.pages && result.pages[0]) return { svg: result.pages[0] };
      const bad = tikzError(result);
      if (bad.line) { // the document's line → the same line in your code (0 when it isn't yours)
        const text = (doc.split('\n')[bad.line - 1] || '').trim();
        bad.line = text ? String(code).split('\n').findIndex(l => l.trim() === text) + 1 : 0;
      }
      return bad;
    } catch (err) {
      return { error: `The engine stopped: ${String(err && err.message ? err.message : err).slice(0, 200)}` };
    }
  });
  tikzQueue = job.catch(() => {});
  return job;
}
