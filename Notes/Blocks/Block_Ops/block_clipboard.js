// block_clipboard.js — TeXidian's own clipboard for whole blocks (owner, 2026-12-24; the old app's
// E_Note_Ops/07_Block_Clipboard.js). Copy / Cut keep the blocks themselves (with their pictures) in memory and in
// this browser's storage (so another tab can paste them too), and put their text (Markdown / LaTeX) on the
// computer's clipboard for other apps. A paste in TeXidian inserts the blocks only while the computer's clipboard
// still holds that text — once something else was copied, a paste is a normal paste.
// copyBlocksToClipboard(blocks, note) · clipboardBlocksFor(text) → { blocks, images } | null · blocksAsText(blocks)

import { imageData, putImage } from '../../Image_Store/image_store.js';

const CLIP_KEY = 'texidian-block-clipboard';
let clipMemory = null; // { text, blocks, images: { 'asset:…': dataUrl }, at }

function clipFence(lang, body) {
  return `\`\`\`${lang || ''}\n${String(body || '').replace(/\n+$/, '')}\n\`\`\``;
}

// One block as text (what other apps get)
function blockAsText(b) {
  switch (b && b.type) {
    case 'text': return String(b.content || '');
    case 'heading': return `${'#'.repeat(Math.min(6, Math.max(1, Number(String(b.level || 'h2').replace(/\D/g, '')) || 2)))} ${b.title || ''}`;
    case 'equation': return `$$\n${String(b.tex || '').trim()}\n$$`;
    case 'code': return clipFence(b.language || '', b.code);
    case 'table': case 'tables': return String(b.content != null ? b.content : (b.table || ''));
    case 'image': return `![${b.caption || 'image'}](image)`;
    case 'tikz': return clipFence('latex', b.code != null ? b.code : b.content);
    case 'svg': return clipFence('svg', b.code);
    case 'mermaid': return clipFence('mermaid', b.code);
    case 'three': return clipFence('js', b.code);
    case 'block': case 'theorem': return `> **${b.env || 'Note'}**${b.title ? ` (${b.title})` : ''}${b.content ? `\n> ${String(b.content).replace(/\n/g, '\n> ')}` : ''}`;
    default: return '';
  }
}

export function blocksAsText(blocks) {
  return blocks.map(blockAsText).filter(t => t !== '').join('\n\n');
}

// Copy: the blocks (+ their pictures) for TeXidian, their text for everything else
export async function copyBlocksToClipboard(blocks) {
  const text = blocksAsText(blocks) || ' ';
  const images = {};
  blocks.forEach((b) => {
    [b.url, b.snapshot, ...((b.grid && Array.isArray(b.grid.cells)) ? b.grid.cells.map(c => c && c.src) : [])].forEach((v) => {
      if (typeof v === 'string' && v.startsWith('asset:')) { const d = imageData(v); if (d) images[v] = d; }
    });
  });
  clipMemory = { text, blocks: JSON.parse(JSON.stringify(blocks)), images, at: Date.now() };
  try { localStorage.setItem(CLIP_KEY, JSON.stringify(clipMemory)); } catch (_) { try { localStorage.removeItem(CLIP_KEY); } catch (e) { /* too big: this tab only */ } }
  try { await navigator.clipboard.writeText(text); } catch (_) { /* the browser refused: TeXidian's own copy still works in TeXidian */ }
  return true;
}

function clipRead() {
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(CLIP_KEY) || 'null'); } catch (_) { stored = null; }
  if (stored && (!clipMemory || stored.at > clipMemory.at)) clipMemory = stored;
  return clipMemory;
}

// The copied blocks when `text` (what is being pasted) is still their text; else null. Their pictures are put
// into this file's picture store.
export function clipboardBlocksFor(text) {
  const c = clipRead();
  if (!c || !Array.isArray(c.blocks) || !c.blocks.length) return null;
  if (String(text || '').replace(/\r\n?/g, '\n').trim() !== String(c.text || '').trim()) return null;
  Object.entries(c.images || {}).forEach(([, data]) => putImage(data));
  return JSON.parse(JSON.stringify(c.blocks));
}

export function clipboardHasBlocks() {
  const c = clipRead();
  return Boolean(c && Array.isArray(c.blocks) && c.blocks.length);
}
