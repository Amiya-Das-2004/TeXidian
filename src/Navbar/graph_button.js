// graph_button.js — opens the knowledge graph (notes as dots, links as lines).
// Dimmed until the graph is built.

import { createNavButton } from './nav_button.js';

export function createGraphButton() {
  return createNavButton({ iconName: 'graph', title: 'Knowledge graph', soon: true });
}
