// link_parser.js — [[Note Title]] links between notes (from the old app's Writing_Engine/Link_Parser.js).
// [[Note]] = the whole note · [[Note^blockRef]] = a block in it (block id, or 1-based block number) ·
// [[Note|shown text]] = show other words for the link (Obsidian's alias).
// - resolveWikiTarget(inner): which note a link points to (title, then id / slug), or null
// - extractOutgoingLinks(note): the link names a note uses (text, headings, captions, callouts …)
// - buildGraphData(notes): { nodes, links } — note → note edges, only from [[links]] (owner: like Obsidian)

import { NotesState } from '../src/Notes_Data/notes_state.js';

const WIKI_RE = /\[\[([^\]]+)\]\]/g;

// "Note^ref|shown text" → { title, blockRef, alias } (Obsidian's [[Note|my name]]: only "my name" shows)
export function splitWikiInner(inner) {
  const bar = String(inner).indexOf('|');
  const target = bar === -1 ? String(inner) : String(inner).slice(0, bar);
  const caretIdx = target.indexOf('^');
  return {
    title: (caretIdx === -1 ? target : target.slice(0, caretIdx)).trim(),
    blockRef: caretIdx !== -1 ? target.slice(caretIdx + 1).trim() : '',
    alias: bar === -1 ? '' : String(inner).slice(bar + 1).trim(),
  };
}

// The note a link names (case-insensitive title, then id, then slug), or null
export function resolveWikiTarget(name, allNotes = NotesState.notes || []) {
  const t = String(name || '').trim();
  const low = t.toLowerCase();
  if (!t) return null;
  return allNotes.find(n => n.title && n.title.toLowerCase() === low)
    || allNotes.find(n => n.id === t)
    || allNotes.find(n => n.slug && n.slug.toLowerCase() === low)
    || null;
}

// Every text a note's blocks hold that may contain links (also inside columns)
function linkTexts(blocks, out = []) {
  (blocks || []).forEach((block) => {
    if (!block || typeof block !== 'object') return;
    ['content', 'title', 'caption', 'text'].forEach((k) => { if (typeof block[k] === 'string') out.push(block[k]); });
    if (block.grid && Array.isArray(block.grid.cells)) block.grid.cells.forEach(c => c && typeof c.caption === 'string' && out.push(c.caption));
    if (Array.isArray(block.columns)) block.columns.forEach(col => linkTexts(Array.isArray(col) ? col : (col && col.blocks), out));
  });
  return out;
}

export function extractOutgoingLinks(note) {
  const outgoing = [];
  linkTexts(note && note.blocks).forEach((textToScan) => {
    WIKI_RE.lastIndex = 0;
    let match;
    while ((match = WIKI_RE.exec(textToScan)) !== null) {
      outgoing.push(splitWikiInner(match[1]).title);
    }
  });
  return Array.from(new Set(outgoing.filter(Boolean)));
}

export function buildGraphData(allNotes = []) {
  const nodes = allNotes.map(n => ({
    id: n.id,
    title: n.title || 'Untitled',
    folder: n.folder || 'General',
    tags: n.tags || [],
    val: (n.blocks || []).length + 2
  }));

  const links = [];
  const titleToIdMap = new Map();
  allNotes.forEach(n => {
    if (n.title) titleToIdMap.set(n.title.toLowerCase(), n.id);
    if (n.slug) titleToIdMap.set(n.slug.toLowerCase(), n.id);
    titleToIdMap.set(n.id, n.id);
  });

  allNotes.forEach(n => {
    const targets = extractOutgoingLinks(n);
    targets.forEach(targetTitle => {
      const targetId = titleToIdMap.get(targetTitle.toLowerCase()) || titleToIdMap.get(targetTitle);
      if (targetId && targetId !== n.id) {
        links.push({
          source: n.id,
          target: targetId
        });
      }
    });
  });

  return { nodes, links };
}
