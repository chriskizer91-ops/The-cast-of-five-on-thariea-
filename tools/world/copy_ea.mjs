// copy_ea.mjs: copies the Eleven Altars files our land pages use into game/ea/, and only those.
//
//   node tools/world/copy_ea.mjs [path to a read-only Eleven Altars clone]
//
// It asks the bundler which of Eleven Altars' files game/world/main.js really reaches (esbuild's metafile), then copies
// exactly those, keeping their folders, and writes game/ea/COPIED.md (the source commit and the list). Eleven Altars
// itself is only read, never written. Run it again to refresh the copy from a newer Eleven Altars.
import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const EA = path.resolve(process.argv[2] || '/home/user/chriskizer91-ops/eleven-altars');
const SRC = path.join(EA, 'game/src'), OUT = path.join(ROOT, 'game/ea');
const NODE = path.join(ROOT, 'tools/world/node_modules');

// game/world/*.js import '../ea/x.js'; here those land in Eleven Altars' own game/src
const fromEA = {
  name: 'from-ea',
  setup(b) {
    b.onResolve({ filter: /^\.\.\/ea\// }, (a) => a.importer.startsWith(path.join(ROOT, 'game/world')) ? { path: path.join(SRC, a.path.slice(6)) } : undefined);
  },
};
const r = await esbuild.build({ entryPoints: [path.join(ROOT, 'game/world/main.js')], bundle: true, write: false, format: 'esm', metafile: true,
  nodePaths: [NODE], plugins: [fromEA], logLevel: 'warning' });
const used = Object.keys(r.metafile.inputs).map((p) => path.resolve(p)).filter((p) => p.startsWith(SRC + path.sep)).sort();
fs.rmSync(OUT, { recursive: true, force: true });
let bytes = 0;
for (const f of used) {
  const to = path.join(OUT, path.relative(SRC, f));
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(f, to); bytes += fs.statSync(f).size;
}
let commit = '?';
try { commit = execSync('git -C "' + EA + '" log -1 --format="%h %ad %s" --date=short').toString().trim(); } catch (e) { /* not a git clone */ }
const list = used.map((f) => '- `' + path.relative(SRC, f) + '` (' + (fs.statSync(f).size / 1e6).toFixed(2) + ' MB)').join('\n');
fs.writeFileSync(path.join(OUT, 'COPIED.md'), `# Copied from Eleven Altars

These files are Eleven Altars' own (\`game/src/\` in Chris's Eleven Altars repo), copied unchanged by
\`tools/world/copy_ea.mjs\`. Only the files the land pages really use are here (the bundler's own list).
Eleven Altars itself is read only: never write there. To refresh from a newer Eleven Altars, run the script again.

Source commit: ${commit}

Changed lines: none. Everything that differs (our heroes, the party, the controls, the camera, who notices whom, our
turn-based fight in place of its real-time combat) lives in \`game/world/\`, which uses these files as they are. The
beasts' fight moves are its creatures2 Animator (\`creatures2/common/anim.js\`), played on the home valley's M7 beasts.

${used.length} files, ${(bytes / 1e6).toFixed(1)} MB:

${list}
`);
console.log('copied', used.length, 'files,', (bytes / 1e6).toFixed(1), 'MB from', commit);
