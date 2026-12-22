/**
 * table_parser.js — from the old app's Writing_Engine/Table_Parser.js (copied; changes: the imports,
 * \& no longer starts a new cell, \% \& \_ \# in cells show as the symbols, an \hline at the start of a row
 * is the line ABOVE that row — the top line of a table was missing).
 * LaTeX tabular (\\begin{tabular}{|l|c|r|} … \\hline, \\toprule/\\midrule/\\bottomrule, \\multicolumn,
 * \\multirow, \\cline, colours, \\caption) and Markdown tables (| a | b |) → HTML.
 * The table block (table_block.js) styles the old class names it gives (TABLE_CSS).
 */

import { formatInline } from '../../Writing_Engine/inline_format.js';

// (the old app's helpers, pointed at the new app's: a cell's text is drawn like a text line —
// **bold**, *italic*, $maths$, links …)
function tableCellFormat(text) {
  // LaTeX's escaped symbols outside maths show as themselves: \% \& \_ \# → % & _ #
  const plain = String(text == null ? '' : text).split(/(\$[^$]*\$)/).map((part, i) => (i % 2 ? part : part.replace(/\\([%&_#])/g, '$1'))).join('');
  return formatInline(plain, 0);
}
function tableEscapeHtml(text) {
  return String(text == null ? '' : text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/**
 * Resolves LaTeX colors (hex, named, or tint e.g. purple!15)
 * @param {string} col - LaTeX color string
 * @returns {string} CSS color string
 */
export function resolveLatexColor(col) {
  if (!col) return '';
  col = col.trim();
  // Values land inside double-quoted style="..." attributes — allowlist them so a
  // crafted \rowcolor{#" onmouseover="...} cannot inject attributes (XSS via shared notes).
  if (col.startsWith('#')) {
    const hex = col.match(/^#[0-9a-fA-F]{3,8}$/);
    return hex ? hex[0] : '';
  }
  if (/^[0-9a-fA-F]{6}$/.test(col)) return '#' + col;

  const tintMatch = col.match(/^([a-zA-Z]+)!(\d+)$/);
  if (tintMatch) {
    const base = tintMatch[1].toLowerCase();
    const pct = parseInt(tintMatch[2], 10) / 100;
    const palette = {
      purple: [168, 85, 247],
      blue: [59, 130, 246],
      red: [239, 68, 68],
      green: [34, 197, 94],
      yellow: [234, 179, 8],
      gray: [156, 163, 175],
      cyan: [6, 182, 212],
      orange: [249, 115, 22]
    };
    if (palette[base]) {
      return `rgba(${palette[base].join(',')}, ${pct})`;
    }
  }

  const named = {
    lightgray: 'rgba(200, 200, 200, 0.15)',
    gray: 'rgba(150, 150, 150, 0.2)',
    darkgray: 'rgba(50, 50, 50, 0.3)',
    red: 'rgba(239, 68, 68, 0.15)',
    green: 'rgba(34, 197, 94, 0.15)',
    blue: 'rgba(59, 130, 246, 0.15)',
    purple: 'rgba(168, 85, 247, 0.15)',
    yellow: 'rgba(234, 179, 8, 0.15)'
  };
  return named[col.toLowerCase()] || '';
}

/**
 * Parses LaTeX column specification, e.g. {|l|c|r|}, *{3}{|c}, or |p{120px}|
 * @param {string} rawSpec - LaTeX column alignment specification
 * @returns {Array<Object>} Parsed column specifications
 */
// Read a {…} group starting at spec[i] === '{' (nested braces kept) → { text, end } (end: after '}')
function tableReadGroup(spec, i) {
  if (spec[i] !== '{') return null;
  let depth = 0;
  for (let j = i; j < spec.length; j++) {
    if (spec[j] === '{') depth++;
    else if (spec[j] === '}' && --depth === 0) return { text: spec.slice(i + 1, j), end: j + 1 };
  }
  return null;
}

// A column width as a safe CSS length (fix, owner 2026-12-22): 3cm / 40px / 30% as they are;
// 0.3\linewidth (\textwidth, \columnwidth, \hsize) → 30%. Anything else → null (never put in a style).
export function tableCssWidth(raw) {
  const w = String(raw || '').trim();
  const plain = /^([0-9]*\.?[0-9]+)\s*(px|em|rem|%|cm|mm|in|pt|ex|ch)$/.exec(w);
  if (plain) return `${plain[1]}${plain[2]}`;
  const rel = /^([0-9]*\.?[0-9]*)\s*\\(linewidth|textwidth|columnwidth|hsize)$/.exec(w);
  if (rel) return `${Math.round((rel[1] === '' ? 1 : parseFloat(rel[1])) * 1000) / 10}%`;
  return null;
}

export function parseColSpec(rawSpec) {
  let spec = (rawSpec || '').trim();
  // *{n}{cols} → cols repeated n times (nested braces allowed)
  for (let guard = 0; guard < 20 && spec.includes('*{'); guard++) {
    const at = spec.indexOf('*{');
    const n = tableReadGroup(spec, at + 1);
    const inner = n && tableReadGroup(spec, n.end);
    if (!inner) break;
    spec = spec.slice(0, at) + inner.text.repeat(Math.min(50, Number(n.text) || 0)) + spec.slice(inner.end);
  }
  const cols = [];
  let i = 0;
  let currentBorderLeft = 0;
  let pendingShare = 0;

  while (i < spec.length) {
    const ch = spec[i];
    if (ch === ' ' || ch === '\t') {
      i++;
      continue;
    }
    if (ch === '|') {
      currentBorderLeft++;
      i++;
      continue;
    }
    if (ch === '@' || ch === '!' || ch === '<') {
      const g = tableReadGroup(spec, i + 1);
      i = g ? g.end : i + 1;
      continue;
    }
    if (ch === '>') { // >{\hsize=0.67\hsize} before an X column: its share
      const g = tableReadGroup(spec, i + 1);
      const hs = g && /\\hsize\s*=\s*([0-9]*\.?[0-9]+)\s*\\hsize/.exec(g.text);
      if (hs) pendingShare = parseFloat(hs[1]);
      i = g ? g.end : i + 1;
      continue;
    }
    if (ch === 'X') { // tabularx: shares the table's width
      cols.push({ align: 'left', width: null, share: pendingShare || 1, borderLeft: currentBorderLeft, borderRight: 0 });
      pendingShare = 0;
      currentBorderLeft = 0;
      i++;
      continue;
    }
    if (ch === 'l' || ch === 'c' || ch === 'r') {
      const alignMap = { l: 'left', c: 'center', r: 'right' };
      cols.push({
        align: alignMap[ch],
        width: null,
        borderLeft: currentBorderLeft,
        borderRight: 0
      });
      currentBorderLeft = 0;
      i++;
      continue;
    }
    if (ch === 'p' || ch === 'm' || ch === 'b') {
      let width = null;
      i++;
      const g = tableReadGroup(spec, i);
      if (g) { width = tableCssWidth(g.text); i = g.end; }
      cols.push({
        align: 'left',
        width: width,
        borderLeft: currentBorderLeft,
        borderRight: 0
      });
      currentBorderLeft = 0;
      continue;
    }
    i++;
  }

  if (cols.length > 0 && currentBorderLeft > 0) {
    cols[cols.length - 1].borderRight = currentBorderLeft;
  }
  // X columns: the width the %-columns leave, split by their shares
  const xs = cols.filter(c => c.share);
  if (xs.length) {
    const usedPct = cols.reduce((sum, c) => sum + (c.width && c.width.endsWith('%') ? parseFloat(c.width) : 0), 0);
    const total = xs.reduce((sum, c) => sum + c.share, 0);
    xs.forEach((c) => { c.width = `${Math.round(Math.max(0, 100 - usedPct) * (c.share / total) * 10) / 10}%`; });
  }

  return cols;
}

/**
 * Splits rows by \\ while respecting curly braces and math mode delimiters ($...$)
 * @param {string} tabularBody - Inside of tabular environment
 * @returns {Array<string>} Array of row strings
 */
export function splitTabularRows(tabularBody) {
  const rawRows = [];
  let cur = '';
  let braceDepth = 0;
  let inMath = false;
  let mathChar = '';
  let i = 0;

  while (i < tabularBody.length) {
    const ch = tabularBody[i];
    const next = tabularBody[i + 1];

    if (ch === '$' && (i === 0 || tabularBody[i - 1] !== '\\')) {
      if (!inMath) {
        inMath = true;
        mathChar = '$';
      } else if (mathChar === '$') {
        inMath = false;
      }
      cur += ch;
      i++;
      continue;
    }

    if (!inMath) {
      if (ch === '{' && (i === 0 || tabularBody[i - 1] !== '\\')) {
        braceDepth++;
      } else if (ch === '}' && (i === 0 || tabularBody[i - 1] !== '\\')) {
        if (braceDepth > 0) braceDepth--;
      }

      if (ch === '\\' && next === '\\' && braceDepth === 0) {
        i += 2;
        if (tabularBody[i] === '[') {
          const closeBracket = tabularBody.indexOf(']', i);
          if (closeBracket !== -1) i = closeBracket + 1;
        }
        rawRows.push(cur);
        cur = '';
        continue;
      }
    }

    cur += ch;
    i++;
  }
  if (cur.trim()) {
    rawRows.push(cur);
  }
  return rawRows;
}

/**
 * Splits cells in a row by & while respecting curly braces and math mode delimiters ($...$)
 * @param {string} rowStr - Single row string
 * @returns {Array<string>} Array of cell strings
 */
export function splitRowCells(rowStr) {
  const cells = [];
  let cur = '';
  let braceDepth = 0;
  let inMath = false;
  let mathChar = '';
  let i = 0;

  while (i < rowStr.length) {
    const ch = rowStr[i];

    if (ch === '$' && (i === 0 || rowStr[i - 1] !== '\\')) {
      if (!inMath) {
        inMath = true;
        mathChar = '$';
      } else if (mathChar === '$') {
        inMath = false;
      }
      cur += ch;
      i++;
      continue;
    }

    if (!inMath) {
      if (ch === '{' && (i === 0 || rowStr[i - 1] !== '\\')) {
        braceDepth++;
      } else if (ch === '}' && (i === 0 || rowStr[i - 1] !== '\\')) {
        if (braceDepth > 0) braceDepth--;
      }

      if (ch === '&' && braceDepth === 0 && (i === 0 || rowStr[i - 1] !== '\\')) { // (\& is a written "&", not a new cell)
        cells.push(cur.trim());
        cur = '';
        i++;
        continue;
      }
    }

    cur += ch;
    i++;
  }
  cells.push(cur.trim());
  return cells;
}

/**
 * Parses standard LaTeX \begin{tabular} and \begin{table} into a responsive HTML table
 * @param {string} input - Raw LaTeX table string
 * @returns {string|null} Compiled HTML table or null if not a LaTeX tabular
 */
export function parseLatexTabular(input) {
  if (!input || !input.trim()) return '';

  // 1. Caption
  let caption = null;
  const captionMatch = input.match(/\\caption\{((?:[^{}]|\{[^{}]*\})*)\}/);
  if (captionMatch) {
    caption = captionMatch[1].trim();
  }

  // 2. Tabular Environment
  // \begin{tabular}[pos]{cols} / tabular*{width}[pos]{cols} / tabularx{width}{cols} — the column list may
  // hold braces (p{3cm}, >{\hsize=…}X): read as balanced groups (fix: p{3cm} broke the table)
  let tabularMatch = null;
  const envM = /\\begin\{(tabularx|tabular\*?)\}/.exec(input);
  if (envM) {
    let at = envM.index + envM[0].length;
    const skip = () => { while (/\s/.test(input[at] || '')) at++; };
    skip();
    if (envM[1] !== 'tabular') { const wg = tableReadGroup(input, at); if (wg) { at = wg.end; skip(); } }
    if (input[at] === '[') { const close = input.indexOf(']', at); if (close !== -1) { at = close + 1; skip(); } }
    const cg = tableReadGroup(input, at);
    const endTag = `\\end{${envM[1]}}`;
    const endAt = cg ? input.indexOf(endTag, cg.end) : -1;
    if (cg && endAt !== -1) tabularMatch = [null, cg.text, input.slice(cg.end, endAt)];
  }
  let rawColSpec = '';
  let tabularBody = '';

  if (tabularMatch) {
    rawColSpec = tabularMatch[1];
    tabularBody = tabularMatch[2];
  } else if (input.includes('&') && input.includes('\\\\')) {
    // Implicit tabular code without explicit \begin{tabular}
    tabularBody = input;
    rawColSpec = '*{12}{c}';
  } else {
    return null; // Not a LaTeX tabular
  }

  const colDefinitions = parseColSpec(rawColSpec);
  const totalCols = colDefinitions.length || 1;

  // 3. Tokenize rows
  const rawRowStrings = splitTabularRows(tabularBody);
  const parsedRows = [];

  let pendingTopRules = {
    topRule: false,
    midRule: false,
    bottomRule: false,
    hline: 0,
    clines: []
  };

  for (let rIdx = 0; rIdx < rawRowStrings.length; rIdx++) {
    let rStr = rawRowStrings[rIdx].trim();
    if (!rStr) continue;

    // Check for rowcolor
    let rowColor = null;
    const rcMatch = rStr.match(/\\rowcolor\s*(?:\[([^\]]+)\])?\s*\{([^}]+)\}/);
    if (rcMatch) {
      rowColor = resolveLatexColor(rcMatch[2]);
      rStr = rStr.replace(rcMatch[0], '').trim();
    }

    // Extract horizontal rules
    let hasTopRule = false;
    let hasMidRule = false;
    let hasBottomRule = false;
    let hlineCount = 0;
    const clines = [];
    let hlineLead = 0;        // \hline at the START of this row = a line ABOVE it (fix: was counted below it)
    const clinesLead = [];

    let ruleMatched = true;
    while (ruleMatched) {
      ruleMatched = false;
      if (rStr.startsWith('\\toprule')) {
        hasTopRule = true;
        rStr = rStr.slice(8).trim();
        ruleMatched = true;
      } else if (rStr.startsWith('\\midrule')) {
        hasMidRule = true;
        rStr = rStr.slice(8).trim();
        ruleMatched = true;
      } else if (rStr.startsWith('\\bottomrule')) {
        hasBottomRule = true;
        rStr = rStr.slice(11).trim();
        ruleMatched = true;
      } else if (rStr.startsWith('\\hline')) {
        hlineLead++;
        rStr = rStr.slice(6).trim();
        ruleMatched = true;
      } else {
        const clineM = rStr.match(/^\\(?:cline|cmidrule(?:\([^\)]*\))?)\s*\{(\d+)\s*-\s*(\d+)\}/);
        if (clineM) {
          clinesLead.push({ start: parseInt(clineM[1], 10) - 1, end: parseInt(clineM[2], 10) - 1 });
          rStr = rStr.slice(clineM[0].length).trim();
          ruleMatched = true;
        }
      }
    }

    // Check trailing rules
    while (/\\(hline|toprule|midrule|bottomrule)$/.test(rStr) || /\\(?:cline|cmidrule(?:\([^\)]*\))?)\s*\{\d+\s*-\s*\d+\}$/.test(rStr)) {
      if (rStr.endsWith('\\toprule')) {
        hasTopRule = true;
        rStr = rStr.slice(0, -8).trim();
      } else if (rStr.endsWith('\\midrule')) {
        hasMidRule = true;
        rStr = rStr.slice(0, -8).trim();
      } else if (rStr.endsWith('\\bottomrule')) {
        hasBottomRule = true;
        rStr = rStr.slice(0, -11).trim();
      } else if (rStr.endsWith('\\hline')) {
        hlineCount++;
        rStr = rStr.slice(0, -6).trim();
      } else {
        const trailingCline = rStr.match(/\\(?:cline|cmidrule(?:\([^\)]*\))?)\s*\{(\d+)\s*-\s*(\d+)\}$/);
        if (trailingCline) {
          clines.push({ start: parseInt(trailingCline[1], 10) - 1, end: parseInt(trailingCline[2], 10) - 1 });
          rStr = rStr.slice(0, -trailingCline[0].length).trim();
        } else {
          break;
        }
      }
    }

    // a pure rule line: its leading rules count like trailing ones (they all sit between two rows)
    if (!rStr) { hlineCount += hlineLead; clines.push(...clinesLead); hlineLead = 0; clinesLead.length = 0; }
    // Pure rule line handling
    if (!rStr) {
      if (parsedRows.length > 0) {
        const prev = parsedRows[parsedRows.length - 1];
        if (hasTopRule) prev.hasTopRule = true;
        if (hasMidRule) prev.hasMidRule = true;
        if (hasBottomRule) prev.hasBottomRule = true;
        if (hlineCount > 0) prev.hlineBottom = (prev.hlineBottom || 0) + hlineCount;
        if (clines.length > 0) prev.clinesBottom = (prev.clinesBottom || []).concat(clines);
      } else {
        if (hasTopRule) pendingTopRules.topRule = true;
        if (hasMidRule) pendingTopRules.midRule = true;
        if (hasBottomRule) pendingTopRules.bottomRule = true;
        pendingTopRules.hline += hlineCount;
        pendingTopRules.clines = pendingTopRules.clines.concat(clines);
      }
      continue;
    }

    const cells = splitRowCells(rStr);
    parsedRows.push({
      cells,
      rowColor,
      hasTopRule: hasTopRule || pendingTopRules.topRule,
      hasMidRule: hasMidRule || pendingTopRules.midRule,
      hasBottomRule: hasBottomRule || pendingTopRules.bottomRule,
      hlineTop: pendingTopRules.hline + hlineLead,
      hlineBottom: hlineCount,
      clinesTop: pendingTopRules.clines.concat(clinesLead),
      clinesBottom: clines
    });

    pendingTopRules = { topRule: false, midRule: false, bottomRule: false, hline: 0, clines: [] };
  }

  // 4. Build 2D Grid with Rowspan/Colspan
  const maxRows = parsedRows.length;
  const occupied = Array.from({ length: maxRows + 20 }, () => Array(totalCols + 20).fill(false));
  const finalRowsHtml = [];

  for (let r = 0; r < parsedRows.length; r++) {
    const row = parsedRows[r];
    const rawCells = row.cells;
    let cellIdx = 0;
    const cellsHtml = [];

    let trStyle = '';
    if (row.rowColor) {
      trStyle += `background-color: ${row.rowColor};`;
    }

    for (let c = 0; c < totalCols; c++) {
      if (occupied[r][c]) {
        if (cellIdx < rawCells.length && rawCells[cellIdx].trim() === '') {
          cellIdx++;
        }
        continue;
      }

      if (cellIdx >= rawCells.length) {
        cellsHtml.push(`<td class="px-3 py-2 border border-[var(--border)]"></td>`);
        continue;
      }

      let cellRaw = rawCells[cellIdx++];
      let colspan = 1;
      let rowspan = 1;
      let cellAlign = colDefinitions[c]?.align || 'left';
      let cellWidth = colDefinitions[c]?.width || null;
      let borderLeft = colDefinitions[c]?.borderLeft || 0;
      let borderRight = colDefinitions[c]?.borderRight || 0;
      let cellBg = '';

      // Check cellcolor
      const ccMatch = cellRaw.match(/\\cellcolor\s*(?:\[([^\]]+)\])?\s*\{([^}]+)\}/);
      if (ccMatch) {
        cellBg = resolveLatexColor(ccMatch[2]);
        cellRaw = cellRaw.replace(ccMatch[0], '').trim();
      }

      // Check multicolumn
      const mcMatch = cellRaw.match(/\\multicolumn\s*\{(\d+)\}\s*\{([^}]+)\}\s*\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}/);
      if (mcMatch) {
        colspan = parseInt(mcMatch[1], 10);
        const subSpec = parseColSpec(mcMatch[2]);
        if (subSpec.length > 0) {
          cellAlign = subSpec[0].align;
          borderLeft = subSpec[0].borderLeft;
          borderRight = subSpec[subSpec.length - 1].borderRight;
        }
        cellRaw = mcMatch[3];
      }

      // Check multirow
      const mrMatch = cellRaw.match(/\\multirow\s*\{(\d+)\}\s*\{([^}]+)\}\s*\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}/);
      if (mrMatch) {
        rowspan = parseInt(mrMatch[1], 10);
        if (mrMatch[2] && mrMatch[2] !== '*') {
          const w = mrMatch[2].trim();
          // Interpolated into style="..." — only plain CSS lengths are allowed through
          cellWidth = /^[0-9.]+\s*(px|em|rem|%|cm|mm|in|pt|ex|ch)?$/.test(w) ? w : null;
        }
        cellRaw = mrMatch[3];
      }

      // Mark occupied in grid
      for (let dr = 0; dr < rowspan; dr++) {
        for (let dc = 0; dc < colspan; dc++) {
          occupied[r + dr][c + dc] = true;
        }
      }

      const cellStyles = [];
      if (cellBg) cellStyles.push(`background-color: ${cellBg};`);
      if (cellWidth) cellStyles.push(`width: ${cellWidth}; min-width: ${cellWidth};`);

      const alignClass = cellAlign === 'center' ? 'text-center' : (cellAlign === 'right' ? 'text-right' : 'text-left');

      if (borderLeft > 0) {
        cellStyles.push(`border-left: ${borderLeft > 1 ? '3px double' : '1px solid'} var(--border);`);
      }
      if (borderRight > 0) {
        cellStyles.push(`border-right: ${borderRight > 1 ? '3px double' : '1px solid'} var(--border);`);
      }

      if (row.hasTopRule) {
        cellStyles.push(`border-top: 2px solid var(--text-secondary, #94a3b8);`);
      } else if (row.hasMidRule) {
        cellStyles.push(`border-top: 1.5px solid var(--border, #475569);`);
      } else if (row.hlineTop > 0) {
        cellStyles.push(`border-top: ${row.hlineTop > 1 ? '3px double' : '1px solid'} var(--border);`);
      }

      // a cell down several rows (\multirow) ends at its LAST row: that row's bottom line is its own (fix: the
      // line under a multirow cell was missing). A line at the top of the row below counts too.
      const lastRow = parsedRows[Math.min(parsedRows.length - 1, r + rowspan - 1)] || row;
      const rowBelow = rowspan > 1 ? parsedRows[r + rowspan] : null;
      if (lastRow.hasBottomRule) {
        cellStyles.push(`border-bottom: 2px solid var(--text-secondary, #94a3b8);`);
      } else if (lastRow.hlineBottom > 0) {
        cellStyles.push(`border-bottom: ${lastRow.hlineBottom > 1 ? '3px double' : '1px solid'} var(--border);`);
      } else if (rowBelow && (rowBelow.hlineTop > 0 || rowBelow.hasMidRule || rowBelow.hasTopRule)) {
        cellStyles.push(`border-bottom: 1px solid var(--border);`);
      }

      if (row.clinesTop && row.clinesTop.some(cl => c >= cl.start && c <= cl.end) && !cellStyles.some(x => x.startsWith('border-top'))) {
        cellStyles.push(`border-top: 1px solid var(--border);`);
      }
      if (lastRow.clinesBottom && lastRow.clinesBottom.length > 0) {
        for (const cl of lastRow.clinesBottom) {
          if (c >= cl.start && c <= cl.end) {
            cellStyles.push(`border-bottom: 1px solid var(--border);`);
            break;
          }
        }
      }

      let content = cellRaw.trim();
      const hasExplicitBold = content.includes('\\textbf{');

      content = content.replace(/\\textbf\{((?:[^{}]|\{[^{}]*\})*)\}/g, '**$1**');
      content = content.replace(/\\textit\{((?:[^{}]|\{[^{}]*\})*)\}/g, '*$1*');

      let formattedContent = tableCellFormat(content, { allowBlockMath: false });
      formattedContent = formattedContent.replace(/^<p[^>]*>/, '').replace(/<\/p>$/, '');

      const spanAttrs = [];
      if (colspan > 1) spanAttrs.push(`colspan="${colspan}"`);
      if (rowspan > 1) spanAttrs.push(`rowspan="${rowspan}"`);

      // Determine <th> vs <td>
      const isHeader = (r === 0 || row.hasMidRule || hasExplicitBold);
      const tag = isHeader ? 'th' : 'td';
      const baseClass = tag === 'th'
        ? `px-3 py-2 text-xs font-bold tracking-wide text-[var(--text)] ${alignClass}`
        : `px-3 py-2 text-sm text-[var(--text)] leading-relaxed ${alignClass}`;

      cellsHtml.push(`<${tag} class="${baseClass}" ${spanAttrs.join(' ')} style="${cellStyles.join(' ')}">${formattedContent}</${tag}>`);

      c += (colspan - 1);
    }

    finalRowsHtml.push(`<tr class="hover:bg-[var(--surface-hover)]/40 transition-colors" style="${trStyle}">${cellsHtml.join('')}</tr>`);
  }

  // widths given: every column sized → fixed layout; only fixed lengths (3cm …) → the table as wide as they
  // make it (not stretched to the page)
  const sized = colDefinitions.filter(c => c.width);
  const anyPct = sized.some(c => c.width.endsWith('%'));
  const tableLayoutStyle = sized.length && sized.length === colDefinitions.length
    ? (anyPct ? ' table-layout: fixed;' : ' width: auto; table-layout: fixed;')
    : (sized.length && !anyPct ? ' width: auto;' : '');
  const captionHtml = caption
    ? `<caption class="text-xs font-semibold text-[var(--text-secondary)] tracking-wide pb-2 text-center select-text">${tableCellFormat(caption)}</caption>`
    : '';

  return `
    <div class="notes-table-scroll-container w-full overflow-x-auto my-0.5" style="scrollbar-width: thin;">
      <table class="notes-latex-table w-full border-collapse select-text my-0.5" style="border-spacing: 0;${tableLayoutStyle}">
        ${captionHtml}
        <tbody>
          ${finalRowsHtml.join('\n')}
        </tbody>
      </table>
    </div>
  `;
}

/**
 * Fallback parser for standard Markdown tables
 * @param {string} markdown - Raw markdown table
 * @returns {string} Compiled HTML table
 */
export function parseMarkdownTable(markdown) {
  const lines = markdown.trim().split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) return '';

  const parseRow = (line) => {
    let clean = line;
    if (clean.startsWith('|')) clean = clean.slice(1);
    if (clean.endsWith('|')) clean = clean.slice(0, -1);
    // Split on unescaped pipes only, then unescape \| so "a \| b" stays one cell
    return clean
      .split(/(?<!\\)\|/)
      .map(c => c.trim().replace(/\\\|/g, '|'));
  };

  const headers = parseRow(lines[0]);
  const aligns = parseRow(lines[1]).map(sep => {
    if (sep.startsWith(':') && sep.endsWith(':')) return 'text-center';
    if (sep.endsWith(':')) return 'text-right';
    return 'text-left';
  });

  const theadHtml = `<thead class="bg-[var(--surface-hover)] font-semibold text-[var(--text)]"><tr>${headers.map((h, i) => {
    let c = tableCellFormat(h).replace(/^<p[^>]*>/, '').replace(/<\/p>$/, '');
    return `<th class="px-2.5 py-1 text-xs uppercase tracking-wider border-b border-[var(--border)] ${aligns[i] || 'text-left'}">${c}</th>`;
  }).join('')}</tr></thead>`;

  const rows = lines.slice(2);
  // NOTE: rows are joined compactly on purpose — the text live-surface inherits
  // white-space: pre-wrap, so any inter-tag newlines here would render as real
  // phantom empty lines inside the table while editing.
  const tbodyHtml = `<tbody>${rows.map(rowLine => {
    const cells = parseRow(rowLine);
    return `<tr class="hover:bg-[var(--surface-hover)]/40 border-b border-[var(--border)] transition-colors">${cells.map((cell, i) => {
      let c = tableCellFormat(cell).replace(/^<p[^>]*>/, '').replace(/<\/p>$/, '');
      return `<td class="px-2.5 py-1 text-sm text-[var(--text)] ${aligns[i] || 'text-left'}">${c}</td>`;
    }).join('')}</tr>`;
  }).join('')}</tbody>`;

  return `<div class="notes-table-scroll-container w-full overflow-x-auto m-0" style="scrollbar-width: thin;"><table class="notes-markdown-table w-full border-collapse select-text m-0" style="border-spacing: 0;">${theadHtml}${tbodyHtml}</table></div>`;
}
