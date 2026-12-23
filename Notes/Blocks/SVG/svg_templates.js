// svg_templates.js — your own SVG templates (owner, 2026-12-24; like the table's): saved in
// Customization.json "svgTemplates" as { id, name, category, code, createdAt }.
// The boxes are the table's (Table/table_templates_box.js) with this list.

import { NotesState } from '../../../src/Notes_Data/notes_state.js';
import { getCustomization, setCustomization } from '../../../src/Customization/customization_store.js';

const SVG_TEMPLATES_OLD_KEY = 'localhub_svg_templates';

export function GetSvgTemplates() {
  const saved = getCustomization('svgTemplates', null);
  const list = Array.isArray(saved) ? [...saved] : [];
  const add = (arr) => (Array.isArray(arr) ? arr : []).forEach((t) => { if (t && t.id && t.code && !list.some(x => x.id === t.id)) list.push(t); });
  add(NotesState && NotesState.svgTemplates);
  try { add(JSON.parse(localStorage.getItem(SVG_TEMPLATES_OLD_KEY) || '[]')); } catch (_) {}
  return list.map(t => ({ ...t, isBuiltin: false }));
}

export function SaveSvgTemplate({ name, category, code }) {
  const tpl = {
    id: `custom_svg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: (name || 'Untitled template').trim(),
    category: (category || '').trim(),
    code: (code || '').trim(),
    createdAt: new Date().toISOString(),
  };
  setCustomization('svgTemplates', [tpl, ...GetSvgTemplates().map(({ isBuiltin, ...t }) => t)]);
  return tpl;
}

export function DeleteSvgTemplate(id) {
  const left = GetSvgTemplates().filter(t => t.id !== id).map(({ isBuiltin, ...t }) => t);
  setCustomization('svgTemplates', left);
  if (NotesState && Array.isArray(NotesState.svgTemplates)) NotesState.svgTemplates = NotesState.svgTemplates.filter(t => t.id !== id);
  try { localStorage.setItem(SVG_TEMPLATES_OLD_KEY, JSON.stringify((JSON.parse(localStorage.getItem(SVG_TEMPLATES_OLD_KEY) || '[]')).filter(t => t.id !== id))); } catch (_) {}
  return left;
}

export const SVG_TEMPLATE_STORE = { title: 'SVG templates', noun: 'SVG picture', list: GetSvgTemplates, save: SaveSvgTemplate, del: DeleteSvgTemplate };
