# t2: does the veil tremble? How far its points move from one frame to the next, seen from her head, beside one of her own veils.
# "roughness" near 0 is smooth motion; near 2 would be trembling. Run: python3 -I t2-steadiness.py
import time
from playwright.sync_api import sync_playwright
import os
URL = 'file://' + os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'kore-veil.html')) + '?shot=1'
JS = r"""(o) => { const K = __KV, J = K.J, V = K.veil, head = J.debug.SK.head, inv = new THREE.Matrix4(), v = new THREE.Vector3();
  K.walking = !!o.walk; if (o.act) J.play(o.act, true);
  const P = V.debug.pos, n = P.length / 3, NC = V.debug.NC, NR = V.debug.NR, hist = [];
  const fall = J.debug.cloths[J.debug.cloths.length - 1], fh = [];
  for (let f = 0; f < o.frames; f++) { K.tick(1, o.dt); inv.copy(head.matrixWorld).invert(); const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyMatrix4(inv); a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; } hist.push(a);
    const b = new Float32Array(fall.n * 3); for (let i = 0; i < fall.n; i++) { v.set(fall.pos[i * 3], fall.pos[i * 3 + 1], fall.pos[i * 3 + 2]).applyMatrix4(inv); b[i * 3] = v.x; b[i * 3 + 1] = v.y; b[i * 3 + 2] = v.z; } fh.push(b); }
  const stat = (H, sel) => { let sv = 0, sa = 0, mx = 0, m = 0; for (let f = 2; f < H.length; f++) for (const i of sel) { let d1 = 0, d2 = 0; for (let q = 0; q < 3; q++) { const x0 = H[f - 2][i * 3 + q], x1 = H[f - 1][i * 3 + q], x2 = H[f][i * 3 + q]; d1 += (x2 - x1) ** 2; d2 += (x2 - 2 * x1 + x0) ** 2; } d1 = Math.sqrt(d1); d2 = Math.sqrt(d2); sv += d1; sa += d2; if (d1 > mx) mx = d1; m++; } return { step_mm: +(sv / m * 1000).toFixed(3), maxStep_mm: +(mx * 1000).toFixed(2), roughness: +(sa / Math.max(1e-9, sv)).toFixed(2) }; };
  const hem = []; for (let c = 0; c < NC; c++) hem.push((NR - 1) * NC + c); const mid = []; for (let c = 0; c < NC; c++) mid.push(((NR / 2) | 0) * NC + c);
  const fsel = []; for (let c = 0; c < fall.NC; c++) fsel.push(((fall.NR * 0.3) | 0) * fall.NC + c);
  if (J.stop) J.stop(); K.walking = false; K.tick(30, 1 / 30);
  return { veilHem: stat(hist, hem), veilMiddle: stat(hist, mid), herOwnFallAtChinHeight: stat(fh, fsel) }; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 400, 'height': 500}); pg.set_default_timeout(600000)
    pg.goto(URL); pg.wait_for_function('window.__KV && window.__KV.ready'); time.sleep(2); pg.evaluate('__KV.tick(90, 1/30)')
    for name, o in [('standing, 60 frames a second', dict(frames=240, dt=1/60)), ('standing, 30 a second', dict(frames=120, dt=1/30)), ('talking, 60', dict(act='talk', frames=600, dt=1/60)), ('walking, 60', dict(walk=1, frames=300, dt=1/60)), ('walking, 30', dict(walk=1, frames=150, dt=1/30))]:
        print(name, pg.evaluate(JS, o), flush=True)
    b.close()
