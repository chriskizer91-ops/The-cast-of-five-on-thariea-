// Fit each 3D prop in the harbour onto its painted twin: move it on the floor and scale it until its outline, as the
// room draws it (with the facing fix of game/room/props.js), has the same edges as the painted one
// (tools/props/harbor_targets.json). Prints the fitted entries for the room's propsTrial list and how far off each is
// (tools/props/apply_fit.py writes them in).
//   node tools/props/fit_harbor.cjs
// A prop set on another (a lantern on a crate) keeps sitting on it: its height follows the fitted crate.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
const TARGETS = JSON.parse(fs.readFileSync(path.join(__dirname, 'harbor_targets.json'), 'utf8'));
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1672, height: 941 } });
  await ctx.route('http://room.local/**', (r) => { const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => console.error(String(e)));
  await p.goto('http://room.local/tools/rooms/harbor-plaza.src.html?fixed=1&props=trial');
  await p.waitForFunction(() => window.__room, null, { timeout: 120000 });
  const out = await p.evaluate((TG) => {
    const R = window.__room, cam = R.pc.cam, H = cam.height, f = cam.f;
    // the outline's edges for a prop placed at (x, z) with scale (s, sy), y up, anchored at (ax, az)
    function box(P, x, z, s, sy, y, ax, az) {
      const r = P.root;
      r.position.set(x, y, z); r.rotation.order = 'YXZ'; r.rotation.y = (P.spec.yaw || 0) + Math.atan2(-x, -z); r.rotation.x = P.spec.tilt || 0; r.scale.set(s, s * sy, s); r.updateMatrixWorld(true);
      const A = { x: ax, y: -H, z: az }, Dh = Math.hypot(A.x, A.z), ZA = -A.z, cp = -A.z / Dh, sp = A.x / Dh;
      let l = 1e9, t = 1e9, rr = -1e9, bb = -1e9; const v = new r.position.constructor();
      for (const m of P.meshes) {
        const pos = m.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 1) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          const px = v.x, py = v.y - H, pz = v.z;
          const xr = px * cp + pz * sp, zr = -px * sp + pz * cp, k = (-pz) / ZA * Dh / Math.max(-zr, 1e-3);
          const X = (-pz) / ZA * A.x + xr * k, Y = py * k, D = -pz;
          const u = cam.cx + f * X / D, vv = cam.horizon - f * Y / D;
          if (u < l) l = u; if (u > rr) rr = u; if (vv < t) t = vv; if (vv > bb) bb = vv;
        }
      }
      return [l, t, rr, bb];
    }
    function nm(fn, x0, step, iters = 400) {                    // Nelder-Mead
      const n = x0.length; let S = [x0.slice()];
      for (let i = 0; i < n; i++) { const q = x0.slice(); q[i] += step[i]; S.push(q); }
      let F = S.map(fn);
      for (let it = 0; it < iters; it++) {
        const o = F.map((v, i) => i).sort((a, b) => F[a] - F[b]); S = o.map((i) => S[i]); F = o.map((i) => F[i]);
        const c = Array(n).fill(0); for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) c[k] += S[i][k] / n;
        const pt = (a) => c.map((v, k) => v + a * (S[n][k] - v));
        const xr = pt(-1), fr = fn(xr);
        if (fr < F[0]) { const xe = pt(-2), fe = fn(xe); if (fe < fr) { S[n] = xe; F[n] = fe; } else { S[n] = xr; F[n] = fr; } }
        else if (fr < F[n - 1]) { S[n] = xr; F[n] = fr; }
        else { const xc = pt(0.5), fc = fn(xc); if (fc < F[n]) { S[n] = xc; F[n] = fc; } else { for (let i = 1; i <= n; i++) { S[i] = S[i].map((v, k) => S[0][k] + 0.5 * (v - S[0][k])); F[i] = fn(S[i]); } } }
      }
      return { x: S[0], f: F[0] };
    }
    const res = [], fitted = {};
    const SIZE_H = { crate: 0.816, 'crate-braced': 0.736 };
    const base = { 1: 0, 8: 7, 6: 5 };                          // what each stacked prop sits on
    R.props.forEach((P, i) => {
      const T = TG[i]; if (!T) return;
      const sp = P.spec, free = T.free === 'sy';
      const on = base[i] != null ? fitted[base[i]] : null;
      const y = on ? on.top : (sp.y || 0);
      const fn = (q) => {
        const [x, z, ls, lsy] = q, s = Math.exp(ls), sy = free ? Math.exp(lsy) : 1;
        const ax = on ? on.x : x, az = on ? on.z : z;
        const bx = box(P, x, z, s, sy, y, ax, az); let e = 0;
        T.box.forEach((v, k) => { if (v != null) e += (bx[k] - v) ** 2; });
        e += 60 * ls * ls + (free ? 60 * lsy * lsy : 0);         // prefer the real size where the painting leaves it open
        if (on) e += 4000 * (Math.max(0, Math.abs(x - on.x) - 0.25 * on.s) ** 2 + Math.max(0, Math.abs(z - on.z) - 0.25 * on.s) ** 2);   // stay on the lid
        return e;
      };
      const x0 = [sp.at[0], sp.at[1], Math.log(Array.isArray(sp.scale) ? sp.scale[0] : (sp.scale ?? 1)), 0];
      let best = nm(fn, x0, [0.3, 0.3, 0.1, 0.1]); best = nm(fn, best.x, [0.05, 0.05, 0.03, 0.03]);
      const [x, z, ls, lsy] = best.x, s = Math.exp(ls), sy = free ? Math.exp(lsy) : 1;
      const bx = box(P, x, z, s, sy, y, on ? on.x : x, on ? on.z : z);
      fitted[i] = { x, z, s, top: y + (SIZE_H[sp.name] || 0) * s * sy };
      res.push({ i, name: sp.name, at: [+x.toFixed(3), +z.toFixed(3)], y: +y.toFixed(3), scale: free ? [+s.toFixed(3), +(s * sy).toFixed(3), +s.toFixed(3)] : +s.toFixed(3),
        anchor: on ? [+on.x.toFixed(3), +on.z.toFixed(3)] : null, target: T.box, got: bx.map((v) => Math.round(v)), err: Math.round(Math.sqrt(best.f)) });
    });
    return res;
  }, TARGETS);
  for (const r of out) console.log(JSON.stringify(r));
  fs.writeFileSync(path.join(__dirname, 'harbor_fit.json'), JSON.stringify(out, null, 1));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
