// Copies Coven's two reference trees (Bur Oak, Spruce) out of his packed Forest Builder models, read only:
//   node extract_coven.mjs   -> /home/claude/work/trees/out/coven_models.json
import { createRequire } from 'module'; import fs from 'fs';
globalThis.window = {}; createRequire(import.meta.url)('/home/claude/chriskizer91-ops/coven-of-the-moon-faire/game/maps/world/tree-models.js');
fs.mkdirSync('/home/claude/work/trees/out', { recursive: true });
fs.writeFileSync('/home/claude/work/trees/out/coven_models.json', JSON.stringify({ oak: window.MAP_TREES.tree_oak, fir: window.MAP_TREES.tree_spruce }));
