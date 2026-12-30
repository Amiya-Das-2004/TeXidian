// note_json_paste.js — JSON pasted in the "+" box (owner, 2026-12-25: "JSON from other AIs is not working").
// Forgiving on purpose, as AIs write JSON in many shapes:
//   · finds the JSON inside the text (```json fences, words before / after), and mends small mistakes:
//     // and /* */ comments, commas before } or ], curly quotes, Python's True / False / None and 'single quotes',
//     and JSON that was cut off at the end (the open brackets are closed);
//   · accepts one note ({ title, blocks } or { title, content: "Markdown" }), { note: … }, a list of notes, a notes
//     file ({ notes: [...] }), or just a list of blocks;
//   · blocks may use other names: paragraph / markdown → text, h1…h6 / header → heading, math / latex / formula →
//     equation, code_block → code, list (items) → a text list, callout / admonition / theorem / quote → a callout
//     (children, blocks or content inside), image (url / src), table (Markdown text, or rows: [[…]]); a block that is
//     only a string is Markdown. Unknown blocks with text become text; dividers are left out.
//   · every note and block gets fresh ids (a callout's members follow); nothing of yours is replaced.
// jsonFromPaste(text) → { data } | { error } | null (not JSON) · notesFromJson(data, { title, folder }) → [note objects]

import { makeBlockId, makeNoteId } from '../Notes_Data/notes_format.js';
import { blocksFromPastedText } from '../../Notes/Blocks/block_editor.js';
import { calloutTidy } from '../../Notes/Blocks/Callout/callout_members.js';
import { setNotesFileFixer } from '../Notes_Data/folder_storage.js';

// The JSON part of the text: inside ``` fences, from the first { or [ to its matching end
function jpExtract(text) {
  let t = String(text || '').replace(/^\uFEFF/, '').trim();
  const fence = /```(?:json|javascript|js)\s*\n([\s\S]*?)\n?```/i.exec(t) || /^```\s*\n([\s\S]*?)\n?```/.exec(t); // ```json … ``` (or a bare ``` at the very start)
  if (fence) t = fence[1].trim();
  const start = t.search(/[[{]/);
  if (start < 0) return '';
  if (start > 0 && /\S/.test(t.slice(0, start)) && !/[:.\n]\s*$/.test(t.slice(0, start))) { /* words before: still try */ }
  const open = t[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inStr = '';
  for (let i = start; i < t.length; i++) {
    const c = t[i];
    if (inStr) {
      if (c === '\\') { i++; continue; }
      if (c === inStr) inStr = '';
      continue;
    }
    if (c === '"' || c === "'") { inStr = c; continue; }
    if (c === open || c === (open === '{' ? '[' : '{')) depth++;
    else if (c === close || c === (open === '{' ? ']' : '}')) { depth--; if (depth === 0) return t.slice(start, i + 1); }
  }
  return t.slice(start);
}

// Small mistakes AIs make in JSON, mended (outside strings)
function jpMend(src) {
  let out = '';
  let inStr = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inStr) {
      out += c;
      if (c === '\\') { out += src[++i] || ''; continue; }
      if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; out += c; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; out += '\n'; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 1; continue; }
    out += c;
  }
  return out
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/:\s*True\b/g, ': true').replace(/:\s*False\b/g, ': false').replace(/:\s*None\b/g, ': null');
}

// 'single-quoted' JSON (Python style) → "double-quoted", when there are no double quotes at all
function jpQuotes(src) {
  if (/"/.test(src)) return src;
  return src.replace(/'((?:[^'\\\n]|\\.)*)'/g, (m, inner) => `"${inner.replace(/\\'/g, "'")}"`);
}

// JSON cut off at the end (an AI's answer that stopped): close the open string and brackets
function jpClose(src) {
  const stack = [];
  let inStr = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inStr) { if (c === '\\') i++; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') stack.push(c === '{' ? '}' : ']');
    else if (c === '}' || c === ']') stack.pop();
  }
  let out = src + (inStr ? '"' : '');
  out = out.replace(/,\s*$/, '').replace(/:\s*$/, ': null');
  return out + stack.reverse().join('');
}

// The JSON in pasted text → { data }, { error: 'what is wrong' } (it looks like JSON but can't be read), or null
export function jsonFromPaste(text) {
  const raw = String(text || '').trim();
  try { return { data: JSON.parse(raw) }; } catch (_) { /* go on */ }
  const part = jpExtract(raw);
  if (!part) return null;
  // JSON only when it clearly is: a ```json fence, text starting with { or [ followed by { " [ a number or ],
  // or one { … } that is most of the text (so Markdown with [[links]] or LaTeX braces stays Markdown)
  const looksJson = /```(json|javascript|js)\s*\n/i.test(raw) || /^```\s*\n\s*[[{]/.test(raw) || /^\s*(\{|\[\s*[{"\d\]-])/.test(raw) || (part[0] === '{' && part.length > raw.length * 0.6);
  if (!looksJson) return null;
  try { return { data: JSON.parse(part) }; } catch (_) { /* mend it */ }
  let firstError = null;
  for (const fix of [t => jpMend(t), t => jpMend(jpQuotes(t)), t => jpClose(jpMend(jpQuotes(t)))]) {
    try { return { data: JSON.parse(fix(part)) }; } catch (e) { if (!firstError) firstError = e; }
  }
  return { error: String(firstError.message || firstError).replace(/^JSON\.parse: /, '') };
}

const JP_CALLOUT_KINDS = {
  note: 'Note', info: 'Info', tip: 'Tip', hint: 'Tip', important: 'Important', warning: 'Warning', caution: 'Warning', danger: 'Warning',
  example: 'Example', theorem: 'Theorem', lemma: 'Lemma', corollary: 'Corollary', proposition: 'Proposition', definition: 'Definition',
  remark: 'Remark', proof: 'Proof', quote: 'Note', summary: 'Note', abstract: 'Note',
};

function jpStr(...vals) {
  const v = vals.find(x => typeof x === 'string' || typeof x === 'number');
  return v == null ? '' : String(v);
}

function jpTitle(s) {
  return String(s || '').replace(/^Callout:?\s*/i, '');
}

// a figure's / equation's numbering and tag: numbered (true / false) → allowNumbering, tag without spaces
function jpFig(b) {
  const out = {};
  if (b.numbered === true || b.allowNumbering === true) out.allowNumbering = true;
  if (b.numbered === false || b.allowNumbering === false) out.allowNumbering = false;
  if (b.tag || b.label) out.tag = String(b.tag || b.label).replace(/\s+/g, '');
  if (b.width && Number(b.width)) out.width = Math.max(10, Math.min(100, Number(b.width)));
  return out;
}

function jpCap(s) {
  const t = String(s || '').trim();
  return t ? t[0].toUpperCase() + t.slice(1).toLowerCase() : '';
}

// rows ([["a","b"],["1","2"]] or [{a:1,b:2}]) → a Markdown table
function jpTable(b) {
  if (typeof b.content === 'string' || typeof b.markdown === 'string' || typeof b.table === 'string') return jpStr(b.content, b.markdown, b.table);
  let rows = Array.isArray(b.rows) ? b.rows : (Array.isArray(b.data) ? b.data : []);
  let head = Array.isArray(b.headers) ? b.headers : (Array.isArray(b.header) ? b.header : null);
  if (rows.length && rows[0] && !Array.isArray(rows[0]) && typeof rows[0] === 'object') {
    head = head || Object.keys(rows[0]);
    rows = rows.map(r => head.map(k => r[k]));
  }
  if (!head && rows.length) { head = rows[0]; rows = rows.slice(1); }
  if (!head) return '';
  const cell = v => String(v == null ? '' : v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  return [`| ${head.map(cell).join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map(r => `| ${(Array.isArray(r) ? r : [r]).map(cell).join(' | ')} |`)].join('\n');
}

// One block in any of the shapes above → TeXidian blocks (a list: a callout brings its members after it)
function jpBlock(b) {
  if (typeof b === 'string') return blocksFromPastedText(b);
  if (!b || typeof b !== 'object' || Array.isArray(b)) return [];
  const type = String(b.type || b.kind || b.block || '').toLowerCase().replace(/[\s-]+/g, '_');
  const text = jpStr(b.content, b.text, b.markdown, b.md, b.value, b.body);
  const keep = { ...b };
  ['id', 'type', 'kind', 'block'].forEach(k => delete keep[k]);
  let m;
  if (['text', 'paragraph', 'p', 'markdown', 'md', 'rich_text', 'note_text'].includes(type) || (!type && text && !b.title)) {
    return [{ ...keep, type: 'text', content: text }];
  }
  if (type === 'heading' || type === 'header' || type === 'title' || (m = /^h([1-6])$/.exec(type)) || /^heading_?([1-6])$/.test(type)) {
    const n = m ? Number(m[1]) : (Number(String(b.level || (/([1-6])/.exec(type) || [])[1] || 2).replace(/\D/g, '')) || 2);
    return [{ type: 'heading', level: `h${Math.min(6, Math.max(1, n))}`, title: jpStr(b.title, b.text, b.content, b.value) }];
  }
  if (['equation', 'math', 'latex', 'display_math', 'formula', 'tex', 'math_block', 'equation_block'].includes(type)) {
    const tex = jpStr(b.tex, b.latex, b.math, b.equation, b.formula, b.content, b.text).trim().replace(/^\$\$([\s\S]*)\$\$$/, '$1').replace(/^\\\[([\s\S]*)\\\]$/, '$1').trim();
    return [{ type: 'equation', tex, ...jpFig(b) }];
  }
  if (['code', 'code_block', 'codeblock', 'snippet', 'pre'].includes(type)) {
    return [{ type: 'code', title: jpStr(b.title) || 'Code', language: jpStr(b.language, b.lang) || 'plain', code: jpStr(b.code, b.content, b.text) }];
  }
  if (['list', 'bullets', 'bullet_list', 'bulleted_list', 'ul', 'ol', 'numbered_list', 'ordered_list', 'checklist', 'todo', 'tasks'].includes(type)) {
    const items = Array.isArray(b.items) ? b.items : (Array.isArray(b.children) ? b.children : (Array.isArray(b.content) ? b.content : []));
    const ordered = /ol|ordered|numbered/.test(type) || b.ordered === true;
    const task = /check|todo|task/.test(type);
    const line = (it, i) => {
      const t = typeof it === 'string' ? it : jpStr(it && (it.text || it.content || it.title));
      const done = it && typeof it === 'object' && (it.done || it.checked);
      return task ? `- [${done ? 'x' : ' '}] ${t}` : (ordered ? `${i + 1}. ${t}` : `- ${t}`);
    };
    return [{ type: 'text', content: items.map(line).join('\n') || text }];
  }
  if (type === 'table' || type === 'tables') {
    const t = { ...keep, type: 'table', content: jpTable(b), hasBorder: Boolean(b.hasBorder || b.border), ...jpFig(b) };
    ['numbered', 'rows', 'headers', 'header', 'data', 'markdown', 'border', 'label'].forEach(k => delete t[k]);
    return [t];
  }
  if (['image', 'picture', 'img', 'figure', 'photo'].includes(type)) {
    const url = jpStr(b.url, b.src, b.href, b.image);
    return url ? [{ type: 'image', url, caption: jpStr(b.caption, b.alt, b.title), width: 100, hasBorder: Boolean(b.border), ...jpFig(b) }] : [];
  }
  if (['divider', 'hr', 'separator', 'horizontal_rule', 'line'].includes(type)) return [];
  const calloutKind = type === 'callout' || type === 'admonition' || type === 'block' || type === 'quote' || type === 'blockquote' || JP_CALLOUT_KINDS[type];
  if (calloutKind) {
    const kindName = jpStr(b.env, b.calloutType, b.callout, b.variant, b.style, b.kind && type !== 'callout' ? '' : b.kind, b.admonition) || (JP_CALLOUT_KINDS[type] ? type : 'note');
    const env = JP_CALLOUT_KINDS[String(kindName).toLowerCase()] || jpCap(kindName) || 'Note';
    const kids = Array.isArray(b.children) ? b.children : (Array.isArray(b.blocks) ? b.blocks : (Array.isArray(b.content) ? b.content : null));
    const inside = (kids ? kids.flatMap(jpBlock) : (text ? blocksFromPastedText(text) : []))
      .flatMap(x => (x.type === 'heading' ? [{ type: 'text', content: `**${x.title}**` }] : (x.type === 'block' ? [] : [x])));
    inside.forEach((x) => { x.id = makeBlockId(); });
    const members = !kids && !text && Array.isArray(b.members) ? b.members.map(String) : inside.map(x => x.id); // (a TeXidian callout: its members' old ids)
    const box = { type: 'block', env, title: jpTitle(jpStr(b.title, b.heading, b.label)), members };
    if (b.collapsed || b.folded) { box.collapsible = true; box.collapsed = true; }
    if (b.collapsible) box.collapsible = true;
    if (b.foldAt != null && !kids && !text) box.foldAt = String(b.foldAt); // (the fold line: its old id, remapped below)
    if (kids && Number(b.foldFrom) >= 2 && members[Number(b.foldFrom) - 1]) { box.foldAt = members[Number(b.foldFrom) - 1]; box.collapsible = true; } // AI format: "foldFrom": 2 → the 2nd block on hides
    return [box, ...inside];
  }
  if (type === 'mermaid' || type === 'diagram') return [{ type: 'mermaid', code: jpStr(b.code, b.content, b.text, b.mermaid), caption: jpStr(b.caption), allowNumbering: b.numbered !== false, ...jpFig(b) }];
  if (type === 'columns' && Array.isArray(b.children || b.blocks || b.columns)) { // columns given with their blocks inside: side by side
    const inside = (b.children || b.blocks || b.columns).flatMap(jpBlock).filter(x => !['heading', 'columns', 'three'].includes(x.type));
    inside.forEach((x) => { if (!x.id) x.id = makeBlockId(); });
    const ids = inside.filter(x => !inside.some(y => Array.isArray(y.members) && y.members.includes(x.id))).map(x => x.id); // (a callout's own blocks go with it)
    return [{ type: 'columns', members: ids, rows: [ids.slice()], rowRatios: [ids.map(() => 1)] }, ...inside];
  }
  if (type === 'desmos' || type === 'media') return [{ ...keep, type }]; // (a Media block: kept whole, owner 2026-12-28)
  if (type === 'desmos') return [{ ...keep, type: 'desmos' }]; // TeXidian's own Desmos block: kept whole (owner, 2026-12-26: it was dropped on reopening)
  if (['tikz', 'svg', 'three', 'columns'].includes(type)) { // TeXidian's own (as written)
    const out = { ...keep, type, ...jpFig(b) };
    if (type !== 'columns') { out.code = jpStr(b.code, b.content, b.text); delete out.content; }
    delete out.numbered;
    return [out];
  }
  if (text) return [{ type: 'text', content: text }];
  // a type this file doesn't know (e.g. a newer TeXidian block): kept as it is, never dropped
  return type && Object.keys(keep).length ? [{ ...keep, type: String(b.type || type) }] : [];
}

// Blocks of one note → TeXidian blocks with fresh ids (a callout's members follow their blocks)
function jpBlocks(list) {
  const out = [];
  const remap = new Map(); // the id a block had in the pasted JSON → its new id
  (Array.isArray(list) ? list : []).forEach((b) => {
    jpBlock(b).forEach((x, k) => {
      if (!x.id) x.id = makeBlockId();
      if (k === 0 && b && typeof b === 'object' && b.id != null) remap.set(String(b.id), x.id);
      out.push(x);
    });
  });
  const have = new Set(out.map(x => x.id));
  out.forEach((x) => {
    if (Array.isArray(x.members)) x.members = x.members.map(m => remap.get(String(m)) || m).filter(m => have.has(m));
    if (x.foldAt != null) { x.foldAt = remap.get(String(x.foldAt)) || x.foldAt; if (!(x.members || []).includes(x.foldAt)) delete x.foldAt; }
    delete x.rows;
  });
  calloutTidy(out);
  return out;
}

// A notes FILE written in this forgiving format (e.g. by another AI: "callout" with "children", "paragraph" …):
// its blocks in TeXidian's own shape, or null when they already are (owner, 2026-12-26: such a file opened from the
// notes folder showed "callout block — shown in a later step").
const JP_NATIVE_TYPES = new Set(['text', 'heading', 'equation', 'code', 'table', 'tables', 'image', 'block', 'theorem', 'columns', 'multicolumn', 'multi-column', 'tikz', 'svg', 'three', '3d', 'mermaid', 'desmos', 'media']);
export function nativeBlocksFor(blocks) {
  if (!Array.isArray(blocks)) return null;
  const needs = blocks.some(b => typeof b === 'string' || !b || typeof b !== 'object' || !JP_NATIVE_TYPES.has(String(b.type || '')) || Array.isArray(b.children)
    || (b.type === 'heading' && typeof b.level === 'number') || (b.type === 'equation' && typeof b.tex !== 'string'));
  return needs ? jpBlocks(blocks) : null;
}

function jpIsNote(o) {
  return o && typeof o === 'object' && !Array.isArray(o) && ('blocks' in o || 'title' in o || 'name' in o) && !('type' in o && !('blocks' in o));
}

// Parsed JSON → note objects (not yet added), or [] when it isn't notes
export function notesFromJson(data, { title = '', folder = '' } = {}) {
  let list = null;
  if (Array.isArray(data)) {
    if (data.length && data.every(jpIsNote)) list = data;
    else if (data.length) list = [{ blocks: data }]; // a list of blocks: one note
  } else if (data && typeof data === 'object') {
    const inner = data.NotesData && typeof data.NotesData === 'object' ? data.NotesData : data;
    if (Array.isArray(inner.notes)) list = inner.notes;
    else if (inner.note && typeof inner.note === 'object') list = [inner.note];
    else if (jpIsNote(inner) || typeof inner.content === 'string' || typeof inner.markdown === 'string') list = [inner];
  }
  if (!list) return [];
  return list.filter(n => n && typeof n === 'object').map((n, i) => {
    const blocks = Array.isArray(n.blocks) ? jpBlocks(n.blocks)
      : (typeof (n.content || n.markdown || n.body) === 'string' ? blocksFromPastedText(n.content || n.markdown || n.body) : []);
    const name = (i === 0 && String(title || '').trim()) || jpStr(n.title, n.name, n.heading) || 'Pasted note';
    const copy = { ...n, id: makeNoteId(), title: name, blocks };
    ['content', 'markdown', 'body', 'name'].forEach((k) => { if (typeof copy[k] === 'string' && !Array.isArray(n.blocks)) delete copy[k]; });
    copy.folder = (String(folder || '').trim()) || jpStr(n.folder, n.group, n.category) || 'General';
    if (!Array.isArray(copy.tags)) copy.tags = typeof n.tags === 'string' ? n.tags.split(/[,\s]+/).filter(Boolean) : [];
    return copy;
  });
}

setNotesFileFixer(nativeBlocksFor); // notes files opened from a folder are read the same way
