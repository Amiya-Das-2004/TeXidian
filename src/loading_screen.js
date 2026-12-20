// loading_screen.js — the loading page shown while TeXidian starts.
// Small and quiet: a page icon where a tiny feather pen writes three lines,
// and below it the words "TeXidian is loading…" with a soft shimmer passing over them.
// Everything is drawn here with SVG and CSS, so it works offline and in the
// one-file HTML.
//
// Use: showLoadingScreen() at the start, hideLoadingScreen() when the app is ready.

const LOADING_MIN_MS = 1500; // keep it on screen at least this long, so it doesn't just flash

// The three lines written on the page (lengths 12, 12 and 8 px).
// Each is drawn in its own time slot; the pen follows all three in a row.
const LOADING_INK_LINES = ['M7 10 h12', 'M7 15 h12', 'M7 20 h8'];
const LOADING_INK_PATH = LOADING_INK_LINES.join(' ');

const LOADING_CSS = `
  #loading-screen {
    position: fixed;
    inset: 0;
    z-index: 500;               /* above everything else */
    display: flex;
    flex-direction: column;     /* icon on top, text below */
    align-items: center;
    justify-content: center;
    gap: 12px;
    background: var(--bg);
    font-family: var(--font-ui);
    transition: opacity 0.3s ease;
  }
  #loading-screen.is-hiding { opacity: 0; }

  /* Page icon, 26×30 px */
  .loading-icon { position: relative; width: 26px; height: 30px; }
  .loading-page { fill: none; stroke: var(--text-dim); stroke-width: 1.5; }
  .loading-ink {
    fill: none;
    stroke: var(--text);
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    animation: 2.4s linear infinite;
  }
  .loading-ink-1 { animation-name: loading-write-1; }
  .loading-ink-2 { animation-name: loading-write-2; }
  .loading-ink-3 { animation-name: loading-write-3; }

  /* Tiny feather pen: its tip sits on the line being written */
  .loading-pen {
    position: absolute;
    top: 0;
    left: 0;
    width: 16px;
    height: 16px;
    offset-path: path('${LOADING_INK_PATH}');
    offset-anchor: 1px 15px;    /* the pen tip inside its 16×16 box */
    offset-rotate: 0deg;
    animation: loading-pen-move 2.4s linear infinite;
  }
  .loading-pen svg {
    display: block;
    transform-origin: 1px 15px;
    animation: loading-pen-wiggle 0.2s ease-in-out infinite alternate; /* small hand movement */
  }
  .loading-feather { fill: var(--brand); }
  .loading-shaft   { stroke: var(--text); stroke-width: 1.2; stroke-linecap: round; }

  /* Text with a light band sliding across it */
  .loading-text {
    font-size: 15px;
    font-weight: 500;
    color: var(--text-dim);
    background: linear-gradient(90deg, var(--text-dim) 0%, var(--text-dim) 40%,
                var(--text) 50%, var(--text-dim) 60%, var(--text-dim) 100%);
    background-size: 250% 100%;
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    animation: loading-shimmer 2s linear infinite;
  }

  /* Writing takes 0–75% of each loop, split by line length (12:12:8).
     Then the ink stays a moment and fades. */
  @keyframes loading-write-1 {
    0%    { stroke-dashoffset: 1; opacity: 1; }
    28.1% { stroke-dashoffset: 0; }
    90%   { stroke-dashoffset: 0; opacity: 1; }
    100%  { stroke-dashoffset: 0; opacity: 0; }
  }
  @keyframes loading-write-2 {
    0%, 28.1% { stroke-dashoffset: 1; opacity: 1; }
    56.2%     { stroke-dashoffset: 0; }
    90%       { stroke-dashoffset: 0; opacity: 1; }
    100%      { stroke-dashoffset: 0; opacity: 0; }
  }
  @keyframes loading-write-3 {
    0%, 56.2% { stroke-dashoffset: 1; opacity: 1; }
    75%       { stroke-dashoffset: 0; }
    90%       { stroke-dashoffset: 0; opacity: 1; }
    100%      { stroke-dashoffset: 0; opacity: 0; }
  }
  @keyframes loading-pen-move {
    0%   { offset-distance: 0%; }
    75%  { offset-distance: 100%; }
    100% { offset-distance: 100%; }
  }
  @keyframes loading-pen-wiggle {
    from { transform: rotate(-5deg); }
    to   { transform: rotate(4deg); }
  }
  @keyframes loading-shimmer {
    from { background-position: 100% 0; }
    to   { background-position: 0% 0; }
  }

  /* People who turn off motion see a still icon and plain text */
  @media (prefers-reduced-motion: reduce) {
    .loading-ink  { animation: none; stroke-dashoffset: 0; }
    .loading-pen  { display: none; }
    .loading-text { animation: none; }
  }
`;

const LOADING_HTML = `
  <div class="loading-icon" aria-hidden="true">
    <svg width="26" height="30" viewBox="0 0 26 30">
      <rect class="loading-page" x="2" y="2" width="22" height="26" rx="3" />
      ${LOADING_INK_LINES.map((d, i) =>
        `<path class="loading-ink loading-ink-${i + 1}" pathLength="1" d="${d}" />`).join('')}
    </svg>
    <div class="loading-pen">
      <svg width="16" height="16" viewBox="0 0 16 16">
        <path class="loading-feather" d="M4 12 C3 7 8 2 15 1 C14 7 9 11 4 12 Z" />
        <line class="loading-shaft" x1="1" y1="15" x2="13" y2="3" />
      </svg>
    </div>
  </div>
  <div class="loading-text">TeXidian is loading…</div>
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
    setTimeout(() => screen.remove(), 300); // after the fade
  }, wait);
}
