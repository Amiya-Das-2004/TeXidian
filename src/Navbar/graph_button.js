// graph_button.js — switches the page between the note cards and the knowledge graph
// (old graph code in /Graph_View/). Looks pressed while the graph is shown.

import { createNavButton } from './nav_button.js';
import { isGraphMode, setGraphMode, onGraphModeChange } from '../Notes_Card/notes_cards.js';

export function createGraphButton() {
  const btn = createNavButton({ iconName: 'graph', title: 'Knowledge graph', onClick: () => setGraphMode(!isGraphMode()) });
  onGraphModeChange((on) => btn.classList.toggle('is-active', on));
  return btn;
}
