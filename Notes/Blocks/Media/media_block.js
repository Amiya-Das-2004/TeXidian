// media_block.js — the Media block (owner, 2026-12-28): a video or GIF inside a note.
//   { type: 'media', src ('asset:…' — kept inside the notes file) OR file ({ where: 'local' | 'drive', name, id } —
//     kept in the access folder, media_files.js), mime, name, size, poster ('asset:…' — a picture of one frame, for
//     PDF), posterTime (s), caption, tag, allowNumbering, width (% of the note), loop, muted }
//   · Add: "Choose a file", or drop one on the block. Every video type and GIF is accepted; it plays what the browser
//     can play (mp4 / webm / ogg / mov in most), others show a plain message.
//   · Up to 10 MB → inside the notes file. Bigger → a box offers "Keep in my access folder" (recommended) or "Keep
//     inside the notes file". The single-file TeXidian.html always keeps it inside, with no box (owner's rule).
//   · PDF: the picture of a frame — "📷 Use this frame" keeps the frame on screen; else the first frame (taken by
//     itself when the media is added). HTML export / TeXidian.html: the video is put inside the HTML.
//   · Convert to mp4 (owner, 2026-12-28): a file the browser can't play (.avi, .ogv / Theora, .wmv, .flv …) is converted
//     inside the browser with FFmpeg (FFmpeg/ffmpeg_convert.js), then kept like any added file.
// Strip: 📷 Use this frame · Loop · Mute · Replace · Fig No. · style ▾ · Tag · − / + width.

import { putImage, imageUrl } from '../../Image_Store/image_store.js';
import { openPopupMenu } from '../../../src/Common/popup_menu.js';
import { openDialog } from '../../../src/Common/dialog.js';
import { showToast } from '../../../src/Common/toast.js';
import { FIGURE_STYLES_LIST } from '../../Writing_Engine/numbering.js';
import { formatInline } from '../../Writing_Engine/inline_format.js';
import { refreshEditFocus } from '../Block_Frame/edit_focus.js';
import { allowExtraLocal } from '../../../src/Notes_Data/extra_folders.js';
import { MEDIA_INSIDE_MAX, mediaPlayUrl, storeMediaFile, mediaAccessPlace, mediaTypeOf } from './media_files.js';
import { convertToMp4, stopConversion } from '../../../FFmpeg/ffmpeg_convert.js';

export const MEDIA_CSS = `
  .blk-media { margin: 0.6em 0; display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .blk-media-stage { position: relative; max-width: 100%; box-sizing: border-box; border-radius: 10px; overflow: hidden; background: #000; }
  .blk-media-stage video, .blk-media-stage img.blk-media-gif { display: block; width: 100%; height: auto; max-height: 80vh; background: #000; }
  .blk-media-empty, .blk-media-msg { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; min-height: 160px;
    padding: 18px; box-sizing: border-box; text-align: center; font: 13px/1.5 var(--font-ui); color: var(--text-secondary); background: var(--surface);
    border: 1.5px dashed var(--border); border-radius: 10px; }
  .blk-media-empty.is-over { border-color: var(--accent); color: var(--accent); }
  .blk-media-empty button, .blk-media-msg button { height: 30px; padding: 0 14px; border-radius: 8px; border: 1px solid var(--border); background: var(--card);
    color: var(--text); font: 600 12px var(--font-ui); cursor: pointer; }
  .blk-media-empty button:hover, .blk-media-msg button:hover { border-color: var(--accent); color: var(--accent); }
  .blk-media-where { align-self: flex-end; font: 11px var(--font-ui); color: var(--text-dim); margin-top: -2px; }
  .blk-media-cap { font: 13.5px/1.5 var(--font-note); color: var(--text-secondary); text-align: center; max-width: 100%; }
  .blk-media-num { font-weight: 700; color: var(--text); }
  .blk-media-status { font: 12px/1.45 var(--font-ui); color: var(--text-secondary); white-space: pre-wrap; align-self: stretch; text-align: center; }
  .blk-media-status.is-error { color: var(--danger, #dc2626); }
  .blk-media-status:empty { display: none; }
  .blk-media-capin { display: none; width: 100%; box-sizing: border-box; height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text); font: 13px var(--font-ui); outline: none; }
  .blk-item.is-active .blk-media-capin, .blk-media.is-editing .blk-media-capin { display: block; }
  .blk-media-flash { position: absolute; inset: 0; background: #fff; opacity: 0.85; pointer-events: none; transition: opacity 0.35s; z-index: 3; }
  .blk-media-tools { display: none; align-items: center; gap: 4px; }
  .blk-item:focus-within .blk-media-tools, .blk-item.is-active .blk-media-tools { display: contents; }
  .blk-media-tools button { height: 24px; padding: 0 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface);
    color: var(--text); font: 600 11px var(--font-ui); cursor: pointer; white-space: nowrap; }
  .blk-media-tools button:hover, .blk-media-tools button.is-on { border-color: var(--accent); color: var(--accent); }
  .blk-media-tools button.is-on { background: var(--accent-soft); }
  .blk-media-tools input { height: 24px; width: 120px; min-width: 80px; box-sizing: border-box; padding: 0 8px; border-radius: 7px;
    border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 12px var(--font-code); outline: none; }
`;

const MEDIA_ACCEPT = 'video/*,image/gif,.gif,.mp4,.m4v,.webm,.mov,.ogv,.ogg,.mkv,.avi,.wmv,.flv,.3gp,.mpeg,.mpg';

function mediaEsc(t) {
  return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function mediaSizeText(bytes) {
  const n = Number(bytes) || 0;
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(n >= 100 * 1024 * 1024 ? 0 : 1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

const mediaIsGif = b => /gif/i.test(b.mime || '') || /\.gif$/i.test(b.name || '');
const mediaIsFile = f => f && (/^video\//i.test(f.type || '') || /^image\/gif$/i.test(f.type || '') || /\.(gif|mp4|m4v|webm|mov|ogv|ogg|mkv|avi|wmv|flv|3gp|mpe?g)$/i.test(f.name || ''));

// The picture of what is on screen now (video frame / GIF frame) → a JPEG "data:" text, or '' when not allowed
function mediaFrame(el) {
  const w0 = el.videoWidth || el.naturalWidth || 0;
  const h0 = el.videoHeight || el.naturalHeight || 0;
  if (!w0 || !h0) return '';
  const scale = Math.min(1, 1280 / w0);
  const c = document.createElement('canvas');
  c.width = Math.round(w0 * scale);
  c.height = Math.round(h0 * scale);
  try {
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(el, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.86);
  } catch (_) { return ''; }
}

export function renderMediaBlock(block, ctx) {
  const el = document.createElement('div');
  el.className = 'blk-media';
  el.contentEditable = 'false';
  const editable = Boolean(ctx && ctx.editable);
  const width = () => Math.max(20, Math.min(100, Number(block.width) || 100));
  const stage = document.createElement('div');
  stage.className = 'blk-media-stage';
  const where = document.createElement('div');
  where.className = 'blk-media-where';
  const cap = document.createElement('div');
  cap.className = 'blk-media-cap';
  const status = document.createElement('div');
  status.className = 'blk-media-status';
  el.append(stage, where, cap, status);
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = MEDIA_ACCEPT;
  picker.hidden = true;
  el.appendChild(picker);
  let player = null; // the <video> or <img> on screen

  const say = (text, error = false) => { status.textContent = text || ''; status.classList.toggle('is-error', Boolean(error)); };

  const drawCaption = () => {
    const label = ctx && typeof ctx.figureLabel === 'function' && block.allowNumbering !== false && (block.src || block.file) ? ctx.figureLabel(block) : '';
    const c = String(block.caption || '').trim();
    const text = c ? formatInline(c, 0) : '';
    cap.innerHTML = label ? `<span class="blk-media-num">Fig. ${mediaEsc(label)}${c ? ':' : ''}</span>${c ? ' ' : ''}${text}` : text;
    cap.hidden = !cap.innerHTML;
    const tag = String(block.tag || '').trim();
    el.toggleAttribute('data-fig-tag', Boolean(tag));
    if (tag) el.setAttribute('data-fig-tag', tag.toLowerCase());
  };

  // the first frame, taken by itself once (for PDF) — "📷 Use this frame" replaces it
  const takeFrame = (manual) => {
    if (!player || !editable) return;
    const data = mediaFrame(player);
    if (!data) { if (manual) say('This frame could not be taken (the file may come from another site).', true); return; }
    const time = player.tagName === 'VIDEO' ? Math.round(player.currentTime * 100) / 100 : 0;
    const keep = () => { block.poster = putImage(data); block.posterTime = time; };
    if (player.tagName === 'VIDEO' && !manual) player.poster = imageUrl(putImage(data)); // (the cover before you press play)
    if (manual) {
      ctx.updateBlock(block, keep);
      const f = document.createElement('div');
      f.className = 'blk-media-flash';
      stage.appendChild(f);
      requestAnimationFrame(() => { f.style.opacity = '0'; });
      setTimeout(() => f.remove(), 400);
      say(`This frame (${time ? `${time.toFixed(1)} s` : 'the start'}) is the picture for PDFs.`);
    } else { keep(); ctx.changed(block); }
  };

  const drawEmpty = () => {
    stage.style.width = '100%';
    stage.innerHTML = editable
      ? `<div class="blk-media-empty">${'<b>Add a video or GIF</b>'}<span>Drop a file here, or</span><button type="button" data-m="choose">Choose a file</button>
          <span style="font-size:12px">Up to 10 MB it is kept inside your notes file; bigger files can go to your access folder.</span></div>`
      : '<div class="blk-media-msg">No video yet</div>';
    where.textContent = '';
  };

  const drawMedia = async () => {
    if (!block.src && !block.file) { drawEmpty(); drawCaption(); return; }
    stage.style.width = `${width()}%`;
    stage.innerHTML = '<div class="blk-media-msg">Loading…</div>';
    where.textContent = block.file ? `In your access folder${block.file.where === 'drive' ? ' (Google Drive)' : ''}: ${block.file.name}` : '';
    let url = '';
    try { url = await mediaPlayUrl(block); } catch (e) {
      stage.innerHTML = `<div class="blk-media-msg"><span>${mediaEsc(e.message || e)}</span>${e.needsFolder && mediaAccessPlace() === 'local-asleep' ? '<button type="button" data-m="allow">Allow the access folder</button>' : ''}</div>`;
      return;
    }
    if (!el.isConnected && !document.body.contains(el)) { /* drawn off-screen (e.g. a copy): still fill it */ }
    if (mediaIsGif(block)) {
      stage.innerHTML = `<img class="blk-media-gif" alt="${mediaEsc(block.name || 'GIF')}" draggable="false">`;
      player = stage.firstChild;
      player.addEventListener('load', () => { if (!block.poster) takeFrame(false); }, { once: true });
      player.src = url;
    } else {
      stage.innerHTML = '<video controls playsinline preload="metadata"></video>';
      player = stage.firstChild;
      player.loop = Boolean(block.loop);
      player.muted = Boolean(block.muted);
      if (block.poster) player.poster = imageUrl(block.poster);
      player.addEventListener('loadeddata', () => { if (!block.poster) takeFrame(false); }, { once: true });
      player.addEventListener('error', () => {
        const old = /\.(avi|wmv|flv)$/i.test(block.name || '');
        stage.innerHTML = `<div class="blk-media-msg">${old ? `No web browser can play ${mediaEsc((block.name.match(/\.(\w+)$/) || [])[1].toUpperCase())} files (“${mediaEsc(block.name)}”).` : `This browser can't play “${mediaEsc(block.name || 'this file')}”${block.mime ? ` (${mediaEsc(block.mime)})` : ''}.`}
          ${editable ? '<button type="button" data-m="convert">Convert to mp4</button>' : '<span style="font-size:12px">Convert it to mp4 or webm, then add it again.</span>'}</div>`;
      }, { once: true });
      // sound but no picture (an audio-only .ogg, or old Theora video, which Chrome / Edge no longer show): a slim player + a note
      player.addEventListener('loadedmetadata', () => {
        if (player.videoWidth || player.videoHeight) return;
        player.style.height = '54px';
        stage.style.background = 'transparent';
        say(/\.og[gv]$/i.test(block.name || '')
          ? `Only the sound of this file plays here. If it has a picture, it is in the old Theora format, which Chrome and Edge no longer show (Firefox does)${editable ? ' — Convert to mp4 (in the strip) shows it everywhere' : ''}.`
          : 'This file has sound only.');
      }, { once: true });
      player.src = url;
    }
    drawCaption();
  };

  // a file chosen or dropped → kept inside, or in the access folder (asked when over 10 MB)
  const useFile = async (file) => {
    if (!mediaIsFile(file)) { showToast('Choose a video or a GIF', 'error'); return; }
    // AVI / WMV / FLV: no browser plays them (owner, 2026-12-28) — say so first
    if (/\.(avi|wmv|flv)$/i.test(file.name || '')) {
      const go = await new Promise((res) => {
        openDialog({
          title: 'Browsers can\'t play this file',
          body: `<p style="margin:0 0 8px">No web browser can play <b>${mediaEsc((file.name.match(/\.(\w+)$/) || [])[1].toUpperCase())}</b> files, so “${mediaEsc(file.name)}” would not play in your note.</p>
            <p style="margin:0;color:var(--text-secondary);font-size:13px"><b>Convert to mp4</b> does it here, inside your browser (nothing is uploaded;
            the first time it downloads the 35 MB converter). Long videos take a while — for very big files the free <b>VLC</b> or <b>HandBrake</b> is faster.</p>`,
          buttons: [{ label: 'Cancel', onClick: () => res('') }, { label: 'Keep it anyway', onClick: () => res('keep') }, { label: 'Convert to mp4', primary: true, onClick: () => res('convert') }],
          onDismiss: () => res(''),
        });
      });
      if (!go) return;
      if (go === 'convert') { convertThen(file); return; }
    }
    let whereTo = 'inside';
    if (file.size > MEDIA_INSIDE_MAX && !window.__TEXIDIAN_STANDALONE__) {
      whereTo = await new Promise((res) => {
        openDialog({
          title: 'A big file',
          body: `<p style="margin:0 0 8px">“${mediaEsc(file.name)}” is <b>${mediaSizeText(file.size)}</b>. Inside your notes file it makes opening and saving slow.</p>
            <p style="margin:0;color:var(--text-secondary);font-size:13px">Keep it in your <b>access folder</b> (Connect menu → Access folder, on this computer or in
            Google Drive): the note keeps only its name and it still plays here. HTML exports still put it inside the HTML.</p>`,
          buttons: [
            { label: 'Cancel', onClick: () => res('') },
            { label: 'Keep inside the notes file', onClick: () => res('inside') },
            { label: 'Keep in my access folder', primary: true, onClick: () => res('access') },
          ],
          onDismiss: () => res(''),
        });
      });
      if (!whereTo) return;
    }
    say(whereTo === 'access' ? `Putting “${file.name}” in your access folder…` : `Adding “${file.name}”…`);
    let kept;
    try { kept = await storeMediaFile(file, whereTo); } catch (e) { say(String(e.message || e), true); return; }
    ctx.updateBlock(block, () => {
      delete block.src; delete block.file; delete block.poster; delete block.posterTime;
      Object.assign(block, kept, { name: file.name, mime: mediaTypeOf(file.name, file.type), size: file.size });
    });
    say('');
    ctx.redrawAll(block);
  };

  // Convert to mp4 inside the browser, then keep the result like an added file
  let converting = false;
  const convertThen = async (file) => {
    if (converting) return;
    converting = true;
    const stopBtn = document.createElement('button');
    stopBtn.type = 'button';
    stopBtn.textContent = 'Stop';
    stopBtn.style.cssText = 'margin-left:8px;height:22px;padding:0 10px;border-radius:6px;border:1px solid var(--border);background:var(--surface);color:var(--text);cursor:pointer;font:600 11px var(--font-ui)';
    stopBtn.addEventListener('click', () => stopConversion());
    const show = (text) => { say(text); status.appendChild(stopBtn); };
    try {
      const mp4 = await convertToMp4(file, file.name || block.name || 'video', {
        onStage: show,
        onProgress: v => show(`Converting “${file.name || block.name}” to mp4… ${Math.round(v * 100)} %`),
      });
      say('');
      converting = false;
      await useFile(mp4);
    } catch (e) {
      converting = false;
      say(e && e.stopped ? 'Conversion stopped.' : `Could not convert: ${(e && e.message) || e}`, !(e && e.stopped));
    }
  };
  const convertStored = async () => {
    try {
      const url = await mediaPlayUrl(block);
      const blob = await (await fetch(url)).blob();
      convertThen(new File([blob], block.name || 'video', { type: block.mime || blob.type }));
    } catch (e) { say(String((e && e.message) || e), true); }
  };

  stage.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    if (b.dataset.m === 'choose') picker.click();
    if (b.dataset.m === 'allow') { if (await allowExtraLocal('access')) drawMedia(); }
    if (b.dataset.m === 'convert') convertStored();
  });
  picker.addEventListener('change', () => { const f = picker.files && picker.files[0]; picker.value = ''; if (f) useFile(f); });
  if (editable) {
    el.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); e.stopPropagation(); const z = stage.querySelector('.blk-media-empty'); if (z) z.classList.add('is-over'); } });
    el.addEventListener('dragleave', () => { const z = stage.querySelector('.blk-media-empty'); if (z) z.classList.remove('is-over'); });
    el.addEventListener('drop', (e) => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      e.preventDefault(); e.stopPropagation();
      useFile(f);
    });
  }

  drawMedia();
  if (!editable) return el;

  const capIn = document.createElement('input');
  capIn.type = 'text';
  capIn.className = 'blk-media-capin';
  capIn.placeholder = 'Caption (maths with $…$)';
  capIn.autocomplete = 'off';
  capIn.value = block.caption || '';
  capIn.addEventListener('input', () => { block.caption = capIn.value; ctx.changed(block); drawCaption(); });
  el.appendChild(capIn);

  // the strip
  const tools = document.createElement('span');
  tools.className = 'blk-media-tools';
  const st = ctx.figureStyle ? ctx.figureStyle() : 'numeric';
  const stName = (FIGURE_STYLES_LIST.find(([k]) => k === st) || FIGURE_STYLES_LIST[0])[1].split(',')[0];
  const isVideo = (block.src || block.file) && !mediaIsGif(block);
  tools.innerHTML = `${block.src || block.file ? `<button type="button" data-t="frame" title="Use the frame on screen now as the picture for PDFs (pause the video where you want it)">📷 Use this frame</button>` : ''}
    ${isVideo ? `<button type="button" data-t="loop" class="${block.loop ? 'is-on' : ''}" title="Play again from the start when it ends">Loop</button>
      <button type="button" data-t="mute" class="${block.muted ? 'is-on' : ''}" title="Start without sound">Mute</button>` : ''}
    ${isVideo ? '<button type="button" data-t="convert" title="Convert this video to mp4 inside your browser (for files that don\'t play, or play without picture)">→ mp4</button>' : ''}
    <button type="button" data-t="replace" title="Choose another video or GIF">${block.src || block.file ? 'Replace' : 'Choose'}</button>
    <button type="button" data-t="number" class="${block.allowNumbering !== false ? 'is-on' : ''}" title="Number this figure (Fig. 1, 2 … — counted with the other figures)">Fig No.</button>
    <button type="button" data-t="style" title="How figures are numbered in this note">${stName} ▾</button>
    <input type="text" placeholder="Tag (no spacing)" spellcheck="false" autocomplete="off" title="Write $\\fig{tag}$ in the note to link to this video">
    <button type="button" data-t="narrower" title="Narrower">−</button><button type="button" data-t="wider" title="Wider">+</button>`;
  tools.querySelector('input').value = block.tag || '';
  tools.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    const t = b.dataset.t;
    if (t === 'frame') { if (player) takeFrame(true); else say('The video is not shown yet.', true); }
    else if (t === 'loop' || t === 'mute') {
      const k = t === 'loop' ? 'loop' : 'muted';
      ctx.updateBlock(block, () => { if (block[k]) delete block[k]; else block[k] = true; });
      b.classList.toggle('is-on', Boolean(block[k]));
      if (player && player.tagName === 'VIDEO') player[k] = Boolean(block[k]);
    } else if (t === 'replace') picker.click();
    else if (t === 'convert') convertStored();
    else if (t === 'number') {
      block.allowNumbering = block.allowNumbering === false;
      ctx.changed(block);
      ctx.redrawAll(block);
    } else if (t === 'style') {
      const r = b.getBoundingClientRect();
      const now = ctx.figureStyle();
      openPopupMenu({
        title: 'Figure numbers (this note)', x: r.left, y: r.bottom + 6, keepFocus: true,
        items: FIGURE_STYLES_LIST.map(([k, label]) => ({ key: k, glyph: '#', label, hint: k === now ? 'now' : '' })),
        onPick: key => ctx.setFigureStyle(block, key),
      });
    } else if (t === 'narrower' || t === 'wider') {
      block.width = Math.max(20, Math.min(100, width() + (t === 'wider' ? 10 : -10)));
      if (block.src || block.file) stage.style.width = `${width()}%`;
      ctx.changed(block);
    }
  });
  tools.addEventListener('input', (e) => {
    if (!e.target.matches('input')) return;
    const clean = e.target.value.replace(/\s+/g, '');
    if (clean !== e.target.value) e.target.value = clean;
    block.tag = clean;
    drawCaption();
    ctx.changed(block);
  });
  tools.addEventListener('change', (e) => { if (e.target.matches('input')) ctx.redrawAll(block); });
  el._barTools = tools;

  // a click anywhere in the block selects it (its strip shows); a click elsewhere ends it
  el.addEventListener('pointerdown', () => { if (!el.classList.contains('is-editing')) { el.classList.add('is-editing'); refreshEditFocus(); } }, true);
  const away = (e) => {
    if (!el.isConnected) { document.removeEventListener('pointerdown', away, true); return; }
    if (el.contains(e.target) || (e.target.closest && e.target.closest('.blk-actions, .tx-menu, .tx-dialog'))) return;
    if (el.classList.contains('is-editing')) { el.classList.remove('is-editing'); refreshEditFocus(); }
  };
  document.addEventListener('pointerdown', away, true);
  return el;
}
