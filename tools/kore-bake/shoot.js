// node shoot.js outdir port [nophone] [viewerIndex]
// Renders Kore.glb at the turnaround's three angles (lit, unlit and outline mask) and the phone-size viewer shot.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const out = process.argv[2]; const port = process.argv[3] || 8765;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 600, height: 900 } }); const errs = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://localhost:${port}/tools/kore-bake/cmp.html`); await p.waitForFunction('window.ready');
  const tris = await p.evaluate(`load('../../assets/3d/characters/Kore.glb')`);
  for (const v of ['front', 'side', 'back']) for (const m of ['lit', 'unlit', 'mask']) {
    const d = await p.evaluate(`shot('${v}','${m}')`); fs.writeFileSync(path.join(out, `g_${v}_${m}.png`), Buffer.from(d.split(',')[1], 'base64'));
  }
  console.log('game triangles', tris, 'errors', JSON.stringify(errs));
  if (process.argv[4] !== 'nophone') {
    const ph = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 }); const e2 = [];
    ph.on('pageerror', e => e2.push(String(e))); ph.on('console', m => { if (m.type() === 'error') e2.push(m.text()); });
    await ph.goto(`http://localhost:${port}/items-viewer.html?set=characters&still&yaw=0.45&i=` + (process.argv[5] || 0));
    await ph.waitForFunction('document.body.dataset.ready === "1"', null, { timeout: 120000 });
    await ph.waitForTimeout(500); await ph.screenshot({ path: path.join(out, 'phone.png') });
    console.log('phone errors', JSON.stringify(e2));
  }
  await b.close();
})();
