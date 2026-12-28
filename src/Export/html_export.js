// html_export.js — "Export as HTML" (owner, 2026-12-24; the old app's F_Share/01 + 03): one note (its card's ⋯ menu)
// or a whole group (the ⤓ beside the group's name) becomes ONE html file that anyone can open in a browser:
// read-only (read_only.js), with the note cards, the notes, the side panel outline, [[links]] between them, the
// knowledge graph of these notes, citations and their references.
// What goes in: only these notes, the pictures they use, the notes file's macros, the library papers they cite
// (without their PDF places), the customization (code colours, callout styles …). [[links]] to notes that are not
// in it become plain text. Your own files are not touched.
// exportNotesAsHtml(notes, title)

import { desmosStripKey } from '../../Desmos/desmos_key.js';
import { embedMediaInCopies, notesHaveAccessMedia } from '../../Notes/Blocks/Media/media_files.js';
import { NotesState } from '../Notes_Data/notes_state.js';
import { buildStandaloneHtml } from '../Standalone/build_standalone.js';
import { imagesForSave } from '../../Notes/Image_Store/image_store.js';
import { splitWikiInner } from '../../Interconnected_Notes/link_parser.js';
import { citeKeysIn } from '../../Library/cite_render.js';
import { getLibraryEntries } from '../../Library/library_store.js';
import { getCustomizationData } from '../Customization/customization_store.js';
import { showToast } from '../Common/toast.js';

const EXPORT_TEXT_FIELDS = ['content', 'title', 'caption', 'tex', 'table'];

// [[Note]] / [[Note|shown]] / [[Note^block]] to a note that is not exported → its shown words
function exportLinks(text, keep) {
  return String(text).replace(/\[\[([^\]\n]+)\]\]/g, (m, inner) => {
    const { title, alias } = splitWikiInner(inner);
    if (keep.has(String(title || '').trim().toLowerCase())) return m;
    return alias || title || inner;
  });
}

function exportFileName(title) {
  return `${String(title || 'TeXidian notes').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'TeXidian notes'}.html`;
}

export async function exportNotesAsHtml(notes, title) {
  const list = (notes || []).filter(Boolean);
  if (!list.length) { showToast('Nothing to export', 'error'); return; }
  showToast('Making the HTML file…', 'ok', 2500);
  try {
    const keep = new Set(list.map(n => String(n.title || '').trim().toLowerCase()));
    let source = list;
    if (notesHaveAccessMedia(list)) { // videos kept in the access folder go INSIDE the HTML (owner, 2026-12-28)
      const done = await embedMediaInCopies(list);
      source = done.notes;
      if (done.missing.length) showToast(`Not put in the HTML (could not be read from your access folder): ${done.missing.join(', ')}`, 'error', 6000);
    }
    const copies = JSON.parse(JSON.stringify(source)).map((n) => {
      (n.blocks || []).forEach((b) => {
        if (!b || ['code', 'tikz', 'three', 'svg', 'mermaid'].includes(b.type)) return;
        EXPORT_TEXT_FIELDS.forEach((f) => { if (typeof b[f] === 'string') b[f] = exportLinks(b[f], keep); });
      });
      return n;
    });
    const cited = new Set();
    copies.forEach(n => (n.blocks || []).forEach(b => EXPORT_TEXT_FIELDS.forEach((f) => { if (typeof b[f] === 'string') citeKeysIn(b[f]).forEach(k => cited.add(k.toLowerCase())); })));
    const papers = getLibraryEntries().filter(e => cited.has(String(e.key || '').toLowerCase())).map(({ pdf, ...e }) => e);
    const folders = [...new Set(copies.map(n => n.folder).filter(Boolean))];
    const notesFile = {
      formatVersion: NotesState.formatVersion,
      vaultMeta: { title: title || 'TeXidian notes', version: '1.0.0', lastSaved: Date.now(), shared: { readOnly: true, title: title || '', exportedAt: Date.now() } },
      globalMacros: NotesState.globalMacros || {},
      folders,
      tags: [...new Set(copies.flatMap(n => n.tags || []))],
      notes: copies,
      assets: imagesForSave({ notes: copies }),
    };
    const custom = desmosStripKey(getCustomizationData()); // (your Desmos key stays out of shared files)
    Object.keys(custom).forEach((k) => { if (/Templates$|Folders$/.test(k)) delete custom[k]; }); // (not needed to read)
    const html = await buildStandaloneHtml({ notes: notesFile, library: { bibliography: papers }, bookmarks: null, customization: custom });
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName(title);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    showToast(`${a.download} — ${list.length} note${list.length === 1 ? '' : 's'}, read-only`, 'ok', 4000);
  } catch (e) {
    showToast(`The HTML could not be made: ${String((e && e.message) || e)}`, 'error', 5000);
  }
}
