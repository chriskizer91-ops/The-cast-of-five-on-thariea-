const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'] });
  const pg = await b.newPage({ viewport: { width: 600, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await pg.goto('file://' + __dirname + '/moonfaire_view.html');
  await pg.waitForFunction('window.READY', null, { timeout: 300000 });
  console.log(await pg.evaluate('Object.keys(window.MF_WITCHES||{})'));
  for (const [who, lv] of [['jester','full'],['jester','lightest'],['io','full'],['fox','full'],['ranger','full']]) {
    try {
      const tri = await pg.evaluate(`show('${who}','${lv}')`); console.log(who, lv, tri, await pg.evaluate('window.ERR||""'));
      for (const [nm,yaw] of [['front',0],['q',0.6],['back',3.1416]]) { await pg.evaluate(`view(${yaw},5.2,0.9)`); await pg.screenshot({ path: `${__dirname}/out/mf_${who}_${lv}_${nm}.png` }); }
      if (who==='jester') { await pg.evaluate(`view(0.4,2.0,1.45)`); await pg.screenshot({ path: `${__dirname}/out/mf_${who}_${lv}_close.png` }); }
    } catch (e) { console.log('fail', who, lv, String(e).slice(0,300)); }
  }
  console.log(errs.slice(0,5)); await b.close();
})();
