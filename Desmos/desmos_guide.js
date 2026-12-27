// desmos_guide.js — the "?" box's Desmos tab (owner, 2026-12-26): how to get your own free Desmos key, where TeXidian
// keeps it, and why not to share it. (No pictures: Desmos's own site shows the steps.)

export const DESMOS_GUIDE_CSS = `
  .dsg { display: flex; flex-direction: column; gap: 10px; font: 13px/1.55 var(--font-ui); color: var(--text); }
  .dsg h4 { margin: 6px 0 0; font: 700 13px var(--font-ui); }
  .dsg ol, .dsg ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 4px; }
  .dsg code { font: 12px var(--font-code); background: var(--surface); padding: 1px 5px; border-radius: 4px; }
  .dsg-warn { padding: 10px 12px; border-radius: 10px; border: 1px solid #f59e0b; background: rgba(245, 158, 11, 0.1); }
  .dsg-warn b { color: #d97706; }
  [data-theme="dark"] .dsg-warn b { color: #fbbf24; }
`;

export function desmosGuideHtml() {
  return `<div class="dsg">
    <p style="margin:0">A Desmos block (+ Add block → Desmos) puts Desmos inside your note. Choose its tool in the block's strip:
      <b>Graphing</b>, <b>3D</b>, <b>Geometry</b>, <b>Scientific</b> or <b>Four-function</b>. It needs <b>your own free Desmos key</b> —
      every person who uses TeXidian brings their own.</p>
    <h4>1. Get your free key</h4>
    <ol>
      <li>Open <a href="https://www.desmos.com/my-api" target="_blank" rel="noopener">desmos.com/my-api</a> and sign in (or make a free Desmos account).</li>
      <li>Choose the free <b>Personal</b> plan ("for school or personal projects") and request a key.</li>
      <li>Copy the key (a long line of letters and numbers).</li>
    </ol>
    <h4>2. Put it in TeXidian</h4>
    <ol>
      <li>Connect your <b>Customization file</b> first (Connect menu → Customization file). In a downloaded <b>TeXidian.html</b> this isn't needed:
        the key is kept in that browser only.</li>
      <li>In a Desmos block press <b>Add my Desmos key</b> (or <b>Key</b> in its strip), paste the key, <b>Save</b>.</li>
    </ol>
    <h4>Where it is kept</h4>
    <ul>
      <li>On the website: only in <b>your Customization.json</b> (<code>"desmos": { "apiKey": … }</code>) — in your own folder (computer or Google Drive).</li>
      <li><b>Not</b> in TeXidian's code, and <b>left out</b> of saved TeXidian.html files and HTML exports, so sharing a note never shares it.</li>
    </ul>
    <div class="dsg-warn"><b>Don't share your key.</b> Desmos's terms say to keep it private ("You will keep your API Key confidential").
      Don't paste it into chats, notes, emails or code, and don't send your Customization.json to others. If it leaks, make a new
      key at desmos.com/my-api and paste the new one. The free key is for personal, non-commercial use; Desmos may end free keys at any time.</div>
    <h4>Good to know</h4>
    <ul>
      <li>Desmos turns tools on <b>per key</b>: if your key lacks 3D or Geometry, the block says so — ask Desmos, or use another tool.</li>
      <li>It needs the internet. Each graph also keeps a <b>picture</b> in the note, so reading, PDF and offline still show it
        (the Scientific / Four-function calculators keep their sums instead).</li>
      <li>No key, or Desmos won't start? Paste a Desmos graph link (desmos.com/calculator/…, /3d/…, /geometry/…) in the box under the block:
        it shows Desmos's own embed view.</li>
      <li><b>📷 Picture</b> (in the block's strip) keeps the view exactly as it looks now; later changes don't replace it
        (<b>Auto</b> on: the picture follows every change again). The picture never contains Desmos's "Trial Key" notice —
        on the live graph that notice closes with its ✕.</li>
      <li>Desmos's logo stays on the graph, as their terms ask. The matrix calculator and Notebook are not part of Desmos's kit.</li>
      <li>Terms: <a href="https://www.desmos.com/api-terms" target="_blank" rel="noopener">desmos.com/api-terms</a>.</li>
    </ul>
  </div>`;
}
