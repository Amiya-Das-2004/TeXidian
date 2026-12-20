// search_bar.js — the search box ("Search notes by name or content…").
// Typing waits a moment (180 ms) before searching; Esc or the × clears it.
// The note cards (built later) listen with onSearchChange(fn).

import { icon } from '../Common/icons.js';

const searchListeners = new Set();
let searchQuery = '';
let searchTimer = null;

export function getSearchQuery() {
  return searchQuery;
}

export function onSearchChange(fn) {
  searchListeners.add(fn);
  return () => searchListeners.delete(fn);
}

const SEARCH_CSS = `
  .search-wrap { position: relative; flex: 1; min-width: 80px; }
  .search-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); width: 15px; height: 15px; color: #00ff87; pointer-events: none; }
  .search-input {
    width: 100%; height: 36px; padding: 0 32px 0 36px;
    border-radius: 9px; border: 1px solid rgba(0, 0, 0, 0.3);
    background: rgba(14, 18, 27, 0.88); color: #ffffff;
    font: inherit; font-size: 13px; font-weight: 500;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.1);
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  }
  .search-input::placeholder { color: rgba(255, 255, 255, 0.65); font-weight: 400; }
  .search-input:hover { border-color: rgba(255, 255, 255, 0.25); background: rgba(14, 18, 27, 0.95); }
  .search-input:focus {
    outline: none; background: #080b12; border-color: #ffffff;
    box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.3), 0 6px 18px rgba(0, 0, 0, 0.45), 0 0 16px rgba(0, 255, 135, 0.45);
  }
  .search-clear {
    position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
    display: none; align-items: center; justify-content: center; width: 18px; height: 18px; padding: 0;
    border: none; background: none; color: rgba(255, 255, 255, 0.65); cursor: pointer;
    transition: color 0.15s, transform 0.15s;
  }
  .search-wrap.has-text .search-clear { display: flex; }
  .search-clear:hover { color: #ff5252; transform: translateY(-50%) scale(1.18); }

  [data-theme="light"] .search-icon { color: #059669; }
  [data-theme="light"] .search-input { background: rgba(255, 255, 255, 0.95); border: 1px solid rgba(16, 185, 129, 0.28); color: #0f172a;
    box-shadow: 0 2px 6px rgba(5, 150, 105, 0.08), inset 0 1px 0 rgba(255, 255, 255, 1); }
  [data-theme="light"] .search-input::placeholder { color: #64748b; }
  [data-theme="light"] .search-input:hover { border-color: #10b981; background: #ffffff; }
  [data-theme="light"] .search-input:focus { background: #ffffff; border-color: #10b981; color: #0f172a;
    box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.25), 0 6px 18px rgba(16, 185, 129, 0.18); }
  [data-theme="light"] .search-clear { color: #64748b; }
  [data-theme="light"] .search-clear:hover { color: #ef4444; }

  @media (max-width: 600px) {
    .search-input { height: 32px; font-size: 11.5px; padding: 0 28px 0 30px; }
    .search-icon { left: 10px; width: 13px; height: 13px; }
  }
  @media (max-width: 340px) { .search-input { height: 28px; font-size: 10.5px; } }
`;

function searchSet(value, wrap) {
  wrap.classList.toggle('has-text', value.length > 0);
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    searchQuery = value.trim();
    searchListeners.forEach((fn) => { try { fn(searchQuery); } catch (e) { console.error(e); } });
  }, 180);
}

export function createSearchBar() {
  if (!document.getElementById('search-style')) {
    const style = document.createElement('style');
    style.id = 'search-style';
    style.textContent = SEARCH_CSS;
    document.head.appendChild(style);
  }
  const wrap = document.createElement('div');
  wrap.className = 'search-wrap';
  wrap.innerHTML = `
    ${icon('search', 15).replace('<svg ', '<svg class="search-icon" ')}
    <input type="text" class="search-input" placeholder="Search notes by name or content…" autocomplete="off" aria-label="Search notes">
    <button type="button" class="search-clear" title="Clear" aria-label="Clear search">${icon('close', 14)}</button>`;
  const input = wrap.querySelector('.search-input');
  input.addEventListener('input', () => searchSet(input.value, wrap));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { input.value = ''; searchSet('', wrap); input.blur(); }
  });
  wrap.querySelector('.search-clear').addEventListener('click', () => {
    input.value = ''; searchSet('', wrap); input.focus();
  });
  return wrap;
}
