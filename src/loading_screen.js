// loading_screen.js — the loading page shown while TeXidian starts.
// A feather pen writes lines on an open notebook, then the ink fades and
// it writes again. Everything (picture + animation) is drawn here with SVG
// and CSS, so it works offline and in the one-file HTML.
//
// Use: showLoadingScreen() at the start, hideLoadingScreen() when the app is ready.

const LOADING_MIN_MS = 1500; // keep it on screen at least this long, so it doesn't just flash
const LOADING_SCALE  = 0.45; // size of the picture (1 = 240×160 px). Small, like a logo.

// The ink: three wavy "handwriting" lines on the right page (8, 6 and 4 waves).
// Each line is drawn in its own time slot; the pen follows all three in a row,
// so pen and ink always move together.
const LOADING_INK_LINES = [
  'M136 58 q4 -7 8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0',
  'M136 78 q4 -7 8 0 t8 0 t8 0 t8 0 t8 0 t8 0',
  'M136 98 q4 -7 8 0 t8 0 t8 0 t8 0',
];
const LOADING_INK_PATH = LOADING_INK_LINES.join(' ');

const LOADING_CSS = `
  #loading-screen {
    position: fixed;
    inset: 0;
    z-index: 500;               /* above everything else */
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    background: var(--bg);
    color: var(--text);
    font-family: var(--font-ui);
    transition: opacity 0.4s ease;
  }
  #loading-screen.is-hiding { opacity: 0; }

  /* The picture is drawn at 240×160 and shrunk to logo size.
     The negative margins remove the empty space the shrinking leaves. */
  .loading-art {
    position: relative;
    width: 240px;
    height: 160px;
    transform: scale(${LOADING_SCALE});
    margin: ${-80 * (1 - LOADING_SCALE)}px ${-120 * (1 - LOADING_SCALE)}px;
  }

  /* Notebook */
  .loading-page  { fill: var(--surface); stroke: var(--border); stroke-width: 1.5; }
  .loading-line  { stroke: var(--border); stroke-width: 1; }
  .loading-spine { stroke: var(--muted); stroke-width: 2; }

  /* Ink being written */
  .loading-ink {
    fill: none;
    stroke: var(--text);
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    animation: 3s linear infinite;
  }
  .loading-ink-1 { animation-name: loading-write-1; }
  .loading-ink-2 { animation-name: loading-write-2; }
  .loading-ink-3 { animation-name: loading-write-3; }

  /* Feather pen: follows the ink path, nib tip on the line */
  .loading-pen {
    position: absolute;
    top: 0;
    left: 0;
    width: 60px;
    height: 60px;
    offset-path: path('${LOADING_INK_PATH}');
    offset-anchor: 4px 56px;    /* the nib tip inside the pen picture */
    offset-rotate: 0deg;        /* keep the pen at the same angle */
    animation: loading-pen-move 3s linear infinite;
  }
  .loading-pen svg {
    display: block;
    transform-origin: 4px 56px;
    animation: loading-pen-wiggle 0.25s ease-in-out infinite alternate;
  }
  .loading-feather { fill: var(--accent); fill-opacity: 0.85; }
  .loading-shaft   { stroke: var(--text); stroke-width: 1.4; stroke-linecap: round; }
  .loading-nib     { fill: var(--text); }

  .loading-title { font-size: 18px; font-weight: 600; letter-spacing: 0.02em; }
  .loading-text  { font-size: 13px; color: var(--muted); }

  /* Writing takes 0–75% of each 3 s loop, split by line length (8:6:4 waves).
     Then the ink stays a moment and fades. */
  @keyframes loading-write-1 {
    0%     { stroke-dashoffset: 1; opacity: 1; }
    33.33% { stroke-dashoffset: 0; }
    90%    { stroke-dashoffset: 0; opacity: 1; }
    100%   { stroke-dashoffset: 0; opacity: 0; }
  }
  @keyframes loading-write-2 {
    0%, 33.33% { stroke-dashoffset: 1; opacity: 1; }
    58.33%     { stroke-dashoffset: 0; }
    90%        { stroke-dashoffset: 0; opacity: 1; }
    100%       { stroke-dashoffset: 0; opacity: 0; }
  }
  @keyframes loading-write-3 {
    0%, 58.33% { stroke-dashoffset: 1; opacity: 1; }
    75%        { stroke-dashoffset: 0; }
    90%        { stroke-dashoffset: 0; opacity: 1; }
    100%       { stroke-dashoffset: 0; opacity: 0; }
  }
  @keyframes loading-pen-move {
    0%   { offset-distance: 0%; }
    75%  { offset-distance: 100%; }
    100% { offset-distance: 100%; }
  }
  @keyframes loading-pen-wiggle {
    from { transform: rotate(-4deg); }
    to   { transform: rotate(3deg); }
  }

  /* People who turn off motion see the finished page, no movement */
  @media (prefers-reduced-motion: reduce) {
    .loading-ink { animation: none; stroke-dashoffset: 0; }
    .loading-pen { animation: none; offset-distance: 100%; }
    .loading-pen svg { animation: none; }
  }
`;

// Page lines on both sides of the notebook
function loadingNotebookLines() {
  let lines = '';
  for (let y = 58; y <= 118; y += 20) {
    lines += `<line class="loading-line" x1="30"  y1="${y + 2}" x2="110" y2="${y + 2}" />`;
    lines += `<line class="loading-line" x1="130" y1="${y + 2}" x2="210" y2="${y + 2}" />`;
  }
  return lines;
}

const LOADING_HTML = `
  <div class="loading-art" aria-hidden="true">
    <svg width="240" height="160" viewBox="0 0 240 160">
      <path class="loading-page" d="M120 32 Q70 22 20 30 V138 Q70 130 120 140 Z" />
      <path class="loading-page" d="M120 32 Q170 22 220 30 V138 Q170 130 120 140 Z" />
      ${loadingNotebookLines()}
      <line class="loading-spine" x1="120" y1="32" x2="120" y2="140" />
      ${LOADING_INK_LINES.map((d, i) =>
        `<path class="loading-ink loading-ink-${i + 1}" pathLength="1" d="${d}" />`).join('')}
    </svg>
    <div class="loading-pen">
      <svg width="60" height="60" viewBox="0 0 60 60">
        <path class="loading-feather" d="M14 46 C12 30 24 10 56 2 C50 20 38 40 18 48 Z" />
        <line class="loading-shaft" x1="6" y1="54" x2="50" y2="8" />
        <path class="loading-nib" d="M4 56 L6 50 L10 54 Z" />
      </svg>
    </div>
  </div>
  <div class="loading-title">TeXidian</div>
  <div class="loading-text">Loading your notes…</div>
`;

let loadingShownAt = 0;

// Put the loading page on top of everything.
export function showLoadingScreen() {
  if (document.getElementById('loading-screen')) return;

  if (!document.getElementById('loading-screen-style')) {
    const style = document.createElement('style');
    style.id = 'loading-screen-style';
    style.textContent = LOADING_CSS;
    document.head.appendChild(style);
  }

  const screen = document.createElement('div');
  screen.id = 'loading-screen';
  screen.setAttribute('role', 'status');
  screen.innerHTML = LOADING_HTML;
  document.body.appendChild(screen);
  loadingShownAt = Date.now();
}

// Fade the loading page out and remove it (after the minimum time).
export function hideLoadingScreen() {
  const screen = document.getElementById('loading-screen');
  if (!screen) return;

  const wait = Math.max(0, LOADING_MIN_MS - (Date.now() - loadingShownAt));
  setTimeout(() => {
    screen.classList.add('is-hiding');
    setTimeout(() => screen.remove(), 400); // after the fade
  }, wait);
}
