// edit_focus.js — the block you are editing (owner's design, 2026-12-22). Replaces pinned_editor.js:
// blocks are no longer pinned under the header; every block (text, heading, equation, picture …) is
// edited in its own place in the note, and:
//   - its tool strip (block_bar.js) floats just ABOVE it, one line, as wide as the block. Nothing moves
//     down for it (it floats over the gap and the end of the block above). It moves with the block
//     while you scroll; when the block's top goes under the top of the screen, the strip stays at the
//     top of the screen, still above the visible part of the block.
//   - while you edit, the note can't be scrolled so far that the block leaves the screen (at least a
//     strip of it stays visible).
// The edited block's .blk-item gets the class "is-active" (the strip shows only there).
// The block counts as edited while the cursor is in it, or while an equation is open for editing
// (also when its TeX is in the docked pop-out panel).

const FOCUS_KEEP = 56;  // px of the block that always stay on screen while editing
const FOCUS_GAP = 4;    // px between the strip and the block

let focusItem = null;
let focusQueued = false;

// The visible part of the note: under the header, above the bottom toolbar and a phone keyboard
function focusVisibleArea() {
  const page = document.querySelector('.note-page');
  const pageBox = page ? page.getBoundingClientRect() : null;
  const top = pageBox ? Math.max(0, pageBox.top) : 0;
  const vv = window.visualViewport;
  let bottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
  const dock = document.querySelector('.note-dock');
  const box = dock ? dock.getBoundingClientRect() : null;
  if (box && box.height > 0) bottom = Math.min(bottom, box.top - 6);
  if (pageBox && pageBox.height > 0) bottom = Math.min(bottom, pageBox.bottom); // a panel attached at the bottom
  return { page, top, bottom };
}

// Which block is being edited now (or null)
function focusFindItem() {
  const active = document.activeElement;
  const inList = active && active.closest && active.closest('.blk-list.is-editing .blk-item');
  if (inList) return inList;
  const open = document.querySelector('.blk-list.is-editing .blk-eq.is-editing, .blk-list.is-editing .blk-code.is-editing, .blk-list.is-editing .blk-table.is-editing, .blk-list.is-editing .blk-callout.is-editing, .blk-list.is-editing .blk-dsm.is-editing, .blk-list.is-editing .blk-media.is-editing');
  return open ? open.closest('.blk-item') : null;
}

// Put the strip above the block (or at the top of the screen when the block's top is above it)
function focusPlaceBar(item, area) {
  const bar = item.querySelector(':scope > .blk-actions');
  if (!bar || bar.classList.contains('is-inside')) return; // a row inside the block: nothing to place
  const box = item.getBoundingClientRect();
  const h = bar.offsetHeight || 30;
  let top = box.top - h - FOCUS_GAP;
  if (top < area.top + FOCUS_GAP) top = area.top + FOCUS_GAP;        // stick to the top of the screen
  if (top > box.bottom - h) top = Math.max(area.top + FOCUS_GAP, box.bottom - h); // never below the block
  bar.style.top = `${Math.round(top)}px`;
  bar.style.left = `${Math.round(box.left)}px`;
  bar.style.width = `${Math.round(box.width)}px`;
}

// Scrolled too far? Scroll back so the block stays (partly) on screen
function focusKeepOnScreen(item, area) {
  if (!area.page) return;
  const box = item.getBoundingClientRect();
  const keep = Math.min(FOCUS_KEEP, box.height);
  if (box.bottom < area.top + keep) area.page.scrollTop -= (area.top + keep - box.bottom);
  else if (box.top > area.bottom - keep) area.page.scrollTop += (box.top - (area.bottom - keep));
}

function focusUpdate() {
  focusQueued = false;
  const item = focusFindItem();
  if (item !== focusItem) {
    if (focusItem) focusItem.classList.remove('is-active');
    focusItem = item;
    if (item) {
      item.classList.add('is-active');
      const bar = item.querySelector(':scope > .blk-actions');
      if (bar && typeof bar._onActivate === 'function') bar._onActivate(); // e.g. a new random text colour
    }
  }
  if (!focusItem || !focusItem.isConnected) return;
  const area = focusVisibleArea();
  focusKeepOnScreen(focusItem, area);
  focusPlaceBar(focusItem, area);
  focusFollow();
}

// While a block is edited, place the strip again every frame (the header slides, the block grows,
// the keyboard opens …) — cheap: two measurements per frame, and it stops when editing stops
let focusLoop = 0;
function focusFollow() {
  if (focusLoop) return;
  const tick = () => {
    focusLoop = 0;
    if (!focusItem || !focusItem.isConnected || focusFindItem() !== focusItem) { refreshEditFocus(); return; }
    const area = focusVisibleArea();
    focusKeepOnScreen(focusItem, area);
    focusPlaceBar(focusItem, area);
    focusLoop = requestAnimationFrame(tick);
  };
  focusLoop = requestAnimationFrame(tick);
}

// Run after the current event (focus moves, redraws …); also callable by blocks that change size
export function refreshEditFocus() {
  if (focusQueued) return;
  focusQueued = true;
  requestAnimationFrame(focusUpdate);
}

let focusStarted = false;
export function startEditFocus() {
  if (focusStarted) return;
  focusStarted = true;
  document.addEventListener('focusin', refreshEditFocus);
  document.addEventListener('focusout', refreshEditFocus);
  document.addEventListener('input', refreshEditFocus, true);
  document.addEventListener('scroll', (e) => {
    if (!focusItem || !(e.target instanceof Element) || !e.target.classList.contains('note-page')) return;
    focusUpdate(); // at once while scrolling, so the strip and the stop don't lag behind
  }, true);
  window.addEventListener('resize', refreshEditFocus);
  window.addEventListener('texidian-dock-panel', refreshEditFocus);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', refreshEditFocus);
    window.visualViewport.addEventListener('scroll', refreshEditFocus);
  }
}
