// Builds the test meadow: one self-contained HTML file, test-meadow.html (opens offline).
//   cd /home/claude/work/meadow && node <this folder>/build.mjs
// Needs: /home/claude/work/meadow/node_modules (three 0.187, esbuild, three-mesh-bvh: Eleven Altars' own versions),
// Coven's witch files copied to /home/claude/work/meadow/coven/ (with io_plus.js made by Coven's make-io, and the two
// add-ons io_brim.js and kore_face_veil.js), and the small ground textures (make_tex.py).
// Eleven Altars' and Coven's files are read where they are and never written: the few changes to Eleven Altars' files
// (meadow_patches.mjs) are made while bundling, each found exactly once or the build stops.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { PATCHES } from './meadow_patches.mjs';
import { patchCoven } from './glide_patches.mjs';      // Experiment (glide): the flying pose, added to the copies of Coven's witch files
import { patchCloth } from './cloth_patches.mjs';      // Experiment (cloth): Kore's fabric worked out a cheaper way (the old way stays: ?korecloth=old)
import { patchPanel } from './panel_patches.mjs';      // Experiment (panel): the test panel's stopwatches and freeze switches, in the same copies

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORK = '/home/claude/work/meadow';
const esbuild = createRequire(path.join(WORK, 'package.json'))('esbuild');
const EA = '/home/claude/chriskizer91-ops/io-and-kore-lighting-the-alters-/game/src';
const OUT = path.resolve(HERE, '..', 'test-meadow.html');
if (!fs.existsSync(path.join(WORK, 'gen', 'meadow_tex.js'))) execFileSync('python3', ['-I', path.join(HERE, 'make_tex.py')], { stdio: 'inherit' });

const plugin = {
  name: 'meadow',
  setup(b) {
    // the ground textures, made by make_tex.py
    b.onResolve({ filter: /^\.\/meadow_tex\.js$/ }, () => ({ path: path.join(WORK, 'gen', 'meadow_tex.js') }));
    // Experiment: the patches to Eleven Altars' files (meadow_patches.mjs)
    const byFile = {}; for (const [f, a, c] of PATCHES) (byFile[f] = byFile[f] || []).push([a, c]);
    b.onLoad({ filter: /io-and-kore-lighting-the-alters-[\\/]game[\\/]src[\\/](world|landmarks)\.js$/ }, (a) => {
      let s = fs.readFileSync(a.path, 'utf8'); const f = path.basename(a.path);
      for (const [from, to] of byFile[f] || []) {
        const n = s.split(from).length - 1;
        if (n !== 1) throw new Error(f + ': expected once, found ' + n + ': ' + from.slice(0, 60));
        s = s.replace(from, () => to);
      }
      return { contents: s, loader: 'js', resolveDir: path.dirname(a.path) };
    });
    // Coven's files come in as plain text and are run by the bridge (coven_chars.js), as in experiment 1
    // Experiment (glide): two of them (jester_kit.js, io_plus.js) get the 'air' pose added to their text on the way in (glide_patches.mjs)
    b.onLoad({ filter: /[\\/]work[\\/]meadow[\\/]coven[\\/][^\\/]+\.js$/ }, (a) => ({ contents: patchPanel(path.basename(a.path), patchCoven(path.basename(a.path), patchCloth(path.basename(a.path), fs.readFileSync(a.path, 'utf8')))), loader: 'text' }));      // Experiment (cloth): first of the three
    // Experiment (Dec 7): the fixed face veil is this folder's own file; it too comes in as plain text for the bridge
    b.onLoad({ filter: /[\\/]world[\\/]source[\\/]kore_face_veil\.js$/ }, (a) => ({ contents: patchPanel('kore_face_veil.js', fs.readFileSync(a.path, 'utf8')), loader: 'text' }));   // Experiment (panel): timed
    // the creatures: only the deer's body is carried (the red deer hind, for step 3); every other creature's data, and
    // Chris's M7 creatures' data, are left out, as Eleven Altars' own build.mjs does for its chapter pages
    const stub = (contents) => ({ contents, loader: 'js' });
    b.onLoad({ filter: /[\\/]src[\\/]m7data\.js$/ }, () => stub('export default {};'));
    b.onLoad({ filter: /[\\/]creatures2[\\/].*\.data\.js$/ }, (a) => /[\\/]common[\\/]deer\.data\.js$/.test(a.path) ? undefined : stub('export default null;'));
    b.onLoad({ filter: /[\\/]src[\\/]edges[\\/]farland_data\.js$/ }, () => stub('export const FARLAND = null;'));
  },
};

const r = await esbuild.build({
  stdin: { contents: "import { boot } from './meadow_play.js'; boot();", resolveDir: HERE, loader: 'js' },
  nodePaths: [path.join(WORK, 'node_modules')], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none',
  plugins: [plugin], metafile: true, logLevel: 'warning',
});
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
// Experiment (step 3, Dec 8): the arena page (arena/arena.html, read where it is, never written) carried as text, for a
// frame made when the first fight starts. Every '<' is written as \u003c, so nothing in it can end the script block.
// The arena reads its switches (?witches=light) from its own address, which a frame made from text does not have: in
// this copy only, that one reading looks first at window.ARENA_Q (set by the meadow). If the line is not found (the arena
// changed), the build goes on and says so: the fights still work, only the switch is not passed on.
const ARENA = path.resolve(HERE, '..', '..', 'arena', 'arena.html');
let arena = fs.readFileSync(ARENA, 'utf8');
{ const from = "const ASK = (k) => { const m = new RegExp('[?&]' + k + '=([a-z]+)').exec(location.search);", n = arena.split(from).length - 1;
  if (n === 1) arena = arena.replace(from, () => "const ASK = (k) => { const m = new RegExp('[?&]' + k + '=([a-z]+)').exec(window.ARENA_Q || location.search); /* Experiment: the test meadow hands its switches in */");
  else console.warn('WARNING: the arena\'s ASK line was found ' + n + ' times: ?witches=light is NOT passed to the arena'); }
const arenaJson = JSON.stringify(arena).replace(/</g, '\\u003c');
const html = fs.readFileSync(path.join(HERE, 'page.html'), 'utf8').split('/*ARENA*/').join(arenaJson).split('/*BUNDLE*/').join(js);
console.log('arena carried:', (arenaJson.length / 1e6).toFixed(2), 'MB of text, from', ARENA, (fs.statSync(ARENA).size / 1e6).toFixed(2), 'MB');
fs.writeFileSync(OUT + '.new', html); fs.renameSync(OUT + '.new', OUT);      // (put in place in one move, so a check that is loading the page never reads half of it)
// what is in it, biggest first (for the report)
const ins = Object.entries(r.metafile.outputs)[0][1].inputs, big = Object.entries(ins).sort((a, b) => b[1].bytesInOutput - a[1].bytesInOutput).slice(0, 14);
fs.writeFileSync(path.join(WORK, 'gen', 'bundle-parts.txt'), big.map(([k, v]) => (v.bytesInOutput / 1048576).toFixed(2) + ' MB  ' + k).join('\n') + '\n');
console.log('built', OUT, (fs.statSync(OUT).size / 1e6).toFixed(1), 'MB');
