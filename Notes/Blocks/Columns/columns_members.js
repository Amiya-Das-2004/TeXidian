// columns_members.js — the blocks of a Columns block (owner's design, 2026-12-24; old app: Multi_Column_Block.js).
// A Columns block holds NO blocks inside: it lists the ids of normal blocks of the note (members), kept
// right after it in note.blocks, in column order. Editing: they stay one under another, each tagged
// "Column 1, 2 …". Reading: side by side in one row when each column gets enough room (else one under
// another). Stored like the old app: { type: 'columns', members, rows: [members], rowRatios: [[…]] } —
// old notes with several rows keep them (each row drawn as its own line).
// Can be a column: anything but headings, Columns blocks and 3D — a callout too (with the blocks inside it).

import { isCallout, calloutHolders, calloutMembers } from '../Callout/callout_members.js';

export const COLUMNS_TYPES = ['columns', 'multicolumn', 'multi-column'];
const COLUMNS_NOT_INSIDE = ['heading', 'columns', 'multicolumn', 'multi-column', 'three', '3d'];
const COLUMNS_LAYOUTS = { '50-50': [1, 1], '33-33-33': [1, 1, 1], '25-25-25-25': [1, 1, 1, 1], '70-30': [7, 3], '30-70': [3, 7],
  '60-40': [3, 2], '40-60': [2, 3], '66-33': [2, 1], '33-66': [1, 2] };

export function isColumns(block) {
  return Boolean(block && COLUMNS_TYPES.includes(block.type));
}

export function columnsCanHold(block) {
  return Boolean(block && !COLUMNS_NOT_INSIDE.includes(block.type || 'text'));
}

// The member ids in order (old notes: from rows)
export function columnsMembers(block) {
  if (!isColumns(block)) return [];
  if (Array.isArray(block.members) && block.members.length) return block.members;
  return Array.isArray(block.rows) ? block.rows.flat().filter(Boolean) : [];
}

// The rows to draw: [[ids], …] (new blocks: one row)
export function columnsRows(block) {
  const members = columnsMembers(block);
  const rows = Array.isArray(block.rows) ? block.rows.map(r => (Array.isArray(r) ? r.filter(id => members.includes(id)) : [])).filter(r => r.length) : [];
  const inRows = new Set(rows.flat());
  const rest = members.filter(id => !inRows.has(id));
  return rows.length ? (rest.length ? [...rows, rest] : rows) : (members.length ? [members] : []);
}

// The relative widths of one row (old layout names like "70-30" read too)
export function columnsRatios(block, rowIndex, count) {
  const r = Array.isArray(block.rowRatios) && Array.isArray(block.rowRatios[rowIndex]) ? block.rowRatios[rowIndex] : null;
  if (r && r.length === count && r.every(v => Number(v) > 0)) return r.map(Number);
  const named = rowIndex === 0 && COLUMNS_LAYOUTS[block.layout];
  if (named && named.length === count) return named.slice();
  return Array(count).fill(1);
}

// id → the Columns block holding it
export function columnsHolders(blocks) {
  const out = new Map();
  (blocks || []).forEach((b) => { columnsMembers(b).forEach((id) => { if (!out.has(id)) out.set(id, b); }); });
  return out;
}

// A member with what goes with it: a callout brings the blocks inside it
function columnsUnit(blocks, b) {
  if (!isCallout(b)) return [b];
  return [b, ...calloutMembers(b).map(id => blocks.find(x => x.id === id)).filter(Boolean)];
}

// Before every drawing (after calloutTidy): members that are gone / not allowed / in a callout / in two
// Columns blocks are dropped; members (with their callout's blocks) are gathered right after their
// Columns block in column order. → true when it changed the note.
export function columnsTidy(blocks) {
  if (!Array.isArray(blocks)) return false;
  const before = JSON.stringify(blocks.map(b => [b && b.id, isColumns(b) ? b.members : null]));
  const byId = new Map(blocks.map(b => [b && b.id, b]));
  const inCallout = calloutHolders(blocks);
  const taken = new Set();
  blocks.slice().forEach((c) => {
    if (!isColumns(c)) return;
    const rowsBefore = columnsRows(c);
    const members = columnsMembers(c).filter((id) => {
      const b = byId.get(id);
      if (!b || b === c || !columnsCanHold(b) || inCallout.has(id) || taken.has(id)) return false;
      taken.add(id);
      return true;
    });
    if (!members.length) { c.members = []; delete c.rows; return; }
    c.members = members;
    // rows: old notes keep theirs (only members); new ones: one row
    const rows = rowsBefore.map(r => r.filter(id => members.includes(id))).filter(r => r.length);
    const missing = members.filter(id => !rows.flat().includes(id));
    c.rows = rows.length ? (missing.length ? [...rows.slice(0, -1), [...rows[rows.length - 1], ...missing]] : rows) : [members];
    const units = members.map(id => columnsUnit(blocks, byId.get(id))).flat();
    units.forEach(b => blocks.splice(blocks.indexOf(b), 1));
    blocks.splice(blocks.indexOf(c) + 1, 0, ...units);
  });
  return JSON.stringify(blocks.map(b => [b && b.id, isColumns(b) ? b.members : null])) !== before;
}

// The note's top-level pieces for moving with ↑ ↓: a Columns block with its members (and their callouts'
// blocks), a callout with its blocks, or one block → [[block, …], …]
export function blockUnits(blocks) {
  const inCallout = calloutHolders(blocks);
  const inColumns = columnsHolders(blocks);
  const units = [];
  (blocks || []).forEach((b) => {
    if (inCallout.has(b.id) || inColumns.has(b.id)) return;
    if (isColumns(b)) units.push([b, ...columnsMembers(b).map(id => blocks.find(x => x.id === id)).filter(Boolean).map(m => columnsUnit(blocks, m)).flat()]);
    else units.push(columnsUnit(blocks, b));
  });
  return units;
}
