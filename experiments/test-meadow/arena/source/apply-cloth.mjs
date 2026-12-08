// apply-cloth.mjs: Experiment (cloth, Dec 8, 2026): puts Kore's new cloth into the arena's own changed copy of her model,
// coven-changes/jester_kit.js, by running the meadow's patch list (world/source/cloth_patches.mjs) over it. Run it ONCE on a
// file that does not carry the change yet (it stops if the text it looks for is not there exactly once):
//   node apply-cloth.mjs            then   sh build.sh
// The file as it was before is kept at /home/claude/work/meadow/cloth/before/arena-source/coven-changes/jester_kit.js.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const { patchCloth } = await import(path.resolve(HERE, '..', '..', 'world', 'source', 'cloth_patches.mjs'));
const f = path.join(HERE, 'coven-changes', 'jester_kit.js'), src = process.argv[2] || f;
const before = fs.readFileSync(src, 'utf8');
if (before.includes('Experiment (cloth)')) { console.error('this file already carries the cloth change; start from the copy without it (give its path)'); process.exit(1); }
const after = patchCloth('jester_kit.js', before);
fs.writeFileSync(f + '.new', after); fs.renameSync(f + '.new', f);
console.log('cloth change written into', f, before.length, '->', after.length, 'bytes;', (after.match(/Experiment \(cloth\)/g) || []).length, 'marks');
