// deck_editor.js — the slide deck editor (owner, 2027-01-01: no dragging; each slide is written in the TeXidian slide
// language, slide_code.js, and drawn as a Beamer-like slide).
//   Top:    the deck's name · Slide | Code (the slide, or THIS slide's own code) · + File · 16:9 / 4:3 · ⛶ Present
//   Left:   small pictures of the slides — click to go there, drag to reorder, + New slide, right-click: copy / paste
//           after / new / delete. (Phones: a row on top.)
//   Middle: Slide: the slide, as it will look. Code: the slide's code (wide screens: the slide beside it, live),
//           its mistakes listed in plain words under it.
// Pictures / videos: + File, or drop a file onto the code — kept in the notes file (videos over 10 MB may go to the access
// folder, as in the Video block), named in the deck's files, and the \image{…} / \video{…} line is written for you.
// mountDeckEditor(host, deck) · unmountDeckEditor() · isDeckEditorOpen()

import { SaveNotesState } from '../src/Notes_Data/notes_state.js';
import { openPopupMenu } from '../src/Common/popup_menu.js';
import { openDialog } from '../src/Common/dialog.js';
import { showToast } from '../src/Common/toast.js';
import { createCodeEditor } from '../Notes/Writing_Engine/code_editor.js';
import { highlightLatex } from '../Notes/Writing_Engine/Highlight/latex.js';
import { imagesFromFilesQuiet } from '../Notes/Image_Store/image_input.js';
import { storeMediaFile, MEDIA_INSIDE_MAX, mediaTypeOf } from '../Notes/Blocks/Media/media_files.js';
import { ensurePdfFont } from '../src/Export/PDF/pdf_fonts.js';
import { renderSlide, fitSlide, slideViewCtx, shrinkSlideToFit, deckLook, onSlidePicture } from './slide_render.js';
import { presentDeck } from './deck_present.js';
import { listSlideTemplates, saveSlideTemplate, applySlideTemplate, removeSlideTemplate } from './slide_templates.js';
import { withCustomizationFile } from '../src/Customization/need_customization.js';
import { openShortcutsHelp } from '../Notes/Floating_Toolbar/shortcuts_help.js';
import { deckSlides, addSlide, removeSlide, moveSlide, copySlideData, pasteSlideData, deckSize, deckStyle, slideParsed, compileDeck, DECK_ASPECTS } from './slides_data.js';

export const DECK_EDITOR_CSS = `
  body.deck-open .note-dock, body.deck-open .note-side-panel { display: none !important; }
  /* the card label (02_Notes_Card.js): Note / Slides, beside the ⋯ (owner) */
  .note-card-kind { align-self: center; height: 18px; padding: 0 7px; border-radius: 999px; display: inline-flex; align-items: center;
    font: 700 9.5px var(--font-ui); letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-dim); border: 1px solid var(--border); }
  .note-card-kind.is-slides { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 55%, transparent); background: var(--accent-soft); }
  .deck-ed { display: flex; flex-direction: column; height: calc(100vh - 74px); min-height: 360px; color: var(--text); font-family: var(--font-ui); }
  .deck-top { display: flex; align-items: center; gap: 6px; padding: 8px 12px; border-bottom: 1px solid var(--border); flex-wrap: wrap; }
  .deck-name { font: 700 14px var(--font-ui); margin-right: 6px; max-width: 28vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .deck-btn { height: 28px; padding: 0 11px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); color: var(--text);
    font: 600 12px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .deck-btn:hover { border-color: var(--accent); color: var(--accent); }
  .deck-btn.is-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .deck-switch { display: inline-flex; padding: 2px; gap: 2px; border-radius: 9px; border: 1px solid var(--border); background: var(--surface); }
  .deck-switch button { height: 24px; padding: 0 12px; border: 0; border-radius: 7px; background: transparent; color: var(--text-secondary); font: 600 12px var(--font-ui); cursor: pointer; }
  .deck-switch button.is-on { background: var(--accent); color: #fff; }
  .deck-sp { flex: 1; }
  .deck-errcount { font: 600 12px var(--font-ui); color: var(--danger, #dc2626); }
  .deck-body { flex: 1; display: flex; min-height: 0; }
  .deck-strip { width: 176px; flex: none; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 10px; border-right: 1px solid var(--border); box-sizing: border-box; }
  .deck-thumb { position: relative; display: flex; gap: 6px; align-items: flex-start; cursor: pointer; }
  .deck-thumb-sec { font: 600 10.5px var(--font-ui); color: var(--accent); margin: 2px 0 -6px 20px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .deck-thumb-no { font: 600 11px var(--font-ui); color: var(--text-dim); width: 14px; text-align: right; padding-top: 2px; }
  .deck-thumb-hold { position: relative; overflow: hidden; border-radius: 4px; border: 2px solid transparent; box-shadow: 0 1px 4px rgba(0,0,0,0.3); pointer-events: none; }
  .deck-thumb.is-on .deck-thumb-hold { border-color: var(--accent); }
  .deck-thumb.is-drop::before { content: ''; position: absolute; left: 0; right: 0; top: -6px; height: 3px; border-radius: 2px; background: var(--accent); }
  .deck-main { flex: 1; min-width: 0; display: flex; min-height: 0; }
  .deck-stage { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: center; padding: 18px; box-sizing: border-box; overflow: hidden;
    background: color-mix(in srgb, var(--text) 4%, transparent); }
  .deck-hold { position: relative; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.35); }
  .deck-codepane { flex: 1 1 55%; min-width: 0; display: flex; flex-direction: column; padding: 12px; gap: 8px; box-sizing: border-box; min-height: 0; }
  .deck-codepane .cde { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .deck-codepane .cde-body { flex: 1; min-height: 160px; overflow: auto; }
  .deck-codepane.is-drop .cde { outline: 2px dashed var(--accent); outline-offset: 2px; }
  .deck-errors { font: 12.5px/1.45 var(--font-ui); color: var(--danger, #dc2626); max-height: 90px; overflow: auto; }
  .deck-errors:empty { display: none; }
  .deck-errors div { cursor: pointer; }
  .deck-errors div:hover { text-decoration: underline; }
  .deck-codehelp { font: 12px/1.45 var(--font-ui); color: var(--text-dim); }
  .deck-codehelp code { font: 11.5px var(--font-code); background: var(--surface); padding: 0 4px; border-radius: 4px; }
  .deck-main.is-code .deck-stage { flex: 1 1 45%; }
  @media (max-width: 1000px) { .deck-main.is-code .deck-stage { display: none; } }
  @media (max-width: 720px) {
    .deck-ed { height: calc(100vh - 64px); }
    .deck-body { flex-direction: column; }
    .deck-strip { width: auto; flex-direction: row; overflow-x: auto; overflow-y: hidden; border-right: 0; border-bottom: 1px solid var(--border); padding: 8px; }
    .deck-thumb { flex-direction: column; flex: none; }
    .deck-thumb.is-drop::before { left: -6px; top: 0; bottom: 0; width: 3px; height: auto; right: auto; }
    .deck-stage { padding: 8px; }
    .deck-name { display: none; }
  }
`;

const DECK_CLIP_KEY = 'texidian-slide-clipboard';
let ed = null; // { host, deck, at, mode: 'slide' | 'code', editor, … }

function deckStyleTag() {
  if (document.getElementById('deck-editor-style')) return;
  const st = document.createElement('style');
  st.id = 'deck-editor-style';
  st.textContent = DECK_EDITOR_CSS;
  document.head.appendChild(st);
}

function deckCurrent() { return deckSlides(ed.deck)[ed.at]; }

function deckSaveSoon() {
  clearTimeout(ed.saveTimer);
  ed.saveTimer = setTimeout(() => { if (ed) SaveNotesState(); }, 300);
}

// Desmos graphs and videos draw "live" on the slide (they keep a picture / a frame for thumbnails, Present and PDF)
function deckCtxFor(b, numCtx = {}) {
  if (b.type !== 'desmos' && b.type !== 'media') return slideViewCtx(numCtx);
  return slideViewCtx({ ...numCtx, editable: true, changed: () => deckSaveSoon(), updateBlock: (x, fn) => { if (typeof fn === 'function') fn(); deckSaveSoon(); } });
}

// ---------- the strip ----------

function deckThumb(i) {
  const slide = deckSlides(ed.deck)[i];
  const t = document.createElement('div');
  t.className = `deck-thumb${i === ed.at ? ' is-on' : ''}`;
  t.dataset.i = String(i);
  t.draggable = true;
  t.innerHTML = '<span class="deck-thumb-no"></span><div class="deck-thumb-hold"></div>';
  t.firstChild.textContent = String(i + 1);
  const hold = t.querySelector('.deck-thumb-hold');
  const el = renderSlide(ed.deck, slide, i, { thumb: true });
  hold.appendChild(el);
  const [W, H] = deckSize(ed.deck);
  fitSlide(el, hold, 136, 136 * H / W);
  requestAnimationFrame(() => shrinkSlideToFit(el));
  const sec = slideParsed(ed.deck, slide).fields.section; // \sectionpages: Present shows a divider here
  if (sec && slide.layout !== 'title' && deckLook(ed.deck).sectionpages) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;flex:none';
    wrap.innerHTML = '<div class="deck-thumb-sec"></div>';
    wrap.firstChild.textContent = `§ ${sec.replace(/\$[^$]*\$/g, '…')}`;
    wrap.title = 'Present shows a section page (name + progress bar) here';
    wrap.appendChild(t);
    return wrap;
  }
  return t;
}

function deckDrawStrip(only = null) {
  const strip = ed.host.querySelector('.deck-strip');
  const slides = deckSlides(ed.deck);
  if (only != null && strip.querySelectorAll('.deck-thumb').length === slides.length) {
    const old = strip.querySelector(`.deck-thumb[data-i="${only}"]`);
    if (old) { (old.parentElement === strip ? old : old.parentElement).replaceWith(deckThumb(only)); return; }
  }
  strip.innerHTML = '';
  slides.forEach((_, i) => strip.appendChild(deckThumb(i)));
  strip.insertAdjacentHTML('beforeend', '<button type="button" class="deck-btn" data-a="newslide" title="A new slide after this one">+ New slide</button>');
}

function deckGo(i) {
  ed.at = Math.max(0, Math.min(deckSlides(ed.deck).length - 1, i));
  deckDrawMain();
  ed.host.querySelectorAll('.deck-thumb').forEach(t => t.classList.toggle('is-on', Number(t.dataset.i) === ed.at));
  const on = ed.host.querySelector('.deck-thumb.is-on');
  if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

// ---------- the slide / the code ----------

function deckDrawSlide() {
  const stage = ed.host.querySelector('.deck-stage');
  const hold = ed.host.querySelector('.deck-hold');
  if (!stage || stage.offsetParent === null) return;
  hold.innerHTML = '';
  const el = renderSlide(ed.deck, deckCurrent(), ed.at, { ctxFor: deckCtxFor, placeholders: true });
  hold.appendChild(el);
  fitSlide(el, hold, stage.clientWidth - 36, stage.clientHeight - 36);
  requestAnimationFrame(() => shrinkSlideToFit(el));
}

function deckShowErrors() {
  const box = ed.host.querySelector('.deck-errors');
  const count = ed.host.querySelector('.deck-errcount');
  const errs = slideParsed(ed.deck, deckCurrent()).errors;
  if (count) count.textContent = errs.length ? `${errs.length} to fix` : '';
  if (!box) return;
  box.innerHTML = errs.map(e => `<div data-line="${e.line}">Line ${e.line}: ${e.msg.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</div>`).join('');
}

function deckDrawMain() {
  const main = ed.host.querySelector('.deck-main');
  main.classList.toggle('is-code', ed.mode === 'code');
  ed.host.querySelectorAll('.deck-switch button').forEach(b => b.classList.toggle('is-on', b.dataset.mode === ed.mode));
  let pane = main.querySelector('.deck-codepane');
  if (ed.mode === 'code') {
    if (!pane) {
      pane = document.createElement('div');
      pane.className = 'deck-codepane';
      main.prepend(pane);
    }
    pane.innerHTML = '';
    ed.editor = createCodeEditor({
      value: deckCurrent().code, label: `SLIDE ${ed.at + 1} CODE`, highlight: highlightLatex, wrap: true,
      onInput: (text) => {
        const slide = deckCurrent();
        slide.code = text;
        clearTimeout(ed.codeTimer);
        ed.codeTimer = setTimeout(() => {
          if (!ed) return;
          slideParsed(ed.deck, slide);
          deckShowErrors();
          deckDrawSlide();
          deckDrawStrip(slide.layout === 'title' ? null : ed.at); // (the title page's \header / \footer change every slide)
          deckSaveSoon();
        }, 350);
      },
    });
    pane.appendChild(ed.editor.el);
    pane.insertAdjacentHTML('beforeend', `<div class="deck-errors"></div>
      <div class="deck-codehelp"><code>\\title{…}</code> · text with <code>$maths$</code>, <code>**bold**</code>, <code>{\\Large …}</code>, <code>- lists</code> · <code>$$ … $$</code> ·
        <code>\\pause</code> · <code>\\image{name}</code> · <code>\\video{name}</code> (drop a file here, or + File) · <code>\\begin{columns}</code> <code>\\column{0.5}</code> ·
        <code>\\begin{theorem}{Title}</code> · <code>\\begin{code}[python]</code> · <code>\\desmos{y=x^2}</code> — <b>?</b> (top right) has the whole list</div>`);
    deckShowErrors();
  } else {
    if (pane) pane.remove();
    ed.editor = null;
    deckShowErrors();
  }
  deckDrawSlide();
}

// ---------- files (pictures, videos) ----------

function deckFreeName(name) {
  const files = ed.deck.files;
  if (!files[name]) return name;
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  let n = 2;
  while (files[`${base}-${n}${ext}`]) n++;
  return `${base}-${n}${ext}`;
}

async function deckAddFile(file) {
  const raw = String(file.name || 'file').replace(/[{}\\%\s]+/g, '-');
  const isVideo = /^video\//.test(file.type) || /\.(mp4|m4v|webm|mov|ogv|ogg|mkv|avi|wmv|flv|3gp|mpe?g|gif)$/i.test(raw);
  const isImage = !isVideo && (/^image\//.test(file.type) || /\.(png|jpe?g|webp|svg|bmp|avif)$/i.test(raw));
  if (!isVideo && !isImage) { showToast('Add a picture or a video / GIF', 'error'); return ''; }
  const name = deckFreeName(raw);
  try {
    if (isImage) {
      const refs = await imagesFromFilesQuiet([file]);
      if (!refs.length) throw new Error('the picture could not be read');
      ed.deck.files[name] = { url: refs[0], name };
      return `\\image{${name}}`;
    }
    let where = 'inside';
    if (file.size > MEDIA_INSIDE_MAX && !window.__TEXIDIAN_STANDALONE__) {
      where = await new Promise((res) => {
        openDialog({
          title: 'A big file',
          body: `<p style="margin:0 0 8px">“${name}” is <b>${(file.size / 1024 / 1024).toFixed(1)} MB</b>. Inside your notes file it makes opening and saving slow.</p>
            <p style="margin:0;color:var(--text-secondary);font-size:13px">Keep it in your <b>access folder</b> (Connect menu → Access folder): the deck keeps only its name and it still plays.</p>`,
          buttons: [{ label: 'Cancel', onClick: () => res('') }, { label: 'Keep inside the notes file', onClick: () => res('inside') }, { label: 'Keep in my access folder', primary: true, onClick: () => res('access') }],
          onDismiss: () => res(''),
        });
      });
      if (!where) return '';
    }
    showToast(`Adding ${name}…`, 'ok', 2000);
    const kept = await storeMediaFile(file, where);
    ed.deck.files[name] = { ...kept, name, mime: mediaTypeOf(name, file.type) };
    return `\\video{${name}}`;
  } catch (e) {
    showToast(`Could not add ${name}: ${e.message || e}`, 'error', 5000);
    return '';
  }
}

// add files; their lines go in at the cursor (code) or at the end of this slide's code
async function deckAddFiles(files) {
  const lines = [];
  const slide = deckCurrent();
  const code = () => (ed.editor ? ed.editor.getValue() : slide.code);
  for (const f of files) {
    const line = await deckAddFile(f);
    if (!line || !ed) continue;
    const named = /\{(.*)\}$/.exec(line)[1];
    if (code().includes(`{${named}}`)) continue; // the code already names it (e.g. written first, file added after)
    lines.push(line);
  }
  if (!ed) return;
  slideParsed(ed.deck, slide);
  if (!lines.length) { deckDrawMain(); deckDrawStrip(ed.at); deckSaveSoon(); showToast('Added — the code already uses it'); return; }
  const ta = ed.editor && ed.editor.textarea;
  if (ta) {
    const at = ta.selectionStart != null ? ta.selectionStart : ta.value.length;
    const before = ta.value.slice(0, at);
    const insert = `${before && !before.endsWith('\n') ? '\n' : ''}${lines.join('\n')}\n`;
    ta.setRangeText(insert, at, ta.selectionEnd != null ? ta.selectionEnd : at, 'end');
    ta.dispatchEvent(new Event('input'));
  } else {
    slide.code = `${slide.code.replace(/\s*$/, '')}\n${lines.join('\n')}\n`;
    slideParsed(ed.deck, slide);
    deckDrawMain();
    deckDrawStrip(ed.at);
    deckSaveSoon();
  }
  showToast(`Added ${lines.join(', ')} to slide ${ed.at + 1}`);
}

// ---------- events ----------

function deckOnClick(e) {
  const a = e.target.closest('[data-a], [data-mode], [data-line]');
  if (a && a.dataset.mode) { ed.mode = a.dataset.mode; deckDrawMain(); return; }
  if (a && a.dataset.line && ed.editor) {
    const ta = ed.editor.textarea;
    const lines = ta.value.split('\n');
    const pos = lines.slice(0, Number(a.dataset.line) - 1).join('\n').length + (Number(a.dataset.line) > 1 ? 1 : 0);
    ta.focus(); ta.setSelectionRange(pos, pos + (lines[Number(a.dataset.line) - 1] || '').length);
    return;
  }
  if (a) {
    const act = a.dataset.a;
    if (act === 'present') presentDeck(ed.deck, ed.at);
    else if (act === 'help') openShortcutsHelp('slides');
    else if (act === 'newslide') { addSlide(ed.deck, ed.at); ed.at += 1; deckDrawStrip(); deckGo(ed.at); deckSaveSoon(); }
    else if (act === 'file') {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.multiple = true; inp.accept = 'image/*,video/*,.gif,.mp4,.webm,.mov,.ogv,.ogg,.mkv,.avi';
      inp.addEventListener('change', () => { if (inp.files && inp.files.length) deckAddFiles([...inp.files]); });
      inp.click();
    } else if (act === 'template') {
      deckTemplateMenu(a);
    } else if (act === 'aspect') {
      const r = a.getBoundingClientRect();
      openPopupMenu({
        title: 'Slide shape', x: r.left, y: r.bottom + 6,
        items: Object.keys(DECK_ASPECTS).map(k => ({ key: k, glyph: '▭', label: k, hint: k === (ed.deck.aspect || '16:9') ? 'now' : '' })),
        onPick: (k) => { if (k === ed.deck.aspect) return; ed.deck.aspect = k; a.textContent = `${k} ▾`; deckDrawStrip(); deckDrawSlide(); deckSaveSoon(); },
      });
    }
    return;
  }
  const thumb = e.target.closest('.deck-thumb');
  if (thumb) deckGo(Number(thumb.dataset.i));
}

// Templates (owner, 2027-01-02): the title page's look lines + logos, kept in Customization.json
function deckTemplateMenu(a) {
  const r = a.getBoundingClientRect();
  const list = listSlideTemplates();
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  openPopupMenu({
    title: 'Templates', x: r.left, y: r.bottom + 6,
    items: [
      { key: 'save', glyph: '＋', label: 'Save this look as a template…' },
      ...(list.length ? ['sep', { head: 'Use a template' }, ...list.map((t, i) => ({ key: `use:${i}`, glyph: '▦', label: t.name, hint: t.aspect || '' }))] : []),
      ...(list.length ? ['sep', { key: 'remove', glyph: '✕', label: 'Remove a template…', danger: true }] : []),
    ],
    onPick: (k) => {
      if (k === 'save') {
        withCustomizationFile('Slide templates', () => {
          const page = deckSlides(ed.deck).find(s => s.layout === 'title');
          const guess = (page && (/\\title\{([^}]*)\}/.exec(page.code) || [])[1]) || '';
          openDialog({
            title: 'Save this look as a template',
            body: `<p style="margin:0 0 8px">Keeps the look lines of the title page's code (<code>\\slidecolors</code>, <code>\\titlestyle</code>, <code>\\footerstyle</code>, <code>\\header</code>, <code>\\footer</code>, <code>\\titlegraphic</code>, <code>\\sectionpages</code>), their logos and the slide shape. Not the slides themselves.</p>
              <input type="text" class="tx-input deck-tpl-name" placeholder="Template name" value="${esc(guess.slice(0, 40))}" style="width:100%;box-sizing:border-box;padding:8px;font-size:14px">`,
            onOpen: (box) => { const i = box.querySelector('.deck-tpl-name'); ed.tplInput = i; i.focus(); i.select(); },
            buttons: [{ label: 'Cancel' }, { label: 'Save template', primary: true, onClick: async () => {
              const name = ed && ed.tplInput ? ed.tplInput.value : '';
              try { await saveSlideTemplate(ed.deck, name); showToast(`Template “${name.trim()}” saved`); } catch (err) { showToast(err.message || String(err)); }
            } }],
          });
        });
      } else if (k.startsWith('use:')) {
        const t = list[Number(k.slice(4))];
        openDialog({
          title: `Use the template “${esc(t.name)}”?`,
          body: '<p style="margin:0">Its look lines replace the look lines in this deck\'s title page (title, authors and slides stay). Undo by changing the code back.</p>',
          buttons: [{ label: 'Cancel' }, { label: 'Use it', primary: true, onClick: () => {
            applySlideTemplate(ed.deck, t);
            const asp = ed.host.querySelector('[data-a="aspect"]'); if (asp) asp.textContent = `${ed.deck.aspect || '16:9'} ▾`;
            deckSlides(ed.deck).forEach(s => slideParsed(ed.deck, s));
            deckDrawMain(); deckDrawStrip(); deckSaveSoon();
            showToast(`Template “${t.name}” used`);
          } }],
        });
      } else if (k === 'remove') {
        openPopupMenu({
          title: 'Remove which template?', x: r.left, y: r.bottom + 6,
          items: list.map((t, i) => ({ key: String(i), glyph: '✕', label: t.name, danger: true })),
          onPick: (j) => { const t = list[Number(j)]; withCustomizationFile('Slide templates', async () => { await removeSlideTemplate(t.name); showToast(`Template “${t.name}” removed`); }); },
        });
      }
    },
  });
}

function deckOnContextMenu(e) {
  const thumb = e.target.closest('.deck-thumb');
  if (!thumb) return;
  e.preventDefault();
  const i = Number(thumb.dataset.i);
  const slide = deckSlides(ed.deck)[i];
  let clip = null;
  try { clip = JSON.parse(localStorage.getItem(DECK_CLIP_KEY) || 'null'); } catch (_) { clip = null; }
  const redraw = (at) => { ed.at = at; deckDrawStrip(); deckGo(at); deckSaveSoon(); };
  openPopupMenu({
    title: `Slide ${i + 1}`, x: e.clientX, y: e.clientY,
    items: [{ key: 'copy', glyph: '⧉', label: 'Copy slide' }, ...(clip ? [{ key: 'paste', glyph: '📋', label: 'Paste slide after this one' }] : []),
      { key: 'new', glyph: '+', label: 'New slide after this one' }, ...(deckSlides(ed.deck).length > 1 ? [{ key: 'del', glyph: '✕', label: 'Delete slide' }] : [])],
    onPick: (k) => {
      if (k === 'copy') { try { localStorage.setItem(DECK_CLIP_KEY, JSON.stringify(copySlideData(ed.deck, slide.id))); showToast('Slide copied — paste it here or in another deck'); } catch (_) { showToast('Could not copy the slide', 'error'); } }
      else if (k === 'paste') { if (pasteSlideData(ed.deck, clip, i)) redraw(i + 1); }
      else if (k === 'new') { addSlide(ed.deck, i); redraw(i + 1); }
      else if (k === 'del') { if (!window.confirm(`Delete slide ${i + 1}?`)) return; removeSlide(ed.deck, slide.id); redraw(Math.min(ed.at, deckSlides(ed.deck).length - 1)); }
    },
  });
}

function deckOnKey(e) {
  if (!ed || !ed.host.isConnected || document.querySelector('.deck-present')) return;
  const typing = e.target && e.target.closest && e.target.closest('input, textarea, [contenteditable="true"], .dcg-container, .tx-dialog');
  if (typing) return;
  if (e.key === 'PageDown') { e.preventDefault(); deckGo(ed.at + 1); }
  else if (e.key === 'PageUp') { e.preventDefault(); deckGo(ed.at - 1); }
  else if (e.key === 'F5') { e.preventDefault(); presentDeck(ed.deck, ed.at); }
}

function deckDropHandlers(host) {
  const over = (e) => {
    if (!e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return;
    e.preventDefault();
    const pane = host.querySelector('.deck-codepane');
    if (pane) pane.classList.add('is-drop');
  };
  host.addEventListener('dragover', over);
  host.addEventListener('dragleave', () => { const pane = host.querySelector('.deck-codepane'); if (pane) pane.classList.remove('is-drop'); });
  host.addEventListener('drop', (e) => {
    const files = e.dataTransfer && e.dataTransfer.files;
    const pane = host.querySelector('.deck-codepane');
    if (pane) pane.classList.remove('is-drop');
    if (!files || !files.length) return;
    e.preventDefault();
    if (ed.editor) { // put the cursor where it was dropped, if the browser can tell
      const ta = ed.editor.textarea;
      if (document.caretPositionFromPoint || document.caretRangeFromPoint) ta.focus();
    }
    deckAddFiles([...files]);
  });
}

function deckStripDrag(strip) {
  let from = -1;
  strip.addEventListener('dragstart', (e) => { const t = e.target.closest('.deck-thumb'); if (!t) return; from = Number(t.dataset.i); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/x-slide', 'slide'); } catch (_) {} });
  strip.addEventListener('dragover', (e) => {
    if (from < 0) return;
    e.preventDefault();
    e.stopPropagation();
    strip.querySelectorAll('.is-drop').forEach(x => x.classList.remove('is-drop'));
    const t = e.target.closest('.deck-thumb');
    if (t) t.classList.add('is-drop');
  });
  strip.addEventListener('drop', (e) => {
    if (from < 0) return;
    e.preventDefault();
    e.stopPropagation();
    const t = e.target.closest('.deck-thumb');
    strip.querySelectorAll('.is-drop').forEach(x => x.classList.remove('is-drop'));
    const to = t ? Number(t.dataset.i) : deckSlides(ed.deck).length - 1;
    if (to !== from) {
      const cur = deckCurrent();
      moveSlide(ed.deck, from, to > from ? to - 1 : to);
      ed.at = deckSlides(ed.deck).indexOf(cur);
      compileDeck(ed.deck);
      deckDrawStrip();
      deckGo(ed.at);
      deckSaveSoon();
    }
    from = -1;
  });
  strip.addEventListener('dragend', () => { from = -1; strip.querySelectorAll('.is-drop').forEach(x => x.classList.remove('is-drop')); });
}

// ---------- mount ----------

export function mountDeckEditor(host, deck) {
  unmountDeckEditor();
  deckStyleTag();
  deckSlides(deck);
  compileDeck(deck);
  host.innerHTML = `<div class="deck-ed">
    <div class="deck-top">
      <span class="deck-name"></span>
      <span class="deck-switch" role="tablist"><button type="button" data-mode="slide" class="is-on">Slide</button><button type="button" data-mode="code">Code</button></span>
      <button type="button" class="deck-btn" data-a="file" title="Add a picture or a video / GIF to this slide (or drop one onto the code)">+ File</button>
      <span class="deck-errcount"></span>
      <span class="deck-sp"></span>
      <button type="button" class="deck-btn" data-a="template" title="Templates: save this deck's look, or use a saved one">Template ▾</button>
      <button type="button" class="deck-btn" data-a="aspect" title="Slide shape">${deck.aspect || '16:9'} ▾</button>
      <button type="button" class="deck-btn" data-a="help" title="The slide language: everything you can write">?</button>
      <button type="button" class="deck-btn is-primary" data-a="present" title="Present full screen (F5)">⛶ Present</button>
    </div>
    <div class="deck-body"><div class="deck-strip"></div><div class="deck-main"><div class="deck-stage"><div class="deck-hold"></div></div></div></div>
  </div>`;
  host.querySelector('.deck-name').textContent = deck.title || 'Slides';
  ed = { host, deck, at: 0, mode: 'slide', editor: null };
  onSlidePicture(() => { // a TikZ / Mermaid picture finished: the strip shows it too, and the next Save keeps it
    if (!ed) return;
    clearTimeout(ed.picTimer);
    ed.picTimer = setTimeout(() => { if (ed) { deckDrawStrip(); deckSaveSoon(); } }, 600);
  });
  document.body.classList.add('deck-open');
  host.addEventListener('click', deckOnClick);
  host.addEventListener('contextmenu', deckOnContextMenu);
  document.addEventListener('keydown', deckOnKey);
  deckDropHandlers(host);
  deckStripDrag(host.querySelector('.deck-strip'));
  ed.onResize = () => { if (ed) deckDrawSlide(); };
  window.addEventListener('resize', ed.onResize);
  deckDrawStrip();
  requestAnimationFrame(() => { if (ed && ed.host === host) deckDrawMain(); });
  ensurePdfFont(deckStyle(deck).font).then(() => { if (ed && ed.host === host) { deckDrawSlide(); deckDrawStrip(); } }).catch(() => {});
}

export function unmountDeckEditor() {
  if (!ed) return;
  const was = ed;
  ed = null; // first: the save below redraws the note page, which calls this again
  clearTimeout(was.saveTimer);
  clearTimeout(was.codeTimer);
  document.removeEventListener('keydown', deckOnKey);
  window.removeEventListener('resize', was.onResize);
  document.body.classList.remove('deck-open');
  if (was.editor) { const slide = deckSlides(was.deck)[was.at]; if (slide) { slide.code = was.editor.getValue(); slideParsed(was.deck, slide); } }
  SaveNotesState();
}

export function isDeckEditorOpen() { return Boolean(ed); }

if (typeof document !== 'undefined') deckStyleTag(); // (the cards' Note / Slides label needs it from the start)
