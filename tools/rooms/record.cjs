// A short film of Pip walking the plaza, made by stepping the game one frame at a time (headless Chrome is too slow
// to film in real time). Upright phone, real touches on the stick and the button.
//   node tools/rooms/record.cjs [play/harbor-plaza.html] [out.mp4]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os'), { execSync } = require('child_process');
const PAGE = path.resolve(process.argv[2] || 'play/harbor-plaza.html');
const OUT = path.resolve(process.argv[3] || 'docs/rooms/harbor-plaza/walk.mp4');
const FPS = 15, W = 412, H = 915;
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-'));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => { history.replaceState = () => { throw new Error('no'); }; history.pushState = () => { throw new Error('no'); }; });
  await page.goto('file://' + PAGE + '?fixed=1');
  await page.waitForFunction(() => window.__room, null, { timeout: 120000 });
  await page.evaluate(() => window.__room.pause(true));
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  let n = 0;
  const frame = async () => { await page.evaluate((d) => window.__room.advance(d), 1 / FPS); await page.screenshot({ path: path.join(dir, String(n++).padStart(4, '0') + '.png') }); };
  const ox = 90, oy = H - 230;
  async function walkTo([u, v], push = 1, maxSecs = 12) {
    await touch('touchStart', ox, oy);
    for (let t = 0; t < maxSecs; t += 1 / FPS) {
      const i = await page.evaluate(([u, v]) => { const R = window.__room, t = R.pc.floorAt(u, v), p = R.hero.root.position, a = R.toScreen(p.clone()), b = R.toScreen(t); return { d: Math.hypot(t.x - p.x, t.z - p.z), dx: b.x - a.x, dy: b.y - a.y }; }, [u, v]);
      if (i.d < 0.3) break;
      const L = Math.hypot(i.dx, i.dy) || 1, k = 52 * (i.d < 0.8 ? 0.45 : push);
      await touch('touchMove', ox + i.dx / L * k, oy + i.dy / L * k);
      await frame();
    }
    await touch('touchEnd');
  }
  const still = async (s) => { for (let t = 0; t < s; t += 1 / FPS) await frame(); };
  const tap = async () => { await touch('touchStart', W - 60, H - 68); await touch('touchEnd'); };
  await still(1.2);
  await walkTo([1000, 520], 1); await walkTo([760, 470], 0.6); await still(0.4);
  await walkTo([520, 640], 1); await still(0.4);
  await tap(); await still(2.2); await tap(); await still(2.4); await tap(); await still(2.0); await tap(); await still(0.4);
  await walkTo([330, 760], 1); await walkTo([175, 800], 0.7); await walkTo([160, 838], 0.5); await still(1.2);
  await walkTo([600, 760], 1); await still(0.6);
  await b.close();
  execSync(`ffmpeg -y -loglevel error -framerate ${FPS} -i ${dir}/%04d.png -vf "scale=412:-2" -c:v libx264 -pix_fmt yuv420p -crf 26 -movflags +faststart "${OUT}"`);
  console.log(OUT, n, 'frames', (fs.statSync(OUT).size / 1e6).toFixed(2), 'MB');
})().catch((e) => { console.error(e); process.exit(1); });
