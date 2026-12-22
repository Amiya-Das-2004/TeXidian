// callout_members.js — blocks inside a callout (owner, 2026-12-22).
// A callout has no writing area of its own: it holds blocks of the note, chosen with "Add blocks"
// (callout_picker.js). Stored like the old app: callout.members = [block ids] (and rows = one per row,
// for the old app). The chosen blocks stay in note.blocks, right after their callout, in order — so the
// block numbers count them there — and are drawn inside the callout box (block_list.js).
// Can't go inside: callouts, headings, 3D, columns. Everything else can (text, image, equation, table,
// code, TikZ, SVG …).
// calloutTidy(blocks) runs before every drawing: old callouts' own text becomes a text block inside
// them; members that are gone / not allowed / in two callouts are dropped; members are gathered right
// after their callout. → true when it changed the note.

import { makeBlockId } from '../../../src/Notes_Data/notes_format.js';

export const CALLOUT_TYPES = ['block', 'theorem'];
const CALLOUT_NOT_INSIDE = ['block', 'theorem', 'heading', 'three', '3d', 'columns', 'multicolumn', 'multi-column'];

export function isCallout(block) {
  return Boolean(block && CALLOUT_TYPES.includes(block.type));
}

export function calloutCanHold(block) {
  return Boolean(block && !CALLOUT_NOT_INSIDE.includes(block.type || 'text'));
}

export function calloutMembers(block) {
  return isCallout(block) && Array.isArray(block.members) ? block.members : [];
}

// id → the callout holding it
export function calloutHolders(blocks) {
  const out = new Map();
  (blocks || []).forEach((b) => { calloutMembers(b).forEach((id) => { if (!out.has(id)) out.set(id, b); }); });
  return out;
}

export function calloutTidy(blocks) {
  if (!Array.isArray(blocks)) return false;
  const before = JSON.stringify(blocks.map(b => [b && b.id, b && b.members, b && b.content != null && isCallout(b) ? b.content : null]));
  // 1. every block has an id (members point at ids)
  blocks.forEach((b) => { if (b && typeof b === 'object' && !b.id) b.id = makeBlockId(); });
  const byId = new Map(blocks.map(b => [b && b.id, b]));
  const taken = new Set();
  blocks.slice().forEach((c) => {
    if (!isCallout(c)) return;
    // 2. the old writing area's text → a text block inside (nothing is lost)
    const text = typeof c.content === 'string' ? c.content : '';
    let members = Array.isArray(c.members) ? c.members.slice() : [];
    if (text.trim() || c.withText) {
      const t = { id: makeBlockId(), type: 'text', content: text };
      blocks.splice(blocks.indexOf(c) + 1, 0, t);
      byId.set(t.id, t);
      members = [t.id, ...members];
    }
    if ('content' in c) delete c.content;
    if ('withText' in c) delete c.withText;
    // 3. only blocks that exist, may go inside, and are in no other callout
    members = members.filter((id) => {
      const b = byId.get(id);
      if (!b || b === c || !calloutCanHold(b) || taken.has(id)) return false;
      taken.add(id);
      return true;
    });
    if (members.length) {
      c.members = members;
      c.rows = members.map(id => [id]);
      // 4. gathered right after the callout (in the order they had)
      const inside = members.map(id => byId.get(id));
      inside.forEach((b) => blocks.splice(blocks.indexOf(b), 1));
      blocks.splice(blocks.indexOf(c) + 1, 0, ...inside);
    } else {
      delete c.members;
      delete c.rows;
    }
    if ('rowRatios' in c) delete c.rowRatios; // one under another (side by side: the Columns block)
  });
  const after = JSON.stringify(blocks.map(b => [b && b.id, b && b.members, null]));
  return before !== after;
}

// The note's top-level pieces: a callout with its members, or one block → [[block, …], …]
export function calloutUnits(blocks) {
  const holders = calloutHolders(blocks);
  const units = [];
  (blocks || []).forEach((b) => {
    if (holders.has(b.id)) return;
    units.push(isCallout(b) ? [b, ...calloutMembers(b).map(id => blocks.find(x => x.id === id)).filter(Boolean)] : [b]);
  });
  return units;
}
