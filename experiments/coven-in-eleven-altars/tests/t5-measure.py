# Where do the triangles go? One fixed view (and one view across the valley), measured per category.
# Method: the page draws itself as normal; then, inside ONE paused moment (one synchronous script run, so the
# game cannot move between steps), we draw the scene again ourselves:
#   - everything on            -> scene total (renderer.info counts every draw)
#   - only one category on     -> that category's own triangles / draw calls
#   - everything but one       -> the drop when that category is hidden
# The game's own frame (scene + glow/bloom + output passes) is captured by wrapping renderer.info.reset,
# which the game calls right before composer.render(), so the snapshot is one whole real frame.
# Grass density: each grass tile is one copy of a patch of N blades (15 index entries per blade);
# we draw only the first 70% / 50% of the blades with geometry.setDrawRange (the blades are scattered
# randomly inside the patch, so the first X% is an even thinning).
import sys, time, json
from playwright.sync_api import sync_playwright
base = 'file:///home/claude/exp/out/altars-x-coven.html'
MODES = sys.argv[1:] or ['ea', 'full']

JS_SETUP = r"""() => {
  const g = __G(), R = g.renderer, sc = g.scene, W = g.world;
  window.__last = null; const orig = R.info.reset.bind(R.info);
  R.info.reset = () => { window.__last = { tri: R.info.render.triangles, calls: R.info.render.calls, points: R.info.render.points, lines: R.info.render.lines }; orig(); };
  // ---- label every top-level object in the scene
  const lab = new Map(), top = o => { while (o && o.parent && o.parent !== sc) o = o.parent; return o && o.parent === sc ? o : null; };
  const set = (o, l) => { const t = top(o); if (t && !lab.has(t)) lab.set(t, l); };
  set(W.sky, 'sky'); set(W.terrain, 'ground (terrain)'); set(W.gNear.mesh, 'grass near'); set(W.gFar.mesh, 'grass far'); set(W.fl.mesh, 'flowers');
  const KL = { oak: 'trees', birch: 'trees', willow: 'trees', pine: 'trees', thorn: 'trees', cap: 'giant mushrooms', rock: 'rocks, stones, crystals', stone: 'rocks, stones, crystals', crystal: 'rocks, stones, crystals', bush: 'bushes and ferns', fern: 'bushes and ferns', shroom: 'small mushrooms', lily: 'lily pads' };
  for (const [k, kind] of Object.entries(W.kinds)) kind.meshes.forEach((m, l) => { lab.set(m, KL[k]); m.userData.t5 = k + ' LOD' + l; });
  for (const c of sc.children) {
    if (c.isPoints && c.material === W.ffMat) lab.set(c, 'fireflies (points)');
    else if (c.isPoints && c.renderOrder === 5) lab.set(c, 'spell particles (points)');
    else if (c.isMesh && c.renderOrder === 2 && c.geometry.type === 'PlaneGeometry' && c.geometry.parameters && c.geometry.parameters.width === 2000) lab.set(c, 'water');
  }
  // witches: the player and ally root objects (their witch model + trinkets parented to it)
  for (const w of [g.player, g.ally]) { set(w.m.root, 'witches'); }
  for (const c of sc.children) if (/^(io|kore|jester)(-coven|-fx)$/.test(c.name)) lab.set(c, 'witches'); // Coven Kore's cloth pieces hang off the scene root as 'jester-fx'
  // everything else: whichever game system holds a reference to it
  const owners = [['blades', 'witch blades & spell effects'], ['hour', 'witch blades & spell effects'], ['creatures', 'creatures (foes and animals)'], ['wraiths', 'creatures (foes and animals)'],
    ['spires', 'spires, star, altars'], ['star', 'spires, star, altars'], ['altars', 'spires, star, altars'], ['landmarks', 'landmarks (set pieces)'], ['edges', 'valley edge / far scenery'],
    ['field', 'other'], ['solids', 'other'], ['airship', 'other']];
  const seen = new Set();
  const walk = (v, l, d) => { if (!v || typeof v !== 'object' || seen.has(v) || d > 6) return; seen.add(v);
    if (v.isObject3D) { if (v !== sc) set(v, l); return; }
    if (v.isMaterial || v.isBufferGeometry || v.isTexture || ArrayBuffer.isView(v)) return;
    if (v instanceof Map || v instanceof Set) { for (const x of v.values()) walk(x, l, d + 1); return; }
    for (const [k, x] of Object.entries(v)) { if (k === 'scene' || k === 'world' || k === 'parts' || k === 'renderer' || k === 'camera') continue; walk(x, l, d + 1); } };
  for (const [k, l] of owners) if (g[k]) { seen.clear(); walk(g[k], l, 0); }
  // left over: name / place rules (the player-raised and lesser altars carry names; spire domes sit on the spires)
  const SP = g.spires && g.spires.list ? g.spires.list.map(s => s.pos || s.p || s) : [];
  for (const c of sc.children) if (!lab.has(c)) {
    if (c.isLight) lab.set(c, 'lights');
    else if (/altar/i.test(c.name)) lab.set(c, 'spires, star, altars');
    else if (c.isMesh && c.geometry.type === 'SphereGeometry' && [[390, -280], [-430, -230], [110, 470]].some(([x, z]) => Math.hypot(c.position.x - x, c.position.z - z) < 2)) lab.set(c, 'spires, star, altars');
    else lab.set(c, 'other (unclaimed)');
  }
  window.__lab = lab;
  return { shadowMapOn: R.shadowMap.enabled, autoReset: R.info.autoReset, children: sc.children.length };
}"""

JS_MEASURE = r"""() => {
  const g = __G(), R = g.renderer, sc = g.scene, cam = g.camera, lab = window.__lab;
  const draw = () => { R.info.reset(); R.render(sc, cam); const r = R.info.render; return { tri: r.triangles, calls: r.calls, points: r.points }; };
  const frame = window.__last;
  const kids = sc.children, vis0 = kids.map(c => c.visible);
  const cats = [...new Set([...lab.values()])];
  const all = draw();
  const only = {}, drop = {};
  for (const cat of cats) {
    kids.forEach((c, i) => c.visible = vis0[i] && lab.get(c) === cat); only[cat] = draw();
    kids.forEach((c, i) => c.visible = vis0[i] && lab.get(c) !== cat); const d = draw(); drop[cat] = { tri: all.tri - d.tri, calls: all.calls - d.calls };
  }
  kids.forEach((c, i) => c.visible = vis0[i]);
  // per tree/prop kind: instances on screen at each detail level and triangles each
  const kinds = {}; for (const [k, kind] of Object.entries(g.world.kinds)) kinds[k] = { onScreen: kind.meshes.map(m => m.count), trisEach: kind.tris, total: kind.items.length };
  const W = g.world;
  const grass = { nearTiles: W.gNear.mesh.geometry.instanceCount, farTiles: W.gFar.mesh.geometry.instanceCount, flowerTiles: W.fl.mesh.geometry.instanceCount,
    bladesPerNearTile: W.gNear.blades, bladesPerFarTile: W.gFar.blades, nearR: W.Q.grassR0, farR: W.Q.grassR1, flowerR: W.Q.flowerR, treeD: W.Q.treeD, smallD: W.Q.smallD,
    estVisibleNear: W.viewGrass };
  const unclaimed = kids.filter(c => c.visible && lab.get(c) === 'other (unclaimed)').map(c => { let t = 0; c.traverse(m => { if (m.isMesh && m.visible) { const G = m.geometry; t += (G.index ? G.index.count : G.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); } }); return [c.type, c.name, Math.round(t), c.position.toArray().map(Math.round)]; });
  const neverCulled = {}; kids.forEach(c => { if (!c.visible) return; const l = lab.get(c); c.traverse(m => { if (m.isMesh && m.visible && !m.frustumCulled) { const G = m.geometry; neverCulled[l] = (neverCulled[l] || 0) + (G.index ? G.index.count : G.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : (G.isInstancedBufferGeometry ? G.instanceCount : 1)); } }); });
  const witches = { io: g.player.m.tris || 0, kore: g.ally.m.tris || 0 };
  return { frame, all, only, drop, kinds, grass, witches, unclaimed, neverCulled, cam: cam.position.toArray().map(v => +v.toFixed(1)) };
}"""

JS_GRASS = r"""() => {
  const g = __G(), R = g.renderer, W = g.world, out = {};
  const draw = () => { R.info.reset(); R.render(g.scene, g.camera); return { tri: R.info.render.triangles, calls: R.info.render.calls }; };
  for (const f of [1, 0.7, 0.5, 0.25, 0]) {
    for (const G of [W.gNear, W.gFar]) G.mesh.geometry.setDrawRange(0, Math.round(G.blades * f) * 15);
    out[f] = draw();
  }
  for (const G of [W.gNear, W.gFar]) G.mesh.geometry.setDrawRange(0, Infinity);
  return out;
}"""

import os
RES = '/home/claude/exp/t5/results.json'
results = json.load(open(RES)) if os.path.exists(RES) else {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for mode in MODES:
        pg = b.new_page(viewport={'width': 640, 'height': 400}); pg.set_default_timeout(600000)
        pg.goto(f'{base}?detail={mode}#auto-laptop'); pg.wait_for_function('window.__G && window.__G().S.started', timeout=600000)
        pg.evaluate("document.querySelector('#hud').style.display='none'")
        time.sleep(12)
        setup = pg.evaluate(JS_SETUP); time.sleep(4)
        res = {'setup': setup}
        res['spawn'] = pg.evaluate(JS_MEASURE); print(mode, 'spawn', json.dumps(res['spawn']['all']), flush=True)
        res['spawn_grass'] = pg.evaluate(JS_GRASS); print(mode, 'grass', json.dumps(res['spawn_grass']), flush=True)
        pg.screenshot(path=f'/home/claude/exp/t5/{mode}-spawn.png')
        # second view: camera lifted 25 m over the witches, looking north-west across the valley toward the lake
        pg.evaluate("""() => { const g = __G(), P = g.player.pos; g.S.shot = { p: [P.x, P.y + 25, P.z], l: [-270, 5, 210] }; }""")
        time.sleep(15)
        res['across'] = pg.evaluate(JS_MEASURE); print(mode, 'across', json.dumps(res['across']['all']), flush=True)
        res['across_grass'] = pg.evaluate(JS_GRASS)
        pg.screenshot(path=f'/home/claude/exp/t5/{mode}-across.png')
        results[mode] = res; pg.close()
    b.close()
json.dump(results, open(RES, 'w'), indent=1)
print('DONE')
