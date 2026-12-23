// make_three_guide_pictures.js — runs the "?" box's 3D examples (Notes/Blocks/Three_D/three_guide.js) once
// and saves each picture as Notes/Blocks/Three_D/Guide_Pictures/<key>.webp (key = threeCodeKey(code)), so the
// Help box only shows files (owner, 2026-12-24). Run it after changing an example:
//   python3 -m http.server 8765 --bind 127.0.0.1      (in the repo, in another terminal)
//   node tools/make_three_guide_pictures.js           (needs Playwright; unused old pictures are removed)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const dir = path.join(__dirname, '..', 'Notes', 'Blocks', 'Three_D', 'Guide_Pictures');
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  await page.goto('http://127.0.0.1:8765/');
  const pics = await page.evaluate(async () => {
    const { startThreeView } = await import('/Notes/Blocks/Three_D/three_frame.js');
    const { threeCodeKey } = await import('/Notes/Blocks/Three_D/three_block.js');
    const { THREE_GUIDE } = await import('/Notes/Blocks/Three_D/three_guide.js');
    const out = [];
    for (const [name, , code] of THREE_GUIDE) {
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:0;top:0;width:480px;height:300px;z-index:99999';
      document.body.appendChild(host);
      const shot = await new Promise((resolve) => {
        const v = startThreeView(host, { code,
          onError: msg => resolve({ error: msg }),
          onReady: () => setTimeout(async () => { const s = await v.snapshot(); v.stop(); resolve(s); }, 1500) });
        setTimeout(() => resolve({ error: 'timed out' }), 30000);
      });
      host.remove();
      out.push({ name, key: threeCodeKey(code), ...shot });
    }
    return out;
  });
  await browser.close();
  const keep = new Set();
  pics.forEach((p) => {
    if (!p.dataUrl) { console.log(`NOT MADE  ${p.name}: ${p.error || 'no picture'}`); return; }
    fs.writeFileSync(path.join(dir, `${p.key}.webp`), Buffer.from(p.dataUrl.split(',')[1], 'base64'));
    keep.add(`${p.key}.webp`);
    console.log(`saved  ${p.key}.webp  ${p.name}`);
  });
  fs.readdirSync(dir).filter(f => f.endsWith('.webp') && !keep.has(f)).forEach((f) => { fs.unlinkSync(path.join(dir, f)); console.log(`removed ${f}`); });
})();
