// math_macros.js — the maths macros, collected from three places (later ones win):
//   1. TeXidian's built-in ones (below; from the old app)
//   2. your notes file's macros (globalMacros.equation: \newcommand lines; the ∑ Macros window, Notes/Macros/)
//   3. the add-ons (math_addons.js, e.g. \cancelto; later from Customization.json)
// They are read into one table once, and again only when that text changes.
// TeXidian's own extras inside maths — \cite{key}, \fig{tag}, \eq{label} — are shown as simple
// badges for now; the Library and numbering steps make them real.

import { NotesState } from '../../../src/Notes_Data/notes_state.js';
import { mathAddonMacros } from './math_addons.js';

const MATH_BUILTIN_MACROS = {
  '\\dddot': '\\overset{\\dots}{#1}',
  '\\ddddot': '\\overset{\\dots\\dots}{#1}',
  '\\bm': '\\boldsymbol{#1}',
  '\\argmax': '\\operatorname*{argmax}',
  '\\argmin': '\\operatorname*{argmin}',
  // stand-ins until the Library / numbering steps
  '\\cite': '\\htmlClass{tx-math-cite}{\\text{[#1]}}',
  '\\fig': '\\htmlClass{tx-math-ref}{\\text{Fig. #1}}',
  '\\eq': '\\htmlClass{tx-math-ref}{\\text{(#1)}}',
};

let macrosKey = null;
let macrosTable = {};

// Split definition text into single definitions (a definition can run over several lines)
function macrosSplit(text) {
  const out = [];
  let cur = '';
  let depth = 0;
  String(text || '').split('\n').forEach((line) => {
    if (!cur && !line.trim()) return;
    cur += (cur ? '\n' : '') + line;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '\\') { i++; continue; }
      if (line[i] === '%') break; // a comment
      if (line[i] === '{') depth++;
      if (line[i] === '}') depth--;
    }
    if (depth <= 0) { out.push(cur); cur = ''; depth = 0; }
  });
  if (cur.trim()) out.push(cur);
  return out;
}

let macrosSkipped = []; // [{ def, why }] the file's lines KaTeX could not read (the Macros window lists them)
export function skippedMathMacros() {
  return macrosSkipped.slice();
}

// The macros table for KaTeX (a fresh copy each time, so one formula can't change it for others)
export function getMathMacros(katex, prepare) {
  const fileText = NotesState.globalMacros && typeof NotesState.globalMacros.equation === 'string' ? NotesState.globalMacros.equation : '';
  const addonText = mathAddonMacros();
  const key = `${fileText}\u0000${addonText}\u0000${prepare('{a|b}')}`; // (the theme picks light|dark colours)
  if (key !== macrosKey) {
    macrosKey = key;
    const table = { ...MATH_BUILTIN_MACROS };
    macrosSkipped = [];
    // each definition on its own, so one mistake doesn't stop the rest; a second definition of
    // the same name replaces the first (\newcommand → \renewcommand)
    [...macrosSplit(fileText), ...macrosSplit(addonText)].forEach((def) => {
      // inside a definition "#" means "argument", so a colour like #dc2626 is written ##dc2626
      const once = (d) => katex.renderToString(prepare(d).replace(/#([0-9a-fA-F]{3,8})(?=[}|])/g, '##$1'),
        { macros: table, globalGroup: true, throwOnError: true, trust: true, strict: 'ignore' });
      try { once(def); } catch (e) {
        try { once(def.replace(/\\newcommand/g, '\\renewcommand')); } catch (e2) {
          const why = [e, e2].map(x => String((x && x.message) || x).replace(/^KaTeX parse error:\s*/, '')).find(m => !/already defined|does not yet exist|not yet defined/i.test(m)) || String(e2.message || e2);
          macrosSkipped.push({ def: def.trim(), why });
        }
      }
    });
    macrosTable = table;
  }
  return { ...macrosTable };
}
