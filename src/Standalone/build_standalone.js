// build_standalone.js — makes the one-file TeXidian.html (app + data in one file).
// Based on the old app's Tab_Save_Handler.js, with one change: there is NO hand-kept
// list of files. Starting from src/main.js, it follows each file's imports, so every
// file the app uses is included automatically, each one after the files it needs.
//
// How the app code is made into one script:
//   - each file is fetched, its import lines removed and "export" words dropped,
//   - all files are joined into one <script type="module"> (one shared scope),
//   - so every top-level name (function, const, …) must be unique across all files.
//     The build checks this and stops with a clear message if two files clash.
// Inside a saved TeXidian.html there are no separate files to fetch, so the page
// reuses its own app script instead.

import { EMBEDDED_IDS, jsonForScript } from './embedded_data.js';

const BUILD_ENTRY = 'src/main.js';

// Is this page a saved TeXidian.html (not the source site)?
export function isStandalonePage() {
  return Boolean(window.__TEXIDIAN_STANDALONE__);
}

// ---------- reading the source files ----------

// The relative paths a file imports, e.g. ['./Theme/theme.js', '../Common/icons.js']
function buildImports(code) {
  const found = [];
  const re = /^\s*(?:import\s+(?:[\s\S]*?\s+from\s+)?|export\s*(?:\*|\{[^{}]*\})\s*from\s*)['"]([^'"]+)['"]\s*;?/gm; // imports and re-exports
  let m;
  while ((m = re.exec(code))) {
    if (m[1].startsWith('.')) found.push(m[1]);
  }
  return found;
}

// Remove import lines and the "export" word, so the code works in one shared scope
function buildStrip(code) {
  return code
    .replace(/^\s*import\s+(?:[\s\S]*?\s+from\s+)?['"][^'"]+['"]\s*;?[^\n]*$/gm, '')
    .replace(/^\s*export\s*(?:\*|\{[^{}]*\})\s*from\s*['"][^'"]+['"]\s*;?[^\n]*$/gm, '') // export { a } from './x.js' (fix: it swallowed the next function)
    .replace(/^\s*export\s*\{[^{}]*\}\s*;?\s*$/gm, '')
    .replace(/^export\s+default\s+/gm, '')
    .replace(/^export\s+(?=(async\s+)?(function|const|let|var|class)\b)/gm, '');
}

// Top-level names a file declares (lines that start with no indent)
function buildTopNames(code) {
  const names = [];
  const re = /^(?:export\s+)?(?:async\s+)?(?:function\s*\*?\s*|(?:const|let|var|class)\s+)([A-Za-z_$][\w$]*)/gm; // with or without "export"
  let m;
  while ((m = re.exec(code))) names.push(m[1]);
  return names;
}

// Fetch every file the app uses, dependencies first. Returns [{ path, code }].
async function buildCollect() {
  const base = new URL('./', document.baseURI);
  const done = new Map(); // url -> { path, code } in finished order
  const visiting = new Set();

  async function visit(url) {
    if (done.has(url) || visiting.has(url)) return;
    visiting.add(url);
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Could not read ${url} (${res.status})`);
    const code = await res.text();
    for (const spec of buildImports(code)) await visit(new URL(spec, url).href);
    visiting.delete(url);
    done.set(url, { path: url.slice(base.href.length), code });
  }

  await visit(new URL(BUILD_ENTRY, base).href);
  return [...done.values()];
}

// The whole app as one script's text
async function buildAppCode() {
  if (isStandalonePage()) {
    const own = document.getElementById('texidian-app');
    if (!own) throw new Error('This page has lost its own app code.');
    return own.textContent;
  }

  const files = await buildCollect();

  // every top-level name must be unique across all files
  const owner = new Map();
  const clashes = [];
  files.forEach(({ path, code }) => {
    buildTopNames(code).forEach((name) => {
      if (owner.has(name) && owner.get(name) !== path) clashes.push(`"${name}" in ${owner.get(name)} and ${path}`);
      else owner.set(name, path);
    });
  });
  if (clashes.length) throw new Error(`Two files use the same name: ${clashes.join('; ')}`);
  // "import { a as b }" can't work in one shared scope (the import lines are removed): refuse it
  const renamed = files.filter(({ code }) => /^\s*import\s*\{[^}]*\bas\b[^}]*\}/m.test(code)).map(f => f.path);
  if (renamed.length) throw new Error(`Renamed imports ("import { a as b }") don't work in the one-file build: ${renamed.join(', ')}`);

  return files.map(({ path, code }) => `// ===== ${path} =====\n${buildStrip(code)}`).join('\n');
}

// Make the code safe inside <script>…</script>
function buildSafeScript(code) {
  return code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
}

// ---------- the file ----------

// data: { notes, library, bookmarks, customization } — each an object, or null to leave empty.
// Returns the text of a complete TeXidian.html.
export async function buildStandaloneHtml(data) {
  const code = await buildAppCode();
  const iconEl = document.querySelector('link[rel="icon"]');
  const sections = Object.entries(EMBEDDED_IDS).map(([kind, id]) =>
    `  <script type="application/json" id="${id}">${data[kind] ? jsonForScript(data[kind]) : ''}</script>`).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TeXidian</title>
  ${iconEl ? iconEl.outerHTML : ''}
  <script>window.__TEXIDIAN_STANDALONE__ = true;</script>
  <!-- Your data: notes, library, bookmarks, customization -->
${sections}
</head>
<body>
  <div id="root">TeXidian is loading…</div>
  <script type="module" id="texidian-app">
${buildSafeScript(code)}
  </script>
</body>
</html>
`;
}
