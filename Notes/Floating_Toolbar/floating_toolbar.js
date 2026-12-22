// floating_toolbar.js — the round dock at the bottom of the note page (like the old app's).
// Buttons, in the old order (dividers between groups):
//   Back · Side panel · Reading/Editing · B I U S + "more formatting" · Macros · Fonts, Text size ·
//   Library, Export PDF · Numbering · ? (shortcuts)
// B I U S work on the text or heading you are in (they keep your selection). "More formatting" opens a
// small bar just above the dock: highlight, code, inline maths, bullet / numbered / task list.
// The formatting buttons are hidden in reading mode.
// Working now: Back (to the cards), Side panel, Reading/Editing switch, ? (shortcuts pop-up).
// The others are dimmed and say they come in a later step.
// Shown only while a note is open (note_page.js adds and removes it).
// Phones: when the on-screen keyboard opens, the dock moves up so it stays above the keyboard.

import { icon } from '../../src/Common/icons.js';
import { showToast } from '../../src/Common/toast.js';
import { toggleSidePanel, onSidePanelChange, isSidePanelOpen } from '../Side_Panel/side_panel.js';
import { isReadingMode, setReadingMode, onReadingModeChange } from '../Note_Page/reading_mode.js';
import { openShortcutsHelp } from './shortcuts_help.js';
import { openPopupMenu } from '../../src/Common/popup_menu.js';
import { getSelectionOffsets, setCaret } from '../Writing_Engine/caret.js';
import { BULLET_MARKS, NUMBER_STYLES, numberLabel } from '../Writing_Engine/inline_format.js';

const DOCK_CSS = `
  .note-dock {
    position: fixed; left: 0; right: 0; bottom: 14px; z-index: 66; margin: 0 auto; width: fit-content; /* above the side panel's backdrop */
    /* centred with margins, not translateX(-50%): that can land on half a pixel and blur the icons (owner) */
    display: flex; align-items: center; gap: 6px; padding: 5px;
    max-width: calc(100vw - 16px); overflow-x: auto; scrollbar-width: none;
    border-radius: 999px; border: 1px solid var(--border);
    background: color-mix(in srgb, var(--surface) 94%, transparent);
    backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
    box-shadow: 0 14px 40px rgba(0, 0, 0, 0.35); user-select: none;
  }
  body:not(.note-open) .note-dock { display: none; }
  .note-dock::-webkit-scrollbar { display: none; }
  .note-dock-btn {
    width: 32px; height: 32px; flex-shrink: 0; padding: 0; border-radius: 50%; cursor: pointer;
    display: inline-flex; align-items: center; justify-content: center;
    border: 1px solid var(--border); background: var(--surface); color: var(--text);
    transition: transform 0.2s, color 0.2s, border-color 0.2s, background 0.2s;
  }
  .note-dock-btn:hover { transform: translateY(-1px); }
  .note-dock-btn.is-soon { opacity: 0.4; }
  .note-dock-btn.is-soon:hover { transform: none; }
  .note-dock-btn.sky:hover, .note-dock-btn.sky.is-on { color: #38bdf8; border-color: rgba(56, 189, 248, 0.55); background: rgba(56, 189, 248, 0.1); }
  .note-dock-btn.green:hover, .note-dock-btn.green.is-on { color: #22c55e; border-color: rgba(34, 197, 94, 0.55); background: rgba(34, 197, 94, 0.1); }
  .note-dock-btn.purple:hover { color: #c084fc; border-color: rgba(192, 132, 252, 0.55); background: rgba(192, 132, 252, 0.1); }
  .note-dock-btn.amber:hover { color: #fbbf24; border-color: rgba(251, 191, 36, 0.55); background: rgba(251, 191, 36, 0.1); }
  .note-dock-sep { width: 1px; height: 20px; flex-shrink: 0; background: var(--border); }
  .note-dock-btn.fmt { font: 800 13px var(--font-note); }
  .note-dock-btn.fmt[data-key="italic"] { font-style: italic; }
  .note-dock-btn.fmt[data-key="underline"] { text-decoration: underline; }
  .note-dock-btn.fmt[data-key="strike"] { text-decoration: line-through; }
  body.note-reading .note-dock .is-format { display: none; }
  .note-fmtbar { position: fixed; left: 0; right: 0; margin: 0 auto; width: fit-content; z-index: 66; display: flex; gap: 4px; padding: 4px;
    border-radius: 999px; border: 1px solid var(--border); background: var(--surface); box-shadow: 0 10px 28px rgba(0, 0, 0, 0.3);
    max-width: calc(100vw - 16px); overflow-x: auto; scrollbar-width: none; }
  .note-fmtbar[hidden], body:not(.note-open) .note-fmtbar, body.note-reading .note-fmtbar { display: none; }
  .note-fmtbar button { height: 28px; min-width: 32px; padding: 0 8px; border-radius: 999px; border: 1px solid var(--border);
    background: var(--card); color: var(--text); font: 700 12px var(--font-ui); cursor: pointer; white-space: nowrap; flex-shrink: 0; }
  @media (max-width: 520px) { .note-fmtbar button { height: 26px; min-width: 0; padding: 0 7px; font-size: 11px; } }
  .note-fmtbar button:hover { border-color: var(--accent); color: var(--accent); }
  @media (max-width: 520px) { .note-dock .is-soon, .note-dock .sep-soon { display: none; } } /* room on phones: "later" buttons hidden */
  body.note-open .tx-toast { bottom: 72px; } /* messages show above the dock, not on it */

  @media (max-width: 768px) { .note-dock { gap: 4px; padding: 4px; } .note-dock-btn { width: 30px; height: 30px; } .note-dock-sep { height: 18px; } }
  @media (max-width: 520px) { .note-dock { gap: 3px; padding: 3px; bottom: 10px; } .note-dock-btn { width: 28px; height: 28px; } .note-dock-btn svg { width: 14px; height: 14px; } }
`;

// key, icon, colour, title, what it does ('' = comes later); 'sep' = a divider
const DOCK_ITEMS = [
  { key: 'back', iconName: 'arrowLeft', color: 'sky', title: 'Back to the notes', run: () => { location.hash = ''; } },
  'sep',
  { key: 'side', iconName: 'sidebar', color: 'green', title: 'Side panel', run: () => toggleSidePanel() },
  'sep',
  { key: 'mode', iconName: 'eye', color: 'green', title: 'Reading mode', run: () => setReadingMode(!isReadingMode()) },
  'sep-format',
  { key: 'bold', text: 'B', color: 'sky', title: 'Bold (Ctrl+B)', format: true, run: () => dockFormat('bold') },
  { key: 'italic', text: 'I', color: 'sky', title: 'Italic (Ctrl+I)', format: true, run: () => dockFormat('italic') },
  { key: 'underline', text: 'U', color: 'sky', title: 'Underline (Ctrl+U)', format: true, run: () => dockFormat('underline') },
  { key: 'strike', text: 'S', color: 'sky', title: 'Strike-through (Ctrl+Shift+X)', format: true, run: () => dockFormat('strike') },
  { key: 'more', iconName: 'chevronDown', color: 'sky', title: 'More formatting', format: true, run: () => dockToggleBar() },
  'sep-soon',
  { key: 'macros', iconName: 'sigma', color: 'purple', title: 'Macros' },
  'sep-soon',
  { key: 'font', iconName: 'type', color: 'sky', title: 'Font' },
  { key: 'size', iconName: 'textSize', color: 'sky', title: 'Text size' },
  'sep-soon',
  { key: 'library', iconName: 'book', color: 'sky', title: 'Library' },
  { key: 'pdf', iconName: 'file', color: 'sky', title: 'Export as PDF' },
  'sep-soon',
  { key: 'numbering', iconName: 'hash', color: 'amber', title: 'Numbering' },
  'sep',
  { key: 'help', iconName: 'help', color: 'sky', title: 'Shortcuts', run: () => openShortcutsHelp() },
];

let dockEl = null;
let dockBar = null; // the pop-up formatting bar

// Apply a format to the text / heading you are in (focus stays there: the buttons don't take it)
function dockFormat(name, style) {
  const el = document.activeElement;
  if (el && typeof el._format === 'function') el._format(name, style);
  else showToast('Click into some text first');
}

// The list buttons open a small list of types first (like the old app's marks)
function dockListTypes(kind, btn) {
  // the menu takes the focus: remember the text and the selection to put them back
  const target = document.activeElement;
  if (!target || typeof target._format !== 'function') { showToast('Click into some text first'); return; }
  const sel = getSelectionOffsets(target);
  const r = btn.getBoundingClientRect();
  const items = kind === 'bullet'
    ? BULLET_MARKS.map(m => ({ key: m, iconName: 'list', label: `${m}  ${m}  ${m}` }))
    : NUMBER_STYLES.map(st => ({ key: st, iconName: 'list', label: [1, 2, 3].map(n => `${numberLabel(st, n)}.`).join('  ') }));
  openPopupMenu({
    title: kind === 'bullet' ? 'Bullet list (unordered)' : 'Numbered list (ordered)',
    x: r.left, y: Math.max(8, r.top - 8 - (items.length * 34 + 40)),
    items,
    onPick: (style) => {
      target.focus({ preventScroll: true });
      if (sel) setCaret(target, sel.start, sel.end);
      target._format(kind, style);
    },
  });
}

const DOCK_BAR_TOOLS = [
  ['highlight', '==H=='], ['code', '</>'], ['maths', '$x$'], ['bullet', '• List ▾'], ['number', '1. List ▾'], ['task', '☐ Task'],
];

function dockToggleBar() {
  if (!dockBar) {
    dockBar = document.createElement('div');
    dockBar.className = 'note-fmtbar';
    dockBar.hidden = true;
    dockBar.innerHTML = DOCK_BAR_TOOLS.map(([k, label]) => `<button type="button" data-fmt="${k}" title="${k}">${label.replace(/</g, '&lt;')}</button>`).join('');
    dockBar.addEventListener('mousedown', e => e.preventDefault()); // keep the cursor in the text
    dockBar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fmt]');
      if (!b) return;
      if (b.dataset.fmt === 'bullet' || b.dataset.fmt === 'number') dockListTypes(b.dataset.fmt, b);
      else dockFormat(b.dataset.fmt);
    });
    document.body.appendChild(dockBar);
  }
  dockBar.hidden = !dockBar.hidden;
  dockPlaceBar();
  const more = dockEl.querySelector('[data-key="more"]');
  more.classList.toggle('is-on', !dockBar.hidden);
  more.querySelector('svg').style.transform = dockBar.hidden ? 'rotate(180deg)' : '';
}

function dockPlaceBar() {
  if (!dockBar || dockBar.hidden || !dockEl) return;
  const r = dockEl.getBoundingClientRect();
  dockBar.style.bottom = `${window.innerHeight - r.top + 8}px`;
}

function dockShowState() {
  const side = dockEl.querySelector('[data-key="side"]');
  side.classList.toggle('is-on', isSidePanelOpen());
  side.setAttribute('aria-pressed', isSidePanelOpen() ? 'true' : 'false');
  // the switch shows where it takes you: an eye in editing mode, a pencil in reading mode
  const mode = dockEl.querySelector('[data-key="mode"]');
  const reading = isReadingMode();
  mode.innerHTML = icon(reading ? 'edit' : 'eye', 16);
  mode.title = reading ? 'Editing mode' : 'Reading mode';
  mode.setAttribute('aria-label', mode.title);
}

// The dock (made once; note_page.js puts it on the page while a note is open)
export function getFloatingToolbar() {
  if (dockEl) return dockEl;
  if (!document.getElementById('note-dock-style')) {
    const style = document.createElement('style');
    style.id = 'note-dock-style';
    style.textContent = DOCK_CSS;
    document.head.appendChild(style);
  }
  dockEl = document.createElement('div');
  dockEl.className = 'note-dock';
  dockEl.setAttribute('role', 'toolbar');
  dockEl.setAttribute('aria-label', 'Note tools');
  dockEl.innerHTML = DOCK_ITEMS.map(it => (typeof it === 'string'
    ? `<span class="note-dock-sep${it === 'sep-format' ? ' is-format' : ''}${it === 'sep-soon' ? ' sep-soon' : ''}" aria-hidden="true"></span>`
    : `<button type="button" class="note-dock-btn ${it.color}${it.run ? '' : ' is-soon'}${it.format ? ' is-format' : ''}${it.text ? ' fmt' : ''}" data-key="${it.key}"
         title="${it.title}${it.run ? '' : ' (comes in a later step)'}" aria-label="${it.title}">${it.text || icon(it.iconName, 16)}</button>`)).join('');
  const moreSvg = dockEl.querySelector('[data-key="more"] svg');
  if (moreSvg) moreSvg.style.transform = 'rotate(180deg)'; // points up: the bar opens above
  dockEl.addEventListener('mousedown', (e) => { if (e.target.closest('.is-format')) e.preventDefault(); }); // keep the cursor in the text

  dockEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-key]');
    if (!btn) return;
    e.stopPropagation(); // e.g. don't let the side panel's "click outside" close it right away
    const item = DOCK_ITEMS.find(it => typeof it !== 'string' && it.key === btn.dataset.key);
    if (item && item.run) item.run();
    else if (item) showToast(`${item.title}: comes in a later step`);
  });
  // keep it above the on-screen keyboard (the visible part of the page shrinks when it opens)
  const vv = window.visualViewport;
  if (vv) {
    const lift = () => {
      const hidden = Math.max(0, window.innerHeight - (vv.offsetTop + vv.height));
      dockEl.style.bottom = hidden > 40 ? `${hidden + 8}px` : '';
      dockPlaceBar();
    };
    vv.addEventListener('resize', lift);
    vv.addEventListener('scroll', lift);
  }
  onSidePanelChange(dockShowState);
  onReadingModeChange(dockShowState);
  dockShowState();
  return dockEl;
}
