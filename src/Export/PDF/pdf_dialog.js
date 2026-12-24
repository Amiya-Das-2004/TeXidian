// pdf_dialog.js — the "Export as PDF" dialog for ONE note, copied from the old app's I_PDF_Export/04_PDF_Export_Dialog.js:
// the five Overleaf looks (each name written in its own font; owner 2026-12-24: no sample line, no LaTeX line, no
// subtitle, no notes at the bottom), text size 10 / 11 / 12 pt, margins
// (LaTeX article / narrow / minimal), page breaks, title block and date. The last choices are remembered
// in this browser. Opened from the note card's ⋯ menu and the floating toolbar's PDF button.
// openPdfExportDialog(noteId)

import { NotesState } from '../../Notes_Data/notes_state.js';
import { PDF_FONTS, ensurePdfFont } from './pdf_fonts.js';
import { PDF_MARGINS, PDF_BREAK_MODES, printNotePdf } from './pdf_print.js';

function pdxEscape(t) {
  return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

const PDF_OPTIONS_KEY = 'texidian-pdf-options';
const PDF_DEFAULT_OPTIONS = { font: 'lmodern', sizePt: 11, margins: 'latex', title: true, date: true, breaks: 'blocks' };

function pdxStyle() {
  if (document.getElementById('pdf-export-styles')) return;
  const style = document.createElement('style');
  style.id = 'pdf-export-styles';
  style.textContent = `
    .pdx-overlay { position: fixed; inset: 0; z-index: 200; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; padding: 16px; }
    .pdx-dialog { width: 100%; max-width: 520px; max-height: calc(100vh - 32px); overflow-y: auto; border-radius: 16px; padding: 18px 18px 14px;
      border: 1px solid var(--border, #2a2e40); background: var(--card, #1c1f2e); color: var(--text, #e8eaf2); box-shadow: 0 24px 60px rgba(0,0,0,0.5); font-size: 13px; }
    .pdx-dialog h3 { margin: 0 0 2px; font-size: 16px; font-weight: 700; }
    .pdx-sub { margin: 0 0 12px; color: var(--text-secondary, #a0a4b8); font-size: 12px; }
    .pdx-label { margin: 12px 0 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--text-dim, #6b7088); }
    .pdx-fonts { display: flex; flex-direction: column; gap: 6px; }
    .pdx-font { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; align-items: center; padding: 8px 10px; border-radius: 10px; cursor: pointer;
      border: 1px solid var(--border, #2a2e40); }
    .pdx-font:hover { border-color: var(--accent, #8b6dff); }
    .pdx-font.is-on { border-color: var(--accent, #8b6dff); background: var(--accent-soft, rgba(139,109,255,0.1)); }
    .pdx-font input { grid-row: span 1; accent-color: var(--accent, #8b6dff); }
    .pdx-font .n { font-weight: 700; font-size: 15px; } .pdx-font .n small { font-weight: 400; font-size: 13px; color: var(--text-dim, #6b7088); margin-left: 8px; }
    .pdx-font .s { font-size: 16px; line-height: 1.3; }
    .pdx-font code { font-size: 11px; color: var(--text-secondary, #a0a4b8); }
    .pdx-row { display: flex; flex-wrap: wrap; gap: 6px; }
    .pdx-chip { padding: 5px 11px; border-radius: 8px; border: 1px solid var(--border, #2a2e40); cursor: pointer; background: transparent; color: inherit; font: inherit; font-size: 12px; }
    .pdx-hint { margin: 6px 0 0; font-size: 11.5px; color: #f59e0b; }
    .pdx-hint[hidden] { display: none; }
    .pdx-chip.is-on { border-color: var(--accent, #8b6dff); background: var(--accent-soft, rgba(139,109,255,0.1)); color: var(--accent, #8b6dff); font-weight: 600; }
    .pdx-check { display: inline-flex; align-items: center; gap: 6px; margin-right: 14px; cursor: pointer; }
    .pdx-note { margin-top: 12px; font-size: 11.5px; color: var(--text-dim, #6b7088); line-height: 1.45; }
    .pdx-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
    .pdx-btn { padding: 7px 14px; border-radius: 9px; border: 1px solid var(--border, #2a2e40); background: transparent; color: inherit; font: inherit; font-weight: 600; cursor: pointer; }
    .pdx-btn.pdx-primary { background: var(--accent, #8b6dff); border-color: transparent; color: #fff; }
    .pdx-btn:disabled { opacity: 0.6; cursor: wait; }
    .pdx-error { color: #f87171; font-size: 12px; margin-top: 8px; min-height: 0; }
  `;
  document.head.appendChild(style);
}

function loadPdfOptions() {
  let o;
  try { o = { ...PDF_DEFAULT_OPTIONS, ...(JSON.parse(localStorage.getItem(PDF_OPTIONS_KEY) || '{}') || {}) }; } catch (_) { o = { ...PDF_DEFAULT_OPTIONS }; }
  if (!PDF_MARGINS[o.margins]) o.margins = PDF_DEFAULT_OPTIONS.margins;
  if (!PDF_BREAK_MODES[o.breaks]) o.breaks = PDF_DEFAULT_OPTIONS.breaks;
  return o;
}

function savePdfOptions(opts) {
  try { localStorage.setItem(PDF_OPTIONS_KEY, JSON.stringify(opts)); } catch (_) {}
}

// Opens the dialog for one note
export function openPdfExportDialog(noteId) {
  pdxStyle();
  const note = (NotesState.notes || []).find(n => n.id === noteId);
  if (!note) return;
  document.querySelectorAll('.pdx-overlay').forEach(o => o.remove());
  const opts = loadPdfOptions();
  const overlay = document.createElement('div');
  overlay.className = 'pdx-overlay';
  overlay.innerHTML = `
    <div class="pdx-dialog" role="dialog" aria-modal="true" aria-label="Export as PDF">
      <h3>Export as PDF</h3>
      <div class="pdx-label">Font (Overleaf look)</div>
      <div class="pdx-fonts">
        ${PDF_FONTS.map(f => `
          <label class="pdx-font${f.key === opts.font ? ' is-on' : ''}" data-font="${f.key}">
            <input type="radio" name="pdx-font" value="${f.key}" ${f.key === opts.font ? 'checked' : ''} />
            <span class="n" style="font-family: '${f.family}', serif">${pdxEscape(f.label)}<small>${pdxEscape(f.feel)}</small></span>
          </label>`).join('')}
      </div>
      <div class="pdx-label">Text size</div>
      <div class="pdx-row" data-group="sizePt">
        ${[10, 11, 12].map(n => `<button type="button" class="pdx-chip${opts.sizePt === n ? ' is-on' : ''}" data-val="${n}">${n} pt</button>`).join('')}
      </div>
      <div class="pdx-label">Margins</div>
      <div class="pdx-row" data-group="margins">
        ${Object.keys(PDF_MARGINS).map(k => `<button type="button" class="pdx-chip${opts.margins === k ? ' is-on' : ''}" data-val="${k}">${pdxEscape(PDF_MARGINS[k].label)}</button>`).join('')}
      </div>
      <div class="pdx-label">Page breaks</div>
      <div class="pdx-row" data-group="breaks">
        ${Object.keys(PDF_BREAK_MODES).map(k => `<button type="button" class="pdx-chip${opts.breaks === k ? ' is-on' : ''}" data-val="${k}">${pdxEscape(PDF_BREAK_MODES[k])}</button>`).join('')}
      </div>
      <div class="pdx-label">Title</div>
      <label class="pdx-check"><input type="checkbox" class="pdx-title" ${opts.title ? 'checked' : ''} /> Title block (title, author, date)</label>
      <label class="pdx-check"><input type="checkbox" class="pdx-date" ${opts.date ? 'checked' : ''} /> Include today’s date</label>
      <div class="pdx-error"></div>
      <div class="pdx-actions">
        <button type="button" class="pdx-btn" data-act="cancel">Cancel</button>
        <button type="button" class="pdx-btn pdx-primary" data-act="export">Create PDF</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  const dialog = overlay.querySelector('.pdx-dialog');
  // Samples render in the real fonts.
  PDF_FONTS.forEach((f) => { ensurePdfFont(f.key).catch(() => {}); });

  const close = () => overlay.remove();
  overlay.addEventListener('click', async (e) => {
    if (e.target === overlay) { close(); return; }
    const fontEl = e.target.closest('.pdx-font');
    if (fontEl) {
      opts.font = fontEl.getAttribute('data-font');
      dialog.querySelectorAll('.pdx-font').forEach(el => el.classList.toggle('is-on', el === fontEl));
    }
    const chip = e.target.closest('.pdx-chip');
    if (chip) {
      const group = chip.parentElement.getAttribute('data-group');
      opts[group] = group === 'sizePt' ? Number(chip.getAttribute('data-val')) : chip.getAttribute('data-val');
      chip.parentElement.querySelectorAll('.pdx-chip').forEach(c => c.classList.toggle('is-on', c === chip));
    }
    const actEl = e.target.closest('[data-act]');
    const act = actEl ? actEl.getAttribute('data-act') : '';
    if (act === 'cancel') close();
    if (act === 'export') {
      opts.title = dialog.querySelector('.pdx-title').checked;
      opts.date = dialog.querySelector('.pdx-date').checked;
      savePdfOptions(opts);
      const btn = e.target.closest('[data-act]');
      btn.disabled = true;
      btn.textContent = 'Preparing…';
      try {
        close();
        await printNotePdf(noteId, { ...opts });
      } catch (err) {
        document.body.appendChild(overlay);
        btn.disabled = false;
        btn.textContent = 'Create PDF';
        dialog.querySelector('.pdx-error').textContent = `Could not create the PDF: ${err.message || err}`;
      }
    }
  });
}
