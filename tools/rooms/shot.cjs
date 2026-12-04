// Open the packed room page in headless Chrome, the way a phone would open it from Downloads, and take pictures.
//   node tools/rooms/shot.cjs <page.html> <out.png> [width height dpr] [query] [script.js]
// The optional script runs in the page after it loads (it can drive window.__room) and may return a wait in ms.
// history.replaceState / pushState are made to throw first: a file opened from Android's Downloads (content://) cannot
// change its address, and an earlier page went blank because of exactly that.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const [page0, out, W = '1672', H = '941', DPR = '1', query = '', script = ''] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const ctx = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: +DPR, hasTouch: true, isMobile: +W < +H });
  const page = await ctx.newPage();
  await page.addInitScript(() => { history.replaceState = () => { throw new Error('no replaceState here'); }; history.pushState = () => { throw new Error('no pushState here'); }; });
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto('file://' + path.resolve(page0) + (query ? '?' + query : ''));
  await page.waitForFunction(() => window.__room || (document.getElementById('err') && !document.getElementById('err').hidden), null, { timeout: 120000 });
  if (script) { const wait = await page.evaluate(fs.readFileSync(script, 'utf8')); if (wait) await page.waitForTimeout(wait); }
  else await page.waitForTimeout(1500);
  await page.screenshot({ path: out });
  const err = await page.evaluate(() => { const e = document.getElementById('err'); return e && !e.hidden ? e.textContent : ''; });
  console.log(JSON.stringify({ out, err, logs: logs.slice(-12) }));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
