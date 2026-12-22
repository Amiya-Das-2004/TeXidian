// code_editor.js — the writing area for code (equation TeX now; later code, tables, TikZ).
// Like the old app's: a bar ("LATEX · 6 lines" + buttons), line numbers on the left, coloured code.
// Owner's change: no drag-to-resize handle — the area grows as you type, until the space it is given
// is full (its block sets a max height), then it scrolls inside.
// It is a <textarea> (so typing is plain and reliable) with the coloured copy drawn exactly under it.
// Tab puts in two spaces. Long lines scroll sideways.

const CODE_CSS = `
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
  .cde-ta::selection { background: color-mix(in srgb, var(--accent) 35%, transparent); color: transparent; }
`;

function cdeEnsureStyle() {
  if (document.getElementById('cde-style')) return;
  const style = document.createElement('style');
  style.id = 'cde-style';
  style.textContent = CODE_CSS;
  document.head.appendChild(style);
}

// options: { value, label ('LATEX'), highlight(text) → HTML, onInput(text), onKeyDown(e) }
// Returns { el, textarea, tools (put buttons here), getValue(), setValue(text), refresh() }
export function createCodeEditor({ value = '', label = 'CODE', highlight = t => t, onInput = () => {}, onKeyDown = () => {} }) {
  cdeEnsureStyle();
  const el = document.createElement('div');
  el.className = 'cde';
  el.innerHTML = `
    <div class="cde-head"><span class="cde-lang"></span><span class="cde-count"></span><span class="cde-tools"></span></div>
    <div class="cde-body"><div class="cde-gutter" aria-hidden="true"></div>
      <div class="cde-area"><pre class="cde-hl" aria-hidden="true"></pre><textarea class="cde-ta" spellcheck="false" wrap="off" autocomplete="off" autocapitalize="off"></textarea></div></div>`;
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
    gutter.textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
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
  requestAnimationFrame(refresh);
  refresh();
  return {
    el, textarea: ta, tools: el.querySelector('.cde-tools'),
    getValue: () => ta.value,
    setValue: (text) => { ta.value = text; refresh(); },
    refresh,
  };
}
