// merge_rules.js — how items from an old file join the current ones (owner's rules).
// For each old item (a note, a bookmark, a reference…):
//   - an exact copy of one already there → skipped
//   - same name and same group as one already there, but different → added as "name-v2"
//     (then "name-v3", …), so nothing is lost
//   - otherwise → added as it is
// Ids that are already taken get new ones (fixId), so two items never share an id.

// "Alpha-v2" → "Alpha": a kept "-v2" copy still counts as the same item when imported again
export function mergeBaseName(name) {
  return String(name == null ? '' : name).replace(/-v\d+$/, '');
}

function mergeLower(v) {
  return String(v == null ? '' : v).trim().toLowerCase();
}

// current: the items already there. incoming: the old items.
// rules: { fingerprint(item) → string (use mergeBaseName on the name, so "x-v2" matches "x"), nameOf(item), groupOf(item), rename(item, newName), idOf(item), fixId(item) }
// Returns { add: [...items to add], skipped, renamed }
export function mergeOldItems(current, incoming, rules) {
  const seen = new Set(current.map(rules.fingerprint));
  const names = new Set(current.map(it => mergeLower(rules.groupOf(it)) + '\u0000' + mergeLower(rules.nameOf(it))));
  const ids = new Set(current.map(rules.idOf).filter(Boolean));
  const add = [];
  let skipped = 0;
  let renamed = 0;

  (incoming || []).forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const fp = rules.fingerprint(item);
    if (seen.has(fp)) { skipped++; return; }
    seen.add(fp);

    const group = mergeLower(rules.groupOf(item));
    const name = String(rules.nameOf(item) == null ? '' : rules.nameOf(item));
    if (names.has(group + '\u0000' + mergeLower(name))) {
      let n = 2;
      while (names.has(group + '\u0000' + mergeLower(`${name}-v${n}`))) n++;
      rules.rename(item, `${name}-v${n}`);
      renamed++;
    }
    names.add(group + '\u0000' + mergeLower(rules.nameOf(item)));

    // new ids also when something inside it already uses an id (e.g. a note's block ids: owner, 2026-12-30)
    if (!rules.idOf(item) || ids.has(rules.idOf(item)) || (rules.clashes && rules.clashes(item))) rules.fixId(item);
    ids.add(rules.idOf(item));
    if (rules.onAdd) rules.onAdd(item);
    add.push(item);
  });
  return { add, skipped, renamed };
}
