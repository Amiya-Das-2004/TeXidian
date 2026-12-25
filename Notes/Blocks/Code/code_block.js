// code_block.js — a code block (step 10a), like the old app's Code_Block.js:
//   { type: 'code', title (default "Code"), language, code, showHead }   (old notes may use `content` for the code)
// - Owner, 2026-12-25: the header (title bar) is OFF unless block.showHead — the block is slim, with a small
//   copy button at its top right that names the language ("python ⧉"), like Obsidian. The "Heading" switch in
//   the block's strip turns the header on (title + the same copy button). The title is kept while it is off.
// - The "Numbers" switch beside it shows / hides the line numbers (block.hideNumbers; shown by default).
// - A card: a header (title, language, Copy button) and the code with line numbers and colours
//   (Writing_Engine/Highlight/code_highlight.js: Plain, Python, Bash, LaTeX — built in, offline).
// - Code is kept exactly as typed or pasted (no tidying). Reading mode: only Copy in the header.
// - Editing: click the code (or arrive with Ctrl+Enter / the picker / ``` + Enter in text / a paste of
//   ```code```): the shared code editor (line numbers, colours, Tab = 2 spaces, grows, then scrolls),
//   and the title can be typed in the header. The block's strip (a row inside the block) has its
//   number, a language button ("Python ▾": built-in languages, your own highlighters, and "Custom…" to
//   make or change one — code_custom_dialog.js, saved in Customization.json) and the block buttons.
// - Ends with Esc, Ctrl+Enter (→ next block), ✓ or a click elsewhere. Backspace in empty code removes it.

import { attachLatexMenu } from '../../Writing_Engine/latex_menu.js';
import { createCodeEditor } from '../../Writing_Engine/code_editor.js';
import { highlightCode, codeLanguageInfo, CODE_LANGUAGES, CODE_HIGHLIGHT_CSS } from '../../Writing_Engine/Highlight/code_highlight.js';
import { refreshEditFocus } from '../Block_Frame/edit_focus.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { showToast } from '../../../src/Common/toast.js';
import { icon } from '../../../src/Common/icons.js';
import { codeCustomList, openCodeCustomDialog } from './code_custom_dialog.js';
import { onCustomizationChange } from '../../../src/Customization/customization_store.js';

export const CODE_BLOCK_CSS = `
  .blk-code { position: relative; margin: 0.6em 0; border: 1px solid var(--border); border-radius: 10px; overflow: hidden; background: var(--surface); }
  .blk-code:not(.has-head) > .blk-code-head { display: none; }
  .blk-code-chip { position: absolute; top: 5px; right: 6px; z-index: 2; display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 8px;
    border-radius: 6px; border: 1px solid transparent; background: transparent; color: var(--text-dim); font: 600 11px var(--font-ui);
    cursor: pointer; opacity: 0.75; transition: opacity 0.15s, background 0.15s; }
  .blk-code:hover .blk-code-chip { opacity: 1; background: rgba(127, 127, 127, 0.14); }
  .blk-code-chip:hover { color: var(--accent); border-color: var(--accent); }
  .blk-code.has-head .blk-code-chip, .blk-code.is-editing .blk-code-chip { display: none; }
  .blk-code:not(.has-head) .blk-code-text { padding-right: 90px; }
  .blk-code-headbtn { display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 8px; border-radius: 7px; cursor: pointer; margin-left: 4px;
    border: 1px solid var(--border); background: var(--surface); color: var(--text-secondary); font: 600 11px var(--font-ui); white-space: nowrap; }
  .blk-code-headbtn:hover { color: var(--text); }
  .blk-code-headbtn[aria-pressed="true"] { color: var(--accent); border-color: var(--accent); background: var(--accent-soft); }
  .blk-code-tools { display: inline-flex; align-items: center; }
  .blk-code.no-nums .blk-code-nums, .blk-code.no-nums .cde-gutter { display: none; }
  .blk-code-head { display: flex; align-items: center; gap: 8px; padding: 5px 8px 5px 12px; background: #161926; color: #e2e8f0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08); font: 600 12px var(--font-ui); }
  [data-theme="light"] .blk-code-head { background: #eaecf5; color: #1e293b; border-bottom-color: var(--border); }
  .blk-code-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .blk-code-titlein { flex: 1; min-width: 0; padding: 2px 6px; border: 1px solid transparent; border-radius: 6px; background: transparent;
    color: inherit; font: inherit; outline: none; }
  .blk-code-titlein:hover, .blk-code-titlein:focus { border-color: rgba(127, 127, 127, 0.4); }
  .blk-code-lang { font: 700 10px var(--font-ui); letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.65; }
  .blk-code-copy { display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 8px; border-radius: 6px; cursor: pointer;
    border: 1px solid rgba(255, 255, 255, 0.1); background: rgba(255, 255, 255, 0.08); color: inherit; font: 600 11px var(--font-ui); }
  [data-theme="light"] .blk-code-copy { border-color: rgba(0, 0, 0, 0.1); background: rgba(0, 0, 0, 0.05); }
  .blk-code-copy:hover { border-color: var(--accent); color: var(--accent); }
  .blk-code-view { display: flex; margin: 0; background: #12141e; color: #abb2bf; overflow-x: hidden; cursor: text;
    font: 12.5px/1.6 var(--font-code); tab-size: 2; scrollbar-width: thin; }
  [data-theme="light"] .blk-code-view { background: #f8fafc; color: #1e293b; }
  .blk-code:not(.can-edit) .blk-code-view { cursor: auto; }
  .blk-code-nums { flex-shrink: 0; padding: 10px 8px 10px 10px; text-align: right; color: var(--text-dim); user-select: none;
    border-right: 1px solid rgba(127, 127, 127, 0.2); white-space: pre; }
  .blk-code-text { position: relative; flex: 1; min-width: 0; margin: 0; padding: 10px 14px; white-space: pre-wrap; overflow-wrap: anywhere; } /* long lines wrap (owner) */
  .blk-code-nums > div { white-space: pre; }
  .blk-code-mirror { position: absolute; left: 0; right: 0; top: 0; visibility: hidden; pointer-events: none; padding: inherit; white-space: pre-wrap;
    overflow-wrap: anywhere; font: inherit; tab-size: inherit; }
  .blk-code-text *, .blk-code-mirror * { font-weight: 400 !important; font-style: normal !important; }
  .blk-code-view.is-empty .blk-code-text { color: var(--text-dim); font-family: var(--font-ui); }
  .blk-code .cde { display: none; border: none; border-radius: 0; }
  .blk-code.is-editing .cde { display: flex; }
  .blk-code.is-editing .blk-code-view { display: none; }
  .blk-code.is-editing .cde-body { max-height: 60vh; }
  .blk-code .cde-head { display: none; } /* the block's own header already names the language */
  .blk-code-langbtn { display: inline-flex; align-items: center; height: 24px; padding: 0 8px; border-radius: 7px; cursor: pointer;
    border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 700 11px var(--font-ui); white-space: nowrap; }
  .blk-code-langbtn:hover { border-color: var(--accent); color: var(--accent); }
${CODE_HIGHLIGHT_CSS}
`;

function codeText(block) {
  return String(block.code != null ? block.code : (block.content || ''));
}

function codeEscapeAttr(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// The custom highlighters (Customization.json, code_custom_dialog.js)
function codeCustoms() {
  return codeCustomList();
}

export function renderCodeBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-code';
  el.contentEditable = 'false';
  const editable = Boolean(ctx && ctx.editable);
  const info = () => codeLanguageInfo(block.language, codeCustoms());
  const colour = text => highlightCode(text, block.language, codeCustoms());

  const head = document.createElement('div');
  head.className = 'blk-code-head';
  const view = document.createElement('div');
  view.className = 'blk-code-view';
  const chip = document.createElement('button'); // the slim block's copy button (no header)
  chip.type = 'button';
  chip.className = 'blk-code-chip';
  chip.title = 'Copy the code';
  el.append(head, chip, view);

  function drawHead() {
    const title = block.title || 'Code';
    head.innerHTML = `${editable ? `<input type="text" class="blk-code-titlein" value="${codeEscapeAttr(title)}" aria-label="Code title" spellcheck="false">`
      : `<span class="blk-code-title">${codeEscapeAttr(title)}</span>`}
      <button type="button" class="blk-code-copy" title="Copy the code">${codeEscapeAttr(info().label.toLowerCase())} ${icon('copy', 12)}</button>`;
    el.classList.toggle('has-head', Boolean(block.showHead));
    el.classList.toggle('no-nums', Boolean(block.hideNumbers));
    chip.innerHTML = `${codeEscapeAttr(info().label.toLowerCase())} ${icon('copy', 12)}`;
  }

  function drawView() {
    const code = codeText(block);
    view.classList.toggle('is-empty', !code);
    const lines = code ? code.split('\n').length : 1;
    view.innerHTML = `<div class="blk-code-nums" aria-hidden="true">${Array.from({ length: lines }, (_, i) => `<div>${i + 1}</div>`).join('')}</div>
      <pre class="blk-code-text">${code ? colour(code) : (editable ? 'Click to write code' : '')}</pre>`;
    requestAnimationFrame(sizeNums);
  }

  // a wrapped line takes several rows: its number stands at the first, the next number lower down
  function sizeNums() {
    const pre = view.querySelector('.blk-code-text');
    const nums = view.querySelector('.blk-code-nums');
    if (!pre || !nums || !pre.isConnected) return;
    const mirror = document.createElement('div');
    mirror.className = 'blk-code-mirror';
    codeText(block).split('\n').forEach((line) => { const d = document.createElement('div'); d.textContent = line || ' '; mirror.appendChild(d); });
    pre.appendChild(mirror);
    [...mirror.children].forEach((d, i) => { if (nums.children[i]) nums.children[i].style.height = `${d.offsetHeight}px`; });
    mirror.remove();
  }
  if (typeof ResizeObserver !== 'undefined') {
    let lastW = 0;
    new ResizeObserver(() => { const w = view.clientWidth; if (w && w !== lastW) { lastW = w; sizeNums(); } }).observe(view);
  }

  drawHead();
  drawView();
  // a highlighter changed (made, changed or deleted in the Custom box): colour again
  const stopListening = onCustomizationChange(() => {
    if (!el.isConnected) { stopListening(); return; }
    drawHead();
    if (!el.classList.contains('is-editing')) drawView();
    if (el._afterCustom) el._afterCustom();
  });

  const copy = async () => {
    try { await navigator.clipboard.writeText(codeText(block)); showToast('Code copied'); } catch (_) { showToast('Could not copy', 'error'); }
  };
  head.addEventListener('click', (e) => { if (e.target.closest('.blk-code-copy')) copy(); });
  chip.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); });
  chip.addEventListener('click', (e) => { e.stopPropagation(); copy(); });
  if (!editable) return el;

  el.classList.add('can-edit');
  const store = (text) => {
    block.code = text;
    if ('content' in block) delete block.content; // the old name; `code` is used now
    ctx.changed(block);
  };

  const editor = createCodeEditor({
    value: codeText(block), label: info().label.toUpperCase(), highlight: colour,
    onInput: (text) => { store(text); refreshEditFocus(); },
    onKeyDown: (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finish(); ctx.goNextOrNew(block); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(); }
      else if (e.key === 'Backspace' && !ta.value && ta.selectionStart === 0) { e.preventDefault(); finish(); ctx.removeBlock(block); }
    },
  });
  const ta = editor.textarea;
  ta.dataset.focusTarget = '1';
  ta.setAttribute('aria-label', 'Code');
  attachLatexMenu(ta, { kind: 'code' }); // right-click: Select all · Cut · Copy · Paste (like the other code boxes)
  el.appendChild(editor.el);

  // the language button, in the block's strip
  const langBtn = document.createElement('button');
  langBtn.type = 'button';
  langBtn.className = 'blk-code-langbtn';
  langBtn.title = 'Language (colours)';
  const drawLangBtn = () => { langBtn.textContent = `${info().label} ▾`; };
  drawLangBtn();
  langBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const r = langBtn.getBoundingClientRect();
    const now = info().key;
    openPopupMenu({
      title: 'Language', x: r.left, y: r.bottom + 6, keepFocus: true,
      items: [...[...CODE_LANGUAGES, ...codeCustoms().map(c => [c.key, c.name])].map(([k, label]) => ({ key: k, iconName: 'code', label, hint: k === now ? 'now' : '' })),
        'sep', { key: '__custom', iconName: 'edit', label: info().custom ? `Change "${info().label}"…` : 'Custom…', hint: 'own colours' }],
      onPick: (key) => {
        if (key === '__custom') {
          openCodeCustomDialog({
            editKey: info().custom ? info().key : '', base: info().base,
            onSaved: (saved) => { if (saved) { block.language = saved; ctx.changed(block); } el._afterCustom(); },
          });
          return;
        }
        block.language = key;
        ctx.changed(block);
        drawLangBtn();
        drawHead();
        drawView();
        el.querySelector('.cde-lang').textContent = info().label.toUpperCase();
        editor.refresh();
      },
    });
  });
  // the header switch, beside it (owner: off by default — a slim block)
  const headBtn = document.createElement('button');
  headBtn.type = 'button';
  headBtn.className = 'blk-code-headbtn';
  const drawHeadBtn = () => {
    headBtn.setAttribute('aria-pressed', block.showHead ? 'true' : 'false');
    headBtn.title = block.showHead ? 'Header shown (title bar) — click to hide it' : 'No header — click to show a title bar';
    headBtn.textContent = 'Heading';
  };
  drawHeadBtn();
  headBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const flip = () => { if (block.showHead) delete block.showHead; else block.showHead = true; };
    if (ctx.updateBlock) ctx.updateBlock(block, flip); else { flip(); ctx.changed(block); }
    drawHeadBtn();
    drawHead();
  });
  // the line-numbers switch (owner, 2026-12-25)
  const numBtn = document.createElement('button');
  numBtn.type = 'button';
  numBtn.className = 'blk-code-headbtn';
  const drawNumBtn = () => {
    numBtn.setAttribute('aria-pressed', block.hideNumbers ? 'false' : 'true');
    numBtn.title = block.hideNumbers ? 'No line numbers — click to show them' : 'Line numbers shown — click to hide them';
    numBtn.textContent = 'Numbers';
  };
  drawNumBtn();
  numBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const flip = () => { if (block.hideNumbers) delete block.hideNumbers; else block.hideNumbers = true; };
    if (ctx.updateBlock) ctx.updateBlock(block, flip); else { flip(); ctx.changed(block); }
    drawNumBtn();
    drawHead();
  });
  const tools = document.createElement('span');
  tools.className = 'blk-code-tools';
  tools.append(langBtn, headBtn, numBtn);
  el._barTools = tools;
  el._afterCustom = () => { drawLangBtn(); drawHead(); drawView(); el.querySelector('.cde-lang').textContent = info().label.toUpperCase(); editor.refresh(); };

  // start / end editing (like the equation)
  const start = () => { el.classList.add('is-editing'); editor.refresh(); refreshEditFocus(); };
  const finish = () => { el.classList.remove('is-editing'); drawView(); refreshEditFocus(); };
  el._finishEditing = finish;
  ta.addEventListener('focus', start);
  ta.addEventListener('blur', () => setTimeout(() => {
    if (!document.hasFocus() || !el.isConnected) return;
    if (el.contains(document.activeElement)) return; // e.g. typing the title
    finish();
  }, 0));
  view.addEventListener('mousedown', (e) => {
    e.preventDefault();
    el.classList.add('is-editing'); // show it first: a hidden box can't take the cursor
    ta.focus();
  });

  head.addEventListener('focusout', () => setTimeout(() => {
    if (document.hasFocus() && el.isConnected && !el.contains(document.activeElement) && el.classList.contains('is-editing')) finish();
  }, 0));

  // the title
  head.addEventListener('input', (e) => {
    if (!e.target.classList.contains('blk-code-titlein')) return;
    block.title = e.target.value;
    ctx.changed(block);
  });
  head.addEventListener('keydown', (e) => {
    if (!e.target.classList.contains('blk-code-titlein')) return;
    if (e.key === 'Enter') { e.preventDefault(); el.classList.add('is-editing'); ta.focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.target.blur(); }
  });
  return el;
}
