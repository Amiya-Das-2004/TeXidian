// block_clone.js — blocks made ready to go into a note (owner, 2026-12-24; the old app's E_Note_Ops/01_Block_Clone.js):
//   · deep copies with fresh ids; a callout's / Columns block's members point at the new ids (members that are
//     not among the copied blocks are dropped);
//   · a figure / table tag (block.tag) or an equation label (\label{…}) that the target note already uses gets
//     "-2" (then "-3" …), and $\fig{…}$ / $\eq{…}$ / $\eqref{…}$ / $\table{…}$ inside the copied blocks follow it.
// cloneBlocksFor(blocks, targetNote) → { blocks, renamed: [[old, new], …] }

import { makeBlockId } from '../../../src/Notes_Data/notes_format.js';

const CLONE_TEXT_FIELDS = ['content', 'title', 'caption', 'tex', 'table'];

function cloneTagsIn(note) {
  const tags = new Set();
  ((note && note.blocks) || []).forEach((b) => {
    if (b && b.tag) tags.add(String(b.tag).toLowerCase());
    const tex = String((b && b.tex) || '');
    (tex.match(/\\label\{([^}]+)\}/g) || []).forEach(m => tags.add(m.slice(7, -1).trim().toLowerCase()));
  });
  return tags;
}

export function cloneBlocksFor(blocks, targetNote) {
  const ids = new Map(blocks.map(b => [b.id, makeBlockId()]));
  const used = cloneTagsIn(targetNote);
  const rename = new Map(); // old tag → new tag
  const free = (tag) => {
    const low = String(tag).toLowerCase();
    if (!used.has(low)) { used.add(low); return tag; }
    let n = 2;
    while (used.has(`${low}-${n}`)) n++;
    used.add(`${low}-${n}`);
    return `${tag}-${n}`;
  };
  const out = blocks.map((b) => {
    const c = JSON.parse(JSON.stringify(b));
    c.id = ids.get(b.id);
    if (Array.isArray(c.members)) c.members = c.members.filter(m => ids.has(m)).map(m => ids.get(m));
    if (Array.isArray(c.rows)) c.rows = c.rows.map(r => (Array.isArray(r) ? r.filter(m => ids.has(m)).map(m => ids.get(m)) : r)).filter(r => !Array.isArray(r) || r.length);
    if (c.tag) { const t = free(c.tag); if (t !== c.tag) { rename.set(c.tag, t); c.tag = t; } }
    if (typeof c.tex === 'string') {
      c.tex = c.tex.replace(/\\label\{([^}]+)\}/g, (m, lab) => {
        const t = free(lab.trim());
        if (t !== lab.trim()) rename.set(lab.trim(), t);
        return `\\label{${t}}`;
      });
    }
    return c;
  });
  if (rename.size) { // references inside the copied blocks follow the new names
    out.forEach((c) => {
      CLONE_TEXT_FIELDS.forEach((f) => {
        if (typeof c[f] !== 'string') return;
        c[f] = c[f].replace(/\\(fig|eq|eqref|table|ref)\{\s*([^}]+?)\s*\}/g, (m, kind, tag) => (rename.has(tag) ? `\\${kind}{${rename.get(tag)}}` : m));
      });
    });
  }
  return { blocks: out, renamed: [...rename.entries()] };
}
