// kore.js: Kore's spell lights, ported from Moon Faire's Kore (Coven of the Moon Faire, jester_kit.js) to three.js 0.170.
// Each move's lights are Moon Faire's own code, line for line where it could be, keyed to the move's own clock. The numbers
// are Moon Faire's (metres, seconds): the fight draws her at Moon Faire's size (her root scaled 1 / 0.61).
//
//   const fx = makeKoreFx({ hero, scene, camera, clips });  // hero: Kore's loaded scene inside a group scaled 1 / 0.61
//   fx.play('g_rebuke');  ...each frame, after the animation and springs: fx.update(dt);
//   fx.state: what the fight tells her (Moon Faire's J.charge and J.game):
//     charge   0..1, the blows she has caught (dust round her; full when Sealed Fate is ready)
//     catches  0..3, blows she will still catch after a taunt (small new moons circling her)
//     fates    [{ x, y, z, r, h, k, sealed }] Fate on each foe (dust falling round it like sand; sealed: a ring and a small eclipse)
//     others   [{ x, z, h }] the foes she is not casting at (Sealed Fate's splash reaches each)
//     friends  [{ x, z }] where fainted friends lie (Curtain Call's rising lights)
//   fx.dark (0..1, how far the place round her should go black) and fx.shake (a rumble) are for the host to use.
//   KORE_SOUNDS: which sound (game/sound/sound.js) each move plays, and when.
import * as THREE from 'three';
import { COL, V_GOLD, V_VIOLET, V_STAR, V_ICE, V_EMBER, VBLEND, V_END, glowOnly, textures, makePoints, makeSprite, show, makeShocks, makeLook, heroGlow, makeTrance, seedGeo, vC,
  TAU, cl, sm, win, lerp, vcl, vramp, vease, vwin, rs } from './kit.js';

const PI = Math.PI;
COL.silver = [0.84, 0.88, 1.0]; COL.dusk = [0.36, 0.12, 0.70];

// which sounds each move plays: [seconds into the move, sound name, ...its arguments] (plan section 2)
export const KORE_SOUNDS = {
  g_rebuke: [[0.25, 'bellFlail'], [1.13, 'strike', 1.2, 'gold'], [1.13, 'chainLash', 0.9]],
  taunt_attack: [[0.1, 'jesterJab'], [3.32, 'strike', 0.9, 'gold'], [3.70, 'fateRipple', 1.0]],
  taunt_heal: [[1.5, 'waxingLight'], [5.48, 'jesterHeal']],
  g_seal: [[0, 'sealBegin', false], [4.0, 'sealToll'], [4.02, 'fateEnds', 1.2], [4.25, 'fateRipple', 0.8]],
  g_curtain: [[0, 'curtainCall'], [1.2, 'sealBegin', true], [4.0, 'sealToll'], [4.02, 'fateEnds', 1.2], [4.25, 'fateRipple', 0.8], [9.15, 'fateEnds', 1.0], [10.82, 'curtainBow']],
  doom_dance: [[0, 'tranceBegin'], [0.5, 'tranceBurst', 0.7], [0.55, 'tranceShine', 'jester'], [0.9, 'doomDance']],
  ill_omen: [[0.36, 'witchfire'], [1.3, 'strike', 0.7, 'gold']],
  jest_sparks: [[0.1, 'jesterJab'], [1.3, 'strike', 0.6, 'gold'], [1.8, 'strike', 0.6, 'gold'], [2.3, 'strike', 0.8, 'gold']],
  hush: [[0.6, 'moonBlades'], [3.12, 'strike', 0.6, 'gold']],
  stop: [[0.45, 'sealBegin', false], [3.0, 'fateEnds', 0.6]],
  gravity: [[0.2, 'fateRipple', 0.6], [1.46, 'fateRipple', 1.2]],
  royal_reversal: [[0.72, 'blessCast'], [2.4, 'blessCast']],
  against_all_odds: [[0.5, 'waxingLight']],
  last_toll: [[0.5, 'bellFlail'], [3.9, 'sealToll']],
  mirage: [[0.2, 'jesterJab'], [1.0, 'blessCast']],
  hurt_laugh: [[0.08, 'hit', 0.9]], hurt_dust: [[0.08, 'hit', 0.9]]
};

// her bells as the flail's head: two small gold bells like the pair on her belt chain, drawn bigger (as Moon Faire does)
function bellHead() {
  const g = new THREE.Group();
  const prof = [[0.0, 0.0], [0.004, 0.0], [0.018, 0.004], [0.026, 0.014], [0.028, 0.026], [0.024, 0.038], [0.017, 0.046], [0.008, 0.050], [0.0, 0.051]].map(([r, y]) => new THREE.Vector2(r, -y));
  const geo = new THREE.LatheGeometry(prof.reverse(), 24); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xe8b44a, roughness: 0.28, metalness: 0.85, emissive: 0x6a3c06, emissiveIntensity: 0.6, side: THREE.DoubleSide });
  for (const [x, y, z, s] of [[-0.024, -0.012, 0.004, 1.0], [0.022, -0.02, -0.004, 0.94]]) { const b = new THREE.Mesh(geo, mat); b.position.set(x, y, z); b.scale.setScalar(1.5 * s); b.rotation.z = x < 0 ? 0.18 : -0.2; b.userData.p0 = b.position.clone(); b.userData.r0 = b.rotation.z; b.userData.s0 = 1.5 * s; g.add(b); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0025, 8, 16), mat); ring.position.set(0, 0.004, 0); g.add(ring);
  return g;
}

// ---------- pictures for her gear spells (drawn once on a canvas) ----------
const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
let KTEX = null;
function koreTextures() {
  if (KTEX) return KTEX;
  // a crooked star: black at heart, violet at the rim
  const omenPath = (g, m, k) => { const R = [1.0, 0.34, 0.62, 0.26, 0.96, 0.42, 0.52, 0.30, 0.80, 0.30], A = [0.03, 0.12, 0.19, 0.30, 0.44, 0.50, 0.63, 0.72, 0.78, 0.92]; g.beginPath(); for (let i = 0; i < 10; i++) { const a = A[i] * TAU - PI / 2, r = R[i] * m * k; if (i) g.lineTo(r * Math.cos(a), r * Math.sin(a)); else g.moveTo(r * Math.cos(a), r * Math.sin(a)); } g.closePath(); };
  const omen = (() => {
    const S = 256, c = cvs(S, S), g = c.getContext('2d'), m = S / 2; g.translate(m, m);
    g.shadowColor = 'rgba(150,70,255,0.9)'; g.shadowBlur = 22; omenPath(g, m, 0.80); g.fillStyle = 'rgba(40,10,80,1)'; g.fill(); g.fill();
    g.shadowBlur = 0; const gr = g.createRadialGradient(0, 0, 0, 0, 0, m * 0.8); gr.addColorStop(0, 'rgba(4,0,10,1)'); gr.addColorStop(0.55, 'rgba(14,2,34,1)'); gr.addColorStop(1, 'rgba(70,22,130,1)'); omenPath(g, m, 0.80); g.fillStyle = gr; g.fill();
    g.lineJoin = 'round'; g.lineWidth = 3.2; g.strokeStyle = 'rgba(206,150,255,0.95)'; g.stroke();
    return ctex(c, true);
  })();
  const omenGlow = (() => { const S = 256, c = cvs(S, S), g = c.getContext('2d'), m = S / 2; g.translate(m, m); g.shadowColor = '#fff'; g.shadowBlur = 18; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#fff'; omenPath(g, m, 0.80); g.stroke(); return ctex(c); })();
  // a clock without numerals: a ring, a finer ring, twelve spokes
  const clock = (() => {
    const S = 512, c = cvs(S, S), g = c.getContext('2d'), m = S / 2; g.translate(m, m); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 12;
    g.lineWidth = 8; g.beginPath(); g.arc(0, 0, m * 0.88, 0, TAU); g.stroke();
    g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, m * 0.78, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, m * 0.20, 0, TAU); g.stroke();
    for (let k = 0; k < 12; k++) { g.lineWidth = k % 3 === 0 ? 4.5 : 2; g.beginPath(); g.moveTo(0, -m * (k % 3 === 0 ? 0.22 : 0.44)); g.lineTo(0, -m * 0.76); g.stroke(); g.rotate(TAU / 12); }
    for (let k = 0; k < 60; k++) { g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -m * 0.80); g.lineTo(0, -m * 0.86); g.stroke(); g.rotate(TAU / 60); }
    g.beginPath(); g.arc(0, 0, m * 0.045, 0, TAU); g.fill();
    return ctex(c);
  })();
  // a dark halo: night inside, a violet rim
  const halo = (() => {
    const S = 256, c = cvs(S, S), g = c.getContext('2d'), m = S / 2, gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(6,0,14,0.94)'); gr.addColorStop(0.58, 'rgba(10,2,26,0.90)'); gr.addColorStop(0.74, 'rgba(60,20,120,0.92)'); gr.addColorStop(0.80, 'rgba(170,96,255,0.95)'); gr.addColorStop(0.87, 'rgba(90,34,190,0.40)'); gr.addColorStop(1, 'rgba(60,20,140,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S); return ctex(c, true);
  })();
  KTEX = { omen, omenGlow, clock, halo };
  return KTEX;
}

export function makeKoreFx(opts) {
  const { hero, scene } = opts;
  const camNow = () => opts.camera;
  const fx = new THREE.Group(); fx.name = 'kore-fx'; scene.add(fx);
  const B = {}; hero.traverse((o) => { if (o.isBone) B[o.name] = o; });
  const tex = textures(), ktex = koreTextures(), P = makePoints(fx, 900), SH = makeShocks(fx, 10), VF = makeLook(fx, camNow), glow = heroGlow(hero);
  const { emit, burst, mist, motes } = P, shock = SH.shock;
  const V = () => new THREE.Vector3(), Qt = () => new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0), X_AX = new THREE.Vector3(1, 0, 0), Y_AX = UP, Z_AX = new THREE.Vector3(0, 0, 1), V_ID = Qt();
  const vFlatQ = Qt().setFromAxisAngle(X_AX, -PI / 2), V_SKEW = new THREE.Vector3(0.6, 0.8, 0).normalize();
  const _h1 = V(), _h2 = V(), _h3 = V(), _h4 = V(), _c1 = V(), _c2 = V(), _c3 = V(), _l1 = V(), _l2 = V(), _l3 = V(), _l4 = V(), _l5 = V(), _g1 = V(), _g2 = V(), _g3 = V();
  const _tgt = V().set(1, 0, 0), _rq0 = Qt(), _rp = V(), _Lq1 = Qt(), _Lq2 = Qt(), _rx = V(), _fwd = V();
  const above = (out, p, d) => out.copy(p).addScaledVector(UP, d);
  const vgyro = (q, ax, ang) => q.clone().multiply(Qt().setFromAxisAngle(ax, ang));
  const camRight = (out) => out.set(1, 0, 0).applyQuaternion(camNow().quaternion), camFwd = (out) => out.set(0, 0, -1).applyQuaternion(camNow().quaternion);
  const ease = (u) => u * u * (3 - 2 * u);

  // ---- sprites: glows (added light) and a few drawn pictures (normal blending: they can be dark) ----
  const auto = [];
  const spriteA = (t, c, order) => { const s = makeSprite(fx, t, c, order); auto.push(s); return s; };
  const spriteN = (t, order) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true, opacity: 0 })); s.visible = false; s.renderOrder = order || 27; fx.add(s); auto.push(s); return s; };
  const showN = (s, p, size, op, rot) => { if (op <= 0.003) { s.visible = false; return; } s.visible = true; s.position.copy(p); s.scale.set(size, size, 1); s.material.opacity = Math.min(1, op); if (rot != null) s.material.rotation = rot; };
  const gHandR = spriteA(tex.glow, COL.violet), gHandL = spriteA(tex.glow, COL.violet), gMain = spriteA(tex.glow, [0.8, 0.2, 0.7]), gCore = spriteA(tex.glow, COL.pale), gAux = spriteA(tex.glow, [0.45, 0.16, 0.85]);
  const sigil = spriteA(tex.sigil, [0.95, 0.45, 1.0], 29), sigil2 = spriteA(tex.sigil, [0.95, 0.45, 1.0], 29), gGold = spriteA(tex.glow, COL.gold), ringGold = spriteA(tex.sigil, COL.gold, 29);
  const gX1 = spriteA(tex.glow, COL.violet), gX2 = spriteA(tex.glow, COL.pale), gX3 = spriteA(tex.glow, COL.dusk);
  const omenDark = spriteN(ktex.omen, 28), omenGlow = spriteA(ktex.omenGlow, [0.72, 0.36, 1.0], 29), clock = spriteA(ktex.clock, [0.74, 0.40, 1.0], 29), clock2 = spriteA(ktex.clock, [0.95, 0.80, 1.0], 29), halo = spriteN(ktex.halo, 26);
  // ---- meshes: the Hush ring, the marks on the floor, the shaft of light, the gravity well, the mirror ----
  const addMat = (c) => glowOnly(new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide }));
  const hushRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 12, 96), addMat(COL.violet)); hushRing.renderOrder = 27; fx.add(hushRing); auto.push(hushRing);
  const floorSig = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glowOnly(new THREE.MeshBasicMaterial({ map: tex.sigil, color: new THREE.Color(...COL.violet), transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide }))); m.rotation.x = -PI / 2; m.renderOrder = 25; fx.add(m); auto.push(m); return m; });
  function floorSigil(c, R, op, t, col) { floorSig.forEach((m, i) => { m.visible = op > 0.003; if (!m.visible) return; m.position.set(c.x, c.y + 0.014 + i * 0.004, c.z); m.scale.setScalar(R * (i ? 0.6 : 1)); m.rotation.z = (i ? -1.6 : 1) * t * 0.45; m.material.opacity = op * (i ? 0.6 : 0.8); m.material.color.setRGB(...(col || COL.violet)); }); }
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowOnly(new THREE.MeshBasicMaterial({ map: tex.shaft, color: new THREE.Color(...COL.pale), transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide }))); shaft.renderOrder = 24;      // behind her, not over her: her painted colours wash out under added light fx.add(shaft); auto.push(shaft);
  shaft.onBeforeRender = (rn, sc, cam) => { shaft.rotation.set(0, Math.atan2(cam.position.x - shaft.position.x, cam.position.z - shaft.position.z), 0); shaft.updateMatrixWorld(); };
  function beam(c, w, h, op, col) { shaft.visible = op > 0.003; if (!shaft.visible) return; shaft.position.set(c.x, c.y + h / 2, c.z); shaft.scale.set(w, h, 1); shaft.material.opacity = op; shaft.material.color.setRGB(...col); }
  const well = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: 1 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uA; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(mix(vec3(0.01,0.0,0.02), vec3(0.75,0.32,1.0), f) * (0.2 + f * 2.2), uA); }' }));
  well.renderOrder = 26; fx.add(well); auto.push(well);
  // the small mirror of Royal Reversal: a silver face, a dark back, a frame, a crescent on top and a stem
  const mirror = new THREE.Group(), mirrorSpin = new THREE.Group(); mirror.add(mirrorSpin); fx.add(mirror); auto.push(mirror);
  const crescM = new THREE.MeshStandardMaterial({ color: 0x5a4a70, roughness: 0.35, metalness: 0.7, emissive: 0xd9b8ff, emissiveIntensity: 0 });
  {
    const RX = 0.074, RY = 0.094, disc = new THREE.CircleGeometry(1, 48);
    const silver = new THREE.MeshStandardMaterial({ color: 0xdcd4f4, roughness: 0.10, metalness: 0.6, emissive: 0x7a5ac8, emissiveIntensity: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0a0612, roughness: 0.22, metalness: 0.7, emissive: 0x2a0a50, emissiveIntensity: 0.25 });
    const frameM = new THREE.MeshStandardMaterial({ color: 0xcac6dc, roughness: 0.26, metalness: 0.8, emissive: 0x3a3450, emissiveIntensity: 0.4 });
    const f = new THREE.Mesh(disc, silver); f.scale.set(RX, RY, 1); f.position.z = 0.003; const b = new THREE.Mesh(disc, dark); b.scale.set(RX, RY, 1); b.rotation.y = PI; b.position.z = -0.003;
    const fr = new THREE.Mesh(new THREE.TorusGeometry(1, 0.085, 10, 56), frameM); fr.scale.set(RX, RY, 0.09);
    const R = 0.034, r = 0.0300, d = 0.0165, y0 = (r * r - R * R - d * d) / (2 * d), x0 = Math.sqrt(R * R - y0 * y0), a0 = Math.atan2(y0, x0), b0 = Math.atan2(y0 + d, x0), pts = [];
    for (let i = 0; i <= 24; i++) { const an = a0 + (PI - 2 * a0) * i / 24; pts.push(new THREE.Vector2(R * Math.cos(an), R * Math.sin(an))); }
    for (let i = 1; i < 24; i++) { const an = PI - b0 - (PI - 2 * b0) * i / 24; pts.push(new THREE.Vector2(r * Math.cos(an), r * Math.sin(an) - d)); }
    const cr = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.005, bevelEnabled: false }), crescM); cr.position.set(0, RY + 0.016, -0.0025);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.05, 8), frameM); stem.position.y = -RY - 0.022; const knob = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), frameM); knob.position.y = -RY - 0.05;
    for (const m of [f, b, fr, cr, stem, knob]) mirrorSpin.add(m);
  }

  // ---- light on her (a tint in her material: she is unlit), the house lights going down, and a rumble ----
  const light = (p, k, hex) => glow.light(p, k, hex == null ? 0xb060ff : hex);
  let dimK = 0, darkK = 0, darkNow = 0, shakeNow = 0;
  const dim = (k) => { if (k > dimK) dimK = k; };

  // ---- named points on her (Moon Faire's anchor()), from our bones ----
  const OFF = { handR: new THREE.Vector3(-0.014, -0.036, 0.008), handL: new THREE.Vector3(0.014, -0.036, 0.008), tipR: new THREE.Vector3(-0.016, -0.072, 0.012), tipL: new THREE.Vector3(0.016, -0.072, 0.012) };
  function anchor(name, out) {
    out = out || V(); hero.updateMatrixWorld(true);
    switch (name) {
      case 'handR': return out.copy(OFF.handR).applyMatrix4(B.hand_R.matrixWorld);
      case 'handL': return out.copy(OFF.handL).applyMatrix4(B.hand_L.matrixWorld);
      case 'tipR': return out.copy(OFF.tipR).applyMatrix4(B.hand_R.matrixWorld);
      case 'tipL': return out.copy(OFF.tipL).applyMatrix4(B.hand_L.matrixWorld);
      case 'chest': return out.set(0, 0.03, 0.07).applyMatrix4(B.chest.matrixWorld);
      case 'pendant': return out.set(0, 0.075, 0.085).applyMatrix4(B.chest.matrixWorld);
      case 'head': return out.set(0, 0.06, 0.05).applyMatrix4(B.head.matrixWorld);
      case 'bells': return out.set(0, -0.06, 0.01).applyMatrix4(B.chain.matrixWorld);
      case 'hips': return out.setFromMatrixPosition(B.hips.matrixWorld);
      case 'feet': return out.setFromMatrixPosition(hero.parent.matrixWorld);
      default: return out.set(0, 0.03, 0.07).applyMatrix4(B.chest.matrixWorld);
    }
  }
  // the frame she casts in, and the middle of her foe: 2.6 m to her left (+x), as in Moon Faire. A twirl turns her hips,
  // not her root, so this frame never spins (Moon Faire's loreFrame)
  function frame() { hero.parent.getWorldQuaternion(_rq0); hero.parent.getWorldPosition(_rp); _tgt.set(1, 0, 0).applyQuaternion(_rq0); }
  const at0 = (out, x, y, z) => out.set(x, y, z).applyQuaternion(_rq0).add(_rp);
  let tgtK = 1;
  const tgt0 = (out) => at0(out, 2.6 * tgtK, 1.15, 0);
  const toward = (out, p, d) => out.copy(p).addScaledVector(_tgt, d >= 2 ? d * tgtK : d);
  const fxHitP = V();

  // ---- the flail: the hip bells on their chain, loose in her hand (a rope of 15 points) ----
  const FL_N = 15, flP = [], flV = []; for (let i = 0; i < FL_N; i++) { flP.push(V()); flV.push(V()); }
  const beadMat = new THREE.MeshStandardMaterial({ color: 0xe0ad48, roughness: 0.25, metalness: 0.9, emissive: 0x5a3606, emissiveIntensity: 0.5 });
  const flBeads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0085, 10, 8), beadMat, FL_N - 1); flBeads.frustumCulled = false;
  const flHead = bellHead(), flail = new THREE.Group(); flail.add(flBeads, flHead); flail.visible = false; fx.add(flail);
  function flailSingle(on) { flHead.children.forEach((b, i) => { if (!b.userData.p0) return; b.visible = !on || i === 0; if (on && i === 0) { b.position.set(0, 0.0, 0); b.scale.setScalar(2.0); b.rotation.z = 0; } else { b.position.copy(b.userData.p0); b.scale.setScalar(b.userData.s0); b.rotation.z = b.userData.r0; } }); }
  // the gold trail behind the bells: Moon Faire's numbers (5 cm wide, full strength). Theirs never showed: it was set before the move said how strong
  const TRAIL_N = 26, trailPts = []; for (let i = 0; i < TRAIL_N; i++) trailPts.push(V());
  const trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 6), 3));
  { const col = new Float32Array(TRAIL_N * 6), idx = []; for (let i = 0; i < TRAIL_N; i++) { const a = Math.pow(1 - i / (TRAIL_N - 1), 2.0); for (let k = 0; k < 6; k++) col[i * 6 + k] = [1.0, 0.62, 0.18][k % 3] * a; if (i < TRAIL_N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } trailGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); trailGeo.setIndex(idx); }
  const trail = new THREE.Mesh(trailGeo, glowOnly(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }))); trail.frustumCulled = false; trail.visible = false; trail.renderOrder = 29; fx.add(trail);
  let flInit = false, trailOn = 0;
  const _im = new THREE.Matrix4(), _fa = V(), _fb = V(), _tw = V(), _tv = V();
  function stepFlail(dt, hand, len, drive, driveW) {          // a rope from her hand; drive pulls the bells toward a scripted point
    const seg = len / (FL_N - 1);
    if (!flInit) { for (let i = 0; i < FL_N; i++) { flP[i].copy(hand); flP[i].y -= i * seg; flV[i].copy(flP[i]); } flInit = true; for (let i = 0; i < TRAIL_N; i++) trailPts[i].copy(flP[FL_N - 1]); }
    const steps = dt > 0 ? 3 : 0, h = dt / 3, floorY = _rp.y + 0.03;
    for (let s = 0; s < steps; s++) {
      for (let i = 1; i < FL_N; i++) { const p = flP[i], v = flV[i]; _fa.subVectors(p, v).multiplyScalar(0.985); v.copy(p); p.add(_fa); p.y -= 9.8 * h * h * (i === FL_N - 1 ? 1.6 : 1); if (p.y < floorY) p.y = floorY; }
      if (drive && driveW > 0) flP[FL_N - 1].lerp(drive, 1 - Math.pow(1 - driveW, h * 60));
      for (let it = 0; it < 6; it++) { flP[0].copy(hand); for (let i = 1; i < FL_N; i++) { _fa.subVectors(flP[i], flP[i - 1]); const L = _fa.length() || 1e-6, k = (L - seg) / L; if (i === 1) flP[i].addScaledVector(_fa, -k); else { flP[i - 1].addScaledVector(_fa, k * 0.5); flP[i].addScaledVector(_fa, -k * 0.5); } } }
    }
    flP[0].copy(hand);
    for (let i = 0; i < FL_N - 1; i++) { _fa.copy(flP[i]).lerp(flP[i + 1], 0.5); _im.makeTranslation(_fa.x, _fa.y, _fa.z); flBeads.setMatrixAt(i, _im); }
    flBeads.instanceMatrix.needsUpdate = true;
    const head = flP[FL_N - 1]; flHead.position.copy(head); _fa.subVectors(head, flP[FL_N - 2]).normalize(); flHead.quaternion.setFromUnitVectors(_fb.set(0, -1, 0), _fa);
    for (let i = TRAIL_N - 1; i > 0; i--) trailPts[i].copy(trailPts[i - 1]); trailPts[0].copy(head);
    // the ribbon is widened across its own path and toward the camera, so it reads from any side (Moon Faire widened it up and down only)
    const ta = trailGeo.attributes.position.array, cp = camNow().position;
    for (let i = 0; i < TRAIL_N; i++) {
      const p = trailPts[i], q = trailPts[Math.min(TRAIL_N - 1, i + 1)], o = trailPts[Math.max(0, i - 1)], w = 0.05 * (1 - i / TRAIL_N);
      _tw.subVectors(o, q); _tv.subVectors(cp, p); _tw.cross(_tv); if (_tw.lengthSq() < 1e-10) _tw.set(0, 1, 0); _tw.normalize().multiplyScalar(w);
      ta[i * 6] = p.x + _tw.x; ta[i * 6 + 1] = p.y + _tw.y; ta[i * 6 + 2] = p.z + _tw.z; ta[i * 6 + 3] = p.x - _tw.x; ta[i * 6 + 4] = p.y - _tw.y; ta[i * 6 + 5] = p.z - _tw.z;
    }
    trailGeo.attributes.position.needsUpdate = true; trail.visible = trailOn > 0.01; trail.material.opacity = Math.min(1, trailOn);
  }
  function bellsShown(on) { if (B.chain) { B.chain.scale.setScalar(on ? 1 : 0.0001); B.chain.updateMatrixWorld(true); } }

  // ---- the fight's state (Moon Faire's J.charge and J.game) ----
  const state = { charge: 0, catches: 0, fates: [], others: [], friends: [] };
  const cue = (a, name, at) => { if (a.t >= at && !a.fired[name]) { a.fired[name] = true; return true; } return false; };

  // ========================================= her moves =========================================
  // Gilded Rebuke (Moon Faire's flipbook move: 8 frames at 4 fps, the bells strike on frame 5)
  function gildedRebuke(a, dt) {
    const T = a.t; if (T < 0.22 || T > 1.82) return;
    const hand = anchor('handR', _h1), len = lerp(0.14, 0.64, sm(0.25, 0.6, T)) * (1 - 0.78 * sm(1.52, 1.82, T));
    const strike = win(T, 0.9, 1.34, 0.05), whip = win(T, 0.58, 0.9, 0.08);
    let w = 0; const drive = _c1;
    if (strike > 0.01) { toward(drive, hand, len); drive.y += 0.01; w = 0.55 * strike; }
    else if (whip > 0.01) { toward(drive, hand, -0.55 * len); drive.y += len * 0.8; w = 0.2 * whip; }
    flail.visible = true; trailOn = win(T, 0.55, 1.45, 0.12); stepFlail(dt, hand, len, w > 0 ? drive : null, w);
    const head = flP[FL_N - 1], hit = win(T, 0.98, 1.4, 0.04);
    if (hit > 0.01) { show(gGold, head, 0.6 + 0.5 * hit, 0.9 * hit); show(ringGold, head, 0.2 + 0.7 * sm(0.98, 1.4, T), hit, T * 2); light(head, 1.3 * hit, 0xffc060); }
    else if (trailOn > 0.01) light(head, 0.35 * trailOn, 0xffc060);
    if (cue(a, 'hit', 1.0)) { fxHitP.copy(head); shock(head, 0.06, 0.9, 0.45, COL.gold); shock(head, 0.04, 0.5, 0.3, COL.white); burst(head, 70, 2.4, 0.8, 0.06, COL.gold, 2.0, 1.6); burst(head, 20, 1.0, 0.6, 0.09, COL.white, 0.5, 2); }
    if (T > 0.6 && T < 1.3 && Math.random() < 60 * dt) emit(head.x, head.y, head.z, rs() * 0.3, rs() * 0.3, rs() * 0.3, 0.45, 0.04, COL.gold, 0.8, 1.2);
    return 'flail';
  }
  // ... and in the game (g_rebuke): the blow is thrown from the bells to her foe as a thread of gold
  const REB_T = 1.0, REB_FLY = 0.13;
  function gRebuke(a, dt) {
    const out = gildedRebuke(a, dt), T = a.t;
    if (T < 0.45 || T > 1.9) return out;
    VF.ns = 'reb:';
    const hand = anchor('handR', _h1), camQ = camNow().quaternion, head = flP[FL_N - 1], r = T - REB_T;
    VF.hoop('whirl', hand, _rq0, 1.28 + 0.1 * Math.sin(T * 9), -T * 9, 0.5 * vwin(T, 0.5, 0.66, 0.98, 1.2), 0, V_GOLD, 1.7);
    if (r >= 0) {
      if (!a.fired.thrown) { a.fired.thrown = true; a.from = (a.from || V()).copy(head); a.tg = tgt0(a.tg || V()); }
      const fly = vcl(r / REB_FLY), at = _l1.copy(a.from).lerp(a.tg, fly), e = r - REB_FLY;
      VF.strip('arc', _l2.copy(a.from).lerp(a.tg, Math.max(0, fly - 0.5)), at, 0.13, 0.9 * (1 - vramp(r, REB_FLY, REB_FLY + 0.12)), V_GOLD, 2.2);
      VF.orb('tip', at, 0.34, 0.9 * (1 - vramp(r, REB_FLY, REB_FLY + 0.1)), V_GOLD, 2.2);
      if (e >= 0) {
        if (cue(a, 'struck', REB_T + REB_FLY)) fxHitP.copy(a.tg);
        VF.wave('w', a.tg, V_ID, 0.25 + 1.5 * vease(e / 0.34), 0.75 * vwin(e, 0, 0.03, 0.14, 0.34), camQ, V_GOLD, 1.7);
        VF.flare('f', a.tg, 2.4 * vwin(e, 0, 0.04, 0.07, 0.3), 0.07, vwin(e, 0, 0.03, 0.1, 0.3), V_GOLD, 2.4);
        VF.flare('fv', a.tg, 1.1 * vwin(e, 0, 0.04, 0.07, 0.24), 0.05, vwin(e, 0, 0.03, 0.08, 0.24), V_GOLD, 2.2, true);
        VF.motes('sp', a.tg, 140, e, { emit: 0.03, life: 0.55, spread: 1.1, size: 0.04, rise: 0.1, color: V_GOLD });
      }
    }
    VF.ns = ''; return out;
  }

  // ---- taking a hit at full power (hurt): a pale ring and a flare where the blow lands, her bells jingle ----
  function hitTaken(a) {
    const T = a.t; VF.ns = 'hit:';
    const c = anchor('chest', _h1), from = _l1.copy(c).addScaledVector(_l2.set(1, 0, 0.3).applyQuaternion(_rq0), 0.2), camQ = camNow().quaternion;
    if (cue(a, 'struck', 0.08)) { fxHitP.copy(c); burst(anchor('bells', _l3), 12, 0.7, 0.5, 0.03, COL.gold, 1.2, 1.8, 0.3); }
    VF.wave('w', from, V_ID, 0.12 + 0.95 * vease((T - 0.08) / 0.35), 0.55 * vwin(T, 0.08, 0.1, 0.2, 0.42), camQ, V_STAR, 1.4);
    VF.shade('s', from, 1.8, 0.7 * vwin(T, 0.08, 0.1, 0.2, 0.45));
    VF.flare('f', from, 2.2 * vwin(T, 0.08, 0.11, 0.14, 0.3), 0.06, vwin(T, 0.08, 0.1, 0.16, 0.3));
    VF.motes('d', from, 140, T - 0.08, { emit: 0.04, life: 0.6, spread: 1.1, size: 0.035, rise: 0.1, color: V_STAR });
    const j = vwin(T, 0.15, 0.25, 0.7, 1.1); if (j > 0.01) show(gGold, anchor('bells', _l3), 0.22 + 0.06 * Math.sin(T * 40), 0.5 * j);
    VF.ns = '';
  }

  // ---- the attack taunt: two steps of her jig, a twirl with the black hole gathering over her raised hand, the fling,
  //      her hand pressing it down, and a laugh ----
  const TA_S = 0.78, TA_REL = 2.92;
  function tauntAttack(a) {
    const T = a.t, r = T - TA_REL; VF.ns = 'grav:';
    if (r < 0) {                                                       // it gathers over her hand as she turns, drinking the light
      const p = above(_l1, anchor('handL', _h1), 0.17), s = vease(vramp(T, TA_S + 0.45, TA_S + 1.75));
      a.from = (a.from || V()).copy(p);
      VF.hole('g', p, 0.05 + 0.09 * s, T, vramp(T, TA_S + 0.42, TA_S + 0.7));
      VF.motes('pull', p, 420, T - TA_S - 0.45, { emit: 1.35, life: 0.42, spread: 1.5, size: 0.04, inward: true, rise: 0, swirl: 9, color: V_STAR });
      light(p, 0.7 * s, V_EMBER); darkK = Math.max(darkK, 0.5 * s);
    } else if (a.from) {                                               // flung up and over, then dropped on her target with the weight of the sky
      if (!a.fired.rel) { a.fired.rel = true; a.tg = tgt0(a.tg || V()); a.gr = (a.gr || V()).copy(a.tg); a.gr.y = _rp.y + 0.03; a.mid = (a.mid || V()).copy(a.tg).lerp(a.gr, 0.35); fxHitP.copy(a.mid); }
      const apex = above(_l1, a.tg, 1.9), mid = a.mid, gr = a.gr, u = vcl(r / 0.28), drop = vease((r - 0.28) / 0.12);
      const p = _l2.copy(a.from).multiplyScalar((1 - u) * (1 - u)).addScaledVector(_l3.copy(a.from).lerp(apex, 0.5).setY(apex.y + 0.5), 2 * u * (1 - u)).addScaledVector(apex, u * u); p.lerp(mid, drop);
      const grow = vease(vramp(r, 0.26, 0.46)), gone = vease(vramp(r, 0.66, 0.76)), b = r - 0.78;
      VF.hole('g', p, (0.14 + 0.72 * grow) * (1 - gone), T, 1 - gone);
      VF.voidFlat('pit', gr, vFlatQ, 4.6 * vwin(r, 0.30, 0.50, 0.74, 1.04), T, 1, 0, V_STAR, 2.2);
      VF.wave('imp', gr, V_ID, 5.0 - 4.6 * vease((r - 0.30) / 0.36), 0.7 * vwin(r, 0.30, 0.36, 0.60, 0.70), 1, V_VIOLET, 1.5);
      VF.motes('in', mid, 800, r - 0.30, { emit: 0.12, life: 0.34, spread: 3.4, size: 0.05, inward: true, flatten: 0.5, rise: 0, swirl: 7, color: V_STAR });
      VF.flare('hz', mid, 13 * vwin(b, 0, 0.05, 0.08, 0.4), 0.25, vwin(b, 0, 0.03, 0.1, 0.4));
      VF.flare('vt', mid, 5 * vwin(b, 0, 0.05, 0.08, 0.3), 0.12, vwin(b, 0, 0.03, 0.1, 0.3), V_STAR, 3.0, true);
      VF.orb('hit', mid, 0.5 + 1.5 * vramp(b, 0, 0.12), vwin(b, 0, 0.02, 0.06, 0.3), V_STAR, 1.8);
      VF.wave('out', gr, V_ID, 0.5 + 8 * vease(b / 0.5), 0.8 * vwin(b, 0, 0.02, 0.2, 0.5), 1, V_VIOLET, 1.6);
      VF.motes('pop', mid, 500, b, { emit: 0.04, life: 0.9, spread: 2.6, size: 0.045, rise: 0.2, color: V_STAR });
      light(mid, 0.8 * (1 - gone) + 1.6 * vwin(b, 0, 0.02, 0.1, 0.4), V_ICE);
      darkK = Math.max(darkK, 0.5 * (1 - vramp(r, 0.78, 1.15))); shakeNow = Math.max(shakeNow, 0.5 * vwin(r, 0.30, 0.38, 0.6, 0.7) + 0.9 * vwin(b, 0, 0.02, 0.06, 0.35));
    }
    VF.ns = '';
  }

  // ---- the heal taunt: Against All Odds, danced. She stands on the night sky, seven stars come out round her and join into
  //      a figure, she jigs a full turn inside it with her arms up, laughs, and takes her due ----
  const H_N = 10, H_B = 0.34, H_T0 = 2.02, H_REL = 1.5, H_END = H_T0 + H_N * H_B, H_TL = H_END + 0.06, H_OUT = H_END + 0.20 + 6 * 0.16 + 0.3;
  function tauntHeal(a) {
    const T = a.t, r = T - H_REL, al = vwin(T, 1.0, 1.6, H_OUT, H_OUT + 0.9), end = T - H_OUT, r2 = T - H_TL; VF.ns = 'heal:';
    darkK = Math.max(darkK, 0.5 * al);
    VF.voidFlat('floor', at0(_l1, 0, 0.02, 0), vFlatQ, 4.6 * vease(vramp(T, 0.5, 1.5)) * (1 - vease(vramp(T, H_OUT + 0.1, H_OUT + 1.0))), T, 1, 0, V_STAR, 2.2);
    VF.rune('floor2', at0(_l1, 0, 0.035, 0), _rq0, 2.9, -T * 0.5, vramp(T, 0.9, 1.5), 0.7 * al, 1, V_GOLD, 1.5, 4);
    const heart = anchor('chest', _h1); let last = null;
    const SP = [_l2, _l3, _l5];
    for (let k = 0; k < 7; k++) {
      const ang = k * 2.399 + 0.6 + 0.22 * T, rad = 1.5 + 0.5 * ((k * 37) % 5) / 5, h = 0.8 + 2.3 * ((k * 53) % 7) / 7, t0 = 1.2 + 0.28 * k, Pk = at0(SP[k % 3], rad * Math.cos(ang), h, rad * Math.sin(ang));
      VF.orb('st' + k, Pk, 0.2 * (1 + 0.25 * Math.sin(T * 5 + k)), al * vramp(T, t0, t0 + 0.2), V_STAR, 2.4);
      if (last) VF.strip('ln' + k, last, _l4.copy(last).lerp(Pk, vramp(T, t0, t0 + 0.28)), 0.03, 0.8 * al, V_STAR, 1.6);
      VF.strip('dn' + k, Pk, _l4.copy(Pk).lerp(heart, vramp(r, 0.1 + 0.05 * k, 0.5 + 0.05 * k)), 0.022, 0.5 * al * vwin(r, 0.1, 0.3, 1.2, 2.0), V_EMBER, 1.6);
      VF.strip('de' + k, Pk, _l4.copy(Pk).lerp(heart, vramp(r2, 0.05 * k, 0.4 + 0.05 * k)), 0.022, 0.5 * al * vwin(r2, 0, 0.2, 1.0, 1.6), V_EMBER, 1.6);
      last = Pk;
    }
    VF.pillar('col', at0(_l1, 0, 0, 0), 0.9, 6.0, T * 0.6, (0.2 * vwin(r, 0, 0.15, 0.5, 1.2) + 0.07) * al, 1, V_ICE, 1.3);
    for (let k = 0; k < 5; k++) { const u = (r / 1.6 - k * 0.2) % 1; if (r > k * 0.32 && T < H_OUT && u >= 0) VF.hoop('up' + k, at0(_l1, 0, 0.1 + 2.2 * u, 0), V_ID, 1.5 - 0.6 * u, T * 1.5 + k, 0.8 * Math.sin(u * PI), 1, k % 2 ? V_GOLD : V_STAR, 1.7); }
    VF.motes('embers', at0(_l1, 0, 0.1, 0), 700, r, { emit: H_OUT - H_REL - 1.2, life: 2.2, spread: 1.5, rise: 1.0, size: 0.035, flatten: 0.1, swirl: 1.2, color: V_STAR });
    VF.motes('glints', at0(_l1, 0, 0.1, 0), 200, r, { emit: H_OUT - H_REL - 1.2, life: 1.8, spread: 1.0, rise: 1.4, size: 0.04, flatten: 0.1, swirl: -2.0, color: V_GOLD });
    VF.flare('hz', at0(_l1, 0, 1.2, 0), 10 * vwin(r, 0, 0.08, 0.1, 0.5), 0.2, vwin(r, 0, 0.04, 0.15, 0.5));
    VF.wave('w0', at0(_l1, 0, 0.05, 0), V_ID, 1 + 9 * vease(r / 1.0), 0.6 * vwin(r, 0, 0.05, 0.4, 1.0), 1, V_VIOLET, 1.5);
    VF.wave('w1', at0(_l1, 0, 0.05, 0), V_ID, 1 + 8 * vease(end / 0.9), vwin(end, 0, 0.05, 0.4, 0.9), 1, V_GOLD, 1.9);
    light(at0(_l1, 0, 2.0, 0.5), 0.5 * al + 0.9 * vwin(r, 0, 0.05, 0.2, 0.7), V_ICE);
    shakeNow = Math.max(shakeNow, 0.4 * vwin(r, 0, 0.05, 0.1, 0.6));
    if (cue(a, 'release', H_REL)) fxHitP.copy(heart);
    VF.ns = '';
  }

  // ---- the charge: the blows aimed at her gather round her as dust, thicker the more she has absorbed; when she casts,
  //      it draws into a band round her, her rings come out of it, and what is left streams to the seal ----
  let chargeShown = 0, chargePrev = 0, chargeAt = -9, chargeWas = 0, dustBand = 0, dustPull = 0, dustSpin = 0; const dustSeal = V();
  const dust = new THREE.Points(seedGeo(560), new THREE.ShaderMaterial(Object.assign({
    uniforms: { uOrigin: { value: V() }, uSeal: { value: V() }, uT: { value: 0 }, uK: { value: 0 }, uPrev: { value: 0 }, uFlash: { value: 0 }, uBand: { value: 0 }, uPull: { value: 0 }, uSpin: { value: 0 }, uPx: { value: 2 }, uColor: { value: vC(V_STAR, 1.25) } },
    vertexShader: `attribute vec4 aSeed; uniform vec3 uOrigin, uSeal; uniform float uT, uK, uPrev, uFlash, uBand, uPull, uSpin, uPx; varying float vA;
      void main(){
        float on = smoothstep(aSeed.w - 0.05, aSeed.w + 0.01, uK);
        float dir = aSeed.x > 0.5 ? 1.0 : -1.0, a = aSeed.y * 6.28318 + (uT * (0.22 + 0.5 * fract(aSeed.x * 7.7)) + uSpin) * dir;
        float r = 0.24 + 0.56 * aSeed.z * (0.8 + 0.2 * uK), h = fract(aSeed.w * 7.31 + aSeed.x * 3.7 + uT * 0.035 * (0.4 + aSeed.y));
        vec3 p = uOrigin + vec3(r * cos(a), 0.05 + 1.95 * h + 0.04 * sin(uT * 1.3 + aSeed.z * 40.0), r * sin(a));
        float band = clamp(uBand * 1.5 - aSeed.z * 0.5, 0.0, 1.0); band = band * band * (3.0 - 2.0 * band);
        vec3 pb = uOrigin + vec3(0.76 * cos(a), 1.02 + 0.5 * (h - 0.5) * (1.0 - band) + 0.06 * sin(a * 2.0 + aSeed.z * 9.0), 0.76 * sin(a));
        p = mix(p, pb, band);
        float pull = clamp(uPull * 1.6 - aSeed.y * 0.6, 0.0, 1.0); pull = pull * pull * (3.0 - 2.0 * pull);
        p = mix(p, uSeal, pull);
        vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = uPx * (0.8 + 0.9 * fract(aSeed.x * 13.7));
        float tw = 0.6 + 0.4 * sin(uT * (1.5 + 3.0 * aSeed.y) + aSeed.z * 50.0), edge = mix(sin(3.14159 * h), 1.0, band);
        vA = on * tw * edge * (1.0 - 0.45 * band) * (1.0 - pull * pull) * (1.0 + 1.6 * uFlash * step(uPrev, aSeed.w));
        if (vA <= 0.003) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: 'varying float vA; uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, vA);' + V_END }, VBLEND)));
  dust.frustumCulled = false; dust.renderOrder = 30; dust.visible = false; fx.add(dust);
  const _vsz = new THREE.Vector2();
  const pxOf = (r) => Math.max(1.5, (r.getRenderTarget() ? r.getRenderTarget().height : r.getDrawingBufferSize(_vsz).y) / 520);
  dust.onBeforeRender = (r) => { dust.material.uniforms.uPx.value = pxOf(r); };
  // ---- Fate on each foe: dust like sand falling round it, thicker as its Fate grows; sealed, the fall stops, the dust locks
  //      into one ring, and a small eclipse hangs over it ----
  const FATE_V = `attribute vec4 aSeed; uniform vec3 uOrigin; uniform vec2 uSize; uniform float uT, uK, uPrev, uFlash, uSeal, uPx; varying float vA;
    void main(){
      float on = smoothstep(aSeed.w - 0.05, aSeed.w + 0.01, uK);
      float dir = aSeed.x > 0.5 ? 1.0 : -1.0, a = aSeed.y * 6.28318 + uT * (0.10 + 0.22 * fract(aSeed.x * 7.7)) * dir;
      float r = uSize.x * (0.55 + 0.75 * aSeed.z), h = 1.0 - fract(aSeed.w * 7.31 + aSeed.x * 3.7 + uT * (0.07 + 0.10 * aSeed.y));
      vec3 p = uOrigin + vec3(r * cos(a), uSize.y * (0.03 + 1.02 * h), r * sin(a));
      float s = clamp(uSeal * 1.4 - aSeed.z * 0.4, 0.0, 1.0); s = s * s * (3.0 - 2.0 * s);
      float a2 = aSeed.y * 6.28318 + uT * 0.8;
      float rr = uSize.x * (1.28 + 0.14 * fract(aSeed.z * 9.7));
      vec3 pr = uOrigin + vec3(rr * cos(a2), uSize.y * 0.56 + uSize.x * 0.62 * sin(a2 + 0.6) + 0.03 * sin(aSeed.z * 60.0), rr * sin(a2));
      p = mix(p, pr, s);
      vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = uPx * (0.8 + 0.9 * fract(aSeed.x * 13.7));
      float tw = 0.6 + 0.4 * sin(uT * (1.5 + 3.0 * aSeed.y) + aSeed.z * 50.0), edge = mix(sin(3.14159 * h), 1.0, s);
      vA = on * tw * edge * mix(0.8, 0.34, s) * (1.0 + 1.6 * uFlash * step(uPrev, aSeed.w));
      if (vA <= 0.003) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`;
  const fateSlots = [];
  function fateSlot(i) {
    if (!fateSlots[i]) {
      const pts = new THREE.Points(seedGeo(300 + i), new THREE.ShaderMaterial(Object.assign({
        uniforms: { uOrigin: { value: V() }, uSize: { value: new THREE.Vector2(0.42, 2) }, uT: { value: 0 }, uK: { value: 0 }, uPrev: { value: 0 }, uFlash: { value: 0 }, uSeal: { value: 0 }, uPx: { value: 2 }, uColor: { value: vC(V_STAR, 1.25) } },
        vertexShader: FATE_V, fragmentShader: 'varying float vA; uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, vA);' + V_END }, VBLEND)));
      pts.frustumCulled = false; pts.renderOrder = 30; pts.visible = false; fx.add(pts);
      pts.onBeforeRender = (r) => { pts.material.uniforms.uPx.value = pxOf(r); };
      fateSlots[i] = { pts, k: 0, shown: 0, prev: 0, at: -9, seal: 0, sealAt: -9, was: false };
    }
    return fateSlots[i];
  }
  const catchA = [0, 0, 0], catchOn = [0, 0, 0];
  function stateTick(t, dt) {
    const camQ = camNow().quaternion, now = dt === 0 ? 1 : 0;
    // her charge
    const ck = cl(+state.charge || 0, 0, 1); if (ck > chargeWas + 1e-4) { chargePrev = chargeWas; chargeAt = t; } chargeWas = ck; if (ck <= 0) chargeShown = 0;
    chargeShown += (ck - chargeShown) * Math.min(1, dt * 3 + now);
    dust.visible = chargeShown > 0.004;
    if (dust.visible) {
      const u = dust.material.uniforms; u.uOrigin.value.copy(_rp); u.uSeal.value.copy(dustSeal);
      u.uT.value = t; u.uK.value = chargeShown; u.uPrev.value = chargePrev; u.uFlash.value = cl(1 - (t - chargeAt) / 0.8, 0, 1); u.uBand.value = dustBand; u.uPull.value = dustPull; u.uSpin.value = dustSpin;
      VF.ns = 'aura:'; VF.shade('s', anchor('chest', _l1), 2.9, 0.26 * chargeShown * (1 - dustPull)); VF.ns = '';
    }
    dustBand = 0; dustPull = 0; dustSpin = 0;
    // Fate on each foe
    const n = Math.max(state.fates.length, fateSlots.length);
    for (let i = 0; i < n; i++) {
      const f = state.fates[i] || null; if (!f && !fateSlots[i]) continue;
      const s = fateSlot(i), k = f ? cl(+f.k || 0, 0, 1) : 0, sealed = !!(f && f.sealed);
      if (k > s.k + 1e-4) { s.prev = s.k; s.at = t; } s.k = k;
      if (sealed && !s.was) s.sealAt = t; s.was = sealed;
      s.shown += (k - s.shown) * Math.min(1, dt * 3 + now); s.seal += ((sealed ? 1 : 0) - s.seal) * Math.min(1, dt * 2.2 + now);
      s.pts.visible = !!f && s.shown > 0.004;
      if (!s.pts.visible) continue;
      const u = s.pts.material.uniforms, r = f.r || 0.42, h = f.h || 2.0;
      u.uOrigin.value.set(f.x || 0, f.y || 0, f.z || 0); u.uSize.value.set(r, h); u.uT.value = t; u.uK.value = s.shown; u.uPrev.value = s.prev; u.uFlash.value = cl(1 - (t - s.at) / 0.8, 0, 1); u.uSeal.value = s.seal;
      if (s.seal > 0.02) {
        const top = _l1.set(f.x || 0, (f.y || 0) + h * 1.13 + 0.5 * r, f.z || 0), q = t - s.sealAt, w = 1.0 * r * (1 + 0.06 * Math.sin(t * 2.2));
        VF.ns = 'fate' + i + ':';
        VF.shade('s', top, 3.4 * w, 0.55 * s.seal);
        VF.voidFlat('m', top, camQ, w * s.seal, t, s.seal, 0, V_STAR, 2.6);
        VF.wave('w', top, V_ID, w + 1.5 * vease(q / 0.5), 0.7 * vwin(q, 0, 0.04, 0.2, 0.5), camQ, V_STAR, 1.5);
        VF.ns = '';
      }
    }
    // the blows she will still catch after a taunt
    const nc = cl(Math.round(+state.catches || 0), 0, 3);
    for (let i = 0; i < 3; i++) {
      const on = i < nc ? 1 : 0; catchA[i] += (on - catchA[i]) * Math.min(1, dt * (on ? 4 : 9) + now);
      if (!on && catchA[i] < 0.01) { catchA[i] = 0; catchOn[i] = 0; continue; }
      const an = t * 1.5 + i * 2.094, c = anchor('chest', _l2), Pm = _l3.set(c.x + 0.62 * Math.cos(an), c.y + 0.10 + 0.10 * Math.sin(t * 1.1 + i * 2), c.z + 0.62 * Math.sin(an));
      if (!on && catchOn[i]) burst(Pm, 10, 0.5, 0.6, 0.03, COL.pale, 0.2, 1.6, 0.4);
      catchOn[i] = on;
      VF.ns = 'catch:'; VF.voidBall('m' + i, Pm, 0.034 * catchA[i], catchA[i], V_STAR, 3.4, 2.2, 0, t); VF.orb('o' + i, Pm, 0.17, 0.7 * catchA[i], i === 1 ? V_GOLD : V_STAR, 2.0); VF.ns = '';
    }
  }

  // ---- the big spell: Sealed Fate as the lore has it. The seal drawn over her right palm, eyes closed; she turns and throws
  //      it at her target, holds her open hand on it while the rings turn, and closes her fist as they clamp shut ----
  const DOOM_REL = 3.0;
  const RING_TILT = [0.30, -0.62, 0.95, -1.20, 0.50, -0.85], RING_HEAD = [0, 2.1, 4.2, 1.0, 3.1, 5.2], RING_W = [0.55, -0.42, 0.36, -0.60, 0.48, -0.38], RING_COL = [V_STAR, V_VIOLET, V_STAR, V_GOLD, V_STAR, V_VIOLET];
  const ringQ = (i, t, fast, out) => out.setFromAxisAngle(Y_AX, RING_HEAD[i] + RING_W[i] * t + (fast || 0) * (i % 2 ? -1 : 1)).multiply(_Lq2.setFromAxisAngle(X_AX, RING_TILT[i])).multiply(vFlatQ);
  const ringSize = (i) => 1.5 + 0.11 * i;
  function fxDoom(a, T) {
    const r = T - DOOM_REL, n = a.n || 3, camQ = camNow().quaternion;
    VF.ns = 'doom:';
    const hr = anchor('handR', _h1), held = above(_l1, hr, 0.19 + 0.02 * Math.sin(T * 3)), chest = anchor('chest', _l2); chest.y -= 0.18;
    const grow = vease(vramp(T, 1.0, 1.9));
    darkK = Math.max(darkK, 0.62 * vwin(T, 0.7, 2.3, DOOM_REL + 1.25, DOOM_REL + 1.9));
    if (r < 0) {
      a.from = (a.from || V()).copy(held);
      VF.shade('sh', held, 0.6 + 1.8 * grow, 0.85 * grow);
      VF.voidFlat('seal', held, camQ, 0.46 * grow, T, 1, 0, V_STAR, 2.8);
      VF.rune('tally', held, V_ID, 0.68 * grow, T * 0.8, vramp(T, 1.0, 2.2), 0.9, camQ, V_STAR, 1.0, 7);
      for (let k = 0; k < 3; k++) { const an = T * 1.6 + k * 2.094; VF.orb('o' + k, _l3.copy(held).addScaledVector(camRight(_l4), 0.38 * Math.cos(an) * grow).addScaledVector(UP, 0.38 * Math.sin(an) * grow), 0.09, grow, V_STAR, 2.4); }
      VF.motes('draw', held, 220, T - 1.0, { emit: 1.9, life: 0.9, spread: 1.7, size: 0.035, inward: true, rise: 0, swirl: 3, color: V_STAR });
      light(held, 0.9 * grow, V_ICE);
      const g = vease(vramp(T, 1.9, 2.7)), fast = 2.2 * T * vease(vramp(T, 0.3, 2.6));
      dustBand = vease(vramp(T, 0.1, 1.2)); dustPull = vease(vramp(T, 1.5, 2.5)); dustSpin = 1.6 * T * vease(vramp(T, 0.1, 2.0)); dustSeal.copy(held);
      for (let i = 0; i < n; i++) {
        const t0 = 0.22 + 0.2 * i, k = vease(vramp(T, t0, t0 + 0.55)); if (T < t0) continue;
        _l3.copy(chest).lerp(held, g);
        VF.hoop('g' + i, _l3, V_ID, lerp(ringSize(i) * (1 + 0.6 * (1 - k)) * (1 - 0.2 * vease(vramp(T, 0.4, 1.9))), 0.60 + 0.075 * i, g), T * (i % 2 ? -1.6 : 1.8), vramp(T, t0, t0 + 0.3), ringQ(i, T, fast, _Lq1), RING_COL[i], 2.2);
        if (T < t0 + 0.6) VF.orb('gf' + i, chest, 0.4 + 1.6 * (T - t0), 0.4 * (1 - (T - t0) / 0.6), V_STAR, 1.5);
      }
    } else {
      if (!a.fired.rel) { a.fired.rel = true; a.tg = tgt0(a.tg || V()); a.gr = (a.gr || V()).copy(a.tg); a.gr.y = _rp.y + 0.03; fxHitP.copy(a.tg); state.charge = 0; }      // the charge is spent
      const from = a.from || held, tg = a.tg, fly = vease(r / 0.32), at = _l3.copy(from).lerp(tg, fly);
      if (r < 0.34) {
        VF.shade('sh', at, 2.4, 0.8); VF.voidFlat('seal', at, camQ, 0.46 + 0.5 * fly, T, 1, 0, V_STAR, 2.8);
        VF.strip('trail', _l4.copy(from).lerp(tg, Math.max(0, fly - 0.35)), at, 0.16, 0.9, V_STAR, 2.4);
      }
      const lock = vease(vramp(r, 0.34, 0.60)), clamp = vease(vramp(r, 0.95, 1.12)), fade = 1 - vramp(r, 1.35, 1.75);
      VF.shade('sh2', tg, 5.5 * lock, 0.9 * lock * fade);
      VF.voidFlat('stamp', tg, camQ, 2.3 * lock - 1.55 * clamp, T, fade * lock, 0, V_STAR, 2.0);
      const spin = r * (5 - 4.6 * clamp), fast = 2.2 * DOOM_REL + spin;
      for (let i = 0; i < n; i++) VF.hoop('g' + i, at, V_ID, lerp(0.60 + 0.075 * i, (2.9 - 1.9 * clamp) * (1 - 0.085 * i * (1 - clamp)), lock), T * (i % 2 ? -1.6 : 1.8), fade, ringQ(i, T, fast, _Lq1).slerp(camQ, clamp), RING_COL[i], 2.2);
      VF.voidFlat('pit', a.gr, vFlatQ, 3.6 * vwin(r, 0.5, 0.95, 1.05, 1.5), T, 1, 0, V_VIOLET, 2.0);
      VF.motes('pull', tg, 420, r - 0.34, { emit: 0.55, life: 0.6, spread: 2.6, size: 0.045, inward: true, rise: 0, swirl: 5, color: V_STAR });
      VF.flare('fl', tg, 8 * vwin(r, 0.95, 1.0, 1.05, 1.4), 0.2, vwin(r, 0.95, 1.0, 1.1, 1.4));
      VF.wave('w', a.gr, V_ID, 0.6 + 6 * vease((r - 1.0) / 0.7), 0.7 * vwin(r, 1.0, 1.05, 1.3, 1.7), 1, V_VIOLET, 1.6);
      light(tg, 0.5 * lock * fade + 1.6 * vwin(r, 0.95, 1.0, 1.1, 1.5), V_ICE);
      shakeNow = Math.max(shakeNow, 0.7 * vwin(r, 0.98, 1.02, 1.08, 1.5));
    }
    VF.ns = '';
  }
  const doomStart = (a) => { a.n = 3 + Math.round(2 * cl(+state.charge || 0, 0, 1)); };      // three rings at the least, five from a full charge

  // ---- the ending: Curtain Call. A new moon the size of a coin is lit between her hands and lifted in thin rings, the ground
  //      under her becomes the sky, a black hole falls on what is left of her foe, and two curtains of night sweep shut ----
  const END_T1 = 4.9, CC_REL = 5.17, END_DOOM = 4.25;
  function fxCurtain(a, t) {
    const r = t - CC_REL, C = camNow(), camQ = C.quaternion, camP = C.position;
    VF.ns = 'curtain:';
    const hr = anchor('handR', _h1), hl = anchor('handL', _h2), mid = _h3.copy(hr).lerp(hl, 0.5), here = at0(_h4, 0, 0, 0);
    darkK = Math.max(darkK, 0.95 * vwin(t, 0.6, 3.6, CC_REL + 1.7, 7.5));
    VF.motes('gather', mid, 260, t - 0.3, { emit: 2.2, life: 1.3, spread: 2.2, size: 0.04, inward: true, rise: 0, swirl: 1.2, color: V_STAR });
    const ride = sm(1.35, 1.8, t), up = vease(vramp(t, 3.05, 3.8)), open = vease(vramp(t, 3.6, 4.8)), al = vwin(t, 0.55, 1.1, CC_REL + 0.15, CC_REL + 0.5);
    const p = _l1.copy(mid).add(_l2.set(0, 0.02, 0.06).applyQuaternion(_rq0)).lerp(above(_l2, hr, 0.17), ride); p.lerp(at0(_l2, 0, 2.6, 0), up);
    const rad = 0.045 * vease(vramp(t, 0.55, 1.3)) + 0.015 * ride + 0.15 * up + 0.2 * open;
    VF.shade('sh', p, 1.2 + 4.5 * open, 0.8 * al);
    VF.voidBall('moon', p, rad, al, V_STAR, 2.2, 5.0, 1, t);
    VF.wave('halo', p, V_ID, rad * 2.5, 0.7 * al, camQ, V_STAR, 1.4);
    const ar = al * vramp(t, 1.0, 1.7);
    VF.hoop('a0', p, V_ID, rad * 4.4, t * 0.9, ar, vgyro(_rq0, UP, t * 0.7), V_STAR, 2.0);
    VF.hoop('a1', p, V_ID, rad * 3.8, -t * 0.7, ar, vgyro(_rq0, X_AX, 1.1 + t * 0.5), V_VIOLET, 2.0);
    VF.hoop('a2', p, V_ID, rad * 3.2, t * 0.5, ar, vgyro(_rq0, V_SKEW, 2.2 - t * 0.6), V_GOLD, 1.8);
    VF.voidFlat('floor', at0(_l2, 0, 0.02, 0), vFlatQ, 5.4 * vease(vramp(t, 2.6, 4.4)) * (1 - vease(vramp(t, 6.6, 7.6))), t, 1, 0, V_STAR, 1.3);
    VF.rune('circle', at0(_l2, 0, 0.035, 0), _rq0, 6.2, t * 0.3, vramp(t, 3.0, 4.6), 0.13 * vwin(t, 3.0, 3.6, 7.0, 7.8), 1, V_STAR, 0.8, 3);
    VF.motes('lift', at0(_l2, 0, 0.1, 0), 420, t - 3.0, { emit: 2.2, life: 2.0, spread: 1.7, rise: 0.7, size: 0.035, flatten: 0.15, swirl: 0.8, color: V_STAR });
    const away = _l2.copy(here).sub(camP).setY(0).normalize(), sw = vease(vramp(t, 3.4, CC_REL + 0.3)), far = 9;
    const moon = _l3.copy(here).addScaledVector(away, far); moon.y = 3.0 + 5.0 * sw;
    VF.voidFlat('sky', moon, camQ, (5 + 19 * sw) * (0.5 + far / 32), t, vwin(t, 3.4, 4.1, CC_REL + 1.9, 7.6), 0, V_STAR, 1.4);
    const td = t - END_DOOM;
    if (td > 0 && td < 2.4 && a.tg) {
      const tg = a.tg, top = above(_l2, tg, 1.6), fall = vease(vramp(td, 0, 0.35)), grow = vease(vramp(td, 0.08, 0.85)), gone = vease(vramp(td, 0.9, 1.02)), q = _l3.copy(top).lerp(tg, fall);
      darkK = Math.max(darkK, 0.92 * vwin(td, 0, 0.3, 1.3, 2.2));
      VF.voidFlat('pit', a.gr, vFlatQ, 4.6 * vease(vramp(td, 0, 0.5)) * (1 - vease(vramp(td, 1.15, 1.7))), td, 1, 0, V_STAR, 2.0);
      VF.hole('h', q, (0.16 + 0.95 * grow) * (1 - gone), td, 1, 0.8);
      VF.motes('in', q, 900, td - 0.05, { emit: 0.8, life: 0.5, spread: 4.8, size: 0.05, inward: true, rise: 0, swirl: 8, color: V_STAR });
      VF.flare('hz', q, 12 * vwin(td, 0.9, 1.0, 1.02, 1.5), 0.14, vwin(td, 0.9, 0.98, 1.1, 1.5), V_STAR, 2.4);
      VF.flare('vt', q, 4.5 * vwin(td, 0.92, 1.0, 1.02, 1.3), 0.09, vwin(td, 0.92, 0.98, 1.05, 1.3), V_STAR, 2.2, true);
      VF.orb('pt', q, 0.5 + 1.8 * vramp(td, 1.0, 1.15), vwin(td, 1.0, 1.03, 1.1, 1.5), V_STAR, 2.2);
      for (let k = 0; k < 3; k++) { const u = td - 1.05 - 0.14 * k; VF.wave('dw' + k, _l4.copy(a.gr).setY(a.gr.y + 0.3 * k), V_ID, 0.8 + 10 * vease(u / 1.1), 0.8 * vwin(u, 0, 0.05, 0.4, 1.1), 1, k === 1 ? V_VIOLET : V_STAR, 1.3); }
      VF.motes('dust', q, 500, td - 1.05, { emit: 0.1, life: 1.8, spread: 4.0, size: 0.04, rise: 0.15, color: V_STAR });
      light(q, 0.6 * grow * (1 - gone) + 1.2 * vwin(td, 1.0, 1.03, 1.15, 1.6), V_ICE);
      shakeNow = Math.max(shakeNow, 0.5 * vwin(td, 0.1, 0.8, 0.9, 1.0) + vwin(td, 1.0, 1.03, 1.1, 1.6));
    }
    // the curtains of night, close to the eye: they meet as her arms come down, and part on her bow
    const shut = vease(vramp(r, -0.14, 0.2)), part = vease(vramp(r, 0.48, 0.95));
    if (r > -0.16 && r < 0.98) {
      const D = 1.2, hh = D * Math.tan((C.fov || 30) * PI / 360), hw = hh * (C.aspect || 1), W = 2.1 * hw + 0.05, x = W / 2 + 1.12 * hw * (1 - shut) + 1.4 * hw * part;
      const base = _l2.copy(camP).addScaledVector(camFwd(_l3), D), rt = camRight(_l3);
      VF.voidFlat('cL', _l4.copy(base).addScaledVector(rt, -x), camQ, [W, 2.7 * hh], t, 1, 1, V_STAR, 3.0);
      VF.voidFlat('cR', _l5.copy(base).addScaledVector(rt, x), camQ, [W, 2.7 * hh], t + 9, 1, 2, V_STAR, 3.0);
    }
    VF.flare('line', at0(_l2, 0, 1.2, 0), 30 * vease(vramp(r, 0.2, 0.6)), 0.05 + 0.2 * (1 - vramp(r, 0.25, 0.9)), vwin(r, 0.2, 0.25, 0.6, 1.2), V_STAR, 2.4);
    for (let k = 0; k < 3; k++) { const u = r - 0.25 - 0.3 * k; VF.wave('w' + k, at0(_l2, 0, 0.04 + 0.4 * k, 0), V_ID, 1 + 15 * vease(u / 1.1), vwin(u, 0, 0.06, 0.45, 1.1), 1, k === 1 ? V_VIOLET : V_STAR, 1.3); }
    VF.motes('fall', at0(_l2, 0, 4.2, 0), 700, r - 0.6, { emit: 1.8, life: 2.6, spread: 4.5, rise: -1.0, size: 0.04, flatten: 0.2, color: V_STAR, swirl: 0.3 });
    VF.motes('gold', at0(_l2, 0, 3.8, 0), 160, r - 0.8, { emit: 1.6, life: 2.4, spread: 3.0, rise: -1.1, size: 0.05, flatten: 0.2, color: V_GOLD });
    light(at0(_l2, 0, 2.2, 0.5), 1.1 * vwin(t, 1.2, 3.0, 6.6, 7.6) + 1.0 * vwin(r, 0.2, 0.26, 0.5, 1.1), V_ICE);
    shakeNow = Math.max(shakeNow, 0.3 * vwin(t, 3.6, 5.0, CC_REL, CC_REL + 0.1) + vwin(r, 0.2, 0.25, 0.35, 1.0));
    VF.ns = '';
  }
  // ---- the splash: the end of the sealed foe runs out along the ground to every other foe. e: seconds since the rings shut ----
  function fxSplash(a, T, e) {
    if (e < -0.2 || e > 1.6 || !a.gr) return;
    const camQ = camNow().quaternion, gr = a.gr;
    for (let i = 0; i < state.others.length && i < 6; i++) {
      const o = state.others[i]; if (!o) continue;
      const og = _g1.set(o.x || 0, gr.y, o.z || 0), oc = _g2.set(og.x, gr.y + 0.55 * (o.h || 2), og.z), s = e - 0.06 - 0.09 * og.distanceTo(gr);
      VF.strip('s' + i, gr, _g3.copy(gr).lerp(og, vramp(s, -0.14, 0.02)), 0.16, 0.75 * vwin(s, -0.14, -0.06, 0.1, 0.45), V_VIOLET, 1.9);
      VF.voidFlat('p' + i, og, vFlatQ, 1.4 * vwin(s, 0, 0.12, 0.4, 0.85), T, 1, 0, V_VIOLET, 2.0);
      VF.flare('f' + i, oc, 2.6 * vwin(s, 0, 0.04, 0.08, 0.36), 0.07, vwin(s, 0, 0.03, 0.1, 0.36), V_STAR, 2.4, true);
      VF.wave('w' + i, oc, V_ID, 0.2 + 1.4 * vease(s / 0.4), 0.65 * vwin(s, 0, 0.03, 0.15, 0.4), camQ, V_VIOLET, 1.5);
      VF.motes('d' + i, oc, 150, s, { emit: 0.04, life: 0.75, spread: 1.3, size: 0.04, rise: 0.1, color: V_STAR });
      if (s > 0 && s < 0.3) light(oc, 0.9 * vwin(s, 0, 0.03, 0.1, 0.3), V_ICE);
    }
  }
  // ---- Sealed Fate in the game: the sealed foe is ended as the rings shut, and its end runs out to the others ----
  function gSeal(a) {
    const T = a.t, r = T - DOOM_REL, e = T - (DOOM_REL + 1.0); fxDoom(a, T);
    if (r < 0.3 || !a.tg) return;
    VF.ns = 'end:';
    const tg = a.tg;
    VF.motes('in', tg, 520, r - 0.45, { emit: 0.5, life: 0.4, spread: 2.3, size: 0.045, inward: true, rise: 0, swirl: 6, color: V_STAR });
    VF.flare('vt', tg, 3.8 * vwin(e, 0, 0.05, 0.08, 0.45), 0.08, vwin(e, 0, 0.03, 0.1, 0.45), V_STAR, 2.6, true);
    VF.orb('pt', tg, 0.4 + 1.4 * vramp(e, 0, 0.15), vwin(e, 0, 0.03, 0.1, 0.5), V_STAR, 2.0);
    VF.motes('ash', above(_l1, tg, 0.3), 340, e - 0.05, { emit: 0.15, life: 1.3, spread: 1.1, size: 0.035, rise: -0.5, flatten: 0.6, color: V_STAR });
    VF.voidFlat('gone', a.gr, vFlatQ, 1.5 * vwin(e, 0, 0.2, 0.8, 1.3), T, 1, 0, V_STAR, 1.6);
    fxSplash(a, T, e);
    VF.ns = '';
  }
  // ---- Curtain Call in the game: the same cast when it leaves no foe standing. The splash, the other foes taken with the
  //      first, and her fainted friends getting up: a light stands up where each one lay ----
  const SPOTS = [[-0.7, -1.4], [0.4, -2.2], [1.4, -1.5]];
  function gCurtain(a) {
    const T = a.t, SHUT = DOOM_REL + 1.0, HOLE = END_T1 + END_DOOM, BOW = END_T1 + CC_REL, RISE = BOW + 0.75;
    if (T < END_T1 + 0.3) fxDoom(a, T); if (T > END_T1) fxCurtain(a, T - END_T1);
    if (!a.tg) return;
    VF.ns = 'end:';
    fxSplash(a, T, T - SHUT);
    const td = T - HOLE;
    if (td > 0 && td < 2.4) for (let i = 0; i < state.others.length && i < 6; i++) {
      const o = state.others[i]; if (!o) continue;
      const og = _g1.set(o.x || 0, a.gr.y, o.z || 0), oc = _g2.set(og.x, og.y + 0.55 * (o.h || 2), og.z), d = td - 0.12 * (i + 1);
      VF.voidFlat('op' + i, og, vFlatQ, 2.2 * vease(vramp(d, 0, 0.5)) * (1 - vease(vramp(d, 1.1, 1.6))), T, 1, 0, V_STAR, 2.0);
      VF.motes('oi' + i, oc, 320, d - 0.05, { emit: 0.8, life: 0.45, spread: 2.2, size: 0.045, inward: true, rise: 0, swirl: 7, color: V_STAR });
      VF.flare('ov' + i, oc, 3.2 * vwin(d, 0.9, 0.98, 1.02, 1.4), 0.08, vwin(d, 0.9, 0.97, 1.05, 1.4), V_STAR, 2.4, true);
      VF.orb('oo' + i, oc, 0.4 + 1.2 * vramp(d, 0.95, 1.1), vwin(d, 0.95, 0.99, 1.06, 1.4), V_STAR, 2.0);
    }
    const u0 = T - RISE;
    if (u0 > 0) for (let i = 0; i < 3; i++) {
      const f = state.friends[i], sp = SPOTS[i], g = f ? _g1.set(f.x || 0, a.gr.y, f.z || 0) : at0(_g1, sp[0], 0.03, sp[1]), u = u0 - 0.18 * i;
      const up = vease(vramp(u, 0.05, 0.9)), al = vwin(u, 0, 0.25, 1.2, 1.7);
      VF.wave('fw' + i, g, V_ID, 0.3 + 1.4 * vease(u / 0.6), 0.6 * vwin(u, 0, 0.05, 0.3, 0.6), 1, V_GOLD, 1.6);
      VF.pillar('fp' + i, g, 0.2, 0.3 + 1.9 * up, T * 0.5, 0.16 * al, 1, V_EMBER, 1.3);
      VF.orb('fo' + i, above(_g2, g, 0.2 + 1.05 * up), 0.55, 0.8 * al, V_EMBER, 2.0);
      VF.motes('fm' + i, above(_g3, g, 0.1), 170, u, { emit: 0.9, life: 1.1, spread: 0.5, rise: 0.9, size: 0.035, flatten: 0.2, color: V_GOLD });
    }
    VF.ns = '';
  }

  // ---- Doom Dance, her Hour: her dance opens it, and the trance glow comes up in purple and stays while it lasts ----
  const trance = makeTrance(scene, hero, { color: 0xb05cff });
  let tranceOn = false;
  function doomDance(a) {
    const T = a.t;
    if (cue(a, 'flash', 0.5)) { const c = anchor('chest', _c1); burst(c, 60, 1.6, 0.9, 0.05, COL.pale, 0.2, 1.4, 0.3); shock(c, 0.1, 1.6, 0.7, COL.violet); shock(anchor('feet', _c2), 0.3, 2.4, 1.0, COL.magenta, true); }
    VF.ns = 'hour:'; VF.wave('w', at0(_l1, 0, 0.04, 0), V_ID, 0.6 + 4 * vease((T - 0.5) / 0.9), 0.7 * vwin(T, 0.5, 0.55, 0.9, 1.4), 1, V_VIOLET, 1.6); VF.ns = '';
    light(anchor('chest', _c1), 0.9 * vwin(T, 0.4, 0.55, 0.8, 1.6), 0xc080ff);
  }

  // ---- her gear spells (Moon Faire's move sheet: assets/design/moves_v03.json in Coven) ----
  // Ill Omen (cast 1 s, recovery 1 s): two fingers to her pendant, a black-violet spark that curls into a crooked star, flicked at the target
  function omenStar(a, T, t0, from, slot, aimUp, aimSide) {        // one star: formed over her fingertips before t0, flicked at t0, hangs over the foe
    const k = slot;
    if (cue(a, 'rel' + k, t0)) { const hp = toward(_c2, anchor('chest', _c2), 2.6); hp.y += 0.12 + (aimUp || 0); hp.addScaledVector(_fwd.set(0, 0, 1).applyQuaternion(_rq0), aimSide || 0); (a['hit' + k] = a['hit' + k] || V()).copy(hp); (a['from' + k] = a['from' + k] || V()).copy(from); fxHitP.copy(hp); shock(from, 0.03, 0.3, 0.3, COL.violet); }
    const fly = win(T, t0, t0 + 0.9, 0.04), to = a['hit' + k], fr = a['from' + k];
    if (fly > 0.01 && to) {
      const u = sm(t0, t0 + 0.3, T), p = _c1.copy(fr).lerp(to, u); p.y += 0.16 * Math.sin(u * PI);
      const hang = 1 - sm(t0 + 0.55, t0 + 0.9, T), size = 0.135 + 0.16 * sm(t0 + 0.28, t0 + 0.42, T), rot = -T * 3.5 * (1 - u) + 0.3 * Math.sin(T * 2 + k);
      const sD = k ? (k === 1 ? omenB : omenC) : omenDark, sG = k ? (k === 1 ? omenGB : omenGC) : omenGlow, sX = k ? (k === 1 ? gXB : gXC) : gX3;
      showN(sD, p, size, fly * hang, rot); show(sG, p, size * 1.12, 0.9 * fly * hang, rot); show(sX, p, size * 3.4, 0.8 * fly * hang); light(p, 0.7 * fly * hang);
      if (u < 1) for (let i = 0; i < 3; i++) emit(p.x + rs() * 0.03, p.y + rs() * 0.03, p.z + rs() * 0.03, rs() * 0.1, rs() * 0.1, rs() * 0.1, 0.45, 0.04, Math.random() < 0.5 ? COL.dusk : COL.violet, 0, 1);
      else if (Math.random() < 18 * (1 / 60)) motes(p, 1, 0.12, 0.8, 0.045, COL.dusk, -0.25);
      if (cue(a, 'land' + k, t0 + 0.3)) { shock(p, 0.7, 0.10, 0.4, COL.violet); shock(p, 0.08, 0.55, 0.5, COL.dusk); burst(p, 46, 1.0, 0.7, 0.045, COL.violet, 0.4, 1.8); }
    }
  }
  const omenB = spriteN(ktex.omen, 28), omenC = spriteN(ktex.omen, 28), omenGB = spriteA(ktex.omenGlow, [0.72, 0.36, 1.0], 29), omenGC = spriteA(ktex.omenGlow, [0.72, 0.36, 1.0], 29), gXB = spriteA(tex.glow, COL.dusk), gXC = spriteA(tex.glow, COL.dusk);
  function heldStar(a, T, t1, t2, grow0) {                         // the spark, then the star, riding above her fingertips (t1 to t2)
    const tip = anchor('tipR', _h1), held = win(T, t1, t2, 0.06);
    if (held <= 0.01) return null;
    const k = sm(t1 + 0.08, t1 + 0.3, T) * (grow0 ? 1 : 1), p = above(_c3, tip, 0.02 + 0.07 * k), size = lerp(0.03, 0.135, ease(k)) * (1 + 0.05 * Math.sin(T * 11)), rot = 4.2 * Math.pow(1 - k, 2) + 0.12 * Math.sin(T * 3.1);
    showN(omenDark, p, size, held * sm(t1 + 0.04, t1 + 0.16, T), rot); show(omenGlow, p, size * 1.12, 0.9 * held * k, rot); show(gX3, p, size * 3.2, 0.8 * held); show(gX2, p, 0.05 * (1 - k) + 0.012, held * (1 - 0.7 * k)); light(p, 0.6 * held);
    if (Math.random() < 0.5) { const an = Math.random() * TAU, r = size * 0.9; P.motes(_c2.set(p.x + r * Math.cos(an), p.y + r * Math.sin(an), p.z), 1, 0.005, 0.5, 0.03, Math.random() < 0.6 ? COL.dusk : COL.violet, 0); }
    return p;
  }
  function illOmen(a) {
    const T = a.t, pen = anchor('pendant', _h2);
    dim(0.3 * win(T, 0.3, 1.5, 0.3));
    const glint = win(T, 0.24, 0.52, 0.08);
    if (glint > 0.01) { show(gX2, pen, 0.10 + 0.05 * glint, glint); show(gX1, pen, 0.30, 0.6 * glint); light(pen, 0.5 * glint, 0x60e0d0); }
    if (cue(a, 'touch', 0.27)) { shock(pen, 0.02, 0.16, 0.35, COL.pale); burst(pen, 14, 0.4, 0.5, 0.03, COL.violet, 0, 2); }
    const p = heldStar(a, T, 0.36, 1.02); if (p) a.from = (a.from || V()).copy(p);
    if (T >= 0.99 && a.from) omenStar(a, T, 1.0, a.from, 0, 0, 0);
  }
  // Jest Sparks: the same star, flicked three times in a fan (her Ill Omen played with two more flicks)
  function jestSparks(a) {
    const T = a.t, pen = anchor('pendant', _h2);
    dim(0.3 * win(T, 0.3, 2.6, 0.3));
    const glint = win(T, 0.24, 0.52, 0.08);
    if (glint > 0.01) { show(gX2, pen, 0.10 + 0.05 * glint, glint); show(gX1, pen, 0.30, 0.6 * glint); light(pen, 0.5 * glint, 0x60e0d0); }
    if (cue(a, 'touch', 0.27)) { shock(pen, 0.02, 0.16, 0.35, COL.pale); burst(pen, 14, 0.4, 0.5, 0.03, COL.violet, 0, 2); }
    const FL = [[0.36, 1.0, 0, 0], [1.1, 1.5, 0.15, -0.5], [1.6, 2.0, -0.1, 0.5]];
    for (let k = 0; k < 3; k++) {
      const [t1, t0, up, side] = FL[k];
      if (T >= t1 && T < t0 + 0.02) { const p = heldStar(a, T, t1, t0 + 0.02); if (p) (a['f' + k] = a['f' + k] || V()).copy(p); }
      if (T >= t0 - 0.01 && a['f' + k]) omenStar(a, T, t0, a['f' + k], k, up, side);
    }
  }
  // Hush (29 frames at 6 fps; the ring goes on frame 17)
  function hush(a, dt) {
    const T = a.t, tip = anchor('tipR', _h1), palm = anchor('handL', _h2);
    const pull = win(T, 0.55, 1.45, 0.2);
    if (pull > 0.05 && Math.random() < 40 * dt) { const d = _c3.set(rs(), rs(), rs()).normalize(); P.motes(_c2.set(tip.x + d.x * 0.3, tip.y + d.y * 0.3, tip.z + d.z * 0.3), 1, 0.01, 0.45, 0.04, COL.violet, 0); }
    dim(0.35 * win(T, 0.6, 3.2, 0.5));
    const shh = win(T, 0.8, 1.62, 0.18);
    if (shh > 0.01) { show(gCore, tip, 0.09, shh); show(gHandR, tip, 0.24, 0.8 * shh); light(tip, 0.5 * shh); if (Math.random() < 12 * dt) mist(tip, 1, 0.02, 0.6, 0.025, COL.pale, 0.1); }
    const held = win(T, 1.5, 2.34, 0.14);
    if (held > 0.01) {
      const pass = sm(2.06, 2.32, T), p = above(_c1, tip, 0.14).lerp(toward(_c2, palm, 0.15), pass); p.y += 0.12 * Math.sin(pass * PI);
      show(sigil, p, 0.17 + 0.08 * sm(1.5, 2.0, T), held, T * 2); show(gMain, p, 0.4, 0.5 * held); light(p, 0.8 * held);
      if (Math.random() < 26 * dt) mist(p, 1, 0.06, 0.7, 0.03, COL.violet, 0.04);
    }
    const ring = win(T, 2.26, 3.3, 0.08);
    if (ring > 0.01) {
      const go = sm(2.667, 3.2, T), p = toward(_c1, palm, 0.15 + 2.3 * go * go), R = 0.13 + 0.10 * go;
      hushRing.visible = true; hushRing.position.copy(p); hushRing.quaternion.setFromUnitVectors(Z_AX, _tgt); hushRing.scale.setScalar(R); hushRing.material.opacity = ring * (1 - 0.6 * sm(2.95, 3.3, T));
      show(gAux, p, R * 4, 0.35 * ring); light(p, 0.9 * ring);
      if (Math.random() < 50 * dt) { const an = Math.random() * TAU; emit(p.x, p.y + R * Math.cos(an), p.z + R * Math.sin(an), -_tgt.x * 0.3, rs() * 0.1, rs() * 0.1, 0.6, 0.04, Math.random() < 0.5 ? COL.pale : COL.violet, 0, 1); }
      if (cue(a, 'release', 2.667)) { shock(p, 0.1, 0.6, 0.5, COL.violet); burst(p, 30, 0.8, 0.7, 0.04, COL.pale, 0, 1.6); toward(fxHitP, palm, 2.45); }
      if (cue(a, 'break', 3.12)) { shock(p, 0.15, 0.9, 0.6, COL.pale); shock(p, 0.7, 0.1, 0.5, COL.violet); }
    }
  }
  // Stop (cast 3 s, recovery 1 s): her palm comes up, a clock-ring turns before it, slows, stills, then locks round the
  // target and breaks into hanging points
  function stop(a, dt) {
    const T = a.t, palm = anchor('handL', _h1);
    if (a.rot == null) a.rot = 0;
    dim(0.45 * win(T, 0.5, 3.3, 0.4));
    const w = 5.2 * (1 - sm(1.3, 2.05, T)); a.rot -= w * dt;
    const k = sm(0.45, 0.55, T) * (1 - sm(3.05, 3.10, T));
    if (k > 0.01) {
      const go = ease(sm(2.5, 2.98, T)), near = toward(_c1, palm, 0.17); if (T < 2.5 || !a.near) a.near = (a.near || V()).copy(near);
      if (go > 0 && !a.fired.aim) { a.fired.aim = true; toward(fxHitP, anchor('chest', _c2), 2.6); }
      const p = go > 0 ? _c1.copy(a.near).lerp(fxHitP, go) : near, grow = sm(0.45, 0.85, T), size = lerp(0.34 * grow, 1.0, go) * (1 - 0.10 * sm(2.98, 3.06, T));
      const still = sm(2.0, 2.1, T) * (1 - sm(2.5, 2.6, T));
      show(clock, p, size, k, a.rot); show(clock2, p, size * 0.46, 0.7 * k * (1 - still * 0.5), -a.rot * 0.5); show(gX1, p, size * 1.6, 0.45 * k); light(p, 0.8 * k);
      if (w > 0.4 && Math.random() < 6 * w * dt) { const an = Math.random() * TAU, r = size * 0.44; emit(p.x + r * Math.cos(an), p.y + r * Math.sin(an), p.z, Math.sin(an) * 0.08 * w, -Math.cos(an) * 0.08 * w, 0, 0.5, 0.03, Math.random() < 0.5 ? COL.pale : COL.violet, 0, 0.8); }
      a.at = (a.at || V()).copy(p); a.size = size;
    }
    if (cue(a, 'still', 2.05)) shock(a.at || palm, 0.30, 0.05, 0.35, COL.pale);
    if (cue(a, 'lock', 3.0)) { const p = fxHitP; shock(p, 0.95, 0.42, 0.22, COL.pale); shock(p, 0.2, 0.9, 0.5, COL.violet); }
    if (cue(a, 'break', 3.08)) {
      const p = fxHitP, R = 0.44; _rx.set(1, 0, 0).applyQuaternion(_rq0);
      for (let i = 0; i < 72; i++) { const an = i / 72 * TAU; emit(p.x + R * Math.cos(an) * _rx.x, p.y + R * Math.sin(an), p.z + R * Math.cos(an) * _rx.z, 0, 0, 0, 0.75 + 0.35 * Math.random(), 0.045 + 0.02 * Math.random(), i % 3 ? COL.violet : COL.pale, 0, 0); }
      for (let k2 = 0; k2 < 12; k2++) for (let j = 0; j < 4; j++) { const an = k2 / 12 * TAU, r = R * (0.30 + 0.17 * j); emit(p.x + r * Math.cos(an) * _rx.x, p.y + r * Math.sin(an), p.z + r * Math.cos(an) * _rx.z, 0, 0, 0, 0.55 + 0.4 * Math.random(), 0.035, COL.pale, 0, 0); }
    }
    const hang = win(T, 3.0, 3.8, 0.2); if (hang > 0.01) { show(gX1, fxHitP, 1.3, 0.35 * hang); light(fxHitP, 0.5 * hang); }
  }
  // Gravity (15 frames at 9 fps; the well is flung on frame 11): a black ball with a violet rim grows over her palm, light falling into it
  function gravity(a, dt) {
    const T = a.t, palm = anchor('handL', _h1), tip = anchor('tipR', _h2);
    dim(0.4 * win(T, 0.2, 1.5, 0.25));
    const k = win(T, 0.14, 1.52, 0.08);
    if (k > 0.01) {
      const pass = sm(0.84, 0.98, T), go = sm(1.111, 1.5, T), p = above(_c1, palm, 0.15).lerp(toward(_c2, tip, 0.13), pass); toward(p, p, 2.7 * Math.pow(go, 0.8));
      const R = (0.03 + 0.06 * sm(0.14, 0.62, T)) * (1 + 0.5 * pass) * (1 - 0.9 * sm(1.4, 1.52, T));
      well.visible = true; well.position.copy(p); well.scale.setScalar(R); well.material.uniforms.uA.value = k;
      show(gAux, p, R * 6.5, 0.7 * k); light(p, 0.75 * k);
      const n = 90 * dt * k, ax = Math.abs(_tgt.x);
      for (let i = 0; i < n; i++) { const an = Math.random() * TAU, r = R * (2.5 + Math.random() * 2), cx = Math.cos(an), sy = Math.sin(an); emit(p.x + r * cx * (1 - ax) + rs() * 0.02, p.y + r * sy, p.z + r * cx * ax, (-cx * 1.2 - sy * 0.9) * r * 3 * (1 - ax), (-sy * 1.2 + cx * 0.9) * r * 3, (-cx * 1.2 - sy * 0.9) * r * 3 * ax, 0.3, 0.03, Math.random() < 0.7 ? COL.violet : COL.pale, 0, 0.5); }
      if (go > 0 && go < 1) for (let i = 0; i < 4; i++) emit(p.x + rs() * 0.03, p.y + rs() * 0.03, p.z + rs() * 0.03, -_tgt.x * 0.6, rs() * 0.1, -_tgt.z * 0.6, 0.4, 0.05, COL.violet, 0, 1);
      if (cue(a, 'release', 1.111)) { shock(p, 0.05, 0.5, 0.35, COL.violet); burst(p, 46, 1.6, 0.5, 0.05, COL.violet, 0, 2); toward(fxHitP, p, 2.7); }
      if (cue(a, 'land', 1.46)) { shock(p, 1.0, 0.06, 0.4, COL.violet); shock(p, 0.1, 1.1, 0.7, COL.pale); burst(p, 80, 1.5, 0.7, 0.05, COL.violet, 0, 2.2); burst(p, 20, 0.6, 0.6, 0.08, COL.pale, 0, 2); }
    }
    const wind = win(T, 0.45, 0.95, 0.12);
    if (wind > 0.01) { const c = anchor('feet', _c3), n = 70 * dt * wind; for (let i = 0; i < n; i++) { const an = Math.random() * TAU, r = 0.42 + Math.random() * 0.15, y = 0.5 + Math.random() * 1.0; emit(c.x + r * Math.cos(an), c.y + y, c.z + r * Math.sin(an), -Math.sin(an) * 1.6, 0.25, Math.cos(an) * 1.6, 0.45, 0.035, COL.violet, 0, 0.4); } }
  }
  // Royal Reversal (cast 2 s, recovery 1 s; one ally): she lifts an edge of her veil, bows, and a small mirror forms, turns its
  // dark face out, lights, and goes to stand by her ally
  function royalReversal(a, dt) {
    const T = a.t, palm = anchor('handR', _h1);
    dim(0.3 * win(T, 0.7, 2.4, 0.3));
    const k = win(T, 0.72, 2.92, 0.12);
    if (k > 0.01) {
      const form = ease(sm(0.75, 1.12, T)), go = ease(sm(1.9, 2.4, T)), hov = above(_c1, palm, 0.20 + 0.012 * Math.sin(T * 3)); if (T < 1.9 || !a.hov) a.hov = (a.hov || V()).copy(hov);
      if (!a.fired.aim) { a.fired.aim = true; toward(fxHitP, anchor('chest', _c2), -1.45); fxHitP.y += 0.10; fxHitP.addScaledVector(_fwd.set(0, 0, 1).applyQuaternion(_rq0), 0.25); }
      const p = go > 0 ? _c1.copy(a.hov).lerp(fxHitP, go) : hov; if (go > 0) p.y += 0.14 * Math.sin(go * PI);
      const turn = ease(sm(1.125, 1.5, T)) * PI, lit = sm(1.5, 1.72, T), out = 1 - sm(2.7, 2.92, T), sc = form * (1 + 0.9 * go) * out * (1 + 0.16 * Math.sin(PI * sm(0.75, 1.12, T)) * (1 - form));
      mirror.visible = sc > 0.01; mirror.position.copy(p); mirror.quaternion.copy(_rq0); mirror.scale.setScalar(Math.max(0.001, sc)); mirrorSpin.rotation.set(0.10 * Math.sin(T * 2.1), turn + 0.12 * Math.sin(T * 1.7), 0);
      crescM.emissiveIntensity = 2.6 * lit * (0.85 + 0.15 * Math.sin(T * 9));
      show(gX1, p, 0.34 * sc, 0.6 * k * form); light(p, 0.5 * k + 0.5 * lit * out, 0xc8b0ff);
      if (lit > 0.01) { _c3.copy(p); _c3.y += 0.118 * sc; show(gX2, _c3, 0.15 * sc * (0.9 + 0.1 * Math.sin(T * 9)), 0.42 * lit * out); }
      if (form < 1 && Math.random() < 60 * dt) { const an = Math.random() * TAU, r = 0.16; emit(p.x + r * Math.cos(an), p.y + r * Math.sin(an), p.z + rs() * 0.03, -Math.cos(an) * 0.45, -Math.sin(an) * 0.45, 0, 0.32, 0.03, Math.random() < 0.5 ? COL.silver : COL.violet, 0, 0.4); }
      if (cue(a, 'formed', 1.12)) shock(p, 0.03, 0.19, 0.35, COL.silver);
      if (cue(a, 'lit', 1.5)) { shock(p, 0.04, 0.25, 0.45, COL.pale); burst(_c3.copy(p).setY(p.y + 0.118), 24, 0.5, 0.7, 0.03, COL.silver, 0.3, 1.6, 0.4); }
      if (go > 0 && go < 1 && Math.random() < 40 * dt) emit(p.x + rs() * 0.05, p.y + rs() * 0.07, p.z + rs() * 0.03, rs() * 0.05, -0.05, rs() * 0.05, 0.7, 0.035, Math.random() < 0.6 ? COL.silver : COL.violet, 0.2, 0.8);
      if (cue(a, 'placed', 2.4)) { shock(p, 0.1, 0.7, 0.6, COL.silver); shock(p, 0.6, 0.15, 0.45, COL.violet); burst(p, 30, 0.6, 0.9, 0.035, COL.silver, 0.2, 1.5); }
      if (T > 2.4 && Math.random() < 14 * dt * out) motes(p, 1, 0.16, 0.9, 0.04, COL.silver, 0.08);
    }
  }
  // Against All Odds (16 frames at 2 fps; the blessing lands on frame 4): arms up, swaying; a gold sigil on the floor, a soft
  // shaft of light, gold and violet motes rising
  function againstAllOdds(a, dt) {
    const T = a.t, hr = anchor('handR', _h1), hl = anchor('handL', _h2), k = win(T, 0.8, 6.9, 0.5);
    const ft = anchor('feet', _h4); floorSigil(ft, 1.05, 0.7 * k, T * 0.6, COL.gold); beam(ft, 2.0, 3.7, 0.3 * k * (0.85 + 0.15 * Math.sin(T * 3)), [1.0, 0.86, 0.6]);
    if (k > 0.1 && Math.random() < 22 * dt) { _c3.set(ft.x + rs() * 0.4, ft.y + 2.2 + Math.random() * 0.6, ft.z + rs() * 0.4); motes(_c3, 1, 0.02, 2.4, 0.06, COL.gold, -0.45); }
    if (cue(a, 'ringA', 1.5)) { shock(ft, 0.2, 1.8, 1.0, COL.gold, true); shock(anchor('chest', _c1), 0.1, 1.2, 0.8, COL.pale); }
    if (k > 0.01) {
      const tw1 = 0.8 + 0.2 * Math.sin(T * 5.1), tw2 = 0.8 + 0.2 * Math.sin(T * 4.3 + 1);
      show(gHandR, above(_c1, hr, 0.15), 0.24 * tw1, k); show(gHandL, above(_c2, hl, 0.15), 0.24 * tw2, k);
      show(gCore, above(_c1, hr, 0.15), 0.09, k * tw1);
      const c = anchor('feet', _c3); light(above(_c2, c, 1.9), 0.4 * k, 0xffd890); show(gAux, above(_c2, c, 1.25), 2.3, 0.10 * k);
      const n = 34 * dt * k;
      for (let i = 0; i < n || (i === 0 && Math.random() < n); i++) { const an = Math.random() * TAU, r = 0.35 + Math.random() * 0.45; emit(c.x + r * Math.cos(an), c.y + 0.1 + Math.random() * 0.5, c.z + r * Math.sin(an), 0, 0.28 + Math.random() * 0.3, 0, 2.2 + Math.random(), 0.03 + Math.random() * 0.04, Math.random() < 0.35 ? COL.gold : Math.random() < 0.5 ? COL.pale : COL.violet, -0.02, 0.3); }
      if (Math.random() < 14 * dt * k) mist(above(_c1, Math.random() < 0.5 ? hr : hl, 0.15), 1, 0.06, 0.9, 0.04, COL.pale, 0.1);
    }
    if (cue(a, 'release', 1.5)) { burst(above(_c1, hr, 0.15), 40, 0.9, 1.2, 0.05, COL.pale, 0.1, 1.2, 0.5); burst(above(_c2, hl, 0.15), 40, 0.9, 1.2, 0.05, COL.gold, 0.1, 1.2, 0.5); anchor('chest', fxHitP); }
  }
  // The Last Toll (cast 4 s, recovery 1 s): one hip bell lifted on its chain, violet circles gather, the bell still in a dark
  // halo, then one swing and a heavy pulse
  function lastToll(a, dt) {
    const T = a.t; if (T < 0.5 || T > 4.84) return;
    a.oneBell = true;
    const hand = anchor('handR', _h1), len = lerp(0.10, 0.30, sm(0.6, 1.2, T)) * (1 - 0.72 * sm(4.3, 4.75, T));
    const still = win(T, 2.5, 3.5, 0.2), strike = win(T, 3.66, 3.96, 0.05); let w = 0; const drive = _c1;
    if (strike > 0.01) { drive.copy(hand).addScaledVector(_fwd.set(0, 0, 1).applyQuaternion(_rq0), len * 0.85); drive.y -= len * 0.35; w = 0.35 * strike; }
    else if (still > 0.01) { drive.copy(hand); drive.y -= len; w = 0.22 * still; }
    flail.visible = true; stepFlail(dt, hand, len, w > 0 ? drive : null, w);
    const bell = flP[FL_N - 1];
    dim(0.7 * win(T, 1.2, 4.3, 0.5));
    for (let i = 0; i < 4; i++) if (cue(a, 'c' + i, 1.25 + i * 0.3)) shock(bell, 0.62 - 0.06 * i, 0.07, 0.62, i % 2 ? COL.pale : COL.violet);
    const gather = win(T, 1.2, 3.9, 0.3);
    if (gather > 0.01) { show(gX1, bell, 0.36 + 0.06 * Math.sin(T * 5), 0.7 * gather); light(bell, 0.5 * gather); if (Math.random() < 30 * dt) { const d = _c3.set(rs(), rs(), rs()).normalize(); P.motes(_c2.set(bell.x + d.x * 0.34, bell.y + d.y * 0.34, bell.z + d.z * 0.34), 1, 0.01, 0.5, 0.035, COL.violet, 0); } }
    const dk = win(T, 2.35, 3.93, 0.25);
    if (dk > 0.01) { _c2.copy(bell).addScaledVector(_fwd.set(0, 0, 1).applyQuaternion(_rq0), -0.03); showN(halo, _c2, (0.62 + 0.03 * Math.sin(T * 2.2)) * (0.7 + 0.3 * dk), dk); }
    if (cue(a, 'toll', 3.9)) {
      const ft = anchor('feet', _c3); anchor('chest', fxHitP); _rx.set(1, 0, 0).applyQuaternion(_rq0);
      shock(bell, 0.08, 3.0, 1.3, COL.pale); shock(bell, 0.05, 1.3, 0.6, COL.gold); shock(ft, 0.3, 3.6, 1.5, COL.violet, true);
      burst(bell, 40, 1.6, 0.6, 0.05, COL.gold, 0.4, 2);
      for (let i = 0; i < 150; i++) { const an = Math.random() * TAU, r = 0.31 * Math.sqrt(Math.random()); emit(bell.x + r * Math.cos(an) * _rx.x, bell.y + r * Math.sin(an), bell.z + r * Math.cos(an) * _rx.z, rs() * 0.25, 0.1 + rs() * 0.25, rs() * 0.15, 1.0 + 0.8 * Math.random(), 0.03 + 0.03 * Math.random(), Math.random() < 0.75 ? COL.silver : COL.pale, 1.5, 0.7); }
    }
    if (cue(a, 'toll2', 4.06)) { shock(bell, 0.08, 2.4, 1.3, COL.violet); shock(anchor('feet', _c3), 0.3, 2.8, 1.4, COL.pale, true); }
    if (cue(a, 'toll3', 4.24)) shock(bell, 0.08, 1.9, 1.3, COL.dusk);
    const ring = win(T, 3.88, 4.5, 0.04); if (ring > 0.01) { show(gGold, bell, 0.5 + 0.5 * ring, 0.8 * ring); light(bell, 1.6 * ring, 0xe0c0ff); }
    shakeNow = Math.max(shakeNow, vwin(T, 3.9, 3.93, 4.0, 4.4));
    return 'flail';
  }

  // ---- Mirage: a ghost double built from her own mesh. She laughs; it steps out of her left side, toward her foes, and
  //      makes them a deep mocking bow, drawing their eyes away from her. (Europa's ghost double in Moon Faire, on Kore.) ----
  let ghost = null;
  function makeGhost() {
    const root = hero.clone(true), byName = {};
    root.traverse((o) => { if (o.isBone) byName[o.name] = o; });
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: true, side: THREE.DoubleSide,
      uniforms: { cA: { value: new THREE.Color(0.32, 0.10, 0.85) }, cB: { value: new THREE.Color(0.86, 0.72, 1.0) }, uOp: { value: 0 } },
      vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 vW;\nvoid main() {\n#include <begin_vertex>\n#include <skinbase_vertex>\n#include <skinning_vertex>\nvec4 w = modelMatrix * vec4(transformed, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 cA; uniform vec3 cB; uniform float uOp; varying vec3 vW;\nvoid main() { vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), v = normalize(cameraPosition - vW); float f = pow(1.0 - abs(dot(n, v)), 1.6); gl_FragColor = vec4(mix(cA, cB, f), uOp * (0.30 + 0.6 * f)); }' });
    root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const bones = o.skeleton.bones.map((b) => byName[b.name]);
      o.bind(new THREE.Skeleton(bones, o.skeleton.boneInverses), o.bindMatrix); o.material = mat; o.renderOrder = 6; o.frustumCulled = false;
    });
    root.visible = false; hero.parent.add(root);
    const mixer = new THREE.AnimationMixer(root);
    return { root, mat, mixer, act: null };
  }
  function mirage(a, dt) {
    const T = a.t, T_OUT = 0.35, T_IN = 1.15, T_FADE = 2.45;
    if (!opts.clips || !opts.clips.win) return;
    if (!ghost) ghost = makeGhost();
    if (!a.fired.ghost) { a.fired.ghost = true; ghost.mixer.stopAllAction(); ghost.act = ghost.mixer.clipAction(opts.clips.win); ghost.act.reset(); ghost.act.setLoop(THREE.LoopOnce); ghost.act.clampWhenFinished = true; ghost.act.play(); ghost.act.time = 0.3; }
    const u = sm(T_OUT, T_IN, T), op = sm(T_OUT, T_OUT + 0.35, T) * (1 - sm(T_FADE, T_FADE + 0.45, T));
    ghost.act.time = cl(0.3 + (T - T_OUT) * 1.15, 0, opts.clips.win.duration - 0.01); ghost.mixer.update(0);
    const S = 0.61;                                                  // her root's own units (the group around her is scaled 1 / 0.61)
    ghost.root.position.set(0.82 * u * S, 0.02 * Math.sin(u * PI) * S, 0.10 * u * S); ghost.root.rotation.y = 0.95 * u - 0.4 * u;
    ghost.root.visible = op > 0.004; ghost.mat.uniforms.uOp.value = op;
    a.ghostAsked = true;
    const gp = at0(_c1, 0.82 * u, 1.0, 0.1 * u);
    if (op > 0.05 && Math.random() < 30 * dt) emit(gp.x + rs() * 0.25, gp.y - 0.7 + Math.random() * 1.3, gp.z + rs() * 0.2, rs() * 0.04, 0.08 + Math.random() * 0.1, rs() * 0.04, 0.5 + Math.random() * 0.4, 0.028, COL.pale, -0.05, 0.6);
    if (cue(a, 'out', T_OUT)) burst(anchor('chest', _c2), 30, 0.9, 0.6, 0.03, COL.violet, 0.1, 1.2, 0.4);
    if (cue(a, 'in', T_IN)) { shock(at0(_c2, 0.82, 0.02, 0.1), 0.15, 0.7, 0.5, COL.violet, true); fxHitP.copy(gp); }
    // the foes' eyes are drawn to it: a thread of pale points from her foe to the double
    const draw = win(T, T_IN, T_FADE, 0.2);
    if (draw > 0.01 && Math.random() < 50 * dt * draw) { const f = tgt0(_c3), q = Math.random(); emit(lerp(f.x, gp.x, q), lerp(f.y, gp.y, q) + rs() * 0.05, lerp(f.z, gp.z, q), (gp.x - f.x) * 0.4, 0, (gp.z - f.z) * 0.4, 0.6, 0.03, COL.pale, 0, 0.5); }
    light(gp, 0.4 * op, 0xa080ff);
  }

  const MOVES = { g_rebuke: gRebuke, gilded_rebuke: gildedRebuke, hurt_laugh: hitTaken, hurt_dust: hitTaken, taunt_attack: tauntAttack, taunt_heal: tauntHeal, g_seal: gSeal, g_curtain: gCurtain,
    doom_dance: doomDance, ill_omen: illOmen, jest_sparks: jestSparks, hush, stop, gravity, royal_reversal: royalReversal, against_all_odds: againstAllOdds, last_toll: lastToll, mirage };
  const START = { g_seal: doomStart, g_curtain: doomStart };

  let act = null, time = 0, flailOne = false;
  function update(dt) {
    time += dt;
    frame();
    for (const s of auto) s.visible = false;
    VF.begin(); glow.begin(); trailOn = 0; dimK = 0; darkK = 0; shakeNow = 0;
    let flailOn = false;
    if (act) { act.t += dt; if (act.fn) flailOn = act.fn(act, dt) === 'flail'; if (act.name === 'doom_dance') tranceOn = true; }
    const one = flailOn && !!(act && act.oneBell); if (one !== flailOne) { flailOne = one; flailSingle(one); }
    if (!flailOn && flail.visible) { flail.visible = false; flInit = false; trail.visible = false; }
    bellsShown(!flailOn);
    if (ghost && !(act && act.ghostAsked)) ghost.root.visible = false; if (act) act.ghostAsked = false;
    stateTick(time, dt);
    trance.set(tranceOn ? 1 : 0); trance.update(dt, time);
    darkNow += (Math.max(darkK, 0.8 * dimK) - darkNow) * Math.min(1, dt * 10 + (dt === 0 ? 1 : 0));
    glow.update(dt); SH.step(dt); P.step(dt, time);
  }
  return {
    fx, anchor, update, state,
    play(name) { act = { name, t: 0, fired: {}, fn: MOVES[name] || null }; if (START[name]) START[name](act); flInit = false; tranceOn = false; return !!MOVES[name]; },
    stop() { act = null; },
    has: (name) => !!MOVES[name],
    moves: Object.keys(MOVES),
    set trance(v) { tranceOn = !!v; }, get trance() { return tranceOn; },
    get hitPoint() { return fxHitP; },
    get dark() { return darkNow; }, get shake() { return shakeNow; },
    set targetDist(v) { tgtK = v > 0 ? Math.min(2.6, Math.max(0.4, v / 2.6)) : 1; },
    reset() { act = null; flInit = false; flail.visible = trail.visible = false; P.clear(); SH.clear(); glow.clear(); VF.begin(); bellsShown(true); tranceOn = false; trance.reset(); if (ghost) ghost.root.visible = false; darkNow = 0; },
    dispose() { this.reset(); scene.remove(fx); trance.dispose(); if (ghost) ghost.root.parent.remove(ghost.root); }
  };
}
