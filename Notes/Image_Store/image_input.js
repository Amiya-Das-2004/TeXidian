// image_input.js — getting pictures in (step 9b): from the clipboard (paste), a file chooser
// (upload) or files dropped on the page; each comes back as "asset:<hash>" (image_store.js).
// Quality (owner): a box asks each time —
//   "Original quality" keeps the exact picture you pasted / uploaded, byte for byte;
//   "Smaller file" shrinks it (at most 1600 px on its long side, WebP / JPEG at 85 %, PNG kept if
//   smaller — the old app's way). The box shows both sizes. If shrinking doesn't save anything,
//   the original is kept without asking. With several pictures, one answer counts for all.
// SVG pictures (owner, 2026-12-24): a box asks "Editable SVG" (an SVG block: its code can be edited, like
// TikZ) or "Plain picture" (an image block, as before) — blocksFromFiles / askSvgKind.

import { putImage } from './image_store.js';
import { openDialog } from '../../src/Common/dialog.js';
import { showToast } from '../../src/Common/toast.js';

const IMAGE_MAX_SIDE = 1600;
const IMAGE_QUALITY = 0.85;

// A File / Blob → its "data:" text, exactly as it is
function imageReadFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function imageIsSvg(file) {
  return file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');
}

// SVG code (text) → a "data:" picture
function imageSvgData(svgText) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(String(svgText).trim())}`;
}

function imageLoad(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

// The smaller version of a picture (the old app's compressRasterDataUrl): '' if it can't be made
async function imageShrink(dataUrl) {
  const img = await imageLoad(dataUrl);
  if (!img) return '';
  let width = img.naturalWidth;
  let height = img.naturalHeight;
  if (width > IMAGE_MAX_SIDE || height > IMAGE_MAX_SIDE) {
    const scale = IMAGE_MAX_SIDE / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(img, 0, 0, width, height);
  // WebP (small, keeps see-through parts) if the browser can make it, else JPEG; a PNG also tries PNG
  const isPng = dataUrl.startsWith('data:image/png');
  const tries = [];
  const webp = canvas.toDataURL('image/webp', IMAGE_QUALITY);
  if (webp.startsWith('data:image/webp')) tries.push(webp);
  else if (!isPng) tries.push(canvas.toDataURL('image/jpeg', IMAGE_QUALITY));
  if (isPng) tries.push(canvas.toDataURL('image/png'));
  return tries.reduce((best, t) => (!best || t.length < best.length ? t : best), '');
}

function imageKb(dataUrl) {
  const comma = dataUrl.indexOf(',');
  const bytes = /;base64/i.test(dataUrl.slice(0, comma)) ? (dataUrl.length - comma - 1) * 0.75 : dataUrl.length;
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// The quality box. Resolves 'original' | 'smaller' | null (closed: nothing is added)
function imageAskQuality(pairs) {
  const total = (list) => {
    const bytes = list.reduce((sum, d) => sum + (d.length - d.indexOf(',') - 1) * 0.75, 0);
    return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  };
  const many = pairs.length > 1;
  const original = many ? total(pairs.map(p => p.original)) : imageKb(pairs[0].original);
  const smaller = many ? total(pairs.map(p => p.smaller || p.original)) : imageKb(pairs[0].smaller);
  return new Promise((resolve) => {
    openDialog({
      title: many ? `Add ${pairs.length} images` : 'Add image',
      body: `<p style="margin:0 0 6px">Which quality should ${many ? 'these images' : 'this image'} keep in your notes?</p>
        <p style="margin:0;color:var(--text-secondary);font-size:13px">
          <b>Original quality</b> — exactly as pasted / uploaded (${original}).<br>
          <b>Smaller file</b> — shrunk to save space (about ${smaller}).</p>`,
      buttons: [
        { label: 'Smaller file', onClick: () => resolve('smaller') },
        { label: 'Original quality', primary: true, onClick: () => resolve('original') },
      ],
      onDismiss: () => resolve(null),
    });
  });
}

// Files (pictures only) → their refs, in order. Asks the quality once. [] if cancelled / none.
export async function imagesFromFiles(fileList) {
  const files = [...(fileList || [])].filter(f => f && (/^image\//.test(f.type) || imageIsSvg(f)));
  if (!files.length) return [];
  const items = [];
  for (const file of files) {
    if (imageIsSvg(file)) { items.push({ svg: imageSvgData(await file.text()) }); continue; }
    const original = await imageReadFile(file);
    if (!original) continue;
    const smaller = await imageShrink(original);
    items.push({ original, smaller: smaller && smaller.length < original.length * 0.9 ? smaller : '' });
  }
  const raster = items.filter(i => i.original);
  let choice = 'original';
  if (raster.some(i => i.smaller)) {
    choice = await imageAskQuality(raster);
    if (!choice) return [];
  }
  const refs = items.map(i => putImage(i.svg || (choice === 'smaller' && i.smaller ? i.smaller : i.original)));
  if (!refs.length) showToast('That image could not be read', 'error');
  return refs;
}

export function imageIsSvgFile(file) {
  return imageIsSvg(file);
}

// A stored SVG picture (its data: text) → its code ('' when it isn't an SVG)
export function imageSvgText(data) {
  const d = String(data || '');
  if (!/^data:image\/svg\+xml/i.test(d)) return '';
  const comma = d.indexOf(',');
  try { return /;base64/i.test(d.slice(0, comma)) ? decodeURIComponent(escape(atob(d.slice(comma + 1)))) : decodeURIComponent(d.slice(comma + 1)); } catch (_) { return ''; }
}

// An SVG: "Editable SVG" → 'svg', "Plain picture" → 'picture', closed → null
export function askSvgKind(count = 1) {
  return new Promise((resolve) => {
    openDialog({
      title: count > 1 ? `Add ${count} SVG pictures` : 'Add an SVG picture',
      body: `<p style="margin:0 0 6px">How should ${count > 1 ? 'they' : 'it'} go into the note?</p>
        <p style="margin:0;color:var(--text-secondary);font-size:13px"><b>Editable SVG</b>: an SVG block — click it to see and change its code (the picture follows as you type).<br>
        <b>Plain picture</b>: an image block, like a PNG.</p>`,
      buttons: [
        { label: 'Plain picture', onClick: () => resolve('picture') },
        { label: 'Editable SVG', primary: true, onClick: () => resolve('svg') },
      ],
      onDismiss: () => resolve(null),
    });
  });
}

// Files → new blocks' fields, in order: { type: 'image', url } or (SVG, if chosen) { type: 'svg', code }.
// Asks once about SVGs, then the quality for the other pictures. [] if cancelled / none.
export async function blocksFromFiles(fileList) {
  const files = [...(fileList || [])].filter(f => f && (/^image\//.test(f.type) || imageIsSvg(f)));
  const svgs = files.filter(imageIsSvg);
  let kind = 'picture';
  if (svgs.length) { kind = await askSvgKind(svgs.length); if (!kind) return []; }
  const out = [];
  const rest = kind === 'svg' ? files.filter(f => !imageIsSvg(f)) : files;
  const refs = rest.length ? await imagesFromFiles(rest) : [];
  if (rest.length && !refs.length) return [];
  let r = 0;
  for (const f of files) {
    if (kind === 'svg' && imageIsSvg(f)) out.push({ type: 'svg', code: String(await f.text()).trim() });
    else if (refs[r]) out.push({ type: 'image', url: refs[r++] });
  }
  return out;
}

// The same without asking (scripts / Claude: TeXidian_API): the smaller copy when it is clearly smaller
export async function imagesFromFilesQuiet(fileList) {
  const refs = [];
  for (const file of [...(fileList || [])].filter(f => f && (/^image\//.test(f.type) || imageIsSvg(f)))) {
    if (imageIsSvg(file)) { refs.push(putImage(imageSvgData(await file.text()))); continue; }
    const original = await imageReadFile(file);
    if (!original) continue;
    const smaller = await imageShrink(original);
    refs.push(putImage(smaller && smaller.length < original.length * 0.9 ? smaller : original));
  }
  return refs;
}

// The pictures in a paste / drop (clipboardData or dataTransfer): files, or copied SVG code.
// Returns the list of image Files (maybe empty); SVG code becomes a File too.
export function imageFilesIn(transfer) {
  if (!transfer) return [];
  const files = [...(transfer.files || [])].filter(f => /^image\//.test(f.type) || imageIsSvg(f));
  if (files.length) return files;
  const items = [...(transfer.items || [])].filter(i => i.kind === 'file' && /^image\//.test(i.type));
  const fromItems = items.map(i => i.getAsFile()).filter(Boolean);
  if (fromItems.length) return fromItems;
  const text = (transfer.getData && transfer.getData('text/plain')) || '';
  if (/^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(text) && /<\/svg>\s*$/i.test(text)) {
    return [new File([text.trim()], 'pasted.svg', { type: 'image/svg+xml' })];
  }
  return [];
}

// The file chooser ("Upload"): resolves the chosen files ([] if none)
export function chooseImageFiles({ multiple = false } = {}) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,.svg';
    input.multiple = multiple;
    input.style.display = 'none';
    input.addEventListener('change', () => { resolve([...(input.files || [])]); input.remove(); });
    input.addEventListener('cancel', () => { resolve([]); input.remove(); });
    document.body.appendChild(input);
    input.click();
  });
}
