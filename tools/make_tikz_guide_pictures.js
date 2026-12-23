// make_tikz_guide_pictures.js — draws the "?" box's TikZ examples (Notes/Blocks/TikZ/tikz_guide.js) once
// and saves each as Notes/Blocks/TikZ/Guide_Pictures/<key>.svg (key = tikzKey(code)), so the Help box
// only shows files and never runs the engine (owner, 2026-12-24). Run it after changing an example:
//   python3 -m http.server 8765 --bind 127.0.0.1      (in the repo, in another terminal)
//   node tools/make_tikz_guide_pictures.js            (needs Playwright; old pictures no longer used are removed)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const dir = path.join(__dirname, '..', 'Notes', 'Blocks', 'TikZ', 'Guide_Pictures');
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8765/');
  const pics = await page.evaluate(async () => {
    const { tikzDraw, tikzKey } = await import('/Notes/Blocks/TikZ/tikz_engine.js');
    const { TIKZ_GUIDE } = await import('/Notes/Blocks/TikZ/tikz_guide.js');
    const out = [];
    for (const [name, , code] of TIKZ_GUIDE) out.push({ name, key: tikzKey(code), ...(await tikzDraw(code)) });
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
