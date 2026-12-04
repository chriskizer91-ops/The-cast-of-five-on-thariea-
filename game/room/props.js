// props.js: real 3D props from the kit (assets/3d/props/) standing in a painted room. ES module; three.js is passed in.
//
// A prop is drawn for real (its facets carry their painted tones), hides whatever is behind it, catches the heroes'
// shadows and casts its own, with a soft contact shadow where it meets the floor. It stands on its painted twin, so the painting's version is covered by it.
//
// Two things make a prop agree with the painting:
//  - the painter drew every prop as if standing in front of it. So a prop is turned to face the camera (yaw 0), and it is
//    drawn as a camera turned toward it would see it, at the size the painting's camera gives it (the same fix the
//    hero gets in night-look.js). Without this, a crate near the picture's edge shows a wide, sheared side.
//  - grade: a colour multiply measured from the painting where the prop stands (tools/props/compare.py), so a crate in
//    lantern light and a barrel in moonlight each take the painting's own light.
//
//   room.props: [{ name: kit name, at: [x, z] metres on the floor (or px: [u, v], a floor point of the painting),
//                  y: metres up (default 0), yaw: radians from facing the camera, scale: a number or [x, y, z],
//                  grade: [r, g, b], replaces: the name of the stand-in (room.proxies) it takes over from,
//                  tilt: radians to lean it toward the camera (the painter drew near things from a lower eye than
//                  the room's camera, so less of their tops shows), lamp: the index of the room lamp that moves onto the prop's 'light' node,
//                  anchor: the floor point [x, z] the perspective fix centres on, for a prop set on another (default: its own) }]
//   files: { name: ArrayBuffer } (the .glb files)
import { makeContactShadow } from './cutout.js';

export async function placeProps(THREE, GLTFLoader, room, pc, files, { shadowMat = null, castShadow = true } = {}) {
  const loader = new GLTFLoader(), kits = {}, placed = [], view = pc.camera.matrixWorldInverse;
  pc.camera.updateMatrixWorld(true);
  for (const P of room.props || []) {
    if (!kits[P.name]) kits[P.name] = await loader.parseAsync(files[P.name].slice(0), '');
    const root = kits[P.name].scene.clone(true);
    const at = P.at ? new THREE.Vector3(P.at[0], 0, P.at[1]) : pc.floorAt(P.px[0], P.px[1]);
    root.position.set(at.x, P.y || 0, at.z);
    root.rotation.order = 'YXZ';
    root.rotation.y = (P.yaw || 0) + Math.atan2(-at.x, -at.z);                   // 0: its front looks at the camera
    root.rotation.x = P.tilt || 0;                                               // leaned toward the camera: as seen from a lower eye
    const s = P.scale ?? 1; Array.isArray(s) ? root.scale.set(s[0], s[1], s[2]) : root.scale.setScalar(s);
    root.name = 'prop:' + P.name;
    const a = P.anchor ? new THREE.Vector3(P.anchor[0], 0, P.anchor[1]) : at.clone();
    const anchor = { value: a.applyMatrix4(view) };
    const meshes = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      if (P.grade) o.material.color.setRGB(P.grade[0], P.grade[1], P.grade[2]);
      if (P.fix !== false) facing(o.material, anchor, 'propF');
      o.castShadow = P.castShadow ?? castShadow; o.renderOrder = 1;
      meshes.push(o);
    });
    if (shadowMat) {                                             // a see-through copy on top that shows only the shadows falling on it
      const sm = shadowMat.clone(); sm.depthFunc = THREE.LessEqualDepth;
      if (P.fix !== false) facing(sm, anchor, 'propS');
      for (const o of meshes) { const sh = new THREE.Mesh(o.geometry, sm); sh.receiveShadow = true; sh.renderOrder = 6; o.add(sh); }
    }
    root.updateMatrixWorld(true);
    let contact = null;
    if (!P.y && P.contact !== false) {                           // a soft dark patch where it meets the floor
      const bb = new THREE.Box3().setFromObject(root), sz = bb.getSize(new THREE.Vector3());
      contact = makeContactShadow(THREE, { size: 1.25 * Math.max(sz.x, sz.z), opacity: 0.55 });
      contact.position.set(at.x, 0.005, at.z);
    }
    let light = null;
    root.traverse((o) => { if (o.name === 'light') light = o.getWorldPosition(new THREE.Vector3()); });
    if (light && P.fix !== false) light = unfix(light, anchor.value, pc.camera);
    placed.push({ spec: P, root, meshes, light, anchor, contact });
  }
  return placed;
}

// draw a thing as a camera turned toward the anchor (view space) would see it, at the painting camera's size there
function facing(mat, anchor, key) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    if (prev) prev(s, r);
    s.uniforms.uAnchor = anchor;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uAnchor;').replace('#include <project_vertex>', `#include <project_vertex>
{ vec3 A = uAnchor; float Dh = length(A.xz), ZA = -A.z;
  float cp = -A.z / Dh, sp = A.x / Dh;
  vec3 p = mvPosition.xyz;
  float xr = p.x * cp + p.z * sp, zr = -p.x * sp + p.z * cp;
  float k = (-p.z) / ZA * Dh / max(-zr, 1e-3);
  gl_Position = projectionMatrix * vec4((-p.z) / ZA * A.x + xr * k, p.y * k, p.z, 1.0); }`);
  };
  mat.customProgramCacheKey = () => key;
  mat.needsUpdate = true;
}

// where a point of a "facing" prop shows on screen, as a world point at its true depth (for the lamp on a lantern's flame)
function unfix(world, A, camera) {
  const p = world.clone().applyMatrix4(camera.matrixWorldInverse);
  const Dh = Math.hypot(A.x, A.z), ZA = -A.z, cp = -A.z / Dh, sp = A.x / Dh;
  const xr = p.x * cp + p.z * sp, zr = -p.x * sp + p.z * cp, k = (-p.z) / ZA * Dh / Math.max(-zr, 1e-3);
  return new (world.constructor)((-p.z) / ZA * A.x + xr * k, p.y * k, p.z).applyMatrix4(camera.matrixWorld);
}
