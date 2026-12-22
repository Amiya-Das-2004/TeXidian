/**
 * Graph_Data.js (from the old app's C_Graph_View/Graph_Data.js)
 * Builds the graph model for the knowledge graph view:
 *   Groups (folders) → membership links → Notes → [[link]] edges → Notes
 * (owner, 2026-12-22: only [[links]] connect notes, like Obsidian; Interconnected_Notes/link_parser.js).
 */

import { buildGraphData } from '../Interconnected_Notes/link_parser.js';

const GRAPH_MODEL_NOTE_RADIUS = 11;
const GRAPH_MODEL_GROUP_RADIUS = GRAPH_MODEL_NOTE_RADIUS * 1.2; // groups stay modest, just 1.2× a note orb

/**
 * Build { nodes, links, groupNodes, noteNodes } from the Notes vault.
 * Every note belongs to exactly ONE group (its `folder`, defaulting to
 * 'General'); membership is data-driven and never inferred from position.
 * @param {Array} notes   NotesState.notes
 * @param {Array} folders NotesState.folders (ordered folder names)
 */
export function BuildGraphModel(notes, folders) {
  const list = Array.isArray(notes) ? notes : [];

  const groupNames = [];
  const seenNames = new Set();
  const pushGroupName = (raw) => {
    const name = String(raw || '').trim() || 'General';
    if (!seenNames.has(name)) { seenNames.add(name); groupNames.push(name); }
  };
  (Array.isArray(folders) ? folders : []).forEach(pushGroupName);
  list.forEach(n => pushGroupName(n && n.folder));
  if (groupNames.length === 0) pushGroupName('General');

  const groupNodes = new Map();
  groupNames.forEach(name => groupNodes.set(name, {
    id: 'grp:' + name,
    kind: 'group',
    title: name,
    name,
    r: GRAPH_MODEL_GROUP_RADIUS,
    x: 0, y: 0, vx: 0, vy: 0, pinned: false
  }));

  const noteNodes = [];
  const memberLinks = [];
  const seenNoteIds = new Set(); // guards against duplicate ids from cache recovery
  list.forEach(n => {
    if (!n || !n.id || seenNoteIds.has(n.id)) return;
    seenNoteIds.add(n.id);
    const folder = String(n.folder || 'General').trim() || 'General';
    const group = groupNodes.get(folder) || groupNodes.get('General');
    const node = {
      id: 'note:' + n.id,
      kind: 'note',
      noteId: n.id,
      title: String(n.title || 'Untitled'),
      folder,
      tags: (Array.isArray(n.tags) ? n.tags : [])
        .map(t => String(t || '').toLowerCase().trim()).filter(Boolean),
      r: GRAPH_MODEL_NOTE_RADIUS,
      x: 0, y: 0, vx: 0, vy: 0, pinned: false
    };
    noteNodes.push(node);
    memberLinks.push({ kind: 'member', source: group, target: node });
  });

  // Note ↔ Note edges come ONLY from [[links]] (owner, 2026-12-22: like Obsidian; shared tags no
  // longer connect notes). A link either way between the same pair is ONE edge.
  const graph = buildGraphData(list.filter(n => n && n.id));
  const byNoteId = new Map(noteNodes.map(node => [node.noteId, node]));
  const pairSeen = new Set();
  const tagLinks = []; // (the name is kept: Graph_View draws every non-member edge the same way)
  graph.links.forEach(({ source, target }) => {
    const a = byNoteId.get(source);
    const b = byNoteId.get(target);
    if (!a || !b) return;
    const key = a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id;
    if (pairSeen.has(key)) return;
    pairSeen.add(key);
    tagLinks.push({ kind: 'link', source: a, target: b });
  });

  return {
    nodes: [...groupNodes.values(), ...noteNodes],
    links: [...memberLinks, ...tagLinks],
    groupNodes: [...groupNodes.values()],
    noteNodes
  };
}
