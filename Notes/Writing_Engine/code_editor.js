// code_editor.js — the writing area for code (equation TeX now; later code, tables, TikZ).
// Like the old app's: a bar ("LATEX · 6 lines" + buttons), line numbers on the left, coloured code.
// Owner's change: no drag-to-resize handle — the area grows as you type, until the space it is given
// is full (its block sets a max height), then it scrolls inside.
// It is a <textarea> (so typing is plain and reliable) with the coloured copy drawn exactly under it.
// Tab puts in two spaces. Long lines wrap onto the next row (always, owner 2026-12-25; { wrap: false } would
// scroll sideways); the line number then stands at the first row of its line.

import { openHalfColourPicker } from '../../src/Common/half_colour_picker.js';

const CODE_CSS = `
  .cde-colour { width: 18px; height: 18px; padding: 0; border-radius: 50%; border: 2px solid var(--surface); cursor: pointer; flex-shrink: 0;
    background: conic-gradient(#ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444);
    box-shadow: 0 0 0 1px var(--border), inset 0 0 0 3px var(--cde-pick, transparent); }
  .cde-colour:hover { box-shadow: 0 0 0 2px var(--accent); }
  .cde { display: flex; flex-direction: column; min-height: 0; border: 1px solid var(--border); border-radius: 8px;
    background: var(--bg-secondary); overflow: hidden; }
  .cde-head { display: flex; align-items: center; gap: 8px; padding: 3px 8px; border-bottom: 1px solid var(--border);
    font: 600 10.5px var(--font-ui); color: var(--text-dim); flex-shrink: 0; }
  .cde-lang { font-weight: 800; letter-spacing: 0.06em; color: var(--accent); }
  .cde-tools { margin-left: auto; display: flex; gap: 6px; }
  .cde-tools button { height: 20px; padding: 0 8px; border-radius: 6px; border: 1px solid var(--border); background: var(--card);
    color: var(--text-secondary); font: 600 10.5px var(--font-ui); cursor: pointer; }
  .cde-tools button:hover { border-color: var(--accent); color: var(--accent); }
  .cde-body { display: flex; align-items: flex-start; min-height: 0; overflow-y: auto; overflow-x: hidden; flex: 1 1 auto;
    scrollbar-width: thin; scrollbar-color: var(--border) transparent; }
  .cde-gutter { flex-shrink: 0; padding: 8px 8px 8px 6px; text-align: right; user-select: none; color: var(--text-dim);
    border-right: 1px solid var(--border); font: 11.5px var(--font-code); line-height: 20.8px; white-space: pre; min-width: 2.2em; }
  .cde-area { position: relative; flex: 1; min-width: 0; }
  .cde-hl, .cde-ta { margin: 0; padding: 8px 10px; font: 13px var(--font-code); line-height: 20.8px; /* = the numbers' rows */ white-space: pre; tab-size: 2;
    border: none; box-sizing: border-box; width: 100%; overflow-x: auto; overflow-y: hidden; }
  .cde-hl { position: absolute; inset: 0; pointer-events: none; color: var(--text); scrollbar-width: none; }
  .cde-hl::-webkit-scrollbar { display: none; }
  .cde-ta { position: relative; display: block; resize: none; outline: none; background: transparent;
    color: transparent; caret-color: var(--text); min-height: 2.6em; }
  .cde.is-wrap .cde-hl, .cde.is-wrap .cde-ta, .cde-mirror { white-space: pre-wrap; overflow-wrap: anywhere; overflow-x: hidden; }
  .cde-mirror { position: absolute; left: 0; right: 0; top: 0; visibility: hidden; pointer-events: none; margin: 0; padding: 8px 10px;
    font: 13px var(--font-code); line-height: 20.8px; tab-size: 2; box-sizing: border-box; }
  .cde-mirror > div { min-height: 20.8px; }
  .cde.is-wrap .cde-gutter { white-space: normal; }
  .cde-gutter > div { line-height: 20.8px; }
  /* the coloured copy must have exactly the letters' widths of the typing area, or lines wrap in other places and
     the cursor sits off its line (owner, 2026-12-25): colours only — no bold / italic / other sizes in it */
  .cde-hl * { font-weight: inherit !important; font-style: normal !important; font-size: inherit !important; letter-spacing: 0 !important;
    font-family: inherit !important; padding: 0 !important; border: 0 !important; margin: 0 !important; } /* (only the coloured words — the layer keeps its padding) */
  .cde-hl, .cde-ta, .cde-mirror { font-variant-ligatures: none; font-kerning: none; font-feature-settings: "liga" 0, "calt" 0; text-rendering: auto; }
  .cde-ta::selection { background: color-mix(in srgb, var(--accent) 35%, transparent); color: transparent; }
`;

function cdeEnsureStyle() {
  if (document.getElementById('cde-style')) return;
  const style = document.createElement('style');
  style.id = 'cde-style';
  style.textContent = CODE_CSS;
  document.head.appendChild(style);
}

// Wrapped lines: a hidden copy of the text, one <div> per line, shows how tall each line is;
// each line number gets that height (so it sits at the first row of its line)
function cdeWrapGutter(el, text, gutter) {
  const mirror = el.querySelector('.cde-mirror');
  const lines = text.split('\n');
  mirror.innerHTML = '';
  lines.forEach((line) => {
    const d = document.createElement('div');
    d.textContent = line || ' ';
    mirror.appendChild(d);
  });
  gutter.innerHTML = '';
  [...mirror.children].forEach((d, i) => {
    const n = document.createElement('div');
    n.textContent = String(i + 1);
    n.style.height = `${d.offsetHeight || 20.8}px`;
    gutter.appendChild(n);
  });
}

// The colour button: find the colour code at the cursor (or the selection), then let the picker change it live
function cdeColourButton(btn, ta) {
  btn.addEventListener('mousedown', e => e.preventDefault()); // the cursor stays in the code
  btn.addEventListener('click', () => {
    let a = ta.selectionStart;
    let b = ta.selectionEnd;
    const re = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi;
    let m;
    while ((m = re.exec(ta.value)) !== null) {
      if (m.index <= a && b <= m.index + m[0].length) { a = m.index; b = m.index + m[0].length; break; }
    }
    const was = ta.value.slice(a, b);
    let start = /^#[0-9a-f]{3,8}$/i.test(was) ? was : '#4f46e5';
    if (start.length === 4) start = `#${start[1]}${start[1]}${start[2]}${start[2]}${start[3]}${start[3]}`;
    if (start.length !== 7) start = start.slice(0, 7);
    let first = true;
    openHalfColourPicker({
      anchor: btn, color: start, full: true,
      onPick: (hex) => {
        if (first) { first = false; return; } // (opening it changes nothing)
        ta.setRangeText(hex, a, b, 'end');
        b = a + hex.length;
        ta.setSelectionRange(a, b);
        ta.dispatchEvent(new Event('input'));
        btn.style.setProperty('--cde-pick', hex);
      },
    });
  });
}

// options: { value, label ('LATEX'), highlight(text) → HTML, onInput(text), onKeyDown(e), wrap (long lines wrap),
//   colour (owner, 2026-12-24: SVG / 3D code) — a colour button beside the line count: the picked colour's
//   code (#rrggbb) goes in at the cursor, or replaces the colour code the cursor is on; it follows the picker live }
// Returns { el, textarea, tools (put buttons here), getValue(), setValue(text), refresh() }
export function createCodeEditor({ value = '', label = 'CODE', highlight = t => t, onInput = () => {}, onKeyDown = () => {}, wrap = true, colour = false }) {
  cdeEnsureStyle();
  const el = document.createElement('div');
  el.className = `cde${wrap ? ' is-wrap' : ''}`;
  el.innerHTML = `
    <div class="cde-head"><span class="cde-lang"></span><span class="cde-count"></span>${colour ? '<button type="button" class="cde-colour" title="Colour: puts its code (#rrggbb) at the cursor, or changes the colour code the cursor is on" aria-label="Colour"></button>' : ''}<span class="cde-tools"></span></div>
    <div class="cde-body"><div class="cde-gutter" aria-hidden="true"></div>
      <div class="cde-area"><pre class="cde-hl" aria-hidden="true"></pre><textarea class="cde-ta" spellcheck="false" wrap="${wrap ? 'soft' : 'off'}" autocomplete="off" autocapitalize="off"></textarea>${wrap ? '<div class="cde-mirror" aria-hidden="true"></div>' : ''}</div></div>`;
  el.querySelector('.cde-lang').textContent = label;
  const ta = el.querySelector('.cde-ta');
  const hl = el.querySelector('.cde-hl');
  const gutter = el.querySelector('.cde-gutter');
  const count = el.querySelector('.cde-count');
  ta.value = value;

  const refresh = () => {
    const text = ta.value;
    const lines = text.split('\n').length;
    hl.innerHTML = `${highlight(text)}\n`;
    if (wrap) cdeWrapGutter(el, text, gutter);
    else gutter.textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
    count.textContent = `${lines} line${lines === 1 ? '' : 's'}`;
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`; // grow with the code (the body scrolls when it is too tall)
    hl.scrollLeft = ta.scrollLeft;
  };
  ta.addEventListener('input', () => { refresh(); onInput(ta.value); });
  ta.addEventListener('scroll', () => { hl.scrollLeft = ta.scrollLeft; });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      const s = ta.selectionStart;
      ta.setRangeText('  ', s, ta.selectionEnd, 'end');
      ta.dispatchEvent(new Event('input'));
      return;
    }
    onKeyDown(e);
  });
  if (colour) cdeColourButton(el.querySelector('.cde-colour'), ta);
  requestAnimationFrame(refresh);
  refresh();
  if (wrap && typeof ResizeObserver !== 'undefined') { // narrower / wider: lines wrap differently
    let lastWidth = 0;
    new ResizeObserver(() => {
      const w = el.querySelector('.cde-area').clientWidth;
      if (w !== lastWidth) { lastWidth = w; refresh(); }
    }).observe(el.querySelector('.cde-area'));
  }
  return {
    el, textarea: ta, tools: el.querySelector('.cde-tools'),
    getValue: () => ta.value,
    setValue: (text) => { ta.value = text; refresh(); },
    refresh,
  };
}
