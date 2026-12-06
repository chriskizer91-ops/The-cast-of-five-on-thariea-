// Young Pip: the fox from Pip the Cartographer, as one self-contained piece.
//
// Where it came from (Pip the Cartographer repo, src/app.js, read only):
//   makePipBakeMat  -> bakeMat()        the baked look: the painted atlas, 30% scene light, the face overlay, dithered fade
//   readPipMesh     -> readMesh()       the 'PIPB' mesh format (int16 positions, uint16 uv, uint16 triangles)
//   pipInit/makePip -> makeYoungPip()   the joints at their measured pivots, one rigid baked mesh per joint
//   ACTS, animPip   -> ACTS, animate()  idle and run loops, five one-shot moves, blinking, expressions
//   makeGearBakeMat, makeCloverBlade -> swordMat(), makeSword()   the Clover Blade in his left paw, with its glowing edge
// The code is copied as it was; only the globals became arguments, so nothing else in this repo can disturb him.
//
// Use:
//   import { createYoungPip } from './young-pip.js';
//   const kit = createYoungPip(THREE, { mesh, atlas, faces, rig, swordMesh, swordAtlas });
//     mesh, swordMesh: ArrayBuffer or Uint8Array ('PIPB' files); atlas, swordAtlas: THREE.Texture;
//     faces: { neutral, happy, ... : THREE.Texture }; rig: the parsed young-pip-rig.json
//   const pip = kit.makeYoungPip(); scene.add(pip);
//   every frame: pip.userData.anim(pip, timeSeconds, isMoving, dtSeconds)
//   kit.play(pip, 'attack')   (idle, run, attack, roll, jump, hurt, victory)
//   pip.userData.forceFace = 'happy'   (null = automatic: neutral with blinking, or the move's own face)
// Units: 1 = 1 metre. Feet at y = 0, faces +z, about 2.7 tall to the ear tips.

export const EXPR = ['neutral', 'happy', 'determined', 'hurt', 'surprised', 'worried', 'smug', 'blink'];
export const MOVES = ['idle', 'run', 'attack', 'roll', 'jump', 'hurt', 'victory'];

// keyframed one-shots, from the pose sheets (unchanged)
export const ACTS = {
  attack: { dur: .55, face: 'determined', keys: [[0, {}], [.16, { armL: [0, 0, -2.4], elbowL: [0, 0, -.6], handL: [2.9, 0, 0], body: [-.05, -.45, 0], head: [0, -.2, 0], armR: [-.3, 0, .4] }],
    [.3, { armL: [-1.2, 0, -.15], elbowL: [0, 0, 0], handL: [1.77, 0, 0], body: [.18, .35, 0], legL: [-.45, 0, 0], kneeL: [.3, 0, 0], legR: [.35, 0, 0], armR: [.5, 0, .5], tail: [.2, .4, 0] }],
    [.42, { armL: [-.5, 0, .35], handL: [1.2, 0, 0], body: [.12, .5, 0], legL: [-.45, 0, 0], legR: [.35, 0, 0], armR: [.4, 0, .4] }], [.55, {}]] },
  roll: { dur: .62, face: 'happy', roll: true, keys: [[0, {}], [.1, { legL: [-1.3, 0, 0], kneeL: [1.9, 0, 0], legR: [-1.3, 0, 0], kneeR: [1.9, 0, 0], armL: [-1.4, 0, 0], armR: [-1.4, 0, 0], head: [.5, 0, 0], body: [.5, 0, 0] }],
    [.52, { legL: [-1.3, 0, 0], kneeL: [1.9, 0, 0], legR: [-1.3, 0, 0], kneeR: [1.9, 0, 0], armL: [-1.4, 0, 0], armR: [-1.4, 0, 0], head: [.5, 0, 0], body: [.5, 0, 0] }], [.62, {}]] },
  jump: { dur: .75, face: 'happy', hop: .9, keys: [[0, {}], [.08, { legL: [-.3, 0, 0], kneeL: [.6, 0, 0], legR: [-.3, 0, 0], kneeR: [.6, 0, 0] }],
    [.35, { legL: [-.9, 0, 0], kneeL: [1.3, 0, 0], legR: [-.4, 0, 0], kneeR: [1.0, 0, 0], armR: [-2.7, 0, .4], armL: [-.9, 0, -.4], tail: [-.4, 0, 0] }], [.65, { legL: [-.2, 0, 0], kneeL: [.4, 0, 0] }], [.75, {}]] },
  hurt: { dur: .55, face: 'hurt', keys: [[0, {}], [.1, { body: [-.35, 0, .1], head: [-.3, 0, .25], armL: [-.7, 0, -.7], armR: [-.7, 0, .7], legL: [.3, 0, 0], tail: [-.5, 0, 0] }], [.3, { body: [-.25, 0, .05], head: [-.2, 0, .2], armL: [-.5, 0, -.5], armR: [-.5, 0, .5] }], [.55, {}]] },
  victory: { dur: 1.6, face: 'happy', bounce: true, keys: [[0, {}], [.25, { armL: [0, 0, -1.45], elbowL: [0, 0, -1.5], handL: [2.14, 0, 0], armR: [-.5, 0, .6], elbowR: [-1.6, 0, 0], body: [-.12, 0, 0], head: [-.15, 0, .1], tail: [-.3, 0, 0] }],
    [1.35, { armL: [0, 0, -1.45], elbowL: [0, 0, -1.5], handL: [2.14, 0, 0], armR: [-.5, 0, .6], elbowR: [-1.6, 0, 0], body: [-.12, 0, 0], head: [-.15, 0, -.1], tail: [-.3, .3, 0] }], [1.6, {}]] }
};
export const JOINTS = ['body', 'head', 'armL', 'elbowL', 'handL', 'armR', 'elbowR', 'legL', 'kneeL', 'legR', 'kneeR', 'tail'];
// parent of each joint (the rest hang straight off the rig)
export const PARENT = { elbowL: 'armL', handL: 'elbowL', elbowR: 'armR', handR: 'elbowR', kneeL: 'legL', kneeR: 'legR' };
export const JOINT_ORDER = ['body', 'head', 'tail', 'armL', 'elbowL', 'handL', 'legL', 'kneeL', 'armR', 'elbowR', 'handR', 'legR', 'kneeR'];

const BAYER = `float bay(vec2 p){ ivec2 q = ivec2(mod(p, 4.0)); int i = q.x + q.y * 4;
  float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[i] + .5) / 16.; }`;

/** 'PIPB' blob -> { partName: { geo, tris } }   (int16 positions in 1/8192 m relative to the joint pivot, uint16 uv, uint16 indices) */
export function readMesh(THREE, buf) {
  const a = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dv = new DataView(a.buffer, a.byteOffset, a.byteLength), n = dv.getUint32(4, true), out = {}; let o = 8;
  for (let k = 0; k < n; k++) {
    let name = ''; for (let i = 0; i < 8; i++) if (a[o + i]) name += String.fromCharCode(a[o + i]); o += 8;
    const nv = dv.getUint32(o, true), nt = dv.getUint32(o + 4, true); o += 8;
    const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint16Array(nt * 3);
    for (let i = 0; i < nv * 3; i++, o += 2) pos[i] = dv.getInt16(o, true) / 8192;
    for (let i = 0; i < nv * 2; i++, o += 2) uv[i] = dv.getUint16(o, true) / 65535;
    for (let i = 0; i < nt * 3; i++, o += 2) idx[i] = dv.getUint16(o, true);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); g.computeBoundingSphere();
    out[name] = { geo: g, tris: nt };
  }
  return out;
}

export function createYoungPip(THREE, data) {
  const V3 = THREE.Vector3;
  for (const t of [data.atlas, data.swordAtlas, ...Object.values(data.faces)]) {
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  }
  const RIG = data.rig, PARTS = readMesh(THREE, data.mesh), SWORD = readMesh(THREE, data.swordMesh).sword, FACES = data.faces;

  // Pip's baked look: the atlas colour is the art's own shading, so the scene light only adds 30%; the face texture is laid over the front
  function bakeMat(faceOn) {
    const m = new THREE.MeshLambertMaterial({ map: data.atlas, flatShading: true });
    const r = RIG.face;
    m.userData.u = { uFade: { value: 1 }, uFace: { value: FACES.neutral }, uFaceOn: { value: faceOn ? 1 : 0 }, uRect: { value: new THREE.Vector4(r[0], r[1], r[2], r[3]) }, uLit: { value: .3 } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, m.userData.u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGP; varying vec3 vON;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGP = position; vON = normal;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vGP; varying vec3 vON; uniform sampler2D uFace; uniform float uFaceOn, uFade, uLit; uniform vec4 uRect;
${BAYER}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
if (uFaceOn > .5) { vec2 fu = (vGP.xy - uRect.xy) / uRect.zw;
  if (fu.x > 0. && fu.x < 1. && fu.y > 0. && fu.y < 1.) { vec4 f = texture2D(uFace, fu); diffuseColor.rgb = mix(diffuseColor.rgb, f.rgb, f.a * smoothstep(.08, .3, normalize(vON).z)); } }
if (uFade < .999 && bay(gl_FragCoord.xy) > uFade) discard;`)
        .replace('#include <opaque_fragment>', 'outgoingLight = mix(diffuseColor.rgb, outgoingLight, uLit);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'youngPipBake' + (faceOn ? 'F' : '');
    return m;
  }
  // the sword's look: the same, plus the glow mask in the atlas alpha (the green edge) and a hit-flash tint
  function swordMat() {
    const m = new THREE.MeshLambertMaterial({ map: data.swordAtlas, flatShading: true });
    m.userData.u = { uFade: { value: 1 }, uLit: { value: .3 }, uFlash: { value: 0 }, uGlow: { value: 0 } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, m.userData.u);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
uniform float uFade, uLit, uFlash, uGlow;
${BAYER}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
float gm = clamp((1. - diffuseColor.a) / .784, 0., 1.); diffuseColor.a = 1.;
if (uFade < .999 && bay(gl_FragCoord.xy) > uFade) discard;`)
        .replace('#include <opaque_fragment>', `outgoingLight = mix(diffuseColor.rgb, outgoingLight, uLit);
outgoingLight += (diffuseColor.rgb * .9 + vec3(.12, .1, .02)) * gm * uGlow;
outgoingLight = mix(outgoingLight, vec3(1., .42, .3), uFlash * .6);
#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'youngPipSword';
    return m;
  }
  const BODY_MAT = bakeMat(false);

  function makeSword() {
    const root = new THREE.Group(), mat = swordMat(), mesh = new THREE.Mesh(SWORD.geo, mat);
    root.add(mesh);
    let glintAt = -1e9;
    mesh.onBeforeRender = () => { const t = performance.now() / 1000, g = Math.max(0, 1 - (t - glintAt) * 2.6);
      mat.userData.u.uGlow.value = .42 + .1 * Math.sin(t * 2.3) + g * 1.2; };
    mat.userData.u.uGlow.value = .42;
    root.userData = { tris: SWORD.tris, mat, play(name) { if (name === 'glint') glintAt = performance.now() / 1000; } };
    return root;
  }

  function makeYoungPip() {
    const faceMat = bakeMat(true);       // one per Pip, so two Pips can pull different faces
    const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
    const J = {}, PV = RIG.pivots; let tris = 0, pieces = 0;
    // every joint sits at its measured pivot; its baked mesh is stored relative to that pivot
    const grp = (name, parent, par) => {
      const g = new THREE.Group(), p = PV[name], q = par ? PV[par] : [0, 0, 0]; g.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); g.name = name;
      parent.add(g); J[name] = g; g.userData.rest = g.position.clone();
      const part = PARTS[name]; if (part) { g.add(new THREE.Mesh(part.geo, name === 'head' ? faceMat : BODY_MAT)); tris += part.tris; pieces++; }
      return g;
    };
    grp('body', rig); grp('head', rig); grp('tail', rig);
    for (const S of ['L', 'R']) { grp('arm' + S, rig); grp('elbow' + S, J['arm' + S], 'arm' + S); grp('hand' + S, J['elbow' + S], 'elbow' + S); grp('leg' + S, rig); grp('knee' + S, J['leg' + S], 'leg' + S); }
    const sword = makeSword(); sword.rotation.set(1.0, 0, 0); sword.scale.setScalar(1.3); J.handL.add(sword); J.sword = sword;
    root.userData = { J, rig, faceMat, tris: tris + sword.userData.tris, bodyTris: tris, swordTris: sword.userData.tris, pieces: pieces + 1,
      anim: animate, loop: 'idle', act: null, actT: 0, face: 'neutral', blinkT: 2 };
    return root;
  }

  function play(m, name) { const u = m.userData; if (ACTS[name]) { u.act = name; u.actT = 0; } else u.loop = name; }
  const sm = x => x * x * (3 - 2 * x);
  // procedural idle and run, blended; one-shots override them (unchanged from the original animPip)
  function animate(m, t, moving, dt) {
    const u = m.userData, J = u.J;
    const k = u.blend = THREE.MathUtils.lerp(u.blend || 0, (moving || u.loop === 'run') ? 1 : 0, Math.min(1, dt * 8));
    const s = Math.sin(t * 11), br = Math.sin(t * 2.2), pose = {};
    pose.legL = [s * .8 * k, 0, 0]; pose.legR = [-s * .8 * k, 0, 0];
    pose.kneeL = [Math.max(0, -Math.cos(t * 11)) * 1.1 * k + .05, 0, 0]; pose.kneeR = [Math.max(0, Math.cos(t * 11)) * 1.1 * k + .05, 0, 0];
    pose.armL = [-.12 - s * .35 * k, 0, 0]; pose.elbowL = [-.45, 0, 0]; pose.handL = [0, 0, 0];
    pose.armR = [s * .9 * k, 0, .03 * br * (1 - k)]; pose.elbowR = [-.25 - .5 * k, 0, 0];
    pose.body = [.14 * k, 0, 0]; pose.head = [-.06 * k + .03 * br * (1 - k), 0, .04 * Math.sin(t * 1.3) * (1 - k)];
    pose.tail = [.1 * k, Math.sin(t * (k > .5 ? 11 : 2.5)) * (k > .5 ? .25 : .18), 0];
    let lift = Math.abs(Math.cos(t * 11)) * .07 * k + br * .012 * (1 - k), rollA = 0, face = 'neutral';
    if (u.act) {
      const A = ACTS[u.act]; if (!u.freeze) u.actT += dt; const at = u.actT;
      if (at >= A.dur) u.act = null;
      else {
        let i = 0; while (i < A.keys.length - 2 && at > A.keys[i + 1][0]) i++;
        const [t0, p0] = A.keys[i], [t1, p1] = A.keys[i + 1], w = sm(THREE.MathUtils.clamp((at - t0) / (t1 - t0), 0, 1));
        const env = Math.min(1, at / .06, (A.dur - at) / .08);
        for (const j of JOINTS) { const a = p0[j] || [0, 0, 0], b = p1[j] || [0, 0, 0], base = pose[j] || [0, 0, 0];
          const key = [0, 1, 2].map(c => a[c] + (b[c] - a[c]) * w);
          pose[j] = (p0[j] || p1[j]) ? key.map((v, c) => base[c] * (1 - env) + v * env) : base.map(v => v * (1 - env)); }
        if (A.roll) rollA = sm(THREE.MathUtils.clamp((at - .08) / .46, 0, 1)) * Math.PI * 2;
        if (A.hop) lift = Math.max(0, Math.sin(Math.PI * THREE.MathUtils.clamp((at - .08) / .6, 0, 1))) * A.hop;
        if (A.bounce) lift = Math.abs(Math.sin(at * 7)) * .12 * Math.min(1, (A.dur - at) * 4);
        face = A.face;
      }
    }
    if (u.bindPose) { for (const j of JOINTS) pose[j] = [0, 0, 0]; lift = 0; }   // the reference pose, as sculpted
    for (const j of JOINTS) J[j].rotation.set(...pose[j]);
    const C = new V3(0, .9, 0);   // roll around the belly, not the feet
    u.rig.rotation.x = rollA; u.rig.position.copy(C).sub(C.clone().applyAxisAngle(new V3(1, 0, 0), rollA)); u.rig.position.y += lift + (rollA ? Math.sin(rollA / 2) * .25 : 0);
    u.blinkT -= dt; if (u.blinkT < 0) u.blinkT = 2.5 + Math.random() * 2.5;
    if (face === 'neutral' && u.blinkT < .12) face = 'blink';
    if (u.forceFace) face = u.forceFace;
    u.face = face; u.faceMat.userData.u.uFace.value = FACES[face];
  }

  return { makeYoungPip, play, animate, EXPR, MOVES, parts: PARTS };
}
