// three_templates.js — your own 3D view templates (owner, 2026-12-24; like the table's): saved in
// Customization.json "threeTemplates" as { id, name, category, code, snapshot (its picture, for the
// preview), createdAt }. Ones the old app kept (in the notes file: NotesState.threeTemplates, or this
// browser: localStorage) are shown too; the next save or delete writes them all into Customization.json.
// The boxes are the table's (Table/table_templates_box.js) with this list.

import { NotesState } from '../../../src/Notes_Data/notes_state.js';
import { getCustomization, setCustomization } from '../../../src/Customization/customization_store.js';

const THREE_TEMPLATES_OLD_KEY = 'localhub_three_templates';

export function GetThreeTemplates() {
  const saved = getCustomization('threeTemplates', null);
  const list = Array.isArray(saved) ? [...saved] : [];
  const add = (arr) => (Array.isArray(arr) ? arr : []).forEach((t) => { if (t && t.id && t.code && !list.some(x => x.id === t.id)) list.push(t); });
  add(NotesState && NotesState.threeTemplates);
  try { add(JSON.parse(localStorage.getItem(THREE_TEMPLATES_OLD_KEY) || '[]')); } catch (_) {}
  return list.map(t => ({ ...t, isBuiltin: false }));
}

export function SaveThreeTemplate({ name, category, code, snapshot = '' }) {
  const tpl = {
    id: `custom_three_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: (name || 'Untitled template').trim(),
    category: (category || '').trim(),
    code: (code || '').trim(),
    createdAt: new Date().toISOString(),
  };
  if (snapshot) tpl.snapshot = snapshot; // the picture itself (a data: text), for the preview
  setCustomization('threeTemplates', [tpl, ...GetThreeTemplates().map(({ isBuiltin, ...t }) => t)]);
  return tpl;
}

export function DeleteThreeTemplate(id) {
  const left = GetThreeTemplates().filter(t => t.id !== id).map(({ isBuiltin, ...t }) => t);
  setCustomization('threeTemplates', left);
  if (NotesState && Array.isArray(NotesState.threeTemplates)) NotesState.threeTemplates = NotesState.threeTemplates.filter(t => t.id !== id);
  try { localStorage.setItem(THREE_TEMPLATES_OLD_KEY, JSON.stringify((JSON.parse(localStorage.getItem(THREE_TEMPLATES_OLD_KEY) || '[]')).filter(t => t.id !== id))); } catch (_) {}
  return left;
}

export const THREE_TEMPLATE_STORE = { title: '3D templates', noun: '3D view', list: GetThreeTemplates, save: SaveThreeTemplate, del: DeleteThreeTemplate };
