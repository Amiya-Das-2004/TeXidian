// mermaid_engine.js — draws Mermaid diagrams (owner, 2026-12-25: "support Mermaid like in Obsidian").
// Mermaid 13.0.0 (MIT, lib/LICENSE + lib/THIRD_PARTY_NOTICES), our own copy in lib/mermaid.min.js (2.6 MB),
// loaded only when a diagram has to be drawn. Every Mermaid block keeps its last good picture (an SVG), so
// reading a note, the PDF and the HTML export never need the library.
//   · Drawn with Mermaid's "default" look on white paper (like TikZ / SVG), the same in both themes;
//     securityLevel "strict" (no scripts, no clicks to other pages); text as real SVG text (no HTML labels),
//     so the picture shows as an <img>.
//   · $…$ maths in labels ($\omega$, $x^2$, $v_1$, $\le$ …) is shown as symbols (ω, x², v₁, ≤): Writing_Engine/unicode_math.js.
//   · In a saved one-file TeXidian.html the library can't be loaded: saved pictures show, drawing needs the website.
// mermaidDraw(code) → { svg } or { error } · mermaidKey(code) → the picture's key (code changed?)

import { mathToUnicode } from '../../Writing_Engine/unicode_math.js';

const MERMAID_LIB = 'Notes/Blocks/Mermaid/lib/mermaid.min.js';
let mermaidLoading = null; // Promise of window.mermaid
let mermaidQueue = Promise.resolve();
let mermaidSeq = 0;

function mermaidLoad() {
  if (mermaidLoading) return mermaidLoading;
  mermaidLoading = new Promise((resolve, reject) => {
    if (window.mermaid) { resolve(window.mermaid); return; }
    const s = document.createElement('script');
    s.src = new URL(MERMAID_LIB, document.baseURI).href;
    s.async = true;
    s.onload = () => (window.mermaid ? resolve(window.mermaid) : reject(new Error('Mermaid did not start')));
    s.onerror = () => reject(new Error(location.protocol === 'file:'
      ? 'Drawing Mermaid needs the website (or a local server): a file opened from the computer can\'t load it. Saved pictures still show.'
      : 'Mermaid could not be loaded (Notes/Blocks/Mermaid/lib/mermaid.min.js).'));
    document.head.appendChild(s);
  }).then((m) => {
    m.initialize({
      startOnLoad: false, securityLevel: 'strict', theme: 'default', htmlLabels: false,
      flowchart: { htmlLabels: false }, class: { htmlLabels: false }, state: { htmlLabels: false },
      fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif', suppressErrorRendering: true,
    });
    return m;
  });
  mermaidLoading.catch(() => { mermaidLoading = null; }); // (try again next time)
  return mermaidLoading;
}

// The picture's key: a small hash of the code
export function mermaidKey(code) {
  const s = `mmd13|${mathToUnicode(String(code || '').replace(/\r\n?/g, '\n').trim())}`; // (maths as symbols: a changed conversion draws again)
  let h1 = 0x811c9dc5;
  let h2 = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = (Math.imul(h2, 31) + c) >>> 0;
  }
  return `${h1.toString(36)}${h2.toString(36)}`;
}

// Mermaid's SVG → one that shows at its own size as an <img> (width / height from its viewBox)
function mermaidTidy(svg) {
  let text = String(svg || '');
  const vb = /viewBox="\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*"/.exec(text);
  text = text.replace(/<svg\b([^>]*)>/, (m, attrs) => {
    // (Mermaid 13 keeps its colours as CSS variables in the style: keep it, without its max-width)
    let a = attrs.replace(/\swidth="[^"]*"/, '').replace(/\sheight="[^"]*"/, '')
      .replace(/\sstyle="([^"]*)"/, (mm, st) => { const rest = st.replace(/(^|;)\s*max-width:[^;]*/g, '$1').replace(/^;+|;+$/g, '').trim(); return rest ? ` style="${rest}"` : ''; });
    if (vb) a += ` width="${Math.ceil(Number(vb[1]))}" height="${Math.ceil(Number(vb[2]))}"`;
    if (!/\sxmlns=/.test(a)) a += ' xmlns="http://www.w3.org/2000/svg"';
    return `<svg${a}>`;
  });
  return text;
}

// Draw one diagram (one at a time) → { svg } or { error }
export function mermaidDraw(code) {
  const job = mermaidQueue.then(async () => {
    const src = mathToUnicode(String(code || '').replace(/\r\n?/g, '\n').trim()); // $\omega$, $x^2$ → ω, x² (unicode_math.js)
    if (!src) return { error: 'Empty diagram' };
    let m;
    try { m = await mermaidLoad(); } catch (e) { return { error: String(e.message || e), offline: location.protocol === 'file:' }; }
    try {
      await m.parse(src);
    } catch (e) {
      return { error: String((e && (e.message || e.str)) || e).replace(/\s+/g, ' ').slice(0, 300) };
    }
    const id = `tx-mmd-${++mermaidSeq}`;
    try {
      const { svg } = await m.render(id, src);
      return { svg: mermaidTidy(svg) };
    } catch (e) {
      return { error: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 300) };
    } finally {
      document.querySelectorAll(`#${id}, #d${id}, #i${id}`).forEach(n => n.remove()); // (Mermaid's helper elements)
    }
  });
  mermaidQueue = job.catch(() => {});
  return job;
}

// Colours for Mermaid code in the editor (keywords, arrows, text in quotes / brackets, %% comments)
const MERMAID_WORDS = /\b(graph|flowchart|sequenceDiagram|classDiagram|stateDiagram-v2|stateDiagram|erDiagram|gantt|pie|journey|mindmap|timeline|gitGraph|quadrantChart|xychart-beta|sankey-beta|block-beta|requirementDiagram|C4Context|architecture-beta|kanban|packet-beta|radar-beta|title|section|participant|actor|subgraph|end|loop|alt|else|opt|par|and|critical|break|rect|note|over|left of|right of|class|state|direction|TD|TB|BT|LR|RL|dateFormat|axisFormat|commit|branch|checkout|merge|showData|x-axis|y-axis|bar|line|style|classDef|linkStyle|click|autonumber|activate|deactivate)\b/;

function mmdEscape(t) {
  return String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}

export function highlightMermaid(text) {
  return String(text).split('\n').map((line) => {
    if (/^\s*%%/.test(line)) return `<span class="hl-comment">${mmdEscape(line)}</span>`;
    const re = /("[^"\n]*")|(\[[^\]\n]*\]|\([^)\n]*\)|\{[^}\n]*\})|(<-->|<==>|-\.->|-\.-|==>|-->>|->>|-->|---|--x|--o|-->|->|--|==|-\)|\|[^|\n]*\|)|(\b\d+(?:\.\d+)?\b)|([A-Za-z][\w-]*)/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(line))) {
      out += mmdEscape(line.slice(last, m.index));
      const [tok, str, bracket, arrow, num, word] = m;
      if (str) out += `<span class="hl-str">${mmdEscape(tok)}</span>`;
      else if (bracket) out += `<span class="hl-str">${mmdEscape(tok)}</span>`;
      else if (arrow) out += `<span class="hl-fn">${mmdEscape(tok)}</span>`;
      else if (num) out += `<span class="hl-num">${tok}</span>`;
      else if (word && MERMAID_WORDS.test(word) && word.match(MERMAID_WORDS)[0] === word) out += `<span class="hl-kw">${mmdEscape(tok)}</span>`;
      else out += mmdEscape(tok);
      last = m.index + tok.length;
    }
    return out + mmdEscape(line.slice(last));
  }).join('\n');
}
