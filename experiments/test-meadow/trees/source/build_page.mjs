// Builds trees-pilot.html: one self-contained file (three.js, the models and their pictures inside; no internet needed).
//   cd /home/claude/work/meadow && node <this folder>/build_page.mjs
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORK = '/home/claude/work/meadow', OUT = '/home/claude/work/trees/out/';
const esbuild = createRequire(path.join(WORK, 'package.json'))('esbuild');
const FILES = { './oak.json': OUT + 'oak.json', './fir.json': OUT + 'fir.json', './coven_models.json': OUT + 'coven_models.json', './meadow_tex.js': WORK + '/gen/meadow_tex.js' };
const r = await esbuild.build({
  entryPoints: [path.join(HERE, 'page_src.js')], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none',
  nodePaths: [path.join(WORK, 'node_modules')], logLevel: 'warning',
  plugins: [{ name: 'files', setup(b) { b.onResolve({ filter: /^\.\/(oak|fir|coven_models)\.json$|^\.\/meadow_tex\.js$/ }, (a) => ({ path: FILES[a.path] })); } }],
});
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>Trees pilot · the test meadow</title></head><body><script>${js}</script></body></html>`;
const dest = path.resolve(HERE, '..', 'trees-pilot.html');
fs.writeFileSync(dest, html);
console.log('wrote', dest, (html.length / 1048576).toFixed(1), 'MB');
