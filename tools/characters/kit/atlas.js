// Packs every chart of a soup into one square atlas (shelf packing, tallest first) and scales all charts together until they fit.
export function layoutAtlas(S, size = 4096, pad = 6) {
  const box = S.charts.map(c => ({ id: c.id, name: c.name, dens: c.dens, u0: 1e9, v0: 1e9, u1: -1e9, v1: -1e9, n: 0 }));
  for (const t of S.T) { const b = box[t.f.chart]; b.n++; for (const v of t.v) { b.u0 = Math.min(b.u0, v.uv[0]); b.u1 = Math.max(b.u1, v.uv[0]); b.v0 = Math.min(b.v0, v.uv[1]); b.v1 = Math.max(b.v1, v.uv[1]); } }
  const used = box.filter(b => b.n);
  const tryPack = k => {
    const order = used.map(b => ({ b, w: Math.ceil((b.u1 - b.u0) * b.dens * k) + pad * 2, h: Math.ceil((b.v1 - b.v0) * b.dens * k) + pad * 2 })).sort((a, b) => b.h - a.h);
    let x = 0, y = 0, rh = 0; const out = new Map();
    for (const o of order) { if (o.w > size) return null; if (x + o.w > size) { x = 0; y += rh; rh = 0; } if (y + o.h > size) return null; out.set(o.b.id, { x: x + pad, y: y + pad, s: o.b.dens * k, u0: o.b.u0, v0: o.b.v0, w: o.w, h: o.h }); x += o.w; rh = Math.max(rh, o.h); }
    out.usedH = y + rh; return out;
  };
  let lo = 0.05, hi = 20, best = null;
  for (let it = 0; it < 30; it++) { const k = (lo + hi) / 2, r = tryPack(k); if (r) { best = r; best.k = k; lo = k; } else hi = k; }
  const L = { size, k: best.k, rects: best, usedH: best.usedH,
    at(chart, uv) { const r = best.get(chart); return [(r.x + (uv[0] - r.u0) * r.s) / size, (r.y + (uv[1] - r.v0) * r.s) / size]; },
    density(name) { for (const [id, r] of best) if (S.charts[id].name === name) return r.s; return 0; } };
  return L;
}
