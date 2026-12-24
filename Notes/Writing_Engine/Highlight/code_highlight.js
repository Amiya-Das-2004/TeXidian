// code_highlight.js — colours for the code block (step 10a). Built in, works offline (the old app
// loaded highlight.js from the internet; owner: own highlighters instead).
// Languages: Plain (no colours), Python, Bash, LaTeX (Highlight/latex.js). Old notes may name others
// (javascript, c …): they show as Plain until a highlighter exists; their stored name is kept.
// Own highlighters (step 10b): a built-in one + extra words with their colours, from Customization.json:
//   { key, name, base: 'python' | 'bash' | 'latex' | 'plain', words: [{ word, color (dark theme), colorLight }] };
//   the colour follows the theme by itself (CSS), like the built-in ones.
// highlightCode(text, language, customList) → HTML with <span class="hl-…">.

import { highlightLatex, LATEX_HIGHLIGHT_CSS } from './latex.js';
import { mirrorColour } from '../../../src/Common/half_colour_picker.js';

export const CODE_HIGHLIGHT_CSS = `
  .hl-kw { color: #c084fc; font-weight: 600; }
  .hl-str { color: #4ade80; }
  .hl-fn { color: #38bdf8; }
  .hl-var { color: #fbbf24; }
  .hl-deco { color: #f472b6; }
  .hl-flag { color: #f472b6; }
  .hl-own { color: var(--hl-dark); }                         /* your own words: dark / light theme colour */
  [data-theme="light"] .hl-own { color: var(--hl-light); }
  [data-theme="light"] .hl-kw { color: #7c3aed; }
  [data-theme="light"] .hl-str { color: #15803d; }
  [data-theme="light"] .hl-fn { color: #0369a1; }
  [data-theme="light"] .hl-var { color: #b45309; }
  [data-theme="light"] .hl-deco, [data-theme="light"] .hl-flag { color: #be185d; }
${LATEX_HIGHLIGHT_CSS}
`;

const CODE_RULES = {
  python: {
    comment: /#[^\n]*/,
    string: /[rbfuRBFU]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)/,
    extra: [['hl-deco', /@[A-Za-z_][\w.]*/]],
    keywords: 'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case self',
    builtins: 'print len range int float str list dict set tuple bool type isinstance enumerate zip map filter sorted sum min max abs open input super object round any all iter next reversed format repr hash id dir vars getattr setattr hasattr Exception ValueError TypeError KeyError IndexError',
  },
  // JavaScript, and the HTML around it (the 3D block's code; owner, 2026-12-24)
  javascript: {
    comment: /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|<!--[\s\S]*?(?:-->|$)/,
    string: /`(?:\\.|[^`\\])*`?|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?/,
    extra: [['hl-fn', /<\/?[A-Za-z][\w-]*|\/?>/], ['hl-var', /[A-Za-z_$][\w$-]*(?=\s*=(?!=))/]],
    keywords: 'const let var function return if else for while do break continue new class extends import from export default async await of in try catch finally throw typeof instanceof this null undefined true false switch case',
    builtins: 'THREE Math console document window scene camera renderer controls lights ui onFrame view requestAnimationFrame Array Object Number String Date JSON',
  },
  // SVG / XML (owner, 2026-12-24): tags, attribute names, "values", <!-- comments -->, &entities;
  xml: {
    comment: /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[[\s\S]*?(?:\]\]>|$)/,
    string: /"[^"]*"?|'[^']*'?/,
    extra: [['hl-fn', /<\/?[A-Za-z_][\w:.-]*|\/?>|<\?[\w-]*|\?>/], ['hl-var', /[A-Za-z_][\w:.-]*(?=\s*=)/], ['hl-deco', /&#?\w+;/]],
    keywords: '',
    builtins: '',
  },
  bash: {
    comment: /(?:^|(?<=\s))#[^\n]*/,
    string: /"(?:\\.|[^"\\])*"?|'[^']*'?/,
    extra: [['hl-var', /\$\{[^}\n]*\}?|\$[A-Za-z_]\w*|\$[0-9#?@*$!-]/], ['hl-flag', /(?<=\s)--?[A-Za-z][\w-]*/]],
    keywords: 'if then else elif fi for while until do done case esac in function return break continue local export readonly declare unset shift select time',
    builtins: 'echo printf cd ls pwd cat grep sed awk find xargs sort uniq head tail cut tr wc mkdir rmdir rm cp mv touch chmod chown ln source exit test read kill ps sudo apt git curl wget tar zip unzip python python3 pip npm node make ssh scp',
  },
};

// Old notes' language names → ours
const CODE_ALIASES = { svg: 'xml', xhtml: 'xml', js: 'javascript', html: 'javascript', mjs: 'javascript', py: 'python', python3: 'python', sh: 'bash', shell: 'bash', zsh: 'bash', console: 'bash', tex: 'latex', text: 'plain', txt: 'plain', '': 'plain' };

export const CODE_LANGUAGES = [['plain', 'Plain'], ['python', 'Python'], ['javascript', 'JavaScript'], ['xml', 'SVG / XML'], ['bash', 'Bash'], ['latex', 'LaTeX']];

// The highlighter a stored language name uses: a built-in key, or a custom one ({ … } from the list)
export function codeLanguageInfo(language, customList = []) {
  const name = String(language || '').trim();
  const custom = (customList || []).find(c => c && (c.key === name || c.name === name));
  if (custom) return { key: custom.key, label: custom.name, base: codeBaseKey(custom.base), custom };
  const key = codeBaseKey(name.toLowerCase());
  const label = (CODE_LANGUAGES.find(([k]) => k === key) || [key, name || 'Plain'])[1];
  return { key, label: key === 'plain' && name && !CODE_ALIASES[name.toLowerCase()] ? name : label, base: key, custom: null };
}

function codeBaseKey(name) {
  const k = CODE_ALIASES[name] !== undefined ? CODE_ALIASES[name] : name;
  return CODE_RULES[k] || k === 'latex' ? k : 'plain';
}

function codeEscape(text) {
  return String(text).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}

// Rules → one big pattern; each match is coloured by which part matched
function codeTokenize(text, rules, extraWords) {
  const parts = [['hl-comment', rules.comment], ['hl-str', rules.string], ...(rules.extra || []), ['hl-num', /\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b/], ['word', /[A-Za-z_][\w]*/]];
  const re = new RegExp(parts.map(([, r]) => `(${r.source})`).join('|'), 'gm');
  const kw = new Set(rules.keywords.split(' '));
  const fn = new Set(rules.builtins.split(' '));
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (!m[0]) { re.lastIndex++; continue; }
    out += codeEscape(text.slice(last, m.index));
    const i = m.slice(1).findIndex(g => g !== undefined);
    let cls = parts[i][0];
    let style = '';
    if (cls === 'word') {
      if (extraWords.has(m[0])) { cls = ''; style = extraWords.get(m[0]); } else cls = kw.has(m[0]) ? 'hl-kw' : fn.has(m[0]) ? 'hl-fn' : '';
    }
    out += cls ? `<span class="${cls}">${codeEscape(m[0])}</span>`
      : style ? `<span class="hl-own" style="--hl-dark:${codeEscape(style.dark)};--hl-light:${codeEscape(style.light)}">${codeEscape(m[0])}</span>` : codeEscape(m[0]);
    last = m.index + m[0].length;
  }
  return out + codeEscape(text.slice(last));
}

// Text → coloured HTML for a language (a stored name; custom highlighters from Customization.json)
export function highlightCode(text, language, customList = []) {
  const info = codeLanguageInfo(language, customList);
  const okHex = v => /^#[0-9a-f]{6}$/i.test(v || '');
  const extra = new Map(((info.custom && info.custom.words) || []).filter(w => w && w.word).map((w) => {
    const dark = okHex(w.color) ? w.color : '#f59e0b';
    return [String(w.word), { dark, light: okHex(w.colorLight) ? w.colorLight : mirrorColour(dark) }];
  }));
  if (info.base === 'latex' && !extra.size) return highlightLatex(text);
  const rules = CODE_RULES[info.base] || { comment: /(?!)/, string: /(?!)/, keywords: '', builtins: '' };
  if (info.base === 'plain' && !extra.size) return codeEscape(text);
  if (info.base === 'latex') return codeTokenize(text, { comment: /%[^\n]*/, string: /(?!)/, extra: [['hl-cmd', /\\[A-Za-z@]+\*?/]], keywords: '', builtins: '' }, extra);
  return codeTokenize(text, rules, extra);
}
