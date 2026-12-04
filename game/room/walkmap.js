// walkmap.js: where a hero may stand in a room. The floor is one outline; each thing in the way (a crate, a wall, the
// stairs) is an outline the hero is kept out of. Outlines are lists of [x, z] floor points in metres. The hero is a
// circle (radius r) that slides along edges instead of stopping dead. No imports.
export function makeWalkMap(floor, blocks = []) {
  function inside(x, z, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i], [xj, zj] = poly[j];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
    }
    return c;
  }
  // the nearest point on an outline's edge
  function nearest(x, z, poly) {
    let best = Infinity, bx = 0, bz = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, az] = poly[j], [cx, cz] = poly[i], ex = cx - ax, ez = cz - az, L = ex * ex + ez * ez || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L)), px = ax + ex * t, pz = az + ez * t;
      const d = (x - px) ** 2 + (z - pz) ** 2;
      if (d < best) { best = d; bx = px; bz = pz; }
    }
    return [bx, bz, Math.sqrt(best)];
  }
  // push a circle at (x, z) back onto the floor and out of everything in the way
  function resolve(x, z, r) {
    for (let it = 0; it < 4; it++) {
      let moved = false;
      const [fx, fz, fd] = nearest(x, z, floor);
      if (!inside(x, z, floor)) { const k = (fd + r) / (fd || 1e-9); x = x + (fx - x) * k; z = z + (fz - z) * k; moved = true; }
      else if (fd < r) { const k = (r - fd) / (fd || 1e-9); x -= (fx - x) * k; z -= (fz - z) * k; moved = true; }
      for (const b of blocks) {
        const [bx, bz, bd] = nearest(x, z, b);
        if (inside(x, z, b)) { const k = (bd + r) / (bd || 1e-9); x = x + (bx - x) * k; z = z + (bz - z) * k; moved = true; }
        else if (bd < r) { const k = (r - bd) / (bd || 1e-9); x -= (bx - x) * k; z -= (bz - z) * k; moved = true; }
      }
      if (!moved) break;
    }
    return [x, z];
  }
  const free = (x, z, r = 0) => inside(x, z, floor) && nearest(x, z, floor)[2] >= r && blocks.every((b) => !inside(x, z, b) && nearest(x, z, b)[2] >= r);
  return { floor, blocks, inside, nearest, resolve, free };
}
