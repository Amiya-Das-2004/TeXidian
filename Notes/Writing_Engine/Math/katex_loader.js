// katex_loader.js — starts KaTeX (stored as text in katex_source.js, so it works offline).
// The first time maths is drawn: runs KaTeX + its chemistry add-on (\ce, \pu) and adds its CSS
// (fonts inside). After that window.katex is ready. Only math_engine.js uses this.

import { KATEX_JS, KATEX_MHCHEM_JS, KATEX_CSS } from './katex_source.js';

let katexLoaded = null;

export function getKatex() {
  if (katexLoaded) return katexLoaded;
  if (!window.katex) new Function(KATEX_JS)();            // KaTeX puts itself on window.katex
  if (window.katex && !window.katex.__txMhchem) {
    new Function(KATEX_MHCHEM_JS)();                       // adds \ce and \pu to it
    window.katex.__txMhchem = true;
  }
  if (!document.getElementById('katex-style')) {
    const style = document.createElement('style');
    style.id = 'katex-style';
    style.textContent = KATEX_CSS;
    document.head.appendChild(style);
  }
  katexLoaded = window.katex;
  return katexLoaded;
}
