// hero.js: a hero who walks a room. ES module; three.js and the helpers are passed in, so this file has no imports.
//
// He stands, walks and jogs, blended by how far the thumb stick is pushed, turns smoothly toward where he is going,
// and his loose cloth, ears and tail swing on springs. His moves come from his clip file (assets/3d/anims/<Hero>.anims.json).
//   deps: { GLTFLoader, clipsFromFile, makeSprings, springs (the hero's spring list), look (night-look.js) }
//   data: { glb: ArrayBuffer, anims: the clip file }
//   opts: { scale (metres per model unit), walkSpeed, jogSpeed (metres a second at which the feet don't slide), radius,
//           jogRate (the fastest the jog may play, 1.5 by default; the 3D lands let it play a little faster to run) }
//   update(dt, input, walk): input { x, z, m } as below, or with input.speed (metres a second) to set the speed directly
//   (the followers in the 3D lands keep pace with the leader this way)
export async function makeHero(THREE, deps, data, opts = {}) {
  const gltf = await new deps.GLTFLoader().parseAsync(data.glb, '');
  const model = gltf.scene, root = new THREE.Group();
  root.add(model); model.scale.setScalar(opts.scale || 1 / (data.anims.scale || 0.61));
  const anchor = { value: new THREE.Vector3() };
  model.traverse((o) => {
    if (!o.isMesh || o.userData.mirror) return;
    o.frustumCulled = false; o.castShadow = true;
    if (deps.look) deps.look.apply(o.material, { anchor: opts.fix === false ? null : anchor });
  });
  // his reflection in the wet stones: the same body drawn upside down under the floor, faint, only where the floor shows
  // (the floor marks the screen with stencil 1; the near things clear it), drawn before him so he covers it
  const reflect = { value: opts.reflect ?? 0.22 }, mirrors = [];
  if (opts.mirror) {
    model.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const m = o.material.clone();
      m.transparent = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
      m.depthTest = false; m.depthWrite = false; m.side = THREE.DoubleSide;
      m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc; m.stencilZPass = THREE.KeepStencilOp;
      deps.look.apply(m, { anchor: opts.fix === false ? null : anchor, mirror: opts.mirror, reflect });
      const r = new THREE.SkinnedMesh(o.geometry, m); r.bind(o.skeleton, o.bindMatrix); r.frustumCulled = false; r.renderOrder = -3;
      o.parent.add(r); mirrors.push(r);
    });
  }
  const clips = deps.clipsFromFile(THREE, data.anims);
  const mixer = new THREE.AnimationMixer(model);
  const act = {};
  for (const k of ['idle', 'walk', 'jog']) { act[k] = mixer.clipAction(clips[k]); act[k].setLoop(THREE.LoopRepeat); act[k].play(); act[k].setEffectiveWeight(k === 'idle' ? 1 : 0); }
  const springs = deps.makeSprings(THREE, model, deps.springs || []);

  // Pip's walk and jog keep his feet still on the ground at about 1.0 and 2.2 m/s (measured from his planted foot)
  const walkS = opts.walkSpeed || 1.0, jogS = opts.jogSpeed || 2.2, r = opts.radius ?? 0.26;
  const pos = root.position, st = { speed: 0, yaw: 0, vx: 0, vz: 0, moving: false, face: null };
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // input: a direction on the floor (x, z, length 1) and how hard the stick is pushed (m, 0..1). walk: a walk map
  function update(dt, input, walk) {
    const m = input ? input.m : 0;
    // the speed the stick asks for: a gentle push walks, a full push jogs
    const want = input && input.speed != null ? (m < 0.12 ? 0 : input.speed)
      : m < 0.12 ? 0 : m < 0.7 ? walkS * (0.55 + 0.45 * sm(0.12, 0.7, m)) : walkS + (jogS - walkS) * sm(0.7, 1, m);
    const acc = want > st.speed ? 7 : 9;
    st.speed += Math.max(-acc * dt, Math.min(acc * dt, want - st.speed));
    if (m < 0.12 && st.face != null) {                            // standing still and told to face someone: turn to them
      let d = st.face - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); st.yaw += d * (1 - Math.exp(-8 * dt));
    }
    if (m >= 0.12) {
      st.face = null;
      const ty = Math.atan2(input.x, input.z);
      let d = ty - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      st.yaw += d * (1 - Math.exp(-14 * dt));
      // he moves where he is told, not only where he faces, so a quick turn doesn't swing him wide
      const k = 1 - Math.exp(-18 * dt); st.vx += (input.x - st.vx) * k; st.vz += (input.z - st.vz) * k;
    }
    const L = Math.hypot(st.vx, st.vz) || 1;
    let nx = pos.x + st.vx / L * st.speed * dt, nz = pos.z + st.vz / L * st.speed * dt;
    if (walk) [nx, nz] = walk.resolve(nx, nz, r);
    const real = Math.hypot(nx - pos.x, nz - pos.z) / Math.max(dt, 1e-5);
    if (dt > 0 && real < st.speed * 0.5 && want > 0) st.speed = Math.max(real, st.speed * 0.85);    // pressed against a wall: slow down instead of running on the spot
    pos.x = nx; pos.z = nz;
    root.rotation.y = st.yaw;
    st.moving = st.speed > 0.05;
    // the blend: idle into walk into jog by speed, the walk and jog kept in step so the feet don't skip
    const s = st.speed, wIdle = 1 - sm(0.02, walkS * 0.45, s), wJog = sm(walkS * 1.05, jogS * 0.92, s), wWalk = Math.max(0, 1 - wIdle - wJog);
    act.idle.setEffectiveWeight(wIdle); act.walk.setEffectiveWeight(wWalk); act.jog.setEffectiveWeight(wJog);
    act.walk.timeScale = Math.min(1.6, Math.max(0.55, s / walkS));
    act.jog.timeScale = Math.min(opts.jogRate || 1.5, Math.max(0.6, s / jogS));
    const wd = clips.walk.duration, jd = clips.jog.duration;
    const ph = wJog > 0.5 ? (act.jog.time % jd) / jd : (act.walk.time % wd) / wd;
    if (wJog > 0.5) act.walk.time = ph * wd; else act.jog.time = ph * jd;
    mixer.update(dt);
    springs.update(dt);
  }
  function place(x, z, yaw = 0) { pos.set(x, 0, z); st.yaw = yaw; root.rotation.y = yaw; st.speed = 0; st.vx = Math.sin(yaw); st.vz = Math.cos(yaw); springs.reset(); }
  // the perspective fix needs his feet in the camera's view space each frame
  function setView(view) { anchor.value.copy(pos).applyMatrix4(view); }
  return { root, model, mirrors, reflect, mixer, clips, act, springs, state: st, update, place, setView, radius: r, get height() { return (opts.height || 1.64); } };
}
