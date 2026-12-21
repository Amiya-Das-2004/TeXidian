// math_addons.js — maths "add-ons": a command that needs more than a macro.
// Each add-on has:
//   name    — e.g. 'cancelto'
//   macro   — its definition, e.g. \newcommand{\cancelto}[2]{…}
//   css     — styles for the pieces the macro makes
//   layout  — (optional) JavaScript, as text: a function (el) => { … } run on every element that
//             matches `selector` after it is drawn (and again when its size changes)
//   selector
// The defaults are below. In the Customization step they are kept in Customization.json, where
// the owner can change any part or add new add-ons (owner's choice). Until then the defaults are used.
//
// \cancelto{value}{expression}: the expression struck through by a slanted arrow with the value at its tip
// (rebuilt from the old app's Math_Renderer.js, which drew it the same way).

const DEFAULT_MATH_ADDONS = [
  {
    name: 'cancelto',
    macro: '\\newcommand{\\cancelto}[2]{\\htmlClass{lh-cancelto}{\\htmlClass{lh-cancelto-base}{#2}\\htmlClass{lh-cancelto-val}{\\scriptstyle #1}}}',
    selector: '.lh-cancelto',
    css: `
      .lh-cancelto { position: relative; display: inline-block; vertical-align: baseline; overflow: visible; }
      .lh-cancelto-base { display: inline-block; }
      .lh-cancelto-svg { position: absolute; top: 0; left: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; z-index: 2; }
      .lh-cancelto-val { position: absolute; white-space: nowrap; pointer-events: none; z-index: 3; line-height: 1;
        font-size: 0.68em; font-family: KaTeX_Main, "Times New Roman", serif; color: currentColor; }`,
    layout: `(el) => {
      const base = el.querySelector(':scope > .lh-cancelto-base');
      const val = el.querySelector(':scope > .lh-cancelto-val');
      if (!base || !val) return;
      const W = base.offsetWidth, H = base.offsetHeight;
      if (!W || !H) return;
      const effectiveW = Math.max(W, H / 1.15);      // narrow symbols: a natural ~45° arrow
      const cx = W / 2, cy = H / 2;
      const L = Math.hypot(effectiveW, H) || 22, ux = effectiveW / L, uy = H / L;
      const x1 = cx - effectiveW / 2 - 2.5 * ux, y1 = cy + H / 2 + 2.5 * uy;
      const x2 = cx + effectiveW / 2 + 5 * ux, y2 = cy - H / 2 - 5 * uy;
      let svg = el.querySelector(':scope > .lh-cancelto-svg');
      if (!svg) {
        svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'lh-cancelto-svg');
        el.insertBefore(svg, el.firstChild);
      }
      const id = 'cancelto-arr-' + Math.random().toString(36).slice(2, 7);
      svg.innerHTML = '<defs><marker id="' + id + '" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">'
        + '<path d="M 0 1.5 L 8 5 L 0 8.5 L 2 5 z" fill="currentColor"/></marker></defs>'
        + '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1)
        + '" stroke="currentColor" stroke-width="1.15" marker-end="url(#' + id + ')"/>';
      val.style.left = (x2 + 3.5 * ux).toFixed(1) + 'px';
      val.style.top = (y2 - 3.5 * uy).toFixed(1) + 'px';
      val.style.transform = 'translate(-50%, -50%)';
    }`,
  },
];

let addonList = null;       // the add-ons in use
let addonLayouts = [];      // [{ selector, run }]
let addonWatching = false;

// The add-ons in use (defaults for now; Customization.json later)
export function getMathAddons() {
  if (!addonList) addonList = DEFAULT_MATH_ADDONS.map(a => ({ ...a }));
  return addonList;
}

// The add-ons' macro lines (math_macros.js adds them to the macros)
export function mathAddonMacros() {
  return getMathAddons().map(a => a.macro).filter(Boolean).join('\n');
}

function addonStart() {
  if (addonWatching) return;
  addonWatching = true;
  const style = document.createElement('style');
  style.id = 'math-addon-style';
  style.textContent = getMathAddons().map(a => a.css || '').join('\n');
  document.head.appendChild(style);

  addonLayouts = getMathAddons().filter(a => a.layout && a.selector).map((a) => {
    try { return { selector: a.selector, run: new Function(`return (${a.layout});`)() }; }
    catch (e) { console.error(`[maths] add-on "${a.name}": its layout code has an error`, e); return null; }
  }).filter(Boolean);
  if (!addonLayouts.length) return;

  const resized = new ResizeObserver(entries => entries.forEach(e => addonRun(e.target)));
  const watch = (root) => addonLayouts.forEach(({ selector }) => {
    const found = root.matches && root.matches(selector) ? [root] : [];
    root.querySelectorAll && found.push(...root.querySelectorAll(selector));
    found.forEach((el) => { addonRun(el); resized.observe(el); });
  });
  new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && watch(n))))
    .observe(document.body, { childList: true, subtree: true });
  watch(document.body);
}

function addonRun(el) {
  addonLayouts.forEach(({ selector, run }) => {
    if (el.matches(selector)) { try { run(el); } catch (e) { console.error('[maths] add-on layout failed', e); } }
  });
}

// Styles + drawing helpers on the page (math_engine.js calls this before the first maths is drawn)
export function startMathAddons() {
  if (typeof document !== 'undefined' && document.body) addonStart();
}
