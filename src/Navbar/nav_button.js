// nav_button.js — makes one navbar button (the look is in navbar.js).
// Buttons for parts that are not built yet are "soon": dimmed, and a click
// only says that the part is coming in a later step.

import { icon } from '../Common/icons.js';
import { showToast } from '../Common/toast.js';

// options: { iconName, title, soon, primary, onClick }
export function createNavButton({ iconName, title, soon = false, primary = false, onClick = null }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'nav-btn' + (primary ? ' is-primary' : '') + (soon ? ' is-soon' : '');
  btn.innerHTML = icon(iconName, 16);
  btn.title = soon ? `${title} — coming soon` : title;
  btn.setAttribute('aria-label', title);
  btn.addEventListener('click', () => {
    if (soon) { showToast(`${title}: coming in a later step`); return; }
    if (typeof onClick === 'function') onClick(btn);
  });
  return btn;
}
