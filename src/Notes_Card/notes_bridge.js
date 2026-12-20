// notes_bridge.js — connects the old note-card code (pasted from the Notes branch) to
// TeXidian's own parts, so the old files need only their import lines changed.
// - GetCurrentView / GetActiveGroup / GetSearchQuery: read our navbar (src/Navbar/).
// - FilterNotesByQuery: the old search filter (from the old 03_Search_Bar.js), unchanged.
// - OpenNoteActionsMenu: the old "⋯" menu needed many old parts; for now it says "coming soon"
//   (planned: a right-click / press-and-hold menu like the bookmarks).
// - formatRichTextWithMath: the old math/markdown formatter (old Writing_Engine) isn't built
//   yet; this stand-in shows the text safely as plain text (window.formatRichTextWithMath too).
// - Opening a note (card click, graph click → #Notes?id=…): the editor isn't built yet, so a
//   message says so and the address goes back.

import { getCardView } from '../Navbar/view_toggle.js';
import { getActiveGroup } from '../Navbar/group_filter.js';
import { getSearchQuery } from '../Navbar/search_bar.js';
import { showToast } from '../Common/toast.js';

// old names: 'Grid_Card_View' | 'List_Card_View'
export function GetCurrentView() {
  return getCardView() === 'list' ? 'List_Card_View' : 'Grid_Card_View';
}

export function GetActiveGroup() {
  return getActiveGroup();
}

export function GetSearchQuery() {
  return getSearchQuery();
}

// Filters notes array matching query against title, folder, tags, description, and block contents
export function FilterNotesByQuery(notes = [], query = null) {
  const q = (query !== null ? query : getSearchQuery() || '').toLowerCase().trim();
  if (!q) return Array.isArray(notes) ? notes : [];

  return (notes || []).filter(n => {
    if (!n) return false;
    const titleMatch = (n.title || '').toLowerCase().includes(q);
    const folderMatch = (n.folder || '').toLowerCase().includes(q);
    const tagsMatch = (n.tags || []).some(t => (t || '').toLowerCase().includes(q));
    const descMatch = (n.description || '').toLowerCase().includes(q);
    const flashcardMatch = n.flashcard && (
      (n.flashcard.front || '').toLowerCase().includes(q) ||
      (n.flashcard.back || '').toLowerCase().includes(q)
    );
    const contentMatch = (n.blocks || []).some(b =>
      (b.content || '').toLowerCase().includes(q) ||
      (b.title || '').toLowerCase().includes(q) ||
      (b.tex || '').toLowerCase().includes(q)
    );
    return titleMatch || folderMatch || tagsMatch || descMatch || flashcardMatch || contentMatch;
  });
}

export function OpenNoteActionsMenu() {
  showToast('More note actions: coming in a later step');
}

// The old code opens a note by setting the address to #Notes?id=…
window.addEventListener('hashchange', () => {
  if (location.hash.startsWith('#Notes?id=')) {
    showToast('The note editor is coming in a later step');
    history.replaceState(null, '', location.pathname + location.search);
  }
});

// Stand-in for the old formatter: plain, safe text (math rendering comes in the math step)
export function formatRichTextWithMath(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
if (typeof window.formatRichTextWithMath !== 'function') window.formatRichTextWithMath = formatRichTextWithMath;
