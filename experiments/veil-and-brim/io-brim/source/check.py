# check.py: the simple numbers, and "does anything cut through the brim?", measured on the built page (../io-brim.html).
#   python3 -I check.py
# The cut-through check works on her built (rest) pose. The brim is laid out as a height map seen from above; every point
# of her hair, face and glasses (which belong under it) and of her crown's tip and horns (which belong over it) is
# compared with the brim's height at that spot. Hair "above" at brim 0 is hair inside the hat's opening, as built today:
# the number that matters is whether it grows as the brim widens.
import os, json
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.abspath(os.path.join(HERE, '..', 'io-brim.html')) + '?test'
CLEAR = r"""(ws) => {
  const V = window.VIEW, M = V.io.meshes, out = [];
  for (const w of ws) {
    V.set({ brim: w });
    const N = 400, R = 0.34, H = new Float32Array(N * N).fill(NaN);
    const g = M.brim.geometry, p = g.attributes.position.array, ix = g.index.array, uv = g.attributes.uv.array;
    const cell = (x) => (x + R) / (2 * R) * N;
    for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
      const ax = cell(p[a]), az = cell(p[a + 2]), bx = cell(p[b]), bz = cell(p[b + 2]), cx = cell(p[c]), cz = cell(p[c + 2]);
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(N - 1, Math.ceil(Math.max(ax, bx, cx))), z0 = Math.max(0, Math.floor(Math.min(az, bz, cz))), z1 = Math.min(N - 1, Math.ceil(Math.max(az, bz, cz)));
      const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(den) < 1e-12) continue;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den, l3 = 1 - l1 - l2;
        if (l1 < -0.02 || l2 < -0.02 || l3 < -0.02) continue; H[z * N + x] = l1 * p[a + 1] + l2 * p[b + 1] + l3 * p[c + 1]; } }
    const hAt = (x, z) => { const cx = Math.round(cell(x)), cz = Math.round(cell(z)); return cx < 0 || cz < 0 || cx >= N || cz >= N ? NaN : H[cz * N + cx]; };
    const r = { brim: w };
    // parts that belong under the brim: how many points stand above it (more than 2 mm), and by how much at worst
    for (const k of ['tress', 'tressIn', 'hairmass', 'wisp', 'lock', 'face', 'wire', 'lens']) { const m = M[k]; if (!m) continue; const q = m.geometry.attributes.position.array; let n = 0, worst = 0;
      for (let i = 0; i < q.length; i += 3) { const h = hAt(q[i], q[i + 2]); if (h !== h) continue; const d = q[i + 1] - h; if (d > 0.002) { n++; if (d > worst) worst = d; } }
      r[k] = n ? n + ' above, worst ' + (worst * 1000).toFixed(0) + ' mm' : 'clear'; }
    // parts that belong above the brim: the crown (its tip) and the horns: how many points are below it
    { const T = V.brim.tail, q = M.felt.geometry.attributes.position.array; let n = 0, worst = 0, tot = 0, lo = 9;
      for (let i = 0; i < T.n; i++) { if (T.L[i] < 0.05) continue; const h = hAt(q[i * 3], q[i * 3 + 2]); if (q[i * 3 + 1] < lo) lo = q[i * 3 + 1]; if (h !== h) continue; tot++; const d = h - q[i * 3 + 1]; if (d > -0.002) { n++; if (d > worst) worst = d; } }
      r.crownTip = (n ? n + ' of ' + tot + ' below or touching, worst ' + (worst * 1000).toFixed(0) + ' mm' : 'clear (' + tot + ' points over the brim)') + ', tip lowest at ' + lo.toFixed(3) + ' m'; }
    { const q = M.horn.geometry.attributes.position.array; let n = 0; for (let i = 0; i < q.length; i += 3) { const h = hAt(q[i], q[i + 2]); if (h === h && q[i + 1] < h - 0.002) n++; } r.horn = n ? n + ' below' : 'clear'; }
    out.push(r);
  }
  return out;
}
"""
NUMBERS = r"""() => { const V = VIEW, io = V.io; let all = 0, shown = 0;
  io.root.traverse((o) => { if (o.isMesh && o.geometry) { const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3; all += n; let vis = true; for (let q = o; q; q = q.parent) if (!q.visible) vis = false; if (vis) shown += n; } });
  const r = { trianglesInHerWholeModel: Math.round(all), trianglesOfHerBodyAndClothes: io.triangles, trianglesDrawnNow: Math.round(shown), buildMs: V.buildMs, materialsTheAddOnTouched: V.brim.patched, paintedShadow: V.brim.paintedShadow };
  for (const w of [0, 0.5, 1]) { V.set({ brim: w }); r['brim ' + w] = V.brim.numbers(); }
  const t0 = performance.now(); for (let i = 0; i < 50; i++) V.brim.setBrim(i / 49); r.msToMoveTheBrimOnce = +((performance.now() - t0) / 50).toFixed(2);
  r.faceMaterialTouched = /uIoS|ioBrimShade/.test(String(io.meshes.face.material.onBeforeCompile)) || !!io.meshes.face.material.__ioBrim; V.set({ brim: 1 }); return r; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 300, 'height': 300}); pg.set_default_timeout(600000)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.goto(PAGE); pg.wait_for_function('window.VIEW && VIEW.frames > 1'); pg.evaluate('VIEW.set({ hold: true })')
    for k, v in pg.evaluate(NUMBERS).items(): print(k + ':', json.dumps(v))
    print('page size MB:', round(os.path.getsize(os.path.join(HERE, '..', 'io-brim.html')) / 1048576, 2))
    for r in pg.evaluate(CLEAR, [i / 10 for i in range(11)]): print(json.dumps(r))
    print('errors:', errs); b.close()
