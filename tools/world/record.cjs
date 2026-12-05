// record.cjs: a short film of Kore, Io and Pip walking the home valley, made by stepping the game one frame at a time
// (the test browser is too slow to film in real time). Upright phone, real touches on the stick and a drag to turn.
//   node tools/world/record.cjs [play/home-valley.html] [out.mp4]
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const path = require('path'), fs = require('fs'), os = require('os'), { execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../..');
const PAGE = path.resolve(process.argv[2] || path.join(ROOT, 'play/home-valley.html'));
const OUT = path.resolve(process.argv[3] || path.join(ROOT, 'docs/world/home-valley/walk.mp4'));
const FPS = 15, W = 412, H = 915;
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-'));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => { history.replaceState = () => { throw new Error('no'); }; history.pushState = () => { throw new Error('no'); }; });
  await page.goto('file://' + PAGE + '?fixed=1&keep=1');
  await page.waitForFunction(() => window.__world, null, { timeout: 300000 });
  await page.evaluate(() => window.__world.hold(true));
  const cdp = await ctx.newCDPSession(page);
  const pts = {};
  const send = async (type) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: Object.values(pts) }); await page.waitForTimeout(40); };
  let n = 0;
  const frame = async () => { await page.evaluate(() => window.__world.advance(1 / 30, 2)); await page.screenshot({ path: path.join(dir, String(n++).padStart(4, '0') + '.png'), timeout: 180000 }); };
  const ox = 100, oy = H - 220, R = 52;
  const stick = async (dx, dy) => { const had = !!pts[1]; pts[1] = { x: ox + dx * R, y: oy + dy * R, id: 1 }; if (!had) { const p = pts[1]; pts[1] = { x: ox, y: oy, id: 1 }; await send('touchStart'); pts[1] = p; } await send('touchMove'); };
  const letGo = async () => { delete pts[1]; await send('touchEnd'); };
  const hold = async (s) => { for (let t = 0; t < s; t += 1 / FPS) await frame(); };
  async function drag(px, secs) {   // right thumb: drag across the right half to turn the camera
    const steps = Math.round(secs * FPS); pts[2] = { x: 330, y: 420, id: 2 }; await send('touchStart');
    for (let i = 1; i <= steps; i++) { pts[2] = { x: 330 - px * i / steps, y: 420, id: 2 }; await send('touchMove'); await frame(); }
    delete pts[2]; await send('touchEnd');
  }
  await hold(1.0);                                  // standing at the start
  await stick(0, -0.45); await hold(2.0);           // a gentle walk
  await stick(0, -1); await hold(3.5);              // a run; Io and Pip follow along her trail
  await stick(0.55, -0.85); await hold(3.0);        // bearing right: the camera swings round behind her
  await stick(0, -1); await hold(2.5);
  await letGo(); await hold(1.6);                   // stop: they stop in a line behind her
  await drag(-170, 2.2);                            // turn the camera to look back at them
  await hold(0.8);
  await stick(0, 1); await hold(2.2);               // run back toward the camera, through the line
  await letGo(); await hold(1.2);
  await b.close();
  execSync(`ffmpeg -y -loglevel error -framerate ${FPS} -i ${dir}/%04d.png -vf "scale=412:-2" -c:v libx264 -pix_fmt yuv420p -crf 26 -movflags +faststart "${OUT}"`);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(path.relative(ROOT, OUT), n, 'frames', (fs.statSync(OUT).size / 1e6).toFixed(2), 'MB');
})().catch((e) => { console.error(e); process.exit(1); });
