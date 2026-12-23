// notes_bridge.js — connects the old note-card code (pasted from the Notes branch) to
// TeXidian's own parts, so the old files need only their import lines changed.
// - GetCurrentView / GetActiveGroup / GetSearchQuery: read our navbar (src/Navbar/).
// - FilterNotesByQuery: the old search filter (from the old 03_Search_Bar.js), unchanged.
// - OpenNoteActionsMenu: the card's "⋯" menu, now in note_card_menu.js (passed on from here).
// - formatRichTextWithMath: descriptions and properties on the cards drawn like text in a note —
//   $maths$, **bold** … (Notes/Writing_Engine/inline_format.js; window.formatRichTextWithMath too).
// - Opening a note (card click, graph click → #Notes?id=…) is handled by
//   /Notes/Note_Page/note_route.js.

import { getCardView } from '../Navbar/view_toggle.js';
import { getActiveGroup } from '../Navbar/group_filter.js';
import { getSearchQuery } from '../Navbar/search_bar.js';
export { OpenNoteActionsMenu } from './note_card_menu.js';
import { formatInline } from '../../Notes/Writing_Engine/inline_format.js';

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

// Stand-in for the old formatter: plain, safe text (math rendering comes in the math step)
export function formatRichTextWithMath(text) {
  // the note's own formatter: $maths$, **bold**, *italic*, `code` … — like a text block (owner, 2026-12-24)
  return String(text == null ? '' : text).split('\n').map(line => formatInline(line, 0)).join('<br>');
}
if (typeof window.formatRichTextWithMath !== 'function') window.formatRichTextWithMath = formatRichTextWithMath;
