// slide_code.js — the TeXidian slide language (owner, 2027-01-01): looks like Beamer, makes TeXidian blocks.
// Each slide has ITS OWN code (slide.code). Title page:
//   \title{…}  \subtitle{…}  \author{…}  \institute{…}  \date{\today}
// A normal slide:
//   \title{Slide title}            \section{Results}   (optional: the section it starts)
//   Text as in notes: $maths$, **bold**, *italic*, <u>u</u>, - lists, [[links]], \cite{key}; sizes {\Large …} / \Large{…}
//   A blank line starts a new paragraph (a new text block).
//   $$ … $$  or  \[ … \]                        an equation (several lines allowed)
//   \pause                                        what follows appears on the next click (Present)
//   \image[width=60%, caption={…}]{name}         a picture   (name: a file added with + File / dropped on the code,
//   \video[width=80%, loop, muted, caption={…}]{name}         or a web address)
//   \desmos[height=400, tool=3d]{y=x^2; y=2x}    a Desmos graph (your own key)
//   \begin{columns} \column{0.5} … \column{0.5} … \end{columns}          side by side
//   \begin{theorem}{Title} … \end{theorem}       a callout (theorem, lemma, definition, note, example, proof, …)
//   \begin{code}[python] … \end{code} · \begin{table} … \end{table} (Markdown or tabular) · \begin{tikzpicture} …
//   \end{tikzpicture} · \begin{mermaid} … · \begin{svg} … · \begin{three}[height=400] …
//   % a comment line
// The look of every slide (owner, 2027-01-02) — written in the TITLE PAGE's code, used by all slides:
//   \header{left}{centre}{right}   the band at the top of every slide     \footer{left}{centre}{right}  the bottom
//     in them: \insertauthor \inserttitle \insertshorttitle \insertdate \insertinstitute \insertsection
//     \insertslidetitle \insertframenumber \inserttotalframenumber (and text, $maths$, sizes, \textbf …)
//   \titlestyle[align=left|center|right, bar=line|fill|none, color=#2f5aa8, size=\Large]   the slide titles
//   \shorttitle{…}   a shorter title for the header / footer
// Any slide: \plain (no header / footer) · \noframenumbering (not counted: the numbers skip it, the total leaves it out)
// Any slide: \centering (its content centred) · \begin{center} … \end{center} (also flushleft / flushright)
// More (owner, 2027-01-02, from an Overleaf deck): \tableofcontents (an outline of the sections) · in the title page:
//   \sectionpages  (a divider with the section name and a thin progress bar before every \section, when presenting)
//   \slidecolors[accent=#192d69, text=#000, background=#fff, bgtop=#fff, bgbottom=#e4e9f1]
//   \footerstyle[fill=#b9cae2, to=#dee6f1, color=#192d69, bold]   the footer as a coloured strip
//   \titlestyle[… from=#c8d3e4, to=#ecf0f6, textcolor=#000, logo=file, logoright=file]   a shaded title bar with logos
//   \titlegraphic[left|right, height=80]{file}   logos in the title page's top corners
// Beamer boxes: \begin{block}{Title} … \end{block} (blue) · alertblock (red) · exampleblock (green)
// Numbers (owner, 2027-01-02), counted over the whole deck: figures / tables with [label=name] (or [numbered]),
//   equations with \label{name} inside; $\fig{name}$ $\eq{name}$ $\table{name}$ in any text point to them.
// parseSlideCode(code, slideId, files, calloutNames) → { fields, items, errors: [{ line, msg }] }
//   items: { kind: 'block', block, step } | { kind: 'columns', cols: [{ w, items }], step } | { kind: 'callout', env, title, items, step }
// The blocks get ids made from the slide and their place (sb_<slide>_<path>), so a block keeps its saved extras
// (a Desmos graph's picture, a video's frame …) while its code stays the same.

const SC_RAW_ENVS = { code: 'code', table: 'table', tikzpicture: 'tikz', tikz: 'tikz', mermaid: 'mermaid', svg: 'svg', three: 'three' };
const SC_FIELDS = ['title', 'subtitle', 'author', 'institute', 'date', 'section', 'shorttitle'];

function scBrace(text, open) { // index of the } closing the { at `open`, or -1
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '\\') { i++; continue; }
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return i;
  }
  return -1;
}

// "[a=1, b={x, y}, flag]" → { a: '1', b: 'x, y', flag: true }
function scOptions(text) {
  const out = {};
  if (!text) return out;
  let depth = 0; let cur = '';
  const parts = [];
  for (const ch of text) {
    if (ch === '{') depth++;
    if (ch === '}') depth--;
    if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += ch;
  }
  parts.push(cur);
  parts.map(p => p.trim()).filter(Boolean).forEach((p) => {
    const eq = p.indexOf('=');
    if (eq < 0) { out[p] = true; return; }
    let v = p.slice(eq + 1).trim();
    if (v.startsWith('{') && v.endsWith('}')) v = v.slice(1, -1);
    out[p.slice(0, eq).trim()] = v;
  });
  return out;
}

// \cmd[opts]{arg} at the start of `line` → { opts, arg, rest } or null
function scCommand(line, name) {
  const m = new RegExp(`^\\\\${name}(?![A-Za-z])\\s*`).exec(line);
  if (!m) return null;
  let i = m[0].length;
  let opts = '';
  if (line[i] === '[') { const e = line.indexOf(']', i); if (e < 0) return null; opts = line.slice(i + 1, e); i = e + 1; }
  while (line[i] === ' ') i++;
  if (line[i] !== '{') return { opts: scOptions(opts), arg: null, rest: line.slice(i) };
  const close = scBrace(line, i);
  if (close < 0) return { opts: scOptions(opts), arg: null, rest: line.slice(i), open: true };
  return { opts: scOptions(opts), arg: line.slice(i + 1, close), rest: line.slice(close + 1) };
}

function scPercent(v, def) {
  const n = parseFloat(String(v == null ? '' : v));
  return Number.isFinite(n) ? Math.max(10, Math.min(100, n)) : def;
}

// numbered when [numbered] or [label=name] (the label is its tag: $\\fig{name}$ / $\\table{name}$ point to it)
function scNumbered(opts) {
  const tag = String(opts.label || opts.tag || '').replace(/\s+/g, '');
  return { allowNumbering: Boolean(opts.numbered || tag), ...(tag ? { tag } : {}) };
}

// "{a}{b}{c} rest" → ['a', 'b', 'c'] (the brace groups at the start)
function scArgs(text) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    while (text[i] === ' ') i++;
    if (text[i] !== '{') break;
    const close = scBrace(text, i);
    if (close < 0) break;
    out.push(text.slice(i + 1, close));
    i = close + 1;
  }
  return out;
}

// \cite{key} written as in Beamer (outside $…$) → $\cite{key}$, the form the notes' text draws
export function scCites(text) {
  const t = String(text == null ? '' : text);
  if (!t.includes('\\cite')) return t;
  let out = '';
  let inMath = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '\\' && t[i + 1] === '$') { out += '\\$'; i++; continue; }
    if (ch === '$') { inMath = !inMath; out += ch; continue; }
    if (!inMath && t.startsWith('\\cite', i) && /^\\cite[pt]?\*?\{/.test(t.slice(i))) {
      const open = t.indexOf('{', i);
      const close = scBrace(t, open);
      if (close > 0) { out += `$${t.slice(i, close + 1)}$`; i = close; continue; }
    }
    out += ch;
  }
  return out;
}

function scToday() {
  return new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

export function parseSlideCode(code, slideId, files = {}, calloutNames = []) {
  const lines = String(code || '').replace(/\r\n?/g, '\n').split('\n');
  const fields = {};
  const errors = [];
  const envNames = new Set(calloutNames.map(n => String(n).toLowerCase()));
  let step = 0;
  const err = (i, msg) => errors.push({ line: i + 1, msg });

  // parse lines[i…] until a line matching `end` (a RegExp) → { items, i (the end line, or lines.length) }
  const parseItems = (i, end, path) => {
    const items = [];
    let text = [];
    let textStart = i;
    const id = () => `sb_${slideId}_${path}${items.length}`;
    const flush = () => {
      while (text.length && !text[text.length - 1].trim()) text.pop();
      if (text.length) {
        const pad = Math.min(...text.filter(l => l.trim()).map(l => l.match(/^\s*/)[0].length));
        items.push({ kind: 'block', step, block: { id: id(), type: 'text', content: scCites(text.map(l => l.slice(pad)).join('\n')) }, line: textStart + 1 });
      }
      text = [];
    };
    const add = (block, at) => { // (captions and table code: bare \cite{} too)
      flush();
      const b = { id: id(), ...block };
      if (typeof b.caption === 'string') b.caption = scCites(b.caption);
      if (b.type === 'table' && typeof b.content === 'string') b.content = scCites(b.content);
      items.push({ kind: 'block', step, block: b, line: at + 1 });
    };
    const fileRef = (name, at) => {
      const n = String(name || '').trim();
      if (/^(https?:|data:|asset:)/.test(n)) return { url: n };
      if (files[n]) return files[n];
      err(at, `No file “${n}” in this deck: drop it onto the code, or add it with + File.`);
      return null;
    };
    while (i < lines.length) {
      const raw = lines[i];
      const line = raw.trim();
      if (end && end.test(line)) { flush(); return { items, i }; }
      if (!line) { flush(); i++; textStart = i; continue; }
      if (line.startsWith('%')) { i++; continue; }
      // the slide's own details (only at the top level)
      let c;
      let isField = false;
      if (!end) {
        for (const f of SC_FIELDS.concat(['frametitle'])) {
          const cc = scCommand(line, f);
          if (cc && cc.arg != null && !cc.rest.trim()) { fields[f === 'frametitle' ? 'title' : f] = cc.arg.trim() === '\\today' ? scToday() : cc.arg; isField = true; break; }
        }
      }
      if (isField) { i++; continue; }
      if (!end) { // the look of every slide (title page) / this slide's alignment
        const hf = /^\\(header|footer)(?![A-Za-z])/.exec(line);
        if (hf) {
          const args = scArgs(line.slice(hf[0].length));
          fields[hf[1]] = args.length === 1 ? ['', args[0], ''] : [args[0] || '', args[1] || '', args[2] || ''];
          i++; continue;
        }
        const ts = scCommand(line, 'titlestyle');
        if (ts) { fields.titlestyle = ts.opts; i++; continue; }
        const sc = scCommand(line, 'slidecolors') || scCommand(line, 'slidecolours');
        if (sc) { fields.colors = sc.opts; i++; continue; }
        const fs = scCommand(line, 'footerstyle');
        if (fs) { fields.footerstyle = fs.opts; i++; continue; }
        const tg = scCommand(line, 'titlegraphic');
        if (tg && tg.arg != null) {
          const f = files[tg.arg.trim()];
          if (!f && !/^(https?:|data:|asset:)/.test(tg.arg.trim())) err(i, `No file “${tg.arg.trim()}” in this deck: add it with + File.`);
          (fields.titlegraphics = fields.titlegraphics || []).push({ side: tg.opts.right ? 'right' : 'left', height: parseFloat(tg.opts.height) || 90, url: f ? (f.url || f.src || '') : tg.arg.trim() });
          i++; continue;
        }
        if (/^\\sectionpages\b/.test(line)) { fields.sectionpages = !/\{\s*off\s*\}/.test(line); i++; continue; }
        if (/^\\centering\b/.test(line)) { fields.centering = true; i++; continue; }
        // Beamer's [plain] and [noframenumbering] (owner, 2027-01-02): no header / footer · not counted in the numbers
        if (/^\\plain\b/.test(line)) { fields.plain = true; i++; continue; }
        if (/^\\noframenumbering\b/.test(line)) { fields.noframenumbering = true; i++; continue; }
      }
      if (/^\\(titlepage|maketitle)\b/.test(line)) { i++; continue; }
      if (/^\\pause\b/.test(line)) { flush(); step++; i++; continue; }
      if (/^\\(tableofcontents|outline)\b/.test(line)) { flush(); items.push({ kind: 'toc', step, line: i + 1 }); i++; continue; }
      // equations
      if (line.startsWith('$$') || line.startsWith('\\[')) {
        const close = line.startsWith('$$') ? '$$' : '\\]';
        const body = line.slice(2);
        const endAt = body.indexOf(close);
        if (endAt >= 0) { add({ type: 'equation', tex: body.slice(0, endAt).trim() }, i); i++; continue; }
        const got = [body];
        let j = i + 1;
        while (j < lines.length && lines[j].indexOf(close) < 0) { got.push(lines[j]); j++; }
        if (j >= lines.length) { err(i, `An equation started here has no closing ${close}.`); add({ type: 'equation', tex: got.join('\n').trim() }, i); i = j; continue; }
        got.push(lines[j].slice(0, lines[j].indexOf(close)));
        add({ type: 'equation', tex: got.join('\n').trim() }, i);
        i = j + 1; continue;
      }
      // pictures, videos, Desmos
      if ((c = scCommand(line, 'image')) || (c = scCommand(line, 'includegraphics'))) {
        const f = c.arg != null ? fileRef(c.arg, i) : null;
        if (c.arg == null) err(i, '\\image needs a name in { }.');
        if (f) add({ type: 'image', url: f.url || f.src || '', caption: c.opts.caption || '', width: scPercent(c.opts.width, 70), ...scNumbered(c.opts) }, i);
        i++; continue;
      }
      if ((c = scCommand(line, 'video')) || (c = scCommand(line, 'gif'))) {
        const f = c.arg != null ? fileRef(c.arg, i) : null;
        if (c.arg == null) err(i, '\\video needs a name in { }.');
        if (f) add({ type: 'media', ...(f.src || f.url ? { src: f.src || f.url } : {}), ...(f.file ? { file: f.file } : {}), name: f.name || c.arg, mime: f.mime || '', caption: c.opts.caption || '',
          width: scPercent(c.opts.width, 80), ...scNumbered(c.opts), ...(c.opts.loop ? { loop: true } : {}), ...(c.opts.muted ? { muted: true } : {}), ...(f.poster ? { poster: f.poster } : {}) }, i);
        i++; continue;
      }
      if ((c = scCommand(line, 'desmos'))) {
        const exprs = String(c.arg || '').split(';').map(x => x.trim()).filter(Boolean);
        add({ type: 'desmos', state: null, expressions: exprs, height: Math.max(150, Math.min(700, parseFloat(c.opts.height) || 380)), width: 100, caption: c.opts.caption || '',
          ...scNumbered(c.opts), ...(c.opts.tool ? { tool: String(c.opts.tool) } : {}), ...(c.opts.link ? { link: String(c.opts.link) } : {}) }, i);
        i++; continue;
      }
      // environments
      const env = /^\\begin\{([A-Za-z*]+)\}/.exec(line);
      if (env) {
        const name = env[1];
        const after = line.slice(env[0].length);
        const endRe = new RegExp(`^\\\\end\\{${name.replace('*', '\\*')}\\}`);
        if (name === 'columns') {
          flush();
          const cols = [];
          let j = i + 1;
          let cur = null;
          const colLines = [];
          while (j < lines.length && !/^\\end\{columns\}/.test(lines[j].trim())) {
            const t = lines[j].trim();
            const cc = scCommand(t, 'column');
            if (cc) { cur = { w: scPercent(parseFloat(cc.arg) <= 1 ? parseFloat(cc.arg) * 100 : cc.arg, 50), start: colLines.length, lines: [] }; cols.push(cur); if (cc.rest.trim()) cur.lines.push(cc.rest); }
            else if (cur) cur.lines.push(lines[j]);
            j++;
          }
          if (j >= lines.length) err(i, '\\begin{columns} has no \\end{columns}.');
          const k = items.length;
          const parsedCols = cols.map((col, ci) => {
            const sub = parseSlideCode(col.lines.join('\n'), `${slideId}_${path}${k}c${ci}`, files, calloutNames);
            sub.errors.forEach(e => errors.push({ line: i + 1, msg: `column ${ci + 1}: ${e.msg}` }));
            return { w: col.w, items: sub.items.map(x => ({ ...x, step: x.step + step })) };
          });
          if (!cols.length) err(i, 'columns: start each column with \\column{0.5} (its share of the width).');
          items.push({ kind: 'columns', step, cols: parsedCols, line: i + 1 });
          i = j + 1; continue;
        }
        if (SC_RAW_ENVS[name]) {
          const opt = /^\[([^\]]*)\]/.exec(after);
          const opts = scOptions(opt ? opt[1] : '');
          const got = [];
          let j = i + 1;
          while (j < lines.length && !endRe.test(lines[j].trim())) { got.push(lines[j]); j++; }
          if (j >= lines.length) err(i, `\\begin{${name}} has no \\end{${name}}.`);
          const indents = got.filter(l => l.trim()).map(l => l.match(/^\s*/)[0].length);
          const pad = indents.length ? Math.min(...indents) : 0;
          const body = got.map(l => l.slice(Math.min(pad, l.match(/^\s*/)[0].length))).join('\n');
          const type = SC_RAW_ENVS[name];
          const langOpt = Object.keys(opts).find(k => opts[k] === true);
          if (type === 'code') add({ type: 'code', title: opts.title || 'Code', language: langOpt || opts.language || 'plain', code: body }, i);
          else if (type === 'table') add({ type: 'table', content: body, hasBorder: Boolean(opts.border), ...scNumbered(opts) }, i);
          else if (type === 'tikz') { // TeXidian's own options (caption, label …) are taken out; the rest are TikZ's
            let tikzOpts = '';
            if (opt) {
              const ours = ['caption', 'label', 'tag', 'numbered', 'width', 'height', 'title'];
              const rest = [];
              let depth = 0; let cur = '';
              for (const ch of opt[1]) { if (ch === '{') depth++; if (ch === '}') depth--; if (ch === ',' && depth === 0) { rest.push(cur); cur = ''; } else cur += ch; }
              rest.push(cur);
              tikzOpts = rest.map(x => x.trim()).filter(x => x && !ours.includes(x.split('=')[0].trim())).join(', ');
            }
            const tail = opt ? after.slice(opt[0].length) : after;
            add({ type: 'tikz', code: name === 'tikzpicture' ? `\\begin{tikzpicture}${tikzOpts ? `[${tikzOpts}]` : ''}${tail}\n${body}\n\\end{tikzpicture}` : body, caption: opts.caption || '', ...scNumbered(opts) }, i);
          }
          else if (type === 'three') add({ type: 'three', code: body, height: Math.max(150, Math.min(700, parseFloat(opts.height) || 380)), width: 100, caption: opts.caption || '', ...scNumbered(opts) }, i);
          else add({ type, code: body, caption: opts.caption || '', ...scNumbered(opts), ...(opts.width ? { width: scPercent(opts.width, 100) } : {}) }, i);
          i = j + 1; continue;
        }
        if (envNames.has(name.toLowerCase())) { // a callout
          flush();
          let title = '';
          const t = after.trim();
          if (t.startsWith('{')) { const cl = scBrace(t, 0); if (cl > 0) title = t.slice(1, cl); } else if (t.startsWith('[')) { const cl = t.indexOf(']'); if (cl > 0) title = t.slice(1, cl); }
          const k = items.length;
          const inner = parseItems(i + 1, endRe, `${path}${k}_`);
          if (inner.i >= lines.length) err(i, `\\begin{${name}} has no \\end{${name}}.`);
          items.push({ kind: 'callout', step, env: name, title, items: inner.items, line: i + 1 });
          i = inner.i + 1; continue;
        }
        if (name === 'block' || name === 'alertblock' || name === 'exampleblock') { // Beamer's boxes
          flush();
          let title = '';
          const t = after.trim();
          if (t.startsWith('{')) { const cl = scBrace(t, 0); if (cl > 0) title = t.slice(1, cl); }
          const k = items.length;
          const inner = parseItems(i + 1, endRe, `${path}${k}_`);
          if (inner.i >= lines.length) err(i, `\\begin{${name}} has no \\end{${name}}.`);
          items.push({ kind: 'bblock', step, variant: name === 'alertblock' ? 'alert' : (name === 'exampleblock' ? 'example' : 'block'), title, items: inner.items, line: i + 1 });
          i = inner.i + 1; continue;
        }
        if (name === 'center' || name === 'flushleft' || name === 'flushright') { // aligned content
          flush();
          const k = items.length;
          const inner = parseItems(i + 1, endRe, `${path}${k}_`);
          if (inner.i >= lines.length) err(i, `\\begin{${name}} has no \\end{${name}}.`);
          items.push({ kind: 'align', step, align: name === 'center' ? 'center' : (name === 'flushright' ? 'right' : 'left'), items: inner.items, line: i + 1 });
          i = inner.i + 1; continue;
        }
        if (name === 'itemize' || name === 'enumerate') { // Beamer lists → the notes' list lines
          let j = i + 1; let n = 0;
          while (j < lines.length && !endRe.test(lines[j].trim())) {
            const it = /^\s*\\item\s*(.*)$/.exec(lines[j]);
            if (it) { n++; text.push(name === 'itemize' ? `- ${it[1]}` : `${n}. ${it[1]}`); } else if (lines[j].trim()) text.push(`  ${lines[j].trim()}`);
            j++;
          }
          i = j + 1; continue;
        }
        err(i, `Unknown environment “${name}” — shown as text.`);
      }
      if (/^\\end\{/.test(line)) { err(i, `${line} has no matching \\begin.`); i++; continue; }
      if (!text.length) textStart = i;
      text.push(raw);
      i++;
    }
    flush();
    return { items, i };
  };

  const { items } = parseItems(0, null, '');
  return { fields, items, errors };
}

// Every block in parsed items (columns and callouts opened up), in order
export function slideItemBlocks(items) {
  const out = [];
  (items || []).forEach((it) => {
    if (it.kind === 'block') out.push(it.block);
    else if (it.kind === 'columns') it.cols.forEach(c => out.push(...slideItemBlocks(c.items)));
    else if (it.kind === 'callout' || it.kind === 'align' || it.kind === 'bblock') out.push(...slideItemBlocks(it.items));
  });
  return out;
}

// The starting code of a slide
export function starterSlideCode(layout, title = '') {
  if (layout === 'title') {
    return `\\title{${title}}\n\\subtitle{}\n\\author{}\n\\institute{}\n\\date{\\today}\n\n`
      + '% The top and bottom of every slide (left, centre, right), and the slide titles:\n'
      + '% \\header{\\insertsection}{}{\\insertshorttitle}\n'
      + '\\footer{\\insertauthor}{}{\\insertframenumber / \\inserttotalframenumber}\n'
      + '% \\titlestyle[align=left, bar=line, color=#2f5aa8]\n';
  }
  return `\\title{${title || 'New slide'}}\n\nWrite here: text with $maths$, **bold**, {\\Large sizes}, - lists …\n`;
}
