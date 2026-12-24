// half_colour_picker.js — a colour picker that shows only the half of the colours that reads well in
// the current theme (owner, 2026-12-22): dark mode → only the LIGHT shades (lightness 50–95 %), light
// mode → only the DARK shades (5–50 %). The other theme uses the mirror shade: same hue and
// saturation, lightness 100 − L (mirrorColour). Used for the code block's own highlighters.
// full: true (owner, 2026-12-24: the SVG and 3D code) — every colour, light and dark (the picture is drawn
// on its own white paper / background, not on the theme), no mirror.
// openHalfColourPicker({ anchor, color, onPick(hex), full }) — a small pop-up: a hue bar and a square
// (left → right = more colour, top → bottom = lighter → darker within the half), plus the hex value.

import { getTheme } from '../Theme/theme.js';

const HALF_CSS = `
  .hcp { position: fixed; z-index: 260; width: 228px; padding: 10px; border-radius: 12px; border: 1px solid var(--border);
    background: var(--card); box-shadow: 0 14px 34px rgba(0, 0, 0, 0.4); font: 12px var(--font-ui); color: var(--text); }
  .hcp-square { position: relative; height: 140px; border-radius: 8px; cursor: crosshair; touch-action: none; }
  .hcp-hue { position: relative; height: 14px; margin-top: 10px; border-radius: 999px; cursor: pointer; touch-action: none;
    background: linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00); }
  .hcp-dot { position: absolute; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; border: 2px solid #fff;
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.5); pointer-events: none; }
  .hcp-hue .hcp-dot { top: 50%; }
  .hcp-foot { display: flex; align-items: center; gap: 8px; margin-top: 10px; }
  .hcp-swatch { width: 26px; height: 26px; border-radius: 7px; border: 1px solid var(--border); flex-shrink: 0; }
  .hcp-hex { flex: 1; min-width: 0; height: 26px; padding: 0 8px; border-radius: 7px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 12px var(--font-code); }
  .hcp-note { margin-top: 6px; color: var(--text-dim); font-size: 11px; }
`;

// ---------- colour maths ----------

export function hexToHsl(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  const n = m ? parseInt(m[1], 16) : 0xf59e0b;
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

export function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, '0');
  return `#${f(0)}${f(8)}${f(4)}`;
}

// The same colour for the other theme: lightness mirrored around the middle
export function mirrorColour(hex) {
  const { h, s, l } = hexToHsl(hex);
  return hslToHex(h, s, 100 - l);
}

// Lightness range of the half shown in a theme
function halfRange(theme) {
  return theme === 'light' ? [50, 5] : [95, 50]; // [top of the square, bottom]
}

// A colour moved into the half that the theme shows (mirrored if it was in the other half)
export function colourForTheme(hex, theme = getTheme()) {
  const { l } = hexToHsl(hex);
  const dark = theme !== 'light';
  return (dark ? l >= 50 : l <= 50) ? String(hex).toLowerCase() : mirrorColour(hex);
}

// ---------- the pop-up ----------

let hcpOpen = null;

function hcpClose() {
  if (!hcpOpen) return;
  hcpOpen.el.remove();
  document.removeEventListener('pointerdown', hcpOpen.outside, true);
  document.removeEventListener('keydown', hcpOpen.esc, true);
  hcpOpen = null;
}

export function openHalfColourPicker({ anchor, color, onPick, full = false }) {
  hcpClose();
  if (!document.getElementById('hcp-style')) {
    const style = document.createElement('style');
    style.id = 'hcp-style';
    style.textContent = HALF_CSS;
    document.head.appendChild(style);
  }
  const theme = getTheme();
  const [top, bottom] = full ? [97, 3] : halfRange(theme);
  const inHalf = c => (full ? String(c).toLowerCase() : colourForTheme(c, theme));
  let { h, s, l } = hexToHsl(inHalf(color));
  const el = document.createElement('div');
  el.className = 'hcp';
  el.innerHTML = `<div class="hcp-square"><canvas width="104" height="70" style="width:100%;height:100%;border-radius:8px;display:block"></canvas><span class="hcp-dot"></span></div>
    <div class="hcp-hue"><span class="hcp-dot"></span></div>
    <div class="hcp-foot"><span class="hcp-swatch"></span><input class="hcp-hex" spellcheck="false" maxlength="7" aria-label="Colour (hex)"></div>
    <div class="hcp-note">${full ? 'Every colour — its code goes into your code' : `${theme === 'light' ? 'Dark shades (light theme)' : 'Light shades (dark theme)'} — the other theme gets the mirror shade`}</div>`;
  const square = el.querySelector('.hcp-square');
  const hue = el.querySelector('.hcp-hue');
  const hex = el.querySelector('.hcp-hex');

  // the square: saturation left → right, lightness top → bottom (only this theme's half), drawn exactly
  const canvas = square.querySelector('canvas');
  let drawnHue = -1;
  const paintSquare = () => {
    if (Math.round(h) === drawnHue) return;
    drawnHue = Math.round(h);
    const g = canvas.getContext('2d');
    const img = g.createImageData(canvas.width, canvas.height);
    for (let y = 0; y < canvas.height; y++) {
      const ll = top + (bottom - top) * (y / (canvas.height - 1));
      for (let x = 0; x < canvas.width; x++) {
        const c = parseInt(hslToHex(h, (x / (canvas.width - 1)) * 100, ll).slice(1), 16);
        const i = (y * canvas.width + x) * 4;
        img.data[i] = c >> 16; img.data[i + 1] = (c >> 8) & 255; img.data[i + 2] = c & 255; img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  };
  const draw = (fromInput = false) => {
    const now = hslToHex(h, s, l);
    paintSquare();
    square.querySelector('.hcp-dot').style.left = `${s}%`;
    square.querySelector('.hcp-dot').style.top = `${((l - top) / (bottom - top)) * 100}%`;
    hue.querySelector('.hcp-dot').style.left = `${(h / 360) * 100}%`;
    el.querySelector('.hcp-swatch').style.background = now;
    if (!fromInput) hex.value = now;
    onPick(now);
  };

  const drag = (area, fn) => area.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    area.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const r = area.getBoundingClientRect();
      fn(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height)));
      draw();
    };
    move(e);
    area.addEventListener('pointermove', move);
    area.addEventListener('pointerup', () => area.removeEventListener('pointermove', move), { once: true });
  });
  drag(square, (x, y) => { s = x * 100; l = top + (bottom - top) * y; });
  drag(hue, (x) => { h = x * 360; });
  hex.addEventListener('input', () => {
    if (!/^#[0-9a-f]{6}$/i.test(hex.value.trim())) return;
    ({ h, s, l } = hexToHsl(inHalf(hex.value.trim())));
    draw(true);
  });

  // clicks in the picker leave the cursor where it was (e.g. in the text being coloured); the hex box can be typed in
  el.addEventListener('mousedown', (e) => { if (e.target !== hex) e.preventDefault(); });
  document.body.appendChild(el);
  const r = anchor.getBoundingClientRect();
  el.style.left = `${Math.max(8, Math.min(r.right - el.offsetWidth, window.innerWidth - el.offsetWidth - 8))}px`;
  el.style.top = `${r.bottom + 6 + el.offsetHeight > window.innerHeight ? Math.max(8, r.top - el.offsetHeight - 6) : r.bottom + 6}px`;
  draw();
  const outside = (e) => { if (!el.contains(e.target) && e.target !== anchor) hcpClose(); };
  const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); hcpClose(); } };
  setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
  document.addEventListener('keydown', esc, true);
  hcpOpen = { el, outside, esc };
}
