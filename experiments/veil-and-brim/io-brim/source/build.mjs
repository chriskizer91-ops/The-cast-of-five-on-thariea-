// build.mjs: makes io-brim.html, the one self-contained page, from viewer.src.html.
// Each <script src="..."> in the page is replaced by the file's own text, so the page loads nothing from outside itself.
//   node build.mjs            (paths below say where each file is read from)
// Coven of the Moon Faire's files are only read. io_plus.js is made by Coven's own tools/make-io.mjs (see make-io.mjs here).
import fs from 'fs';
import path from 'path';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const COVEN = process.env.COVEN || '/home/claude/chriskizer91-ops/coven-of-the-moon-faire';
const WORK = process.env.WORK || '/home/claude/work/io/src';           // where make-io.mjs wrote io_plus.js
const FROM = {
  'three.r128.min.js': path.join(COVEN, 'game/lib/three.r128.min.js'),
  'io_tex.js': path.join(COVEN, 'game/witches/io/io_tex.js'),
  'io_plus.js': path.join(WORK, 'io_plus.js'),
  'io_brim.js': path.join(HERE, 'io_brim.js'),
};
let html = fs.readFileSync(path.join(HERE, 'viewer.src.html'), 'utf8'), n = 0;
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, name) => {
  if (!FROM[name]) throw new Error('no source for ' + name);
  n++; return '<script>/* ' + name + ' */\n' + fs.readFileSync(FROM[name], 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>';
});
if (/<script[^>]+src=|<link[^>]+href=|url\(\s*['"]?https?:/i.test(html)) throw new Error('the page still reaches outside itself');
const out = path.join(HERE, '..', 'io-brim.html');
fs.writeFileSync(out, html);
console.log(path.basename(out), (html.length / 1048576).toFixed(2) + ' MB,', n, 'files put inside');
