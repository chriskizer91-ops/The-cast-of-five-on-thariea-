// build.mjs: packs the home valley into one HTML file Chris can open on his phone: Eleven Altars' land (game/ea/),
// our party and fight code (game/world/, game/room/hero.js, game/anim/), three.js 0.187, and Pip, Io and Kore with
// their idle, walk and run and their fight moves (battle stance, plain attack, hurt, win). Nothing loads from the internet, and it works opened straight from Downloads.
//
//   (once) npm install --prefix tools/world
//   node tools/world/build.mjs                 -> play/home-valley.html
//   node tools/world/build.mjs out.html        -> any file
// Add ?stats=1 to the page for a line of numbers (frames a second, triangles), ?q=phone or ?q=laptop to pick the detail.
import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'play/home-valley.html'));

const r = await esbuild.build({
  stdin: { contents: "import { start } from './game/world/main.js'; start().catch((e) => window.__oops('loading', e));", resolveDir: ROOT, loader: 'js' },
  bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none',
  nodePaths: [path.join(ROOT, 'tools/world/node_modules')], logLevel: 'warning',
});
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');

// the heroes: each one's model and only the moves the land needs: idle, walk, her run as 'jog', and for the stand-in
// fight (game/world/encounter.js) her battle stance, plain attack, hurt and win
const FIGHT = { Kore: ['battle', 'g_rebuke', 'hurt_dust', 'win'], Io: ['battle', 'starbolt', 'hurt', 'win'], Pip: ['battle', 'attack', 'hurt', 'win'] };
const heroes = {};
for (const name of ['Kore', 'Io', 'Pip']) {
  const anims = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/3d/anims/' + name + '.anims.json'), 'utf8'));
  const run = anims.moves.jog || anims.moves.run;          // Kore's is called run; Io's and Pip's jog
  const keep = { idle: anims.moves.idle, walk: anims.moves.walk, jog: run };
  for (const k of FIGHT[name]) { if (!anims.moves[k]) throw new Error(name + ' has no move ' + k); keep[k] = anims.moves[k]; }
  anims.moves = keep;
  heroes[name] = { glb: fs.readFileSync(path.join(ROOT, 'assets/3d/characters/' + name + '.glb')).toString('base64'), anims };
}
let html = fs.readFileSync(path.join(ROOT, 'tools/world/home-valley.src.html'), 'utf8');
html = html.replace('<!--HEROES-->', () => '<script>window.__HEROES=' + JSON.stringify(heroes) + ';</script>');
html = html.split('/*BUNDLE*/').join(js);
// saves: only our own names. This page saves nothing yet; make sure nothing of Eleven Altars' saving came along.
const theirs = html.match(/eleven-altars\.[a-z]+/g);
if (theirs) console.warn('warning: the page mentions Eleven Altars save names:', [...new Set(theirs)].join(', '));
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
console.log(path.relative(ROOT, OUT), (fs.statSync(OUT).size / 1e6).toFixed(2), 'MB');
