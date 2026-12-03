// ambience.js: small touches that make a painted room feel alive. ES module; three.js is passed in.
//   makeExitMarker: a soft glowing ring on the floor where a way out is;
//   makePetals: a few wisteria petals drifting down through the air;
//   makeGlows: a soft breathing glow over each painted lantern flame.

function radial(THREE, stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, a] of stops) gr.addColorStop(t, `rgba(255,255,255,${a})`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeExitMarker(THREE, { radius = 0.6, color = '#f3d9a0' } = {}) {
  const tex = radial(THREE, [[0, 0], [0.55, 0.05], [0.78, 0.55], [0.9, 0.2], [1, 0]]);
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(color), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2), mat);
  m.position.y = 0.01; m.renderOrder = 4;
  let t = Math.random() * 6;
  function update(dt, near) {
    t += dt;
    const k = 0.5 + 0.5 * Math.sin(t * 2.0);
    mat.opacity = (near ? 0.75 : 0.32) + 0.18 * k;
    m.scale.setScalar(1 + 0.05 * k);
  }
  return { mesh: m, update };
}

export function makePetals(THREE, { count = 14, from, spread, colors = ['#e6a6e8', '#c79be6', '#f2c4ea'] } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'); g.fillStyle = '#fff';
  g.beginPath(); g.ellipse(16, 16, 13, 7, 0.4, 0, Math.PI * 2); g.fill();
  const tex = new THREE.CanvasTexture(c);
  const group = new THREE.Group(), P = [];
  const geo = new THREE.PlaneGeometry(0.07, 0.07);
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colors[i % colors.length]).multiplyScalar(0.8), alphaMap: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const m = new THREE.Mesh(geo, mat); m.renderOrder = 8; group.add(m);
    const p = { m, ph: Math.random() * 10, sp: 0.18 + Math.random() * 0.2, sw: 0.3 + Math.random() * 0.4, spin: new THREE.Vector3(Math.random() * 3, Math.random() * 3, Math.random() * 3) };
    reset(p, true); P.push(p);
  }
  function reset(p, anywhere) {
    p.m.position.set(from.x + (Math.random() - 0.5) * spread.x, from.y + (anywhere ? -Math.random() * from.y : Math.random() * 0.6), from.z + (Math.random() - 0.5) * spread.z);
    p.vx = 0.25 + Math.random() * 0.35;                         // the night breeze off the land drifts them toward the water
  }
  function update(dt, t) {
    for (const p of P) {
      const m = p.m, k = t + p.ph;
      m.position.x += (p.vx + Math.sin(k * 0.9) * p.sw) * dt;
      m.position.z += Math.cos(k * 0.7) * 0.15 * dt;
      m.position.y -= p.sp * dt * (0.7 + 0.3 * Math.sin(k * 1.7));
      m.rotation.set(k * p.spin.x, k * p.spin.y, k * p.spin.z);
      if (m.position.y < 0.02) { m.position.y = 0.02; p.rest = (p.rest || 0) + dt; m.rotation.set(-Math.PI / 2, 0, k); if (p.rest > 2.5) { p.rest = 0; reset(p, false); } }
    }
  }
  return { group, update };
}

// lamps: [{ p: Vector3 world, size (metres) }] where the painted flames are
export function makeGlows(THREE, lamps, { color = '#ffc477' } = {}) {
  const tex = radial(THREE, [[0, 0.9], [0.25, 0.45], [0.6, 0.1], [1, 0]]);
  const group = new THREE.Group(), G = [];
  for (const [i, l] of lamps.entries()) {
    const mat = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(color), transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
    const s = new THREE.Sprite(mat); s.position.copy(l.p); s.scale.setScalar(l.size || 0.6); s.renderOrder = 9; group.add(s);
    G.push({ s, mat, ph: i * 1.7, base: l.size || 0.6, k: l.k ?? 1 });
  }
  function update(t) {
    for (const g of G) {
      const f = 0.5 + 0.5 * Math.sin(t * 2.3 + g.ph) * Math.sin(t * 5.1 + g.ph * 2);
      g.mat.opacity = (0.16 + 0.12 * f) * g.k; g.s.scale.setScalar(g.base * (0.95 + 0.1 * f));
    }
  }
  return { group, update };
}
