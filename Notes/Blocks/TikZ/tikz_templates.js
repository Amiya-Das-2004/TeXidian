// tikz_templates.js — your own TikZ templates (owner, 2026-12-24; like the table's): saved in
// Customization.json "tikzTemplates" as { id, name, category, code, svg (its drawn picture, for the
// preview), createdAt }. Ones the old app kept (in the notes file: NotesState.tikzTemplates, or this
// browser: localStorage) are shown too; the next save or delete writes them all into Customization.json.
// The boxes are the table's (Table/table_templates_box.js) with this list.

import { NotesState } from '../../../src/Notes_Data/notes_state.js';
import { getCustomization, setCustomization } from '../../../src/Customization/customization_store.js';

const TIKZ_TEMPLATES_OLD_KEY = 'localhub_tikz_templates';

export function GetTikzTemplates() {
  const saved = getCustomization('tikzTemplates', null);
  const list = Array.isArray(saved) ? [...saved] : [];
  const add = (arr) => (Array.isArray(arr) ? arr : []).forEach((t) => { if (t && t.id && t.code && !list.some(x => x.id === t.id)) list.push(t); });
  add(NotesState && NotesState.tikzTemplates);
  try { add(JSON.parse(localStorage.getItem(TIKZ_TEMPLATES_OLD_KEY) || '[]')); } catch (_) {}
  return list.map(t => ({ ...t, isBuiltin: false }));
}

export function SaveTikzTemplate({ name, category, code, svg = '', svgKey = '' }) {
  const tpl = {
    id: `custom_tikz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: (name || 'Untitled template').trim(),
    category: (category || '').trim(),
    code: (code || '').trim(),
    createdAt: new Date().toISOString(),
  };
  if (svg) { tpl.svg = svg; tpl.svgKey = svgKey; }
  setCustomization('tikzTemplates', [tpl, ...GetTikzTemplates().map(({ isBuiltin, ...t }) => t)]);
  return tpl;
}

export function DeleteTikzTemplate(id) {
  const left = GetTikzTemplates().filter(t => t.id !== id).map(({ isBuiltin, ...t }) => t);
  setCustomization('tikzTemplates', left);
  if (NotesState && Array.isArray(NotesState.tikzTemplates)) NotesState.tikzTemplates = NotesState.tikzTemplates.filter(t => t.id !== id);
  try { localStorage.setItem(TIKZ_TEMPLATES_OLD_KEY, JSON.stringify((JSON.parse(localStorage.getItem(TIKZ_TEMPLATES_OLD_KEY) || '[]')).filter(t => t.id !== id))); } catch (_) {}
  return left;
}

export const TIKZ_TEMPLATE_STORE = { title: 'TikZ templates', noun: 'TikZ diagram', list: GetTikzTemplates, save: SaveTikzTemplate, del: DeleteTikzTemplate };
