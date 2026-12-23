/**
 * callout_render.js (from the old app's L_Callouts/03_Callout_Render.js; only the imports changed)
 * How a callout looks: soft background, optional thin accent bar on the left, the type's SVG
 * symbol, a bold "Theorem 1 (Title)" line, then the content (inline math, markdown, $\cite{}$ —
 * rendered by the caller). No heavy card border. Proof reads "Proof." in italics and ends with ∎.
 *
 * Colours are CSS variables on the box (--co-bg-l / --co-ac-l for light, --co-bg-d / --co-ac-d for
 * dark), so switching the theme needs no redraw; the PDF export (#tix-print-root) uses the light ones.
 */

import { GetCalloutType, GetCalloutAccentBar } from './callout_types.js';
import { formatInline } from '../../Writing_Engine/inline_format.js';
import { calloutIcon } from './callout_icons.js';

function escapeCallout(text) {
  return String(text == null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

if (typeof document !== 'undefined' && !document.getElementById('tix-callout-styles')) {
  const style = document.createElement('style');
  style.id = 'tix-callout-styles';
  style.textContent = `
    .tix-callout { --co-bg: var(--co-bg-d); --co-ac: var(--co-ac-d); position: relative; padding: .7em 1em .75em; border-radius: 10px;
      background: var(--co-bg); color: var(--text, #e8eaf2); }
    [data-theme="light"] .tix-callout, #tix-print-root .tix-callout, .tix-callout.is-light { --co-bg: var(--co-bg-l); --co-ac: var(--co-ac-l); }
    .tix-callout.is-dark { --co-bg: var(--co-bg-d); --co-ac: var(--co-ac-d); color: #e8eaf2; }
    .tix-callout.is-light { color: #1a1d2e; }
    .tix-callout.has-bar { border-left: 3px solid var(--co-ac); border-radius: 3px 10px 10px 3px; padding-left: .95em; }
    .tix-callout-head { display: flex; align-items: center; flex-wrap: wrap; gap: .1em .45em; margin-bottom: .3em; line-height: 1.35; }
    .tix-callout-icon { color: var(--co-ac); display: inline-flex; flex-shrink: 0; }
    .tix-callout-name { font-weight: 700; color: var(--co-ac); }
    .tix-callout-title { font-weight: 700; }
    .tix-callout.is-proof .tix-callout-name { font-style: italic; font-weight: 600; }
    .tix-callout-body { line-height: 1.6; }
    .tix-callout.is-proof .tix-callout-body { position: relative; padding-right: 1.4em; }
    .tix-callout-qed { position: absolute; right: 0; bottom: 0; color: var(--co-ac); line-height: 1.6; }
    /* collapsible (owner, 2026-12-22): the header folds the body */
    .tix-callout.is-collapsible .tix-callout-head { cursor: pointer; user-select: none; }
    .tix-callout-chev { margin-left: auto; color: var(--co-ac); display: inline-flex; transition: transform .15s; }
    .tix-callout.is-collapsed .tix-callout-chev { transform: rotate(-90deg); }
    .tix-callout.is-collapsed .tix-callout-head { margin-bottom: 0; }
    .tix-callout.is-collapsed .tix-callout-body { display: none; }
    #tix-print-root .tix-callout.is-collapsed .tix-callout-body { display: block; }
    #tix-print-root .tix-callout-chev { display: none; }
    #tix-print-root .tix-callout { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  `;
  document.head.appendChild(style);
}

/** Inline CSS variables for a type's colours. */
export function CalloutStyleVars(type) {
  const t = typeof type === 'string' ? GetCalloutType(type) : type;
  return `--co-bg-l:${t.light.bg};--co-ac-l:${t.light.accent};--co-bg-d:${t.dark.bg};--co-ac-d:${t.dark.accent}`;
}

/**
 * The header line (owner, 2026-12-22): no title → symbol + "Theorem 1"; a title → symbol + the title only
 * (Proof: "Proof." / "Title."). `env` is a type name or a type object.
 * @param {{ env, title, label }} o
 */
const CALLOUT_CHEVRON = '<span class="tix-callout-chev" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span>';

export function CalloutHeadHTML({ env, title = '', label = '', collapsible = false }) {
  const t = typeof env === 'object' && env ? env : GetCalloutType(env);
  const proof = t.name === 'Proof';
  const name = title
    ? `${formatInline(title, 0)}${proof ? '.' : ''}` // $maths$ in a title too (owner)
    : `${escapeCallout(t.name)}${label ? ' ' + escapeCallout(label) : ''}${proof ? '.' : ''}`;
  return `<div class="tix-callout-head"><span class="tix-callout-icon">${calloutIcon(t.icon, 16, 2.1)}</span>`
    + `<span class="tix-callout-name">${name}</span>${collapsible ? CALLOUT_CHEVRON : ''}</div>`;
}

/**
 * The whole callout box.
 * @param {{ env, title, label, contentHtml, extraClass, forceMode: 'light'|'dark'|'' , type }} o
 *   type: a type object to draw instead of looking `env` up (live preview on the styles page)
 */
export function CalloutBoxHTML({ env, title = '', label = '', contentHtml = '', extraClass = '', forceMode = '', type = null, collapsible = false, collapsed = false }) {
  const t = type || GetCalloutType(env);
  const bar = GetCalloutAccentBar();
  const cls = ['tix-callout', bar ? 'has-bar' : '', t.name === 'Proof' ? 'is-proof' : '', forceMode ? `is-${forceMode}` : '', collapsible ? 'is-collapsible' : '', collapsible && collapsed ? 'is-collapsed' : '', extraClass].filter(Boolean).join(' ');
  const head = CalloutHeadHTML({ env: t, title, label, collapsible });
  const qed = t.name === 'Proof' ? '<span class="tix-callout-qed" aria-label="end of proof">∎</span>' : '';
  return `<div class="${cls}" data-callout-type="${escapeCallout(t.name)}" style="${CalloutStyleVars(t)}">${head}<div class="tix-callout-body">${contentHtml}${qed}</div></div>`;
}
