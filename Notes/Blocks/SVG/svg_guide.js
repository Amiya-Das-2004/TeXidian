// svg_guide.js — SVG examples for the "?" box's SVG tab (owner, 2026-12-24): a name, a short line, Copy
// (copies the code) and the picture only. An SVG is its own picture, so each one is drawn straight from
// its code (as an <img>: nothing runs, nothing to load).

// [name, what it shows, code]
export const SVG_GUIDE = [
  ['Sunset', 'Gradients (linearGradient), circles and paths.',
`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1e1b4b"/>
      <stop offset="0.55" stop-color="#db2777"/>
      <stop offset="1" stop-color="#fbbf24"/>
    </linearGradient>
  </defs>
  <rect width="320" height="180" fill="url(#sky)"/>
  <circle cx="160" cy="120" r="38" fill="#fde68a"/>
  <path d="M0 130 L60 95 L110 125 L170 80 L230 120 L280 100 L320 118 V180 H0 Z" fill="#312e81"/>
  <path d="M0 150 Q80 135 160 150 T320 148 V180 H0 Z" fill="#1e1b4b"/>
</svg>`],
  ['A spinner (moving)', 'SVG can move by itself: animateTransform turns it.',
`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
  <circle cx="60" cy="60" r="44" fill="none" stroke="#e0e7ff" stroke-width="12"/>
  <circle cx="60" cy="60" r="44" fill="none" stroke="#6366f1" stroke-width="12"
          stroke-linecap="round" stroke-dasharray="70 210">
    <animateTransform attributeName="transform" type="rotate"
                      from="0 60 60" to="360 60 60" dur="1.2s" repeatCount="indefinite"/>
  </circle>
</svg>`],
  ['Sine wave', 'A path drawn point by point (L), with axes and labels.',
`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160" viewBox="0 0 320 160">
  <rect width="320" height="160" fill="#f8fafc"/>
  <path d="M20 80 H300 M30 20 V140" stroke="#94a3b8" stroke-width="1.5"/>
  <path d="M30 80 L45 57 L60 38 L75 27 L90 25 L105 32 L120 47 L135 68 L150 91 L165 113 L180 129 L195 135 L210 131 L225 118 L240 97 L255 74 L270 52 L285 35 L300 26"
        fill="none" stroke="#2563eb" stroke-width="3" stroke-linejoin="round"/>
  <text x="292" y="98" font-family="serif" font-style="italic" font-size="16" fill="#334155">x</text>
  <text x="38" y="30" font-family="serif" font-style="italic" font-size="16" fill="#334155">sin x</text>
</svg>`],
  ['Pie chart', 'Each slice is a wedge: a line from the centre, an arc (A), and back (Z).',
`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="160" viewBox="0 0 300 160">
  <g stroke="#fff" stroke-width="2">
    <path d="M80 80 L80 10 A70 70 0 0 1 101.63 146.57 Z" fill="#6366f1"/>
    <path d="M80 80 L101.63 146.57 A70 70 0 0 1 10 80 Z" fill="#f59e0b"/>
    <path d="M80 80 L10 80 A70 70 0 0 1 80 10 Z" fill="#10b981"/>
  </g>
  <g font-family="sans-serif" font-size="14" fill="#334155">
    <rect x="180" y="40" width="14" height="14" fill="#6366f1"/><text x="202" y="52">Notes 45%</text>
    <rect x="180" y="72" width="14" height="14" fill="#f59e0b"/><text x="202" y="84">Maths 30%</text>
    <rect x="180" y="104" width="14" height="14" fill="#10b981"/><text x="202" y="116">Code 25%</text>
  </g>
</svg>`],
  ['Bar chart', 'Rectangles from a baseline; rounded corners with rx.',
`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="170" viewBox="0 0 300 170">
  <path d="M30 140 H285" stroke="#94a3b8"/>
  <g fill="#0ea5e9">
    <rect x="45" y="80" width="34" height="60" rx="5"/>
    <rect x="100" y="45" width="34" height="95" rx="5"/>
    <rect x="155" y="65" width="34" height="75" rx="5"/>
    <rect x="210" y="25" width="34" height="115" rx="5" fill="#0369a1"/>
  </g>
  <g font-family="sans-serif" font-size="12" fill="#475569" text-anchor="middle">
    <text x="62" y="158">Mon</text><text x="117" y="158">Tue</text><text x="172" y="158">Wed</text><text x="227" y="158">Thu</text>
  </g>
</svg>`],
  ['Flower (transforms)', 'One petal, used again and again with <use> and rotate.',
`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="-100 -100 200 200">
  <defs>
    <ellipse id="petal" cx="0" cy="-48" rx="18" ry="42" fill="#f472b6" fill-opacity="0.75"/>
  </defs>
  <use href="#petal"/>
  <use href="#petal" transform="rotate(45)"/>
  <use href="#petal" transform="rotate(90)"/>
  <use href="#petal" transform="rotate(135)"/>
  <use href="#petal" transform="rotate(180)"/>
  <use href="#petal" transform="rotate(225)"/>
  <use href="#petal" transform="rotate(270)"/>
  <use href="#petal" transform="rotate(315)"/>
  <circle r="20" fill="#facc15"/>
</svg>`],
  ['Badge with a shadow', 'A filter (drop shadow), a gradient and text in the middle.',
`<svg xmlns="http://www.w3.org/2000/svg" width="260" height="120" viewBox="0 0 260 120">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8b5cf6"/>
      <stop offset="1" stop-color="#06b6d4"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="160%">
      <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#0f172a" flood-opacity="0.3"/>
    </filter>
  </defs>
  <rect x="20" y="20" width="220" height="70" rx="35" fill="url(#g)" filter="url(#shadow)"/>
  <text x="130" y="64" text-anchor="middle" font-family="sans-serif" font-size="26" font-weight="700" fill="#fff">TeXidian</text>
</svg>`],
  ['Text along a curve', 'textPath puts letters on a path.',
`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="150" viewBox="0 0 300 150">
  <path id="arc" d="M30 120 Q150 0 270 120" fill="none" stroke="#cbd5e1" stroke-dasharray="4 4"/>
  <text font-family="Georgia, serif" font-size="22" fill="#b45309">
    <textPath href="#arc" startOffset="50%" text-anchor="middle">Notes that bend with you</textPath>
  </text>
</svg>`],
  ['Pattern tiles', 'A small tile repeated over a shape (pattern).',
`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">
  <defs>
    <pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse">
      <rect width="20" height="20" fill="#ecfeff"/>
      <circle cx="10" cy="10" r="4" fill="#14b8a6"/>
    </pattern>
  </defs>
  <rect x="10" y="10" width="220" height="140" rx="18" fill="url(#dots)" stroke="#0f766e" stroke-width="3"/>
</svg>`],
  ['Pulsing heart (moving)', 'animate changes a value over time (here the size, with keyTimes).',
`<svg xmlns="http://www.w3.org/2000/svg" width="140" height="130" viewBox="0 0 140 130">
  <g transform="translate(70 65)">
    <path d="M0 40 C-60 0 -40 -45 0 -18 C40 -45 60 0 0 40 Z" fill="#ef4444">
      <animateTransform attributeName="transform" type="scale" values="1;1.15;1;1.08;1"
                        keyTimes="0;0.2;0.4;0.6;1" dur="1.4s" repeatCount="indefinite"/>
    </path>
  </g>
</svg>`],
];

export const SVG_GUIDE_CSS = `
  .svg-g-out { display: flex; justify-content: center; }
  .svg-g-out .svg-g-paper { max-width: 100%; box-sizing: border-box; padding: 8px; border-radius: 8px; background: #fff; line-height: 0; }
  .svg-g-out img { display: block; max-width: 100%; height: auto; }
`;

function svgGEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// Copy buttons carry data-svg-copy="<index>"
export function svgGuideHtml() {
  return `<div class="tg-box">${SVG_GUIDE.map(([name, what, code], i) => `<div class="tg-item">
      <div class="tg-head"><b>${svgGEscape(name)}</b><button type="button" data-svg-copy="${i}">Copy</button></div>
      <div class="tg-what">${svgGEscape(what)}</div>
      <div class="svg-g-out"><div class="svg-g-paper"><img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(code)}" alt="${svgGEscape(name)}" loading="lazy" draggable="false"></div></div></div>`).join('')}</div>`;
}
