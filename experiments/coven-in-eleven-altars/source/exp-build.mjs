// Builds the experiment page: Eleven Altars' home valley, as its own build.mjs makes it, with Coven's Io and Kore in place
// of its own witches. Nothing in Eleven Altars or Coven is changed: this works on copies, and the swaps happen while bundling.
import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';

const SRC = path.resolve('src'), XP = '/home/claude/exp/xp';
const MAIN_PATCHES = [
  ["function cast(w, forced) {\n", "function cast(w, forced) {\n  if (window.COVEN && window.COVEN.cast(w, 'cast')) return;\n"],
  ["function special(w) {\n", "function special(w) {\n  if (window.COVEN && window.COVEN.cast(w, 'special')) return;\n"],
  ["function ultimate(w) {\n", "function ultimate(w) {\n  if (window.COVEN && window.COVEN.cast(w, 'great')) return;\n"],
  ["player = W.io; ally = W.kore;", "player = W.io; ally = W.kore; window.__EA = { get player() { return player; }, get ally() { return ally; }, get camera() { return camera; }, W };"],
];
const swap = {
  name: 'coven-swap',
  setup(b) {
    // main.js asks for ./chars.js: it gets the bridge instead (the bridge itself still reaches the real one by its full path)
    b.onResolve({ filter: /^\.\/chars\.js$/ }, (a) => a.importer === path.join(SRC, 'main.js') ? { path: path.join(XP, 'coven_chars.js') } : undefined);
    b.onLoad({ filter: /[\\/]src[\\/]main\.js$/ }, (a) => {
      let s = fs.readFileSync(a.path, 'utf8');
      for (const [from, to] of MAIN_PATCHES) {
        const n = s.split(from).length - 1;
        if (n !== 1) throw new Error('main.js: expected once, found ' + n + ': ' + from.slice(0, 60));
        s = s.replace(from, () => to);
      }
      return { contents: s, loader: 'js', resolveDir: SRC };
    });
    // Coven's files come in as plain text, run by the bridge in the page's global scope
    b.onLoad({ filter: /[\\/]exp[\\/]coven[\\/][^\\/]+\.js$/ }, (a) => ({ contents: fs.readFileSync(a.path, 'utf8'), loader: 'text' }));
    // the bridge's imports resolve against Eleven Altars' node_modules
    b.onResolve({ filter: /^three(\/.*)?$/ }, (a) => a.importer.startsWith(XP) ? { path: path.resolve('node_modules', a.path === 'three' ? 'three/build/three.module.js' : a.path) } : undefined);
  },
};
const r = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none', plugins: [swap] });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
let html = fs.readFileSync('src/index.html', 'utf8');
html = html.replace(/<title>([^<]*)<\/title>/, '<title>Coven witches in Eleven Altars (experiment)</title>');
html = html.split('/*BUNDLE*/').join(js);
fs.mkdirSync('/home/claude/exp/out', { recursive: true });
fs.writeFileSync('/home/claude/exp/out/altars-x-coven.html', html);
console.log('built altars-x-coven.html', (html.length / 1024 / 1024).toFixed(1), 'MB');
