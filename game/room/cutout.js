// cutout.js: a painted person standing in a room as a flat cut-out (a stand-in until they get a model). ES module;
// three.js is passed in. The cut-out stands upright on the floor facing the camera, so it is never seen edge-on; it
// hides what is behind it, catches the night tint and the lanterns like the heroes, and casts a shadow.
//   tex: the cut-out picture (see-through background); height: metres; foot: where the feet are across the picture (0..1)
export function makeCutout(THREE, tex, { height = 1.7, foot = 0.5, look = null } = {}) {
  const img = tex.image, w = height * img.width / img.height;
  const geo = new THREE.PlaneGeometry(w, height).translate((0.5 - foot) * w, height / 2, 0);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, depthWrite: true });
  if (look) look.apply(mat, { flat: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
  mesh.renderOrder = 2;
  return { mesh, width: w, height };
}

// a soft dark patch on the floor under someone's feet: the shadow that touches the ground
export function makeContactShadow(THREE, { size = 0.9, opacity = 0.55, color = '#0b0816' } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), alphaMap: tex, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.8).rotateX(-Math.PI / 2), mat);
  m.position.y = 0.005; m.renderOrder = 3;
  return m;
}
