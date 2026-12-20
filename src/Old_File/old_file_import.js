// old_file_import.js — "Connect old file" (Connect menu).
// Takes the old app's combined .json (notes, bookmarks and more in one file) and splits it
// into the 4 current files:
//   notes         (NotesData: notes, folders, tags, pictures, macros, templates) → the open notes
//   bookmarks     (Bookmarks)                                                    → the bookmarks
//   library       (NotesData.bibliography + citationStyle: references, paper links) → Library file
//   customization (NotesData.vaultMeta.calloutStyles)                             → Customization file
// Joining follows merge_rules.js: exact copies skipped, same name + group → "name-v2".
// Notes and bookmarks count as unsaved changes until Save. Library and customization are
// written into their files at once (their own unsaved counting comes with those steps).
// The parts it needs must be connected first (green in the Connect menu). The old file itself
// is only read, never changed. Other old parts (home page, professors, R&D) are not used.

import { openDialog } from '../Common/dialog.js';
import { showToast } from '../Common/toast.js';
import { getConnection, openJsonByUpload, isOldCombinedFile, readJsonFile, writeJsonFile } from '../Notes_Data/folder_storage.js';
import { NotesState, SaveNotesState } from '../Notes_Data/notes_state.js';
import { normalizeNotesFile } from '../Notes_Data/notes_format.js';
import { copiesWithNewIds } from '../Notes_Card/note_copies.js';
import { BookmarkState, SaveBookmarkState } from '../../Bookmark/00_State.js';
import { openLinkFileDialog } from '../Header/link_file_dialog.js';
import { mergeOldItems, mergeBaseName } from './merge_rules.js';

const OLD_FILE_LABELS = { notes: 'notes', bookmarks: 'bookmarks', library: 'library', customization: 'customization' };

function oldFileEscape(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function oldFileIsObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// Same content, whatever the ids: used to find exact copies
function oldFileFingerprint(obj, dropKeys) {
  const strip = (v) => {
    if (Array.isArray(v)) return v.map(strip);
    if (!oldFileIsObj(v)) return v;
    const out = {};
    Object.keys(v).sort().forEach((k) => { if (!dropKeys.includes(k)) out[k] = strip(v[k]); });
    return out;
  };
  return JSON.stringify(strip(obj));
}

// ---------- the 4 parts of the old file ----------

function oldFileParts(parsed) {
  const notesData = oldFileIsObj(parsed.NotesData) ? parsed.NotesData : null;
  const bookmarks = oldFileIsObj(parsed.Bookmarks) && Array.isArray(parsed.Bookmarks.bookmarks) ? parsed.Bookmarks : null;
  const bib = notesData && Array.isArray(notesData.bibliography) ? notesData.bibliography : [];
  const styles = notesData && oldFileIsObj(notesData.vaultMeta) && oldFileIsObj(notesData.vaultMeta.calloutStyles)
    ? notesData.vaultMeta.calloutStyles : null;
  return {
    notes: notesData && Array.isArray(notesData.notes) && notesData.notes.length ? notesData : null,
    bookmarks: bookmarks && bookmarks.bookmarks.length ? bookmarks : null,
    library: bib.length ? { bibliography: bib, citationStyle: notesData.citationStyle } : null,
    customization: styles && Object.keys(styles).length ? { calloutStyles: styles } : null,
    unused: ['LandingPageData', 'ProfessorsData', 'RDData'].filter(k => oldFileIsObj(parsed[k])),
  };
}

// ---------- joining each part ----------

function oldFileMergeNotes(part) {
  const old = normalizeNotesFile(part);
  const result = mergeOldItems(NotesState.notes, old.notes, {
    fingerprint: n => oldFileFingerprint({ ...n, title: mergeBaseName(n.title) }, ['id', 'slug', '_isEditing']),
    nameOf: n => n.title,
    groupOf: n => n.folder || 'General',
    rename: (n, name) => { n.title = name; delete n.slug; },
    idOf: n => n.id,
    fixId: (n) => { const copy = copiesWithNewIds(n); Object.keys(n).forEach(k => delete n[k]); Object.assign(n, copy); },
  });
  NotesState.notes.push(...result.add);

  // what the notes need: pictures, macros, templates
  if (!oldFileIsObj(NotesState.assets)) NotesState.assets = {};
  Object.entries(old.assets || {}).forEach(([h, url]) => { if (!NotesState.assets[h]) NotesState.assets[h] = url; });
  ['equation', 'tikz'].forEach((kind) => {
    const now = typeof NotesState.globalMacros[kind] === 'string' ? NotesState.globalMacros[kind] : '';
    const have = new Set(now.split('\n').map(l => l.trim()).filter(Boolean));
    const extra = String(old.globalMacros[kind] || '').split('\n').filter(l => l.trim() && !have.has(l.trim()));
    if (extra.length) NotesState.globalMacros[kind] = `${now.replace(/\s+$/, '')}\n${extra.join('\n')}`.trim();
  });
  ['tableTemplates', 'tikzTemplates'].forEach((k) => {
    const have = new Set((NotesState[k] || []).map(t => JSON.stringify(t)));
    NotesState[k] = [...(NotesState[k] || []), ...(old[k] || []).filter(t => !have.has(JSON.stringify(t)))];
  });
  NotesState.folders = [...NotesState.folders, ...old.folders.filter(f => !NotesState.folders.includes(f))];
  SaveNotesState(); // the cards redraw; the Save button counts the new notes
  return result;
}

function oldFileMergeBookmarks(part) {
  const result = mergeOldItems(BookmarkState.bookmarks, JSON.parse(JSON.stringify(part.bookmarks)), {
    fingerprint: b => [mergeBaseName(b.name), b.url, b.group].map(v => String(v || '').trim().toLowerCase()).join('\u0000'),
    nameOf: b => b.name,
    groupOf: b => b.group,
    rename: (b, name) => { b.name = name; },
    idOf: b => b.id,
    fixId: (b) => { b.id = `bm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`; },
  });
  BookmarkState.bookmarks.push(...result.add);
  const groups = [...(part.sectionOrder || []), ...result.add.map(b => b.group)];
  groups.forEach((g) => { if (g && !BookmarkState.sectionOrder.includes(g)) BookmarkState.sectionOrder.push(g); });
  SaveBookmarkState(); // the Save button counts the new bookmarks
  if (typeof window.initBookmarksApp === 'function' && document.querySelector('.bookmarks-panel .app-navbar')) window.initBookmarksApp();
  return result;
}

async function oldFileReadLinked(role) {
  const c = getConnection();
  try {
    const parsed = JSON.parse((await readJsonFile(c.folder, c.links[role])) || '{}');
    return oldFileIsObj(parsed) ? parsed : {};
  } catch (_) {
    return {};
  }
}

async function oldFileMergeLibrary(part) {
  const file = await oldFileReadLinked('library');
  const current = Array.isArray(file.bibliography) ? file.bibliography : [];
  const result = mergeOldItems(current, JSON.parse(JSON.stringify(part.bibliography)), {
    fingerprint: e => oldFileFingerprint({ ...e, key: mergeBaseName(e.key) }, ['id']),
    nameOf: e => e.key,
    groupOf: () => '',
    rename: (e, key) => { e.key = key; },
    idOf: e => e.id,
    fixId: (e) => { e.id = `ref_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`; },
  });
  file.bibliography = [...current, ...result.add];
  if (!file.citationStyle && part.citationStyle) file.citationStyle = part.citationStyle;
  await writeJsonFile(getConnection().folder, getConnection().links.library, file);
  return result;
}

async function oldFileMergeCustomization(part) {
  const file = await oldFileReadLinked('customization');
  const current = oldFileIsObj(file.calloutStyles) ? file.calloutStyles : {};
  const asList = (obj) => Object.entries(obj).map(([key, value]) => ({ key, value }));
  const result = mergeOldItems(asList(current), asList(part.calloutStyles), {
    fingerprint: it => mergeBaseName(it.key).toLowerCase() + '\u0000' + JSON.stringify(it.value),
    nameOf: it => it.key,
    groupOf: () => '',
    rename: (it, key) => { it.key = key; },
    idOf: it => it.key,
    fixId: () => {},
  });
  file.calloutStyles = { ...current };
  result.add.forEach((it) => { file.calloutStyles[it.key] = it.value; });
  await writeJsonFile(getConnection().folder, getConnection().links.customization, file);
  return result;
}

// ---------- the whole thing ----------

function oldFileSummaryLine(label, r) {
  if (!r) return '';
  const bits = [`${r.add.length} added`];
  if (r.skipped) bits.push(`${r.skipped} already there (skipped)`);
  if (r.renamed) bits.push(`${r.renamed} kept as "…-v2"`);
  return `<li><strong>${oldFileEscape(label)}:</strong> ${bits.join(', ')}</li>`;
}

export async function connectOldFile() {
  const text = await openJsonByUpload();
  if (text === null) return; // cancelled
  let parsed;
  try { parsed = JSON.parse(text); } catch (_) { showToast('That file is not valid JSON.', 'error', 4000); return; }
  if (!isOldCombinedFile(parsed)) {
    showToast('That is not an old combined TeXidian file. Use the 4 file rows to connect a normal file.', 'error', 5000);
    return;
  }
  const parts = oldFileParts(parsed);
  const needed = Object.keys(OLD_FILE_LABELS).filter(role => parts[role]);
  if (!needed.length) { showToast('The old file has no notes, bookmarks, references or styles.', 'error', 4000); return; }

  // every part it needs must have its file connected first
  const c = getConnection();
  const missing = needed.filter(role => !c.connected[role]);
  if (missing.length) {
    showToast(`Connect the ${missing.map(r => OLD_FILE_LABELS[r]).join(', ')} file first, then try again.`, 'error', 6000);
    if (c.folder) openLinkFileDialog(missing[0]);
    return;
  }

  try {
    const results = {
      notes: parts.notes ? oldFileMergeNotes(parts.notes) : null,
      bookmarks: parts.bookmarks ? oldFileMergeBookmarks(parts.bookmarks) : null,
      library: parts.library ? await oldFileMergeLibrary(parts.library) : null,
      customization: parts.customization ? await oldFileMergeCustomization(parts.customization) : null,
    };
    const unused = parts.unused.length ? `<p class="tx-note">Not used by TeXidian: ${parts.unused.map(oldFileEscape).join(', ')}.</p>` : '';
    openDialog({
      title: 'Old file split into your files',
      body: `<ul>
          ${oldFileSummaryLine(`Notes → ${c.links.notes}`, results.notes)}
          ${oldFileSummaryLine(`Bookmarks → ${c.links.bookmarks}`, results.bookmarks)}
          ${oldFileSummaryLine(`References → ${c.links.library}`, results.library)}
          ${oldFileSummaryLine(`Callout styles → ${c.links.customization}`, results.customization)}
        </ul>
        <p class="tx-note">Notes and bookmarks are written when you click Save. References and styles are already in their files. The old file was not changed.</p>
        ${unused}`,
    });
  } catch (e) {
    console.error(e);
    showToast(`Could not read the old file: ${e.message || e}`, 'error', 5000);
  }
}
