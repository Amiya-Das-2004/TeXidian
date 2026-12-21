// note_history.js — undo / redo for one open note (Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z).
// It keeps copies of the note's blocks: one step per burst of typing (a pause of 0.8 s, or moving
// to another block, ends a burst) and one per block change (new, move, duplicate, delete, split, join).
// Each copy also remembers where the cursor was, so undo puts it back there.
// block_editor.js decides when to record; this file only keeps the lists.

const HISTORY_MAX = 200; // steps kept (the oldest go first)

export function createNoteHistory() {
  const undoList = [];
  const redoList = [];
  return {
    // A state to go back to (call BEFORE changing the note)
    record(state) {
      undoList.push(state);
      if (undoList.length > HISTORY_MAX) undoList.shift();
      redoList.length = 0;
    },
    // Go back: give the current state, get the one to show (or null)
    undo(current) {
      if (!undoList.length) return null;
      redoList.push(current);
      return undoList.pop();
    },
    // Go forward again
    redo(current) {
      if (!redoList.length) return null;
      undoList.push(current);
      return redoList.pop();
    },
    clear() { undoList.length = 0; redoList.length = 0; },
  };
}
