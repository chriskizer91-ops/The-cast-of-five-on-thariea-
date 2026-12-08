// cloth lab (scratch): two Kores, old cloth and new cloth, driven alike. node build_lab.mjs
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const SRC = '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/source/';
const { patchCoven } = await import(SRC + 'glide_patches.mjs'); const { patchPanel } = await import(SRC + 'panel_patches.mjs'); const { patchCloth } = await import(SRC + 'cloth_patches.mjs?' + Date.now());
const WORK = '/home/claude/work/meadow', esbuild = createRequire(path.join(WORK, 'package.json'))('esbuild');
const r = await esbuild.build({ entryPoints: [path.join(WORK, 'cloth/lab/lab.js')], nodePaths: [path.join(WORK, 'node_modules')], bundle: true, format: 'iife', write: false, target: 'es2020', logLevel: 'warning',
  plugins: [{ name: 'c', setup(b) { b.onLoad({ filter: /[\\/]world[\\/]source[\\/]kore_face_veil\.js$/ }, (a) => ({ contents: patchPanel('kore_face_veil.js', fs.readFileSync(a.path, 'utf8')), loader: 'text' })); b.onLoad({ filter: /[\\/]work[\\/]meadow[\\/]coven[\\/][^\\/]+\.js$/ }, (a) => { const f = path.basename(a.path); return { contents: patchPanel(f, patchCoven(f, patchCloth(f, fs.readFileSync(a.path, 'utf8')))), loader: 'text' }; }); } }] });
fs.writeFileSync(path.join(WORK, 'cloth/lab/lab.html'), '<!doctype html><meta charset="utf-8"><style>html,body{margin:0;overflow:hidden;background:#000}</style><body><script>' + r.outputFiles[0].text.replace(/<\/script/g, '<\\/script') + '</script>');
console.log('lab built', (fs.statSync(path.join(WORK, 'cloth/lab/lab.html')).size / 1e6).toFixed(1), 'MB');
