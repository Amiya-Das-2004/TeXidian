/**
 * table_templates.js — from the old app's Table_Templates.js. Changes (owner, 2026-12-22): no built-in
 * templates; your own are saved in Customization.json ("tableTemplates").
 */

import { NotesState } from '../../../src/Notes_Data/notes_state.js';
import { getCustomization, setCustomization } from '../../../src/Customization/customization_store.js';

// (owner, 2026-12-22: no built-in templates — the table Guide (table_guide.js) shows how to write tables)
export const BUILTIN_TABLE_TEMPLATES = [];

const TABLE_TEMPLATES_STORAGE_KEY = 'localhub_table_templates';

/**
 * Your own templates: Customization.json "tableTemplates" (owner). Ones the old app kept in a notes file
 * (NotesState.tableTemplates) or this browser (localStorage) are shown too, so nothing is lost; the next
 * save or delete writes them all into Customization.json.
 */
export function GetCustomTableTemplates() {
  const saved = getCustomization('tableTemplates', null);
  const list = Array.isArray(saved) ? [...saved] : [];
  const add = (arr) => (Array.isArray(arr) ? arr : []).forEach((t) => { if (t && t.id && t.code && !list.some(x => x.id === t.id)) list.push(t); });
  add(NotesState && NotesState.tableTemplates);
  try { add(JSON.parse(localStorage.getItem(TABLE_TEMPLATES_STORAGE_KEY) || '[]')); } catch (_) {}
  return list.map(t => ({ ...t, isBuiltin: false }));
}

export function GetAllTableTemplates() {
  return GetCustomTableTemplates();
}

// Save a template (Customization.json must be connected: table_templates_box.js asks first)
export function SaveCustomTableTemplate({ name, category, code, description = '' }) {
  const newTpl = {
    id: 'custom_tbl_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    name: (name || 'Untitled Template').trim(),
    category: (category || 'Custom').trim(),
    description: String(description || '').trim(),
    code: (code || '').trim(),
    createdAt: new Date().toISOString(),
  };
  setCustomization('tableTemplates', [newTpl, ...GetCustomTableTemplates().map(({ isBuiltin, ...t }) => t)]);
  return newTpl;
}

export function DeleteCustomTableTemplate(id) {
  const updated = GetCustomTableTemplates().filter(t => t.id !== id).map(({ isBuiltin, ...t }) => t);
  setCustomization('tableTemplates', updated);
  if (NotesState && Array.isArray(NotesState.tableTemplates)) NotesState.tableTemplates = NotesState.tableTemplates.filter(t => t.id !== id);
  try { localStorage.setItem(TABLE_TEMPLATES_STORAGE_KEY, JSON.stringify((JSON.parse(localStorage.getItem(TABLE_TEMPLATES_STORAGE_KEY) || '[]')).filter(t => t.id !== id))); } catch (_) {}
  return updated;
}
