// A region's edge, measured one way for every region: a distance-to-border number d, 0 in the middle, 1 at the wall
// (the home valley's rim crest), more than 1 outside it. Everything in game/src/edges works from d, never from a
// fixed shape, so a region cut to fit the land (regionkit) uses the same wind, walls and far land.
//
//   makeRegion({ id, dist })            any function (x, z) -> d (the home valley passes world.js's edgeD)
//   makeRegion({ id, border: [[x,z]…] }) a closed outline in game metres (regionkit's border): d = how far out along
//                                        the ray from the middle, as a share of the outline's distance on that ray
import { STYLES } from './styles.js';

export function borderDist(border, center = [0, 0]) {
  // the outline's distance from the middle on each of 720 rays (the outline may be any shape that the middle can see whole)
  const N = 720, R = new Float32Array(N), [cx, cz] = center;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a); let best = 0;
    for (let k = 0; k < border.length; k++) {
      const [x1, z1] = border[k], [x2, z2] = border[(k + 1) % border.length];
      const ex = x2 - x1, ez = z2 - z1, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
      const t = ((x1 - cx) * ez - (z1 - cz) * ex) / den, u = ((x1 - cx) * dz - (z1 - cz) * dx) / den;
      if (t > 0 && u >= 0 && u <= 1) best = Math.max(best, t);
    }
    R[i] = best || 1;
  }
  return (x, z) => {
    const dx = x - cx, dz = z - cz, r = Math.hypot(dx, dz); if (r < 1e-6) return 0;
    let f = (Math.atan2(dz, dx) / (Math.PI * 2) + 1) % 1 * N; const i = f | 0, t = f - i;
    return r / (R[i] * (1 - t) + R[(i + 1) % N] * t);
  };
}

export function makeRegion(o) {
  const dist = o.dist || borderDist(o.border, o.center);
  const reg = {
    id: o.id, name: o.name || o.id, center: o.center || [0, 0], dist,
    style: STYLES[o.style || 'leaves'] ? (o.style || 'leaves') : 'leaves',
    foot: o.foot ?? 0.985,           // on foot she stops here (the home valley: just short of the rim's crest)
    wind: Object.assign({ start: 0.9, hard: 1.6, max: 32, power: 1.6, gust: 0.16 }, o.wind || {}),
    walls: o.walls || [],            // the wall kit's recipe (wallkit.js RECIPES)
    // the outward direction (unit) and how fast d grows per metre there
    grad(x, z, e = 2) {
      const gx = (dist(x + e, z) - dist(x - e, z)) / (2 * e), gz = (dist(x, z + e) - dist(x, z - e)) / (2 * e), g = Math.hypot(gx, gz) || 1e-6;
      return { x: gx / g, z: gz / g, per: g };
    },
    // where d reaches a level along n rays from the middle (radius per ray, in metres)
    contour(level, n = 256, rmax = 8000) {
      const out = new Float32Array(n), [cx, cz] = reg.center;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
        let lo = 0, hi = 50; while (hi < rmax && dist(cx + dx * hi, cz + dz * hi) < level) { lo = hi; hi *= 1.5; }
        for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (dist(cx + dx * m, cz + dz * m) < level) lo = m; else hi = m; }
        out[i] = (lo + hi) / 2;
      }
      return out;
    },
  };
  return reg;
}
