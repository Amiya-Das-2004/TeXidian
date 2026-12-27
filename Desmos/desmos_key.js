// desmos_key.js — your own Desmos API key (owner, 2026-12-26). Desmos's free "Personal" key is for personal,
// non-commercial use and must be kept private ("You will keep your API Key confidential" — desmos.com/api-terms),
// so every person who uses TeXidian brings their own key (desmos.com/my-api). It is kept in YOUR Customization.json
// (key "desmos": { apiKey, version }) — never in the code, and LEFT OUT of HTML exports and saved TeXidian.html files
// (desmosStripKey) so sharing a note never shares the key.
// Single-file TeXidian.html with no Customization file connected (owner's rule, 2026-12-27: no "connect a file" box
//   there): the key is kept in THIS BROWSER only (localStorage) — still never inside the HTML, which may be shared.
// getDesmosKey() · getDesmosVersion() · openDesmosKeyBox(then) · desmosStripKey(customizationData) → a copy without it

import { openDialog } from '../src/Common/dialog.js';
import { showToast } from '../src/Common/toast.js';
import { getCustomization, setCustomization } from '../src/Customization/customization_store.js';
import { withCustomizationFile } from '../src/Customization/need_customization.js';
import { getConnection } from '../src/Notes_Data/folder_storage.js';

const DESMOS_BROWSER_KEY = 'texidian-desmos-key';
// the single-file page without a Customization file: the key lives in this browser only
const dkBrowserOnly = () => Boolean(window.__TEXIDIAN_STANDALONE__) && !getConnection().connected.customization;
function dkBrowserKey() { try { return (localStorage.getItem(DESMOS_BROWSER_KEY) || '').trim(); } catch (_) { return ''; } }
function dkSetBrowserKey(key) { try { if (key) localStorage.setItem(DESMOS_BROWSER_KEY, key); else localStorage.removeItem(DESMOS_BROWSER_KEY); } catch (_) { /* (private window) */ } }

export const DESMOS_DEFAULT_VERSION = 'v1.13'; // Desmos asks apps to move to a new version within 60 days: change it in the key box

export function getDesmosKey() {
  const d = getCustomization('desmos', null);
  const k = d && typeof d.apiKey === 'string' ? d.apiKey.trim() : '';
  return k || (window.__TEXIDIAN_STANDALONE__ ? dkBrowserKey() : '');
}

export function getDesmosVersion() {
  const d = getCustomization('desmos', null);
  const v = d && typeof d.version === 'string' ? d.version.trim() : '';
  return /^v\d+\.\d+$/.test(v) ? v : DESMOS_DEFAULT_VERSION;
}

// A copy of the customization data without the Desmos key (for files that may be shared)
export function desmosStripKey(data) {
  const out = data && typeof data === 'object' ? JSON.parse(JSON.stringify(data)) : {};
  if (out.desmos && typeof out.desmos === 'object') { delete out.desmos.apiKey; if (!Object.keys(out.desmos).length) delete out.desmos; }
  return out;
}

function dkEscape(t) {
  return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// The key box: paste the key (and, rarely, a newer API version). then() after a key is saved.
export function openDesmosKeyBox(then = () => {}) {
  withCustomizationFile('Your Desmos key', () => {
    let box = null;
    openDialog({
      title: 'Your Desmos key',
      body: `<p>Desmos graphs need <strong>your own free key</strong> (Desmos's Personal plan: personal, non-commercial use).
        Get one at <a href="https://www.desmos.com/my-api" target="_blank" rel="noopener">desmos.com/my-api</a>, then paste it here.</p>
        <p class="tx-note">${dkBrowserOnly() ? 'This TeXidian.html keeps it in <b>this browser only</b>' : 'It is saved in your Customization.json only'} — not in TeXidian's code, and never in HTML exports or saved
        TeXidian.html files.${dkBrowserOnly() ? ' On another computer or browser, paste it again.' : ''} Desmos's terms: keep your key private, keep Desmos's logo on the graph
        (<a href="https://www.desmos.com/api-terms" target="_blank" rel="noopener">API terms</a>).</p>
        <label class="dk-row">API key<input type="password" class="dk-key" autocomplete="off" spellcheck="false" placeholder="Your Desmos API key" value="${dkEscape(getDesmosKey())}"></label>
        <label class="dk-row">API version<input type="text" class="dk-ver" autocomplete="off" spellcheck="false" value="${dkEscape(getDesmosVersion())}"></label>
        <p class="tx-note" style="margin-top:4px">Change the version only when Desmos announces a new one (e.g. v1.14).</p>`,
      buttons: [
        { label: 'Cancel' },
        ...(getDesmosKey() ? [{ label: 'Remove key', onClick: async () => { dkSetBrowserKey(''); await setCustomization('desmos', { version: getDesmosVersion() }); showToast('Desmos key removed'); } }] : []),
        {
          label: 'Save', primary: true,
          onClick: async () => {
            const key = (box.querySelector('.dk-key').value || '').trim();
            const ver = (box.querySelector('.dk-ver').value || '').trim();
            if (!/^[A-Za-z0-9_-]{16,64}$/.test(key)) { showToast('That doesn\'t look like a Desmos key (letters and numbers, copied from desmos.com/my-api)', 'error', 5000); setTimeout(() => openDesmosKeyBox(then), 50); return; }
            if (dkBrowserOnly()) dkSetBrowserKey(key);
            await setCustomization('desmos', { apiKey: key, version: /^v\d+\.\d+$/.test(ver) ? ver : DESMOS_DEFAULT_VERSION });
            showToast('Desmos key saved in Customization.json');
            then();
          },
        },
      ],
      onOpen: (b) => {
        box = b;
        if (!document.getElementById('dk-style')) {
          const st = document.createElement('style');
          st.id = 'dk-style';
          st.textContent = `.dk-row { display: flex; flex-direction: column; gap: 4px; margin: 10px 0 0; font: 600 12px var(--font-ui); color: var(--text-secondary); }
            .dk-row input { height: 32px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 13px var(--font-code); outline: none; }
            .dk-row input:focus { border-color: var(--accent); }`;
          document.head.appendChild(st);
        }
        b.querySelector('.dk-key').focus();
      },
    });
  });
}
