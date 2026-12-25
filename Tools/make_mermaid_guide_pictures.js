// make_mermaid_guide_pictures.js — draws the "?" box's Mermaid examples (Notes/Blocks/Mermaid/mermaid_guide.js)
// once and saves each as Notes/Blocks/Mermaid/Guide_Pictures/<key>.svg (key = mermaidKey(code)), so the Help box
// only shows files and never loads Mermaid (owner, 2026-12-25). Run it after changing an example:
//   python3 -m http.server 8765 --bind 127.0.0.1      (in the repo, in another terminal)
//   node Tools/make_mermaid_guide_pictures.js            (needs Playwright; old pictures no longer used are removed)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const dir = path.join(__dirname, '..', 'Notes', 'Blocks', 'Mermaid', 'Guide_Pictures');
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8765/');
  const pics = await page.evaluate(async () => {
    const { mermaidDraw, mermaidKey } = await import('/Notes/Blocks/Mermaid/mermaid_engine.js');
    const { MERMAID_GUIDE } = await import('/Notes/Blocks/Mermaid/mermaid_guide.js');
    const out = [];
    for (const [name, , code] of MERMAID_GUIDE) out.push({ name, key: mermaidKey(code), ...(await mermaidDraw(code)) });
    return out;
  });
  await browser.close();
  const keep = new Set();
  pics.forEach((p) => {
    if (!p.svg) { console.log(`NOT DRAWN  ${p.name}: ${p.error}`); return; }
    fs.writeFileSync(path.join(dir, `${p.key}.svg`), p.svg);
    keep.add(`${p.key}.svg`);
    console.log(`saved  ${p.key}.svg  ${p.name}`);
  });
  fs.readdirSync(dir).filter(f => f.endsWith('.svg') && !keep.has(f)).forEach((f) => { fs.unlinkSync(path.join(dir, f)); console.log(`removed ${f}`); });
})();
