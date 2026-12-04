// The weapon studio: renders the weapons for the proof sheets, alone and in the heroes' hands. Driven by render.cjs.
import * as THREE from 'three';
import { GLTFLoader } from '../../lib/three/jsm/loaders/GLTFLoader.js';
import { clipsFromFile } from '../../game/anim/clips.js';
import { holdWeapon } from './hold.js';

const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
R.setPixelRatio(1); R.outputColorSpace = THREE.SRGBColorSpace; document.body.appendChild(R.domElement);
const loader = new GLTFLoader();
const scene = new THREE.Scene();
const ST = { weapon: null, hero: null, held: [] };
window.ST = ST;

const silMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
const toneMat = new THREE.MeshBasicMaterial({ vertexColors: true });
function render(cam, w, h, o = {}) {
  R.setSize(w, h, false);
  R.setClearColor(o.bg ? new THREE.Color(o.bg) : 0x000000, o.bg ? 1 : 0);
  const swaps = [];
  if (o.sil || o.tone) scene.traverse(x => { if (x.isMesh) { swaps.push([x, x.material]); x.material = o.sil ? silMat : toneMat; } });
  R.render(scene, cam);
  for (const [x, m] of swaps) x.material = m;
  return R.domElement.toDataURL('image/png');
}

window.loadWeapon = async (url) => {
  if (ST.weapon) scene.remove(ST.weapon.pivot);
  const g = await loader.loadAsync(url + '?' + Date.now());
  const pivot = new THREE.Group(); pivot.add(g.scene); scene.add(pivot);
  g.scene.traverse(x => { if (x.isMesh) x.frustumCulled = false; });
  const root = g.scene.children[0]; ST.weapon = { pivot, root, extras: root.userData };
  const box = new THREE.Box3().setFromObject(g.scene);
  let tris = 0; g.scene.traverse(x => { if (x.isMesh) tris += x.geometry.index ? x.geometry.index.count / 3 : x.geometry.attributes.position.count / 3; });
  return { extras: root.userData, min: box.min.toArray(), max: box.max.toArray(), tris };
};

// the weapon alone. o: { w, h, win: [l, r, t, b] (metres, ortho), spin (about its own up), tilt (about x after the spin), sil, bg }
window.shotWeapon = (o) => {
  const p = ST.weapon.pivot; p.rotation.set(0, 0, 0); p.updateMatrixWorld(true);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.spin || 0);
  q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), o.tilt || 0));
  p.quaternion.copy(q); p.updateMatrixWorld(true);
  let [l, r, t, b] = o.win || [];
  if (!o.win) {      // fit: the turned weapon's box, with a margin
    const box = new THREE.Box3().setFromObject(p), m = o.margin ?? 0.03; l = box.min.x - m; r = box.max.x + m; b = box.min.y - m; t = box.max.y + m;
  }
  const cam = new THREE.OrthographicCamera(l, r, t, b, -10, 10); cam.position.set(0, 0, 5); cam.lookAt(0, 0, 0);
  const w = o.w || Math.round((r - l) * (o.ppm || 1000)), h = o.h || Math.round((t - b) * (o.ppm || 1000));
  if (o.hide) { ST.weapon.pivot.visible = true; }
  return { url: render(cam, w, h, o), win: [l, r, t, b], w, h };
};
window.hideWeapon = (v) => { if (ST.weapon) ST.weapon.pivot.visible = !v; };

// ---------------------------------------------------------------- heroes
window.loadHero = async (name) => {
  if (ST.hero) scene.remove(ST.hero.root);
  const g = await loader.loadAsync(`../../assets/3d/characters/${name}.glb?` + Date.now());
  const anims = await (await fetch(`../../assets/3d/anims/${name}.anims.json`)).json();
  const root = g.scene; root.traverse(x => { if (x.isMesh) x.frustumCulled = false; }); scene.add(root);
  const mixer = new THREE.AnimationMixer(root), clips = clipsFromFile(THREE, anims);
  const bones = {}; root.traverse(x => { if (x.isBone || x.type === 'Bone' || x.name) bones[x.name] = x; });
  ST.hero = { name, root, mixer, clips, anims, bones, action: null };
  return Object.keys(clips);
};
window.poseHero = (move, t) => {
  const H = ST.hero; H.mixer.stopAllAction(); H.mixer.setTime(0);
  if (move) { const a = H.mixer.clipAction(H.clips[move]); a.reset().play(); H.mixer.setTime(t); }
  H.root.updateMatrixWorld(true); return true;
};
// hold a weapon file: by the hand bone and the weapon's grip node (hold.js), or (pip) also hide his own drawn blade
window.holdFile = async (url, o = {}) => {
  for (const h of ST.held) h.parent && h.parent.remove(h); ST.held = [];
  if (!url) return 0;
  const g = await loader.loadAsync(url + '?' + Date.now()); g.scene.traverse(x => { if (x.isMesh) x.frustumCulled = false; });
  const H = ST.hero, holder = holdWeapon(THREE, H.bones, g.scene); ST.held.push(holder);
  if (o.hideBone && H.bones[o.hideBone]) H.bones[o.hideBone].scale.setScalar(1e-4);
  H.root.updateMatrixWorld(true);
  const tip = new THREE.Vector3(); let tipN = null; g.scene.traverse(x => { if (x.name === 'tip') tipN = x; }); tipN.getWorldPosition(tip);
  const grip = new THREE.Vector3(); let gN = null; g.scene.traverse(x => { if (x.name === 'grip') gN = x; }); gN.getWorldPosition(grip);
  const hand = new THREE.Vector3(); H.bones[holder.userData.hand].getWorldPosition(hand);
  return { tip: tip.toArray(), grip: grip.toArray(), hand: hand.toArray() };
};
// a perspective shot of the hero: o: { yaw, pitch, target, dist, fov, w, h, bg }
window.shotHero = (o) => {
  const cam = new THREE.PerspectiveCamera(o.fov || 20, o.w / o.h, 0.01, 50), t = new THREE.Vector3(...o.target);
  cam.position.set(t.x + o.dist * Math.sin(o.yaw) * Math.cos(o.pitch), t.y + o.dist * Math.sin(o.pitch), t.z + o.dist * Math.cos(o.yaw) * Math.cos(o.pitch)); cam.lookAt(t);
  return render(cam, o.w, o.h, o);
};
// the grip's turn that makes a weapon stand the way it should in this pose: up = where its tip points, face = where the
// art's face looks (both in the hero's own frame: +z her front, +y up). Returns the grip node's quaternion (the hand bone's axes seen from the weapon).
window.stanceGrip = (hand, up, face) => {
  const H = ST.hero; H.root.updateMatrixWorld(true);
  const qh = new THREE.Quaternion(); H.bones[hand].getWorldQuaternion(qh);
  const qr = new THREE.Quaternion(); H.root.getWorldQuaternion(qr); qh.premultiply(qr.invert());
  const Y = new THREE.Vector3(...up).normalize(), Z = new THREE.Vector3(...face); Z.addScaledVector(Y, -Z.dot(Y)).normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z);
  const qw = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  const qb = qh.clone().invert().multiply(qw);          // the weapon's turn inside the hand bone
  return qb.invert().toArray();
};
window.heroBox =() => { const b = new THREE.Box3().setFromObject(ST.hero.root); return [b.min.toArray(), b.max.toArray()]; };
window.READY = true;
