// paste_split.js — pasted Markdown / LaTeX → separate blocks (owner's design, step 8d; like the old
// app's paste, but each part becomes its own block).
// splitPastedText(text) → [{ type: 'text', content } | { type: 'heading', level, title } | { type: 'equation', tex }]
//   headings: "# …" … "###### …", \section{} \subsection{} \subsubsection{} \paragraph{} (and the * forms)
//   equations: $$…$$ (one or more lines), \[…\], \begin{equation|align|gather|multline|eqnarray|…}…\end{…}
//              (align → aligned, gather → gathered … so KaTeX can draw them; \label{} is kept)
//   in the text: \begin{itemize|enumerate} \item → "- " / "1. " lines; \( x \) → $x$
//   ``` code ``` (```python … ```) → a code block, its language from the fence; ```mermaid → a Mermaid block;
//   Markdown tables (| a | b | then | --- |) and \begin{table|tabular}…\end{…} → a table block
//   Obsidian (owner, 2026-12-24): "> [!note] Title" callouts (every line starts with ">"; [!type]- / + fold) and
//   plain "> " quotes → a callout block with the blocks inside it ({ type: 'callout', env, title, collapsible,
//   collapsed, children: [pieces] }); ~~~ fences too; the "---" properties block at the top and "---" lines
//   are left out; blank lines between blocks don't become empty text blocks; "## Title ##" loses its closing #s;
//   a picture line ![alt](https://…) → { type: 'image', url, caption }; ![[file.png]] → a short note in the text.
// If nothing special is found, one text piece comes back (a normal paste).

const PASTE_ENV_MAP = {
  equation: null, 'equation*': null, displaymath: null, math: null,
  align: 'aligned', 'align*': 'aligned', flalign: 'aligned', 'flalign*': 'aligned', alignat: 'aligned', 'alignat*': 'aligned',
  eqnarray: 'aligned', 'eqnarray*': 'aligned',
  gather: 'gathered', 'gather*': 'gathered', multline: 'gathered', 'multline*': 'gathered',
};

// An environment's inner TeX → what the equation block keeps
function pasteEnvTex(env, inner) {
  const target = PASTE_ENV_MAP[env];
  let body = inner.replace(/^\n+|\n+$/g, '');
  if (env.startsWith('eqnarray')) body = body.replace(/&\s*=\s*&/g, '&=');
  if (env.startsWith('alignat')) body = body.replace(/^\{\d+\}/, '');
  return target ? `\\begin{${target}}\n${body}\n\\end{${target}}` : body;
}

// Inside a text piece: LaTeX lists → Markdown lists, \( \) → $ $
function pasteTidyText(text) {
  const out = [];
  const stack = []; // 'itemize' | 'enumerate'
  const counters = [];
  text.split('\n').forEach((line) => {
    const t = line.trim();
    let m;
    if ((m = /^\\begin\{(itemize|enumerate)\}/.exec(t))) { stack.push(m[1]); counters.push(0); return; }
    if (/^\\end\{(itemize|enumerate)\}/.test(t)) { stack.pop(); counters.pop(); return; }
    if (stack.length && (m = /^\\item(?:\[[^\]]*\])?\s*(.*)$/.exec(t))) {
      const depth = stack.length - 1;
      const kind = stack[depth];
      counters[depth] += 1;
      out.push(`${'\t'.repeat(depth)}${kind === 'enumerate' ? `${counters[depth]}. ` : '- '}${m[1]}`);
      return;
    }
    out.push(line);
  });
  return out.join('\n').replace(/\\\(\s*([\s\S]*?)\s*\\\)/g, (_, x) => `$${x}$`);
}

// Obsidian callout kinds → TeXidian's callout types
const PASTE_CALLOUT_KINDS = {
  note: 'Note', abstract: 'Note', summary: 'Note', tldr: 'Note', todo: 'Note', info: 'Info', tip: 'Tip', hint: 'Tip',
  important: 'Important', success: 'Tip', check: 'Tip', done: 'Tip', question: 'Remark', help: 'Remark', faq: 'Remark',
  warning: 'Warning', caution: 'Warning', attention: 'Warning', failure: 'Warning', fail: 'Warning', missing: 'Warning',
  danger: 'Warning', error: 'Warning', bug: 'Warning', example: 'Example', quote: 'Note', cite: 'Note',
  theorem: 'Theorem', lemma: 'Lemma', corollary: 'Corollary', proposition: 'Proposition', definition: 'Definition',
  remark: 'Remark', proof: 'Proof',
};

// "> …" lines (one level taken off) → a callout piece
function pasteCallout(quoted) {
  const inner = quoted.map(l => l.replace(/^\s*>\s?/, ''));
  const m = /^\[!([\w-]+)\]([+-]?)\s*(.*)$/.exec((inner[0] || '').trim());
  const kind = m ? m[1].toLowerCase() : 'quote';
  const env = PASTE_CALLOUT_KINDS[kind] || 'Note';
  let title = m ? m[3].trim() : '';
  if (m && !title && !PASTE_CALLOUT_KINDS[kind]) title = m[1]; // an unknown kind: its name as the title
  const body = (m ? inner.slice(1) : inner).join('\n');
  const children = body.trim() ? splitPastedText(body).filter(p => p.type !== 'text' || p.content.trim()) : [];
  return { type: 'callout', env, title, collapsible: Boolean(m && m[2]), collapsed: Boolean(m && m[2] === '-'), children };
}

export function splitPastedText(raw) {
  let lines = String(raw).replace(/\r\n?/g, '\n').split('\n');
  // Obsidian's properties block at the very top ("---" … "---"): left out
  if (lines[0] && lines[0].trim() === '---') {
    const close = lines.findIndex((l, k) => k > 0 && l.trim() === '---');
    if (close > 0 && lines.slice(1, close).every(l => !l.trim() || /^[\w -]+:|^\s+-|^\s/.test(l))) lines = lines.slice(close + 1);
  }
  const pieces = [];
  let text = [];
  const flushText = () => {
    if (text.length) pieces.push({ type: 'text', content: pasteTidyText(text.join('\n')) });
    text = [];
  };
  const LATEX_HEADINGS = { section: 1, subsection: 2, subsubsection: 3, paragraph: 4, subparagraph: 5 };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    let m;

    // ``` code ``` (or ~~~) → a code block (kept exactly as pasted; the fence names the language)
    if (t.startsWith('```') || t.startsWith('~~~')) {
      const fence = t.slice(0, 3);
      let j = i + 1;
      while (j < lines.length && !lines[j].trim().startsWith(fence)) j++;
      flushText();
      const lang = t.slice(3).trim().split(/\s+/)[0] || 'plain';
      if (lang.toLowerCase() === 'mermaid') pieces.push({ type: 'mermaid', code: lines.slice(i + 1, j).join('\n') }); // ```mermaid → a Mermaid block (owner)
      else pieces.push({ type: 'code', language: lang, code: lines.slice(i + 1, j).join('\n') });
      i = j;
      continue;
    }
    // a Markdown table: a "| … |" line with a "| --- |" line under it, and the "|" lines that follow
    if (t.startsWith('|') && i + 1 < lines.length && /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(lines[i + 1].trim())) {
      let j = i;
      while (j < lines.length && lines[j].trim().startsWith('|')) j++;
      flushText();
      pieces.push({ type: 'table', content: lines.slice(i, j).map(l => l.trim()).join('\n') });
      i = j - 1;
      continue;
    }
    // a LaTeX table: \begin{table} … \end{table} or \begin{tabular} … \end{tabular}
    if ((m = /^\\begin\{(table\*?|tabular\*?|tabularx)\}/.exec(t))) {
      const endRe = new RegExp(`\\\\end\\{${m[1].replace('*', '\\*')}\\}`);
      let j = i;
      while (j < lines.length && !endRe.test(lines[j])) j++;
      flushText();
      pieces.push({ type: 'table', content: lines.slice(i, Math.min(j + 1, lines.length)).join('\n') });
      i = j;
      continue;
    }
    // Obsidian callouts and quotes: the "> " lines that follow one another
    if (/^>/.test(t)) {
      let j = i;
      while (j < lines.length && /^\s*>/.test(lines[j])) j++;
      flushText();
      pieces.push(pasteCallout(lines.slice(i, j)));
      i = j - 1;
      continue;
    }
    // a "---" / "***" line (a divider in Markdown): left out when it stands alone
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t) && !(text.length && text[text.length - 1].trim())) continue;
    // headings
    if ((m = /^(#{1,6})\s+(.*)$/.exec(t))) { flushText(); pieces.push({ type: 'heading', level: m[1].length, title: m[2].replace(/\s+#+\s*$/, '').trim() }); continue; }
    // a picture on its own line: ![alt](https://…) → a picture block; ![[file.png]] (a file in an Obsidian vault,
    // which TeXidian can't reach) → a note in the text saying which picture it was
    if ((m = /^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)(?:\s+"[^"]*")?\)$/.exec(t))) { flushText(); pieces.push({ type: 'image', url: m[2], caption: m[1].trim() }); continue; }
    if ((m = /^!\[\[([^\]|#]+\.(?:png|jpe?g|gif|webp|svg|bmp|avif))(?:\|[^\]]*)?\]\]$/i.exec(t))) { text.push(`*[picture: ${m[1].trim()} — paste the picture itself to add it]*`); continue; }
    if ((m = /^\\(section|subsection|subsubsection|paragraph|subparagraph)\*?\{(.*)\}\s*$/.exec(t))) {
      flushText(); pieces.push({ type: 'heading', level: LATEX_HEADINGS[m[1]], title: m[2].trim() }); continue;
    }
    // $$ … $$ on one line, or opening a block
    if (t.startsWith('$$')) {
      const rest = t.slice(2);
      if (rest.includes('$$')) {                       // $$x$$ (maybe with text after: keep it as text)
        const end = rest.indexOf('$$');
        flushText(); pieces.push({ type: 'equation', tex: rest.slice(0, end).trim() });
        if (rest.slice(end + 2).trim()) text.push(rest.slice(end + 2).trim());
        continue;
      }
      const body = [rest];
      let j = i + 1;
      while (j < lines.length && !lines[j].includes('$$')) body.push(lines[j++]);
      if (j < lines.length) {
        body.push(lines[j].slice(0, lines[j].indexOf('$$')));
        flushText(); pieces.push({ type: 'equation', tex: body.join('\n').replace(/^\n+|\n+$/g, '').trim() });
        i = j;
        continue;
      }
      text.push(line); // no closing $$: leave it as text
      continue;
    }
    // \[ … \]
    if (t.startsWith('\\[')) {
      const body = [t.slice(2)];
      let j = i;
      if (!t.slice(2).includes('\\]')) { j = i + 1; while (j < lines.length && !lines[j].includes('\\]')) body.push(lines[j++]); }
      const last = j < lines.length ? lines[j] : '';
      if (j < lines.length) {
        if (j === i) body[0] = t.slice(2, t.indexOf('\\]'));
        else body.push(last.slice(0, last.indexOf('\\]')));
        flushText(); pieces.push({ type: 'equation', tex: body.join('\n').trim() });
        i = j;
        continue;
      }
      text.push(line);
      continue;
    }
    // \begin{equation} … \end{equation} and friends
    if ((m = /^\\begin\{([a-z]+\*?)\}(.*)$/.exec(t)) && m[1] in PASTE_ENV_MAP) {
      const env = m[1];
      const close = `\\end{${env}}`;
      const body = [m[2]];
      let j = i;
      if (!m[2].includes(close)) { j = i + 1; while (j < lines.length && !lines[j].includes(close)) body.push(lines[j++]); }
      if (j < lines.length) {
        if (j === i) body[0] = m[2].slice(0, m[2].indexOf(close));
        else body.push(lines[j].slice(0, lines[j].indexOf(close)));
        flushText(); pieces.push({ type: 'equation', tex: pasteEnvTex(env, body.join('\n')) });
        i = j;
        continue;
      }
    }
    text.push(line);
  }
  flushText();
  if (pieces.some(p => p.type !== 'text')) { // blocks were found: no empty text blocks between them, no blank edges
    const kept = pieces.map(p => (p.type === 'text' ? { ...p, content: p.content.replace(/^\s*\n|\n\s*$/g, '') } : p))
      .filter(p => p.type !== 'text' || p.content.trim());
    return kept.length ? kept : [{ type: 'text', content: '' }];
  }
  return pieces.length ? pieces : [{ type: 'text', content: '' }];
}
