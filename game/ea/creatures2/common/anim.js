// Moves for the creatures, made in code on the bones (no keyframe files): each body plan has one function that
// writes a pose for any move at any moment. Moves blend into each other over a short cross-fade.
// Beasts: idle (stand), walk, run, attack, flinch, calmed, thanks (the thank-you), wild (its own life loop).
// Gnaw:   idle, walk, run, attack, flinch, cutloose, and its own special.
const { sin, cos, abs, max, min, PI, exp } = Math;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const env = (t, a, b, c, d) => sst(a, b, t) * (1 - sst(c, d, t)); // rises a..b, falls c..d
const tri = x => 1 - 2 * abs((x / (2 * PI)) % 1 - 0.5) * 2; // triangle wave -1..1-ish
void tri;

export const ONE_SHOT = { attack: 1.1, flinch: 0.7, calmed: 3.4, thanks: 3.0, cutloose: 3.2, rise: 2.5, toll: 2.6, pull: 3.0, hum: 2.4 };
export const AFTER = { attack: 'idle', flinch: 'idle', calmed: 'idle', thanks: 'wild', cutloose: 'gone', rise: 'idle', toll: 'idle', pull: 'idle', hum: 'idle' };

class Pose {
  constructor() { this.b = new Map(); this.root = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 }; }
  r(name, x = 0, y = 0, z = 0) { const e = this.get(name); e.r[0] += x; e.r[1] += y; e.r[2] += z; return this; }
  p(name, x = 0, y = 0, z = 0) { const e = this.get(name); e.p[0] += x; e.p[1] += y; e.p[2] += z; return this; }
  s(name, k) { const e = this.get(name); e.s *= k; return this; }
  get(name) { let e = this.b.get(name); if (!e) { e = { r: [0, 0, 0], p: [0, 0, 0], s: 1 }; this.b.set(name, e); } return e; }
}
function blend(a, b, w) { // a * (1 - w) + b * w (into a new pose)
  const o = new Pose(), keys = new Set([...a.b.keys(), ...b.b.keys()]), Z = { r: [0, 0, 0], p: [0, 0, 0], s: 1 };
  for (const k of keys) { const x = a.b.get(k) || Z, y = b.b.get(k) || Z, e = o.get(k); for (let i = 0; i < 3; i++) { e.r[i] = x.r[i] * (1 - w) + y.r[i] * w; e.p[i] = x.p[i] * (1 - w) + y.p[i] * w; } e.s = x.s * (1 - w) + y.s * w; }
  for (const k in o.root) o.root[k] = a.root[k] * (1 - w) + b.root[k] * w;
  return o;
}

export class Animator {
  // inst: from makeBaked (bones) or any { bones }; plan: a function (pose, move, t, P, st) from PLANS; P: its settings
  constructor(inst, plan, P = {}) {
    this.inst = inst; this.plan = typeof plan === 'string' ? PLANS[plan] : plan; this.P = P; this.move = 'idle'; this.t = 0; this.prev = null; this.pt = 0; this.fade = 1; this.st = { seed: P.seed ?? Math.random() * 100 }; this.speed = 1;
    if (!this.plan) throw new Error('no plan ' + plan);
    if (P.orders) for (const [k, ord] of Object.entries(P.orders)) if (inst.bones[k]) inst.bones[k].rotation.order = ord;
  }
  play(move, o = {}) { if (move === this.move && !o.restart) return; this.prev = this.move; this.pt = this.t; this.move = move; this.t = 0; this.fade = 0; this.fadeT = o.fade ?? 0.25; }
  get oneShot() { return ONE_SHOT[this.move]; }
  update(dt) {
    this.t += dt * this.speed; if (this.prev) this.pt += dt * this.speed;
    this.fade = min(1, this.fade + dt / (this.fadeT || 0.25));
    const dur = (this.P.dur && this.P.dur[this.move]) || ONE_SHOT[this.move];
    let ended = null;
    if (dur && this.t >= dur) { ended = this.move; const nx = (this.P.after && this.P.after[this.move]) || AFTER[this.move]; if (nx !== 'gone') this.play(nx, { fade: 0.4 }); else this.t = dur; }
    const cur = new Pose(); this.plan(cur, this.move, this.t, this.P, this.st, dur || 1);
    let pose = cur;
    if (this.fade < 1 && this.prev) { const pr = new Pose(); this.plan(pr, this.prev, this.pt, this.P, this.st, ONE_SHOT[this.prev] || 1); pose = blend(pr, cur, sst(0, 1, this.fade)); }
    this.apply(pose);
    return ended;
  }
  apply(pose) {
    const B = this.inst.bones;
    for (const k in B) { const b = B[k]; if (!b.userData.p0) continue; b.rotation.copy(b.userData.r0); b.position.copy(b.userData.p0); b.scale.copy(b.userData.s0 || b.scale.set(1, 1, 1)); }
    const map = this.P.map;
    for (const [k, e] of pose.b) {
      const b = B[map ? (map[k] ?? k) : k]; if (!b) continue;
      b.rotation.x += e.r[0]; b.rotation.y += e.r[1]; b.rotation.z += e.r[2];
      b.position.x += e.p[0]; b.position.y += e.p[1]; b.position.z += e.p[2];
      if (e.s !== 1) b.scale.multiplyScalar(e.s);
    }
    this.root = pose.root;
    const R = this.inst.mesh || this.inst.root;
    if (R && this.P.rootMotion !== false) { const r = pose.root; R.position.set(r.x, r.y, r.z); R.rotation.set(r.rx, r.ry, r.rz); R.scale.setScalar(r.s); }
  }
}

// -------------------------------------------------------------------------------- body plans
export const PLANS = {};

// ---- wading birds: heron, bittern, the Heron Queen
PLANS.bird = (o, m, t, P, st) => {
  const sd = ['l_', 'r_'];
  const neck = ['neck0', 'neck1', 'neck2', 'neck3', 'neck4'];
  const breathe = sin(t * 2.2) * 0.012;
  o.r('chest', breathe, 0, 0);
  // the folded-wing rest and a little life in the head
  const headLook = (k) => { const a = sin(t * 0.7 + st.seed) * 0.5 + sin(t * 1.9 + st.seed * 2) * 0.2; const jerk = Math.round(a * 3) / 3; o.r('head', 0, jerk * 0.35 * k, 0); };
  const legStep = (ph, amp, lift) => { // one wading step for both legs, ph = gait phase
    sd.forEach((s, i) => {
      const p = ph + i * PI, sw = sin(p), up = max(0, cos(p));
      o.r(s + 'thigh', -sw * amp * 0.7, 0, 0);
      o.r(s + 'shin', -up * lift * 0.9 + sw * amp * 0.2, 0, 0);
      o.r(s + 'tarsus', up * lift * 1.5, 0, 0);
      o.r(s + 'foot', -up * lift * 1.2, 0, 0);
    });
  };
  if (m === 'idle') {
    headLook(1); o.r('neck2', sin(t * 0.9) * 0.03, 0, 0); o.r('crest', sin(t * 3.1) * 0.05, 0, 0);
    o.r('tail', sin(t * 1.3) * 0.03, 0, 0);
  } else if (m === 'walk') {
    const ph = t * 3.2; legStep(ph, 0.32, 0.55);
    o.root.y = -abs(sin(ph)) * 0.012; o.r('hips', sin(ph) * 0.02, 0, sin(ph) * 0.03);
    const bob = sin(ph * 2) * 0.09; o.r('neck0', -bob * 0.5, 0, 0); o.r('neck2', bob, 0, 0); o.r('neck4', -bob * 0.6, 0, 0);
    o.r('tail', sin(ph * 2) * 0.04, 0, 0);
  } else if (m === 'run') {
    const ph = t * 7.5; legStep(ph, 0.55, 0.9);
    o.root.y = -abs(sin(ph)) * 0.02 + 0.01; o.r('hips', 0.18, 0, 0); o.r('chest', 0.08, 0, 0);
    o.r('neck0', 0.35, 0, 0); o.r('neck1', 0.25, 0, 0); o.r('neck2', -0.2, 0, 0); o.r('neck3', -0.25, 0, 0); o.r('head', -0.15, 0, 0);
    const f = sin(t * 9) * 0.5; // wings half open, beating
    sd.forEach((s, i) => { const k = i ? -1 : 1; o.r(s + 'wing0', 0, k * (0.5 + f * 0.25), k * (0.7 + f * 0.6)); o.r(s + 'wing1', 0, k * 0.25, k * f * 0.3); o.r(s + 'wing2', 0, k * 0.2, k * f * 0.4); });
  } else if (m === 'attack') { // coil, then a spear strike forward and down
    const coil = env(t, 0, 0.35, 0.42, 0.5), strike = env(t, 0.42, 0.52, 0.75, 1.05);
    o.r('neck0', -0.25 * coil + 0.55 * strike, 0, 0); o.r('neck1', 0.4 * coil + 0.2 * strike, 0, 0); o.r('neck2', -0.5 * coil - 0.15 * strike, 0, 0); o.r('neck3', 0.35 * coil - 0.35 * strike, 0, 0); o.r('neck4', 0.2 * coil - 0.1 * strike, 0, 0);
    o.r('head', -0.15 * coil + 0.25 * strike, 0, 0); o.r('jaw', 0.25 * env(t, 0.45, 0.5, 0.6, 0.8), 0, 0);
    o.r('hips', 0.1 * strike, 0, 0); o.r('crest', -0.3 * (coil + strike), 0, 0);
    sd.forEach((s, i) => { const k = i ? -1 : 1, w = coil * 0.6 + strike * 0.3; o.r(s + 'wing0', 0, k * w * 0.4, k * w * 0.8); });
  } else if (m === 'flinch') {
    const k = env(t, 0, 0.08, 0.25, 0.7);
    o.r('hips', -0.2 * k, 0, 0); o.r('neck0', -0.35 * k, 0, 0); o.r('neck2', 0.4 * k, 0, 0); o.r('head', -0.2 * k, 0, 0); o.r('crest', -0.5 * k, 0, 0);
    sd.forEach((s, i) => { const q = i ? -1 : 1; o.r(s + 'wing0', 0, q * k * 0.3, q * k * 0.9); });
    o.root.z = -0.04 * k;
  } else if (m === 'calmed') { // shudder, sink, the curse lets go, then rise
    const shud = env(t, 0, 0.1, 0.8, 1.1) * sin(t * 40) * 0.06, sink = env(t, 0.5, 1.3, 2.3, 3.3);
    o.r('chest', shud, 0, shud); o.r('neck0', 0.5 * sink, 0, 0); o.r('neck2', -0.3 * sink, 0, 0); o.r('head', 0.4 * sink, 0, 0);
    sd.forEach((s, i) => { const k = i ? -1 : 1; o.r(s + 'thigh', -0.45 * sink, 0, 0); o.r(s + 'shin', 0.6 * sink, 0, 0); o.r(s + 'tarsus', -0.25 * sink, 0, 0); o.r(s + 'wing0', 0, k * 0.15 * sink, -k * 0.1 * sink); });
    o.root.y = -0.08 * sink * (P.legLen || 1);
  } else if (m === 'thanks') { // a slow bow with the wings opened like a mantle, then a little head dip
    const bow = env(t, 0.2, 1.0, 1.9, 2.8), dip = env(t, 1.1, 1.3, 1.45, 1.7);
    o.r('hips', 0.25 * bow, 0, 0); o.r('neck0', 0.5 * bow, 0, 0); o.r('neck1', 0.3 * bow, 0, 0); o.r('neck2', -0.1 * bow, 0, 0); o.r('neck3', 0.2 * bow + 0.3 * dip, 0, 0); o.r('head', 0.4 * bow, 0, 0);
    sd.forEach((s, i) => { const k = i ? -1 : 1; o.r(s + 'wing0', 0, k * 0.6 * bow, k * 0.9 * bow); o.r(s + 'wing1', 0, k * 0.3 * bow, 0); });
    o.r('crest', 0.3 * bow, 0, 0);
  } else if (m === 'wild') { // fishing: stalk low, freeze, strike into the water, swallow; now and then a preen
    const T = 7, c = t % T, stalk = env(c, 0.5, 2.0, 3.5, 3.6), strike = env(c, 3.5, 3.62, 3.9, 4.6), swallow = env(c, 4.6, 4.8, 5.4, 5.8) * sin(c * 30) * 0.08;
    o.r('neck0', 0.35 * stalk + 0.55 * strike, 0, 0); o.r('neck1', 0.2 * stalk + 0.3 * strike, 0, 0); o.r('neck2', -0.35 * stalk + 0.15 * strike, 0, 0); o.r('neck3', 0.2 * stalk + 0.25 * strike, 0, 0); o.r('neck4', 0.1 * stalk + swallow, 0, 0);
    o.r('head', 0.15 * stalk + 0.35 * strike, 0, 0); o.r('jaw', 0.2 * env(c, 3.55, 3.62, 3.8, 3.95), 0, 0); o.r('hips', 0.08 * stalk + 0.12 * strike, 0, 0);
    const preen = env(c, 5.8, 6.1, 6.6, 6.95); o.r('neck2', 0.4 * preen, 0.6 * preen, 0); o.r('neck4', 0.3 * preen, 0.9 * preen, 0); o.r('head', 0.4 * preen, 0.5 * preen, 0);
    o.r('l_wing0', 0, 0.15 * preen, 0.2 * preen);
  }
};

// ---- four-legged beasts. Bone names (map others onto these with P.map):
// hips spine chest neck0 neck1 head jaw ear_l ear_r tail0 tail1 tail2 | l_fu l_fl l_ff (front upper, lower, foot) | l_bu l_bl l_bf (back)
PLANS.quad = (o, m, t, P, st) => {
  const legs = [['l_f', 0, 1], ['r_f', PI, 1], ['l_b', PI * 1.5, 0], ['r_b', PI * 0.5, 0]]; // walk: lateral sequence
  const S = P.stride || 1, H = P.height || 0.5;
  const tailWag = (k, f) => { o.r('tail0', 0, sin(t * f) * k, 0); o.r('tail1', 0, sin(t * f - 0.7) * k, 0); o.r('tail2', 0, sin(t * f - 1.4) * k, 0); };
  const step = (ph, amp, lift, bound) => {
    for (const [l, off, front] of legs) {
      const p = ph + (bound ? (front ? 0 : PI * 0.85) + (l[0] === 'r' ? 0.25 : 0) : off), s = sin(p), up = max(0, cos(p));
      o.r(l + 'u', -s * amp, 0, 0);
      o.r(l + 'l', (front ? -1 : 1) * up * lift, 0, 0);
      o.r(l + 'f', (front ? 1 : -1) * up * lift * 0.7 + s * amp * 0.25, 0, 0);
    }
  };
  const ears = (k) => { o.r('ear_l', 0, 0, k + sin(t * 2.1 + st.seed) * 0.05); o.r('ear_r', 0, 0, -k - sin(t * 2.4 + st.seed) * 0.05); };
  o.r('chest', sin(t * 2) * 0.01, 0, 0);
  if (m === 'idle') {
    o.r('neck0', sin(t * 0.6 + st.seed) * 0.05, sin(t * 0.4) * 0.15, 0); o.r('head', sin(t * 0.9) * 0.05, sin(t * 0.55 + 1) * 0.2, 0); ears(0); tailWag(0.12, 1.4);
  } else if (m === 'walk') {
    const ph = t * (P.walkF || 4) * 1.0; step(ph, 0.32 * S, 0.5 * S, false);
    o.root.y = -abs(sin(ph * 2)) * 0.008 * H; o.r('hips', 0, sin(ph) * 0.04, sin(ph) * 0.03); o.r('chest', 0, -sin(ph) * 0.04, -sin(ph) * 0.03);
    o.r('neck0', sin(ph * 2) * 0.04, 0, 0); o.r('head', -sin(ph * 2) * 0.03, 0, 0); ears(0); tailWag(0.18, 3);
  } else if (m === 'run') {
    const ph = t * (P.runF || 9); step(ph, 0.6 * S, 0.9 * S, P.bound !== false);
    const fl = sin(ph); o.root.y = max(0, sin(ph)) * 0.06 * H; o.r('spine', -fl * 0.12 * (P.flex ?? 1), 0, 0); o.r('hips', fl * 0.1, 0, 0); o.r('chest', -fl * 0.08, 0, 0);
    o.r('neck0', 0.2 + fl * 0.08, 0, 0); o.r('head', -0.15, 0, 0); ears(-0.4); tailWag(0.1, 9); o.r('tail0', -0.4, 0, 0);
  } else if (m === 'attack') {
    const crouch = env(t, 0, 0.3, 0.35, 0.45), lunge = env(t, 0.35, 0.5, 0.7, 1.05), bite = env(t, 0.45, 0.55, 0.65, 0.8);
    const style = P.attack || 'lunge';
    if (style === 'rear') { // badger: rears and swipes
      o.r('hips', -0.6 * lunge, 0, 0); o.r('spine', -0.3 * lunge, 0, 0); o.r('l_fu', -1.2 * lunge, 0, 0.3 * lunge); o.r('l_fl', 0.6 * lunge * sin(t * 18), 0, 0); o.r('r_fu', -0.9 * lunge, 0, -0.2 * lunge); o.r('l_bu', 0.6 * lunge, 0, 0); o.r('r_bu', 0.6 * lunge, 0, 0); o.r('l_bl', -0.4 * lunge, 0, 0); o.r('r_bl', -0.4 * lunge, 0, 0);
      o.r('jaw', 0.5 * bite, 0, 0); o.r('head', 0.3 * lunge, 0, 0);
    } else if (style === 'toss') { // boar: head down, charge, tusk toss
      const toss = env(t, 0.55, 0.65, 0.75, 0.95);
      o.r('neck0', 0.4 * crouch + 0.3 * lunge - 0.7 * toss, 0, 0); o.r('head', 0.3 * crouch + 0.2 * lunge - 0.4 * toss, 0.3 * toss, 0); o.r('hips', -0.1 * crouch, 0, 0); o.root.z = 0.25 * lunge * H;
      for (const l of ['l_b', 'r_b']) o.r(l + 'u', 0.3 * crouch, 0, 0);
    } else if (style === 'strike') { // deer hinds: rear up on the hind legs and strike down with the forefeet
      const rear = env(t, 0.05, 0.42, 0.62, 1.0), hit = env(t, 0.42, 0.55, 0.62, 0.85), tuck = rear * (1 - hit);
      o.r('hips', -0.36 * rear, 0, 0); o.r('spine', -0.06 * rear, 0, 0);
      for (const l of ['l_b', 'r_b']) { o.r(l + 'u', 0.42 * rear, 0, 0); o.r(l + 'l', -0.25 * rear, 0, 0); o.r(l + 'f', 0.2 * rear, 0, 0); }
      for (const [l, k] of [['l_f', 1], ['r_f', 0.85]]) { o.r(l + 'u', (-0.45 * tuck - 0.6 * hit) * k, 0, 0); o.r(l + 'l', (-0.4 * tuck + 0.05 * hit) * k, 0, 0); o.r(l + 'f', (1.3 * tuck + 0.1 * hit) * k, 0, 0); }
      o.r('neck0', -0.25 * rear + 0.2 * hit, 0, 0); o.r('head', 0.25 * rear, 0, 0); o.root.z = 0.12 * hit * H;
    } else {
      o.r('hips', -0.15 * crouch + 0.05 * lunge, 0, 0); o.r('neck0', -0.25 * crouch + 0.35 * lunge, 0, 0); o.r('head', 0.15 * crouch - 0.2 * lunge, 0, 0); o.r('jaw', 0.6 * bite, 0, 0);
      for (const l of ['l_b', 'r_b']) { o.r(l + 'u', 0.35 * crouch - 0.4 * lunge, 0, 0); o.r(l + 'l', -0.4 * crouch + 0.3 * lunge, 0, 0); }
      for (const l of ['l_f', 'r_f']) o.r(l + 'u', -0.5 * lunge, 0, 0);
      o.root.z = 0.3 * lunge * H; o.root.y = -0.06 * crouch * H + 0.05 * lunge * H;
    }
    ears(-0.5); o.r('tail0', -0.3, 0, 0);
  } else if (m === 'flinch') {
    const k = env(t, 0, 0.07, 0.2, 0.65); o.r('hips', 0.15 * k, 0, 0.1 * k); o.r('neck0', -0.4 * k, 0.2 * k, 0); o.r('head', -0.2 * k, 0, 0.15 * k); o.root.z = -0.06 * k * H; ears(-0.6 * k);
    for (const [l] of legs) o.r(l + 'u', (l[2] === 'f' ? 0.2 : -0.2) * k, 0, 0);
  } else if (m === 'calmed') { // shake hard, go down, let go, get up
    const shake = env(t, 0, 0.1, 0.8, 1.1) * sin(t * 34) * 0.12, down = env(t, 0.6, 1.3, 2.3, 3.2);
    o.r('chest', 0, 0, shake); o.r('hips', 0, 0, -shake); o.r('head', 0, shake * 2, 0);
    for (const [l, , front] of legs) { o.r(l + 'u', (front ? -0.6 : 0.7) * down, 0, 0); o.r(l + 'l', (front ? 1.1 : -1.2) * down, 0, 0); o.r(l + 'f', (front ? -0.5 : 0.5) * down, 0, 0); }
    o.root.y = -(P.legLen || H * 0.45) * 0.55 * down; o.r('neck0', 0.35 * down, 0, 0); o.r('head', 0.25 * down, 0, 0); ears(0.3 * down);
  } else if (m === 'thanks') {
    const g = P.thanks || 'bow';
    if (g === 'stand') { // otter, vole: up on the hind legs, paws together, a nod
      const up = env(t, 0.2, 0.8, 2.2, 2.9) * (P.standK ?? 1), nod = env(t, 1.2, 1.4, 1.55, 1.8);
      o.r('hips', -1.1 * up, 0, 0); o.r('spine', -0.2 * up, 0, 0); o.r('chest', -0.1 * up, 0, 0); o.r('neck0', 0.6 * up + 0.3 * nod, 0, 0); o.r('head', 0.5 * up + 0.3 * nod, 0, 0);
      for (const l of ['l_f', 'r_f']) { o.r(l + 'u', -0.5 * up, 0, (l[0] === 'l' ? -0.4 : 0.4) * up); o.r(l + 'l', -0.9 * up, 0, 0); }
      for (const l of ['l_b', 'r_b']) { o.r(l + 'u', 1.0 * up, 0, 0); o.r(l + 'l', -0.4 * up, 0, 0); o.r(l + 'f', -0.5 * up, 0, 0); }
      o.root.y = 0.02 * up * H; tailWag(0.3 * up, 6);
    } else if (g === 'kneel') { // the deer: down on the knees (the forefeet folded under), the head bowed low, then up again
      const k = env(t, 0.2, 1.0, 1.9, 2.7);
      for (const l of ['l_f', 'r_f']) { o.r(l + 'u', 0.25 * k, 0, 0); o.r(l + 'l', -1.15 * k, 0, 0); o.r(l + 'f', 2.3 * k, 0, 0); }
      o.r('hips', 0.3 * k, 0, 0); for (const l of ['l_b', 'r_b']) { o.r(l + 'u', -0.3 * k, 0, 0); o.r(l + 'l', 0.1 * k, 0, 0); }
      o.root.y = -0.2 * k * H; o.r('neck0', 0.7 * k, 0, 0); o.r('neck1', 0.25 * k, 0, 0); o.r('head', 0.35 * k, 0, 0); ears(0.25 * k); tailWag(0.25 * k, 6);
    } else if (g === 'nuzzle') { // badger: a slow nod and a snuffle
      const nod = env(t, 0.2, 0.7, 1.0, 1.4) + env(t, 1.4, 1.8, 2.1, 2.6); o.r('neck0', 0.4 * nod, 0, 0); o.r('head', 0.4 * nod, sin(t * 12) * 0.06 * nod, 0); ears(0.2 * nod); tailWag(0.2, 5);
    } else { // bow: front legs fold, head low (deer, boar)
      const bow = env(t, 0.2, 0.9, 1.9, 2.7);
      for (const l of ['l_f', 'r_f']) { o.r(l + 'u', -0.7 * bow, 0, 0); o.r(l + 'l', 1.3 * bow, 0, 0); o.r(l + 'f', -0.6 * bow, 0, 0); }
      o.r('hips', 0.25 * bow, 0, 0); o.r('neck0', 0.4 * bow, 0, 0); o.r('head', 0.5 * bow, 0, 0); o.root.y = -0.12 * bow * H; ears(0.25 * bow); tailWag(0.25 * bow, 6);
    }
  } else if (m === 'wild') {
    const g = P.wild || 'graze', T = 6, c = t % T;
    if (g === 'graze' && typeof P.graze === 'object') { // the deer: the body tips forward, the neck swings down from the withers, the nose to the grass
      const Gz = P.graze, down = env(c, 0.5, 1.4, 4.2, 5.1), nib = sin(c * 7) * 0.05 * down;
      o.r('hips', Gz.pitch * down, 0, 0); o.root.y = -(Gz.drop || 0) * down * H;
      for (const l of ['l_f', 'r_f']) { o.r(l + 'u', -Gz.pitch * down, 0, (l[0] === 'l' ? 1 : -1) * (Gz.splay || 0) * down); o.r(l + 'l', -0.08 * down, 0, 0); o.r(l + 'f', 0.08 * down, 0, 0); }
      for (const l of ['l_b', 'r_b']) o.r(l + 'u', -Gz.pitch * down, 0, 0);
      o.r('neck0', Gz.n0 * down, sin(c * 0.6) * 0.08 * down, 0); o.r('neck1', Gz.n1 * down, 0, 0); o.r('head', Gz.h * down + nib, 0, 0); o.r('jaw', abs(sin(c * 6)) * 0.06 * down, 0, 0); ears(0.1); tailWag(0.15, 2);
    } else if (g === 'graze') { const down = env(c, 0.5, 1.2, 4.2, 5.0), G = P.graze || 1; o.r('neck0', 0.8 * G * down, sin(c * 0.6) * 0.1, 0); o.r('neck1', 0.4 * G * down, 0, 0); o.r('head', 0.3 * G * down + sin(c * 7) * 0.04 * down, 0, 0); o.r('jaw', abs(sin(c * 6)) * 0.08 * down, 0, 0); ears(0.1); tailWag(0.15, 2); }
    else if (g === 'dig') { const dig = env(c, 0.3, 0.6, 4.5, 5.0); o.r('hips', -0.2 * dig, 0, 0); o.r('neck0', 0.5 * dig, 0, 0); o.r('head', 0.4 * dig, 0, 0); o.r('l_fu', (-0.6 + sin(c * 14) * 0.5) * dig, 0, 0); o.r('r_fu', (-0.6 + sin(c * 14 + PI) * 0.5) * dig, 0, 0); o.r('l_fl', 0.5 * dig, 0, 0); o.r('r_fl', 0.5 * dig, 0, 0); }
    else if (g === 'root') { const d = env(c, 0.3, 0.8, 4.5, 5.2); o.r('neck0', 0.6 * d, 0, 0); o.r('head', 0.35 * d + sin(c * 9) * 0.12 * d, sin(c * 3) * 0.15 * d, 0); tailWag(0.3, 5); }
    else if (g === 'groom') { const gr = env(c, 0.3, 0.7, 4.3, 4.9); o.r('hips', -0.9 * gr, 0, 0); o.r('neck0', 0.5 * gr, 0, 0); o.r('head', 0.6 * gr + sin(c * 10) * 0.12 * gr, 0, 0); o.r('l_fu', -0.9 * gr + sin(c * 10) * 0.3 * gr, 0, -0.3 * gr); o.r('r_fu', -0.9 * gr + sin(c * 10) * 0.3 * gr, 0, 0.3 * gr); o.r('l_fl', -1.0 * gr, 0, 0); o.r('r_fl', -1.0 * gr, 0, 0); for (const l of ['l_b', 'r_b']) { o.r(l + 'u', 0.9 * gr, 0, 0); o.r(l + 'l', -0.6 * gr, 0, 0); } }
    else if (g === 'sniff') { const s = env(c, 0.4, 0.8, 3.0, 3.5); o.r('neck0', -0.3 * s, sin(c * 1.3) * 0.3 * s, 0); o.r('head', -0.2 * s + sin(c * 14) * 0.04 * s, 0, 0); ears(-0.2 * s); }
  }
};

// ---- the tawny owl (wings modelled open, folded by the bones when perched)
PLANS.owl = (o, m, t, P, st) => {
  const F = P.fold || [-0.2, 1.45, -1.3, 0.22, 0.18, 0]; // [wing0 x, y, z, wing1 y, wing2 y, wing1 z]: tucked along the body
  const fold = (k, flap = 0, f2 = 0) => { // k = 1 folded, 0 open
    for (const [s, q] of [['l_', 1], ['r_', -1]]) {
      o.r(s + 'wing0', F[0] * k, q * F[1] * k, q * (F[2] * k + flap));
      o.r(s + 'wing1', 0, q * F[3] * k, q * (f2 * 0.4 + F[5] * k));
      o.r(s + 'wing2', 0, q * F[4] * k, q * f2 * 0.6);
    }
  };
  const look = () => { const a = sin(t * 0.45 + st.seed) * 1.1 + sin(t * 1.3) * 0.3; const snap = Math.round(a * 2) / 2; o.r('head', 0, snap * 0.9, sin(t * 0.8) * 0.08); };
  if (m === 'idle' || m === 'wild') {
    fold(1); look(); o.r('chest', sin(t * 2) * 0.015, 0, 0);
    if (m === 'wild') { const c = t % 8, pr = env(c, 4, 4.4, 5.6, 6.0); o.r('head', 0.7 * pr, 0.9 * pr, 0); o.r('l_wing0', 0, -0.2 * pr, 0.3 * pr); const bob = env(c, 1, 1.2, 2.2, 2.4) * sin(c * 12) * 0.08; o.r('neck', bob, 0, bob); }
  } else if (m === 'walk') { // hops
    const c = (t * 1.6) % 1, hop = sin(PI * clamp(c / 0.45)) ; fold(0.85, 0.3 * hop); o.root.y = 0.06 * hop; o.r('l_leg', -0.4 * hop, 0, 0); o.r('r_leg', -0.4 * hop, 0, 0); look();
  } else if (m === 'run' || m === 'flyattack') { // flight
    const f = sin(t * 7.5); fold(0, f * 0.75, sin(t * 7.5 - 0.8)); o.root.y = 0.16 + sin(t * 7.5 + 1) * 0.03; o.r('hips', -0.15, 0, 0); o.r('l_leg', 0.9, 0, 0); o.r('r_leg', 0.9, 0, 0); o.r('tail', -0.15, 0, 0);
  } else if (m === 'attack') { // a swoop with the talons thrown forward
    const glide = env(t, 0, 0.2, 0.55, 0.7), strike = env(t, 0.45, 0.6, 0.8, 1.05);
    fold(0, 0.4 * glide + 0.9 * strike * sin(t * 20), 0.3 * glide); o.root.y = 0.2 * (1 - strike) + 0.05; o.root.z = 0.2 * strike;
    o.r('hips', -0.6 * strike, 0, 0); o.r('l_leg', -1.2 * strike + 0.8 * glide, 0, 0); o.r('r_leg', -1.2 * strike + 0.8 * glide, 0, 0); o.r('head', 0.3 * strike, 0, 0);
  } else if (m === 'flinch') {
    const k = env(t, 0, 0.06, 0.2, 0.6); fold(1 - 0.25 * k, 0.3 * k); o.s('chest', 1 + 0.12 * k); o.r('head', -0.25 * k, 0, 0); o.root.z = -0.04 * k;
  } else if (m === 'calmed') {
    const shake = env(t, 0, 0.1, 0.9, 1.2) * sin(t * 30), down = env(t, 0.8, 1.5, 2.4, 3.2);
    fold(1 - 0.5 * env(t, 0, 0.1, 0.9, 1.2), shake * 0.3); o.s('chest', 1 + 0.1 * down); o.r('head', 0.4 * down, shake * 0.2, 0); o.root.y = -0.03 * down;
  } else if (m === 'thanks') { // a slow blink-bow: head dips and tilts, wings open a little like a cloak
    const bow = env(t, 0.2, 0.9, 1.9, 2.7), tilt = env(t, 1.0, 1.3, 1.7, 2.0);
    fold(1 - 0.12 * bow); o.r('chest', 0.35 * bow, 0, 0); o.r('head', 0.4 * bow, 0, 0.35 * tilt); o.s('chest', 1 + 0.06 * bow);
  }
};

// ---- the fen toad and Old Gulp
PLANS.toad = (o, m, t, P, st) => {
  const throat = (k) => o.s('throat', 1 + k);
  throat(0.05 + 0.05 * sin(t * 5));
  const legsSit = () => {};
  void legsSit;
  if (m === 'idle') { o.r('head', sin(t * 0.5 + st.seed) * 0.04, sin(t * 0.3) * 0.08, 0); }
  else if (m === 'walk') { // a slow crawl
    const ph = t * 4; for (const [s, off] of [['l_', 0], ['r_', PI]]) { const sw = sin(ph + off), up = max(0, cos(ph + off)); o.r(s + 'arm', 0, sw * 0.35, -up * 0.3 * (s === 'l_' ? 1 : -1)); o.r(s + 'thigh', 0, -sw * 0.25, 0); o.r(s + 'shin', 0, 0, up * 0.2 * (s === 'l_' ? 1 : -1)); }
    o.r('hips', 0, sin(ph) * 0.06, 0); o.root.y = abs(sin(ph)) * 0.005;
  } else if (m === 'run') { // hops
    const c = (t * 1.8) % 1, air = sin(PI * clamp(c / 0.55)), push = env(c, 0, 0.1, 0.35, 0.55);
    o.root.y = air * 0.22 * (P.size || 1); o.r('hips', -0.35 * push + 0.15 * air, 0, 0);
    for (const s of ['l_', 'r_']) { const q = s === 'l_' ? 1 : -1; o.r(s + 'thigh', -1.2 * push * 0 + 0.6 * air, 0, 0); o.r(s + 'shin', 0, 0, 0); o.r(s + 'ankle', -1.4 * air, 0, 0); o.r(s + 'foot', -0.8 * air, 0, 0); o.r(s + 'arm', -0.6 * air, 0, q * 0.2 * air); }
  } else if (m === 'attack') { // the tongue
    const aim = env(t, 0, 0.25, 0.4, 0.5), out = env(t, 0.38, 0.48, 0.58, 0.8), mouth = env(t, 0.32, 0.4, 0.75, 0.9);
    o.r('head', -0.2 * aim, 0, 0); o.r('jaw', 0.7 * mouth, 0, 0); o.r('hips', -0.08 * aim, 0, 0);
    const L = (P.tongue || 0.35) * out; for (let k = 0; k < 4; k++) o.p('tongue' + k, 0, 0, L / 4);
    for (let k = 0; k < 4; k++) o.r('tongue' + k, -0.12 * out, 0, 0);
  } else if (m === 'flinch') { const k = env(t, 0, 0.06, 0.2, 0.6); o.s('chest', 1 + 0.15 * k); throat(0.25 * k); o.r('head', -0.15 * k, 0, 0); o.root.y = 0.01 * k; }
  else if (m === 'calmed') { const puff = env(t, 0, 0.3, 0.9, 1.4), flat = env(t, 1.2, 1.7, 2.5, 3.3); o.s('chest', 1 + 0.2 * puff - 0.08 * flat); throat(0.4 * puff); o.r('head', 0.15 * flat, 0, 0); o.root.y = -0.01 * flat; o.r('hips', 0, sin(t * 30) * 0.03 * puff, 0); }
  else if (m === 'thanks') { // the slow blink (eyes pulled down) and a croak
    const blink = env(t, 0.3, 0.6, 1.1, 1.5), croak = env(t, 1.6, 1.8, 2.3, 2.7); o.p('l_eye', 0, -0.012 * blink * (P.size || 1), 0); o.p('r_eye', 0, -0.012 * blink * (P.size || 1), 0); throat(0.9 * croak + 0.15 * sin(t * 30) * croak); o.r('head', 0.12 * blink, 0, 0);
  } else if (m === 'wild') { // sits, now and then snaps a fly, croaks
    const c = t % 6, snap = env(c, 2.0, 2.08, 2.2, 2.4), croak = env(c, 4, 4.2, 4.6, 5.0);
    o.r('jaw', 0.5 * snap, 0, 0); for (let k = 0; k < 4; k++) o.p('tongue' + k, 0, 0.004 * snap, (P.tongue || 0.35) * 0.18 * snap);
    throat(0.7 * croak); o.r('head', sin(c * 0.7) * 0.05, sin(c * 0.5) * 0.15, 0);
  }
};

// ---- swimmers: pike (short wave) and eel (long wave). Bones: head jaw s0..sN (spine to the tail), fins
PLANS.swim = (o, m, t, P, st) => {
  const n = P.segs || 6, lam = P.wave || 1.2;
  const wave = (f, amp, ph0 = 0) => { for (let k = 0; k < n; k++) { const x = (k + 1) / n; o.r('s' + k, 0, sin(t * f - x * lam * 2 * PI + ph0) * amp * (P.eel ? 0.6 + 0.4 * x : x * x) , 0); } o.r('head', 0, -sin(t * f + ph0) * amp * 0.3, 0); };
  const fins = (k) => { o.r('l_pec', 0, 0, sin(t * 5) * 0.3 * k); o.r('r_pec', 0, 0, -sin(t * 5) * 0.3 * k); o.r('dorsal', 0, sin(t * 3) * 0.1 * k, 0); };
  if (m === 'idle') { wave(2, 0.06); fins(1); o.root.y = sin(t * 1.2) * 0.01; }
  else if (m === 'walk') { wave(P.eel ? 4 : 5, P.eel ? 0.28 : 0.16); fins(0.6); }
  else if (m === 'run') { wave(P.eel ? 8 : 11, P.eel ? 0.35 : 0.24); fins(0.2); }
  else if (m === 'attack') {
    const coil = env(t, 0, 0.3, 0.38, 0.45), strike = env(t, 0.38, 0.5, 0.7, 1.0), bite = env(t, 0.45, 0.52, 0.65, 0.8);
    for (let k = 0; k < n; k++) o.r('s' + k, 0, (k < n / 2 ? 0.35 : -0.45) * coil * (P.eel ? 0.8 : 1), 0);
    o.root.z = 0.35 * strike * (P.len || 0.8); o.r('jaw', 0.6 * bite, 0, 0); o.r('head', -0.15 * bite, 0, 0); fins(1);
  } else if (m === 'flinch') { const k = env(t, 0, 0.05, 0.2, 0.6); for (let i = 0; i < n; i++) o.r('s' + i, 0, 0.35 * k, 0); o.r('head', 0, -0.4 * k, 0); o.root.z = -0.05 * k; }
  else if (m === 'calmed') { const wob = env(t, 0, 0.3, 1.0, 1.4), roll = env(t, 0.6, 1.2, 2.2, 3.0); wave(14, 0.2 * wob); o.root.rz = 2.6 * roll * (1 - sst(2.2, 3.0, t)); o.root.y = 0.03 * roll; }
  else if (m === 'thanks') { // a leap out of the water and a splash back (eels: a slow loop round itself)
    if (P.eel) { const loop = env(t, 0.2, 1.0, 2.0, 2.9); for (let k = 0; k < n; k++) o.r('s' + k, 0, 0.55 * loop, 0.05 * loop); o.r('head', -0.2 * loop, 0.3 * loop, 0); }
    else { const c = clamp((t - 0.3) / 1.4), arc = sin(PI * c); o.root.y = arc * 0.5 * (P.len || 0.8); o.root.rx = -1.2 * (c - 0.5) * 1.6 * (c > 0 && c < 1 ? 1 : 0); o.root.z = c * 0.4 * (P.len || 0.8) * (c < 1 ? 1 : 1); wave(10, 0.15 * arc); }
  } else if (m === 'wild') { const c = t % 8, turn = env(c, 3, 3.5, 4.5, 5.0); wave(2.5, 0.07); fins(1.2); for (let k = 0; k < n; k++) o.r('s' + k, 0, 0.25 * turn * (k / n), 0); o.r('head', 0, 0.3 * turn, 0); }
};

// ---- flying insects: the dragonfly and the marsh lantern (a moth). Bones: body head abd0..abd3, wings l_fw r_fw l_hw r_hw
PLANS.insect = (o0, m, t, P, st) => {
  const moth = !!P.moth, F = moth ? 11 : 38, K = P.k ?? 1, base = P.fly || 0.6;
  // root offsets are drawn for a moth-sized flyer; K scales them to the creature (the hand-sized dragonfly moves less far)
  const o = new Proxy(o0, { get: (tg, k) => k === 'root' ? rootK : tg[k] });
  const rootK = new Proxy(o0.root, { set: (tg, k, v) => { tg[k] = (k === 'y') ? base + (v - base) * K : (k === 'z' || k === 'x') ? v * K : v; return true; } });
  const flap = (f, amp, off = 0) => { const a = sin(t * f), b = sin(t * f - (moth ? 0.3 : 1.6)); o.r('l_fw', 0, 0, a * amp + off); o.r('r_fw', 0, 0, -a * amp - off); o.r('l_hw', 0, 0, b * amp + off); o.r('r_hw', 0, 0, -b * amp - off); };
  const hover = (h) => { o.root.y = h + sin(t * 1.7 + st.seed) * 0.03; };
  if (m === 'idle') { flap(F, moth ? 0.7 : 0.5); hover(P.fly || 0.6); for (let k = 0; k < 4; k++) o.r('abd' + k, sin(t * 2 + k) * 0.03, 0, 0); }
  else if (m === 'walk') { flap(F, moth ? 0.75 : 0.55); hover(P.fly || 0.6); o.root.rx = 0.1; o.root.rz = sin(t * 0.9) * 0.15; }
  else if (m === 'run') { flap(F * 1.2, moth ? 0.85 : 0.6); hover(P.fly || 0.6); o.root.rx = 0.25; for (let k = 0; k < 4; k++) o.r('abd' + k, -0.05, 0, 0); }
  else if (m === 'attack') { const dive = env(t, 0.2, 0.5, 0.7, 1.05); flap(F * 1.3, 0.7); hover((P.fly || 0.6) * (1 - 0.6 * dive)); o.root.rx = 0.9 * dive; o.root.z = 0.25 * dive; for (let k = 0; k < 4; k++) o.r('abd' + k, 0.25 * dive, 0, 0); }
  else if (m === 'flinch') { const k = env(t, 0, 0.05, 0.2, 0.6); flap(F, 0.6); hover(P.fly || 0.6); o.root.rz = 0.8 * k; o.root.z = -0.08 * k; }
  else if (m === 'calmed') { const fall = env(t, 0.2, 0.8, 1.6, 2.6); flap(F * (1 - 0.6 * fall), 0.6 * (1 - 0.5 * fall)); hover((P.fly || 0.6) * (1 - 0.8 * fall)); o.root.rz = sin(t * 9) * 0.5 * fall; }
  else if (m === 'thanks') { const c = clamp((t - 0.2) / 2.4), a = c * PI * 2; flap(F, 0.6); o.root.y = (P.fly || 0.6) + sin(a) * 0.25; o.root.z = (cos(a) - 1) * -0.2 * 0 + sin(a * 0.5) * 0.15; o.root.rx = -sin(a) * 0.9; }
  else if (m === 'wild') { // settles on a reed: wings flat and still (a moth folds them), then lifts off again
    const c = t % 7, sit = env(c, 0.5, 1.2, 5.0, 5.6);
    if (moth) { o.r('l_fw', 0, 0.9 * sit, -0.7 * sit); o.r('r_fw', 0, -0.9 * sit, 0.7 * sit); o.r('l_hw', 0, 0.9 * sit, -0.7 * sit); o.r('r_hw', 0, -0.9 * sit, 0.7 * sit); }
    flap(F, (moth ? 0.7 : 0.5) * (1 - sit)); o.root.y = (P.fly || 0.6) * (1 - sit) + (P.perch || 0.35) * sit + sin(c * 1.7) * 0.02 * (1 - sit);
  }
};

// ---- Chris's M7 quadrupeds (recoloured): the quad plan on their own bone names
export const M7MAP = {
  neck0: 'neck_base', neck1: 'neck', tail0: 'tail_root', tail1: 'tail', tail2: 'tail2',
  l_fu: 'fl_upper', l_fl: 'fl_lower', l_ff: 'fl_paw', r_fu: 'fr_upper', r_fl: 'fr_lower', r_ff: 'fr_paw',
  l_bu: 'bl_upper', l_bl: 'bl_lower', l_bf: 'bl_paw', r_bu: 'br_upper', r_bl: 'br_lower', r_bf: 'br_paw',
};
// ---- Chris's Glowcap body (the Bogcap): a small biped
PLANS.cap = (o, m, t, P) => {
  const walkLegs = (f, a) => { const s = sin(t * f); o.r('r_thigh', s * a, 0, 0); o.r('l_thigh', -s * a, 0, 0); o.r('r_foot', max(0, -s) * a, 0, 0); o.r('l_foot', max(0, s) * a, 0, 0); o.r('r_arm', -s * a * 0.8, 0, 0); o.r('l_arm', s * a * 0.8, 0, 0); o.r('body', 0, 0, sin(t * f) * 0.08); o.p('body', 0, abs(cos(t * f)) * 0.03, 0); };
  if (m === 'idle') { o.r('body', 0, 0, sin(t * 1.5) * 0.03); o.r('head', sin(t * 1.2) * 0.04, sin(t * 0.7) * 0.1, 0); }
  else if (m === 'walk') walkLegs(6, 0.4);
  else if (m === 'run') { walkLegs(11, 0.7); o.r('body', 0.2, 0, 0); }
  else if (m === 'attack') { const wind = env(t, 0, 0.35, 0.4, 0.5), butt = env(t, 0.4, 0.55, 0.7, 1.0); o.r('body', -0.3 * wind + 0.5 * butt, 0, 0); o.r('head', -0.2 * wind + 0.4 * butt, 0, 0); o.p('body', 0, 0, 0.15 * butt); o.r('r_arm', -1.2 * wind, 0, 0); o.r('l_arm', -1.2 * wind, 0, 0); }
  else if (m === 'flinch') { const k = env(t, 0, 0.06, 0.2, 0.6); o.r('body', -0.3 * k, 0, 0.1 * k); o.s('head', 1 + 0.08 * k); }
  else if (m === 'calmed') { const wob = env(t, 0, 0.2, 1.0, 1.4) * sin(t * 25) * 0.15, sit = env(t, 1.0, 1.6, 2.4, 3.2); o.r('body', 0, 0, wob); o.p('body', 0, -0.08 * sit, 0); o.r('r_thigh', -1.0 * sit, 0, 0); o.r('l_thigh', -1.0 * sit, 0, 0); }
  else if (m === 'thanks') { const bow = env(t, 0.2, 0.8, 1.8, 2.6), wave = env(t, 1.2, 1.4, 2.2, 2.5); o.r('body', 0.45 * bow, 0, 0); o.r('head', 0.3 * bow, 0, 0); o.r('r_arm', -2.4 * wave, 0, -0.4 * wave + sin(t * 14) * 0.25 * wave); }
  else if (m === 'wild') { const c = t % 6, hop = env(c, 1, 1.15, 1.3, 1.45) + env(c, 1.5, 1.65, 1.8, 1.95); o.p('body', 0, 0.06 * hop, 0); o.r('head', sin(c * 0.8) * 0.06, sin(c * 0.6) * 0.25, 0); }
};

// ---- Chris's M7 walkers (the Sapwight, the Rotwarden): their own moves from Aethermoor M7 (common/m7walkers.js),
// played through a stand-in skeleton and handed over as a pose. P: { foe: 'sapwight' | 'rotwarden', boneNames }
import * as W7 from './m7walkers.js';
const mockBone = () => { const v = () => ({ x: 0, y: 0, z: 0, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; }, copy(p) { this.x = p.x; this.y = p.y; this.z = p.z; return this; } }); return { rotation: v(), position: v(), scale: v(), userData: { p0: { x: 0, y: 0, z: 0 } } }; };
ONE_SHOT.roots = 2.0; ONE_SHOT.hide = 1.8; AFTER.roots = 'idle'; AFTER.hide = 'idle';
PLANS.m7walker = (o, m, t, P, st) => {
  const foe = W7[P.foe];
  if (!st.W) { const bones = {}; for (const n of P.boneNames) bones[n] = mockBone(); st.W = { bones, foe, body: { position: mockBone().position, rotation: mockBone().rotation } }; }
  const W = st.W, b = W.bones, k1 = (d) => Math.min(1, t / d);
  const own = { sapwight: { attack: 'grasp', wild: 'sap-leech', hide: 'bark-hide' }, rotwarden: { attack: 'rootlash', roots: 'grasping-roots', hide: 'bark-hide' } }[P.foe];
  if (m === 'walk') W7.pose(W, 'walk', 0, t, t * 3.0);
  else if (m === 'run') W7.pose(W, 'walk', 0, t, t * 5.2);
  else if (m === 'attack') W7.pose(W, own.attack, k1(ONE_SHOT.attack), t, 0);
  else if (m === 'flinch') W7.pose(W, 'hurt', k1(ONE_SHOT.flinch), t, 0);
  else if (m === 'roots' || m === 'hide') W7.pose(W, own[m], k1(ONE_SHOT[m]), t, 0);
  else if (m === 'calmed') { W7.pose(W, t < 1.0 ? 'hurt' : 'bark-hide', t < 1.0 ? t : Math.min(1, (t - 1.0) / 2.4), t, 0); }
  else if (m === 'cutloose') W7.pose(W, 'ko', Math.min(1, t / 2.6), t, 0);
  else if (m === 'wild' && own.wild) W7.pose(W, own.wild, ((t % 5) / 5) * 0.9, t, 0);
  else if (m === 'thanks') { // a slow bow, the long arms lowered
    W7.pose(W, 'idle', 0, t, 0); const k = env(t, 0.2, 0.9, 1.9, 2.7);
    b.spine.rotation.x += 0.3 * k; b.chest.rotation.x += 0.2 * k; b.neck.rotation.x += 0.35 * k; b.head.rotation.x += 0.2 * k;
    for (const n of ['r', 'l']) if (b[n + '_upper']) { b[n + '_upper'].rotation.x += -0.3 * k; b[n + '_fore'].rotation.x += -0.2 * k; }
  } else W7.pose(W, 'idle', 0, t, 0);
  for (const n of P.boneNames) { const r = b[n].rotation; if (r.x || r.y || r.z) o.r(n, r.x, r.y, r.z); }
  const bp = W.body.position, brr = W.body.rotation; o.root.x = bp.x; o.root.y = bp.y; o.root.z = bp.z; o.root.rx = brr.x; o.root.ry = brr.y; o.root.rz = brr.z;
};
