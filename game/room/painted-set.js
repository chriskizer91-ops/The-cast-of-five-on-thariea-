// painted-set.js: a painting turned into a set you can stand in. ES module; three.js is passed in.
//
// The painting is drawn once, flat, behind everything. The floor and each near thing (a crate, a barrel, the shop
// front) get a simple stand-in shape built from the painting itself: its outline in the picture, stood up at its
// distance. The stand-ins draw nothing of their own; they only tell the screen what is in front of what, so a hero
// walking behind the crate is hidden by the painted crate. They also catch the heroes' shadows.
//
// room.camera: see paint-camera.js. room.proxies: [{ name, outline: [[u, v], ...] painting pixels,
//   at: v (a floor row: the shape stands upright, facing the camera, at that row's distance) or
//   wall: [[u, v], [u, v]] (two floor points: the shape stands on the line between them), thick: metres (default 0.5) }]
// room.water: [[u0, v0, u1, v1], ...] painting pixels where the water may sparkle.
export function buildSet(THREE, room, pc, paintTex, opts = {}) {
  const cam = room.camera, group = new THREE.Group(), C = pc.camera.position.clone();
  const lightDir = (opts.lightDir || new THREE.Vector3(0.45, 1, -0.6)).clone().normalize();

  // the painting, on a plane far behind everything, exactly filling the camera's view of the painting
  const D = 150, a = pc.atDepth(0, 0, D), b = pc.atDepth(cam.w, cam.h, D);
  const bgGeo = new THREE.PlaneGeometry(b.x - a.x, a.y - b.y);
  bgGeo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, -D);
  const uTime = { value: 0 };
  const bgMat = new THREE.MeshBasicMaterial({ map: paintTex, depthWrite: false, toneMapped: false });
  const water = (room.water || []).slice(0, 4);
  bgMat.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime;
    s.uniforms.uWater = { value: water.map(([u0, v0, u1, v1]) => new THREE.Vector4(u0, v0, u1, v1)).concat(Array(4 - water.length).fill(new THREE.Vector4(-1, -1, -1, -1))) };
    s.uniforms.uSize = { value: new THREE.Vector2(cam.w, cam.h) };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uTime; uniform vec4 uWater[4]; uniform vec2 uSize;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`).replace('#include <map_fragment>', `#include <map_fragment>
{ // the water's sparkle: a few bright points on the bright blue of the water wink on and off
  vec2 px = vec2(vMapUv.x, 1.0 - vMapUv.y) * uSize;
  float inW = 0.0;
  for (int i = 0; i < 4; i++) { vec4 r = uWater[i]; inW = max(inW, step(r.x, px.x) * step(px.x, r.z) * step(r.y, px.y) * step(px.y, r.w)); }
  vec3 c = diffuseColor.rgb;
  float blue = smoothstep(0.02, 0.12, c.b - c.r) * smoothstep(0.08, 0.35, dot(c, vec3(0.3, 0.5, 0.2)));
  vec2 cell = floor(px / 3.0); float hsh = h21(cell);
  float tw = step(0.93, hsh) * pow(max(0.0, sin(uTime * (1.2 + 2.5 * h21(cell + 7.1)) + hsh * 40.0)), 18.0);
  vec2 f = fract(px / 3.0) - 0.5; tw *= smoothstep(0.5, 0.0, length(f));
  diffuseColor.rgb += inW * blue * tw * vec3(0.55, 0.7, 0.8);
}`);
  };
  const bg = new THREE.Mesh(bgGeo, bgMat); bg.renderOrder = -10; bg.frustumCulled = false; group.add(bg);

  // the stand-ins: depth only (they draw nothing), and a see-through copy on top that shows only shadows
  const depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const shadowMat = new THREE.ShadowMaterial({ color: new THREE.Color(opts.shadowColor || '#0d0a1c'), opacity: opts.shadowOpacity ?? 0.5, depthWrite: false, side: THREE.DoubleSide });
  shadowMat.depthFunc = THREE.LessEqualDepth;
  const proxies = [], wires = new THREE.Group(); wires.visible = false; group.add(wires);

  // the floor
  const fz0 = -1.0, fz1 = -(room.floorFar || 20), fx = room.floorHalfWidth || 30;
  const floorGeo = new THREE.PlaneGeometry(2 * fx, fz0 - fz1).rotateX(-Math.PI / 2).translate(0, 0, (fz0 + fz1) / 2);
  // the floor marks where it shows (stencil 1), so a reflection is drawn only on visible stones; the near things clear it
  const floorDepth = depthMat.clone(); Object.assign(floorDepth, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  Object.assign(depthMat, { stencilWrite: true, stencilRef: 0, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  const floorD = new THREE.Mesh(floorGeo, floorDepth); floorD.renderOrder = -5; group.add(floorD);
  const floorS = new THREE.Mesh(floorGeo, shadowMat); floorS.receiveShadow = true; floorS.renderOrder = 5; group.add(floorS);

  // one stand-in: the outline stood up at its distance, then given depth by pushing it away along the camera's rays
  function standIn(p) {
    const ol = p.outline;
    let place;
    if (p.wall) { const w0 = pc.floorAt(...p.wall[0]), w1 = pc.floorAt(...p.wall[1]); place = (u, v) => pc.onWall(u, v, w0, w1); }
    else { const d = p.depth || cam.f * cam.height / (p.at - cam.horizon); place = (u, v) => pc.atDepth(u, v, d); }
    const th = p.thick ?? 0.5, front = ol.map(([u, v]) => place(u, v));
    const back = front.map((q) => { const d = -q.z; return C.clone().add(q.clone().sub(C).multiplyScalar((d + th) / d)); });
    const tri = THREE.ShapeUtils.triangulateShape(ol.map(([u, v]) => new THREE.Vector2(u, -v)), []);
    const n = ol.length, pos = [], idx = [];
    for (const q of front) pos.push(q.x, q.y, q.z);
    for (const q of back) pos.push(q.x, q.y, q.z);
    for (const [i, j, k] of tri) { idx.push(i, j, k); idx.push(n + k, n + j, n + i); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, j, n + j, i, n + j, n + i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    // shadows land only on faces that look toward the light (a crate's face turned away from the moon is already in shade)
    const keep = [], A = new THREE.Vector3(), B = new THREE.Vector3(), Cc = new THREE.Vector3(), N = new THREE.Vector3(), M = new THREE.Vector3();
    const ctr = new THREE.Vector3(); front.concat(back).forEach((q) => ctr.add(q)); ctr.divideScalar(2 * n);
    for (let t = 0; t < idx.length; t += 3) {
      A.fromArray(pos, idx[t] * 3); B.fromArray(pos, idx[t + 1] * 3); Cc.fromArray(pos, idx[t + 2] * 3);
      N.subVectors(B, A).cross(M.subVectors(Cc, A)).normalize();
      M.copy(A).add(B).add(Cc).divideScalar(3).sub(ctr);
      if (N.dot(M) < 0) N.negate();                                 // the face's outside: away from the shape's middle
      if (N.dot(lightDir) > 0.15) keep.push(idx[t], idx[t + 1], idx[t + 2]);
    }
    const gs = g.clone(); gs.setIndex(keep);
    const md = new THREE.Mesh(g, depthMat); md.renderOrder = -4; md.name = p.name; group.add(md);
    const ms = new THREE.Mesh(gs, shadowMat); ms.receiveShadow = true; ms.renderOrder = 6; group.add(ms);
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(front), new THREE.LineBasicMaterial({ color: p.color || '#ffcc33', depthTest: false, transparent: true }));
    line.renderOrder = 50; wires.add(line);
    const line2 = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(back), new THREE.LineBasicMaterial({ color: p.color || '#ffcc33', depthTest: false, transparent: true, opacity: 0.35 }));
    line2.renderOrder = 50; wires.add(line2);
    proxies.push({ spec: p, mesh: md, front });
  }
  for (const p of room.proxies || []) standIn(p);

  // the proof lines: a one-metre grid on the floor, the walk outline (green), what blocks it (red), the stand-ins (gold)
  function addLines(pts, color, loop = true, y = 0.01) {
    const g = new THREE.BufferGeometry().setFromPoints(pts.map((q) => (q.isVector3 ? q : new THREE.Vector3(q[0], y, q[1]))));
    const l = new (loop ? THREE.LineLoop : THREE.Line)(g, new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true }));
    l.renderOrder = 49; wires.add(l); return l;
  }
  const gridMat = new THREE.LineBasicMaterial({ color: '#7fe8ff', depthTest: false, transparent: true, opacity: 0.55 });
  const gp = [], G = room.grid || { x0: -14, x1: 14, z0: -2, z1: -18 };
  for (let x = G.x0; x <= G.x1; x++) gp.push(new THREE.Vector3(x, 0, G.z0), new THREE.Vector3(x, 0, G.z1));
  for (let z = G.z0; z >= G.z1; z--) gp.push(new THREE.Vector3(G.x0, 0, z), new THREE.Vector3(G.x1, 0, z));
  const grid = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gp), gridMat); grid.renderOrder = 48; wires.add(grid);
  if (room.rose) {                                               // the compass rose, drawn as a true circle on the floor
    const [rx, rz, rr] = room.rose, pts = [];
    for (let i = 0; i < 96; i++) { const t = i / 96 * Math.PI * 2; pts.push(new THREE.Vector3(rx + rr * Math.cos(t), 0.01, rz + rr * Math.sin(t))); }
    addLines(pts, '#ff66cc');
  }

  function update(dt) { uTime.value += dt; }
  return { group, proxies, wires, addLines, update, shadowMat, bgMat };
}
