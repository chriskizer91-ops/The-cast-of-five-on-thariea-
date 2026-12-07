# t1: how close the veil comes to her through her moves (round 2: the veil now goes round her cheeks, so it is measured all round).
# Her face, neck and hair are measured from the middle of her head outward (a map of how far out her surface is in every
# direction at every height, 1.5 degrees by 2 mm), in the head's own space; her ruff the same way in the neck's own space.
# "clear" is how far outside her surface the nearest point of the innermost sheet is; "inside" counts points that went in.
# The first 1.2 cm of the veil is left out: it is under the cap on purpose. The cap is measured across the front only (45 degrees
# each side), from 2 cm below its edge down: the veil comes out from under the edge all round, so it is meant to touch it there.
# Run: python3 -I t1-clearance.py   (results: t-results.txt)
import os, sys, time
from playwright.sync_api import sync_playwright
URL = 'file://' + os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'kore-veil.html')) + '?shot=1'
SETUP = r"""() => {
  const K = __KV, J = K.J, V = K.veil, SKL = J.debug.SK, head = SKL.head, neck = SKL.neck, HR = head.userData.rest, NRr = neck.userData.rest;
  const NA = 240, Y0 = 1.30, CELL = 0.002, NY = 160, AX = 0.02;
  const mapOf = (keys, zc, yMax) => { const m = new Float32Array(NA * NY).fill(0);
    for (const key of keys) { const g = J.debug.meshes[key]; if (!g) continue; const p = g.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i) - zc; if (yMax && y > yMax) continue; const a = Math.atan2(x, z), ai = ((Math.round((a + Math.PI) / (2 * Math.PI) * NA) % NA) + NA) % NA, yi = Math.round((y - Y0) / CELL); if (yi < 0 || yi >= NY) continue; const r = Math.hypot(x, z); if (r > m[yi * NA + ai]) m[yi * NA + ai] = r; } }
    const o = new Float32Array(m); for (let y = 1; y < NY - 1; y++) for (let a = 0; a < NA; a++) { let v = 0; for (let dy = -1; dy <= 1; dy++) for (let da = -1; da <= 1; da++) v = Math.max(v, m[(y + dy) * NA + (a + da + NA) % NA]); o[y * NA + a] = v; } return o; };
  const HEADMAP = mapOf(['face', 'hair'], AX), RUFFMAP = mapOf(['ruffle', 'neckband'], -0.006), CAPMAP = mapOf(['cap'], 0.002);
  const look = (m, x, y, z, zc) => { const a = Math.atan2(x, z - zc), ai = ((Math.round((a + Math.PI) / (2 * Math.PI) * NA) % NA) + NA) % NA, yi = Math.round((y - Y0) / CELL); if (yi < 0 || yi >= NY) return null; const s = m[yi * NA + ai]; return s > 0 ? Math.hypot(x, z - zc) - s : null; };
  const hi = new THREE.Matrix4(), ni = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3();
  const D = V.debug, FC = D.FC, FR = D.FR, KK = D.K, skip = Math.round(1.5 * KK);
  window.__clear = () => {
    hi.copy(head.matrixWorld).invert(); ni.copy(neck.matrixWorld).invert(); const P = D.layers[0].fpos;
    const out = { face: { best: 9, pen: 0 }, nose: { best: 9, pen: 0 }, cap: { best: 9, pen: 0 }, ruff: { best: 9, pen: 0 } };
    const note = (o, d, at) => { if (d == null) return; if (d < o.best) { o.best = d; o.at = at; } if (d < 0) o.pen++; };
    for (let fr = skip; fr < FR; fr++) for (let fc = 0; fc < FC; fc++) { const i = (fr * FC + fc) * 3; w.set(P[i], P[i + 1], P[i + 2]);
      v.copy(w).applyMatrix4(hi); const x = v.x + HR.x, y = v.y + HR.y, z = v.z + HR.z, at = [+x.toFixed(3), +y.toFixed(3), +z.toFixed(3)];
      const dF = look(HEADMAP, x, y, z, AX); note(out.face, dF, at); if (Math.abs(x) < 0.02 && y > 1.468 && y < 1.512) note(out.nose, dF, at);
      const ang = Math.atan2(x, z - 0.002); if (Math.abs(ang) < 0.78 && y < D.capEdge(ang) - 0.020) note(out.cap, look(CAPMAP, x, y, z, 0.002), at);
      v.copy(w).applyMatrix4(ni); note(out.ruff, look(RUFFMAP, v.x + NRr.x, v.y + NRr.y, v.z + NRr.z, -0.006), at); }
    return out; };
  // distance from the veil's particles to the two front falls of the great veil (the last two sheets of her cloth)
  window.__falls = () => { const cs = J.debug.cloths, f = cs.slice(-2), P = D.pos; let best = 9;
    for (const c of f) for (let j = 0; j < c.n; j++) { const fx = c.pos[j * 3], fy = c.pos[j * 3 + 1], fz = c.pos[j * 3 + 2]; if (fy < 1.33) continue;
      for (let i = 0; i < P.length; i += 3) { const d = Math.hypot(P[i] - fx, P[i + 1] - fy, P[i + 2] - fz); if (d < best) best = d; } }
    return best; };
  return 1;
}"""
RUN = r"""(o) => { const K = __KV, J = K.J; K.walking = !!o.walk; if (o.act) J.play(o.act, true);
  const worst = {}, n = Math.round(o.secs * 30); let wf = 9;
  for (let i = 0; i < n; i++) { K.tick(1, 1 / 30); const c = __clear(); for (const k in c) { if (!worst[k] || c[k].best < worst[k].best) worst[k] = Object.assign({ pen: 0 }, c[k], { pen: Math.max(c[k].pen, worst[k] ? worst[k].pen : 0) }); else worst[k].pen = Math.max(worst[k].pen, c[k].pen); } if (i % 3 === 0) wf = Math.min(wf, __falls()); }
  if (J.stop) J.stop(); K.walking = false; K.tick(20, 1 / 30);
  return { worst, falls: wf }; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 400, 'height': 500}); pg.set_default_timeout(600000)
    pg.on('pageerror', lambda e: print('PAGEERR', str(e)[:300]))
    pg.goto(URL); pg.wait_for_function('window.__KV && window.__KV.ready'); time.sleep(2)
    if len(sys.argv) > 1: pg.evaluate(sys.argv[1])
    pg.evaluate(SETUP); pg.evaluate('__KV.tick(60, 1/30)')
    print('closest the veil comes, in mm (points inside in brackets):  nose | face, neck, hair | cap | ruff | the falls beside her face')
    only = os.environ.get('ONLY')
    for name, o in [('standing', dict(secs=4)), ('talk', dict(act='talk', secs=11.6)), ('walk', dict(walk=1, secs=5)), ('bow', dict(act='bow', secs=3.6)), ('laugh', dict(act='laugh', secs=3.1)),
                    ('look_around', dict(act='look_around', secs=3.4)), ('twirl', dict(act='twirl', secs=2.9)), ('dance', dict(act='dance', secs=5)), ('jump', dict(act='jump', secs=2)), ('wave', dict(act='wave', secs=2.9)), ('curtain_call', dict(act='curtain_call', secs=8.2))]:
        if only and name not in only.split(','): continue
        r = pg.evaluate(RUN, o); w = r['worst']
        f = lambda k: '%5.1f (%d)' % (w[k]['best'] * 1000, w[k]['pen']) if w[k]['best'] < 9 else '   -     '
        print('%-13s nose %s | face %s at %s | cap %s at %s | ruff %s at %s | falls %5.1f' % (name, f('nose'), f('face'), w['face'].get('at'), f('cap'), w['cap'].get('at'), f('ruff'), w['ruff'].get('at'), r['falls'] * 1000), flush=True)
    b.close()
