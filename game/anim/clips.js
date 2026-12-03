// clips.js: the small animation file each hero carries (assets/3d/anims/<Hero>.anims.json), written by tools/anim/bake.cjs
// and read by the game and the viewers. ES module; three.js is passed in so this file has no imports of its own.
//
// File: { format: 'five-anims', version: 1, hero, fps, scale, bones: [...], moves: { name: {
//   dur, loop, hits: [share of dur], cues: [share of dur], src, frames,
//   q: { bone: base64 of int16 x,y,z,w per frame (or one frame for a bone that holds still) },
//   p: { bone: { lo: [x,y,z], hi: [x,y,z], d: base64 of uint16 x,y,z per frame } } } } }
// Turns are stored as 16-bit numbers (1/32767 of a unit), places between their own low and high. Bones that never move
// from their rest are left out.

const b64e = (u8) => { if (typeof Buffer !== 'undefined') return Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength).toString('base64'); let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
const b64d = (s) => { if (typeof Buffer !== 'undefined') { const b = Buffer.from(s, 'base64'); return new Uint8Array(b.buffer, b.byteOffset, b.length); } const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };

// frames: [{ q: { bone: [x,y,z,w] }, p: { bone: [x,y,z] } }] -> one move's record
export function encodeMove(frames, meta, opts) {
  opts = opts || {};
  const eps = opts.still == null ? 0.0015 : opts.still, n = frames.length, out = Object.assign({ frames: n, q: {}, p: {} }, meta);
  const qb = Object.keys(frames[0].q);
  for (const b of qb) {
    const v = new Float32Array(n * 4); let prev = null;
    for (let i = 0; i < n; i++) {
      let q = frames[i].q[b];
      if (prev && prev[0] * q[0] + prev[1] * q[1] + prev[2] * q[2] + prev[3] * q[3] < 0) q = q.map((x) => -x);      // keep one hemisphere so the in-betweens take the short way
      v.set(q, i * 4); prev = q;
    }
    let still = true, rest = true;
    for (let i = 0; i < n && still; i++) for (let k = 0; k < 4; k++) if (Math.abs(v[i * 4 + k] - v[k]) > eps) { still = false; break; }
    if (still) rest = Math.abs(v[0]) < eps && Math.abs(v[1]) < eps && Math.abs(v[2]) < eps;
    if (still && rest && !opts.keepRest) continue;
    const m = still ? 1 : n, i16 = new Int16Array(m * 4);
    for (let i = 0; i < m * 4; i++) i16[i] = Math.round(Math.max(-1, Math.min(1, v[i])) * 32767);
    out.q[b] = b64e(new Uint8Array(i16.buffer));
  }
  for (const b of Object.keys(frames[0].p || {})) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const f of frames) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], f.p[b][k]); hi[k] = Math.max(hi[k], f.p[b][k]); }
    for (let k = 0; k < 3; k++) if (hi[k] - lo[k] < 1e-6) hi[k] = lo[k] + 1e-6;
    const u16 = new Uint16Array(n * 3);
    frames.forEach((f, i) => { for (let k = 0; k < 3; k++) u16[i * 3 + k] = Math.round((f.p[b][k] - lo[k]) / (hi[k] - lo[k]) * 65535); });
    out.p[b] = { lo: lo.map((x) => +x.toFixed(6)), hi: hi.map((x) => +x.toFixed(6)), d: b64e(new Uint8Array(u16.buffer)) };
  }
  return out;
}

// one move's record -> { times, q: { bone: Float32Array }, p: { bone: Float32Array } }
export function decodeMove(rec, fps) {
  const n = rec.frames, times = new Float32Array(n);
  for (let i = 0; i < n; i++) times[i] = Math.min(rec.dur, i / fps);
  const q = {}, p = {};
  for (const b in rec.q) {
    const u = b64d(rec.q[b]), i16 = new Int16Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)), m = i16.length / 4, f = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const j = (m === 1 ? 0 : i) * 4; let x = i16[j] / 32767, y = i16[j + 1] / 32767, z = i16[j + 2] / 32767, w = i16[j + 3] / 32767;
      const l = Math.hypot(x, y, z, w) || 1; f[i * 4] = x / l; f[i * 4 + 1] = y / l; f[i * 4 + 2] = z / l; f[i * 4 + 3] = w / l;
    }
    q[b] = f;
  }
  for (const b in rec.p) {
    const r = rec.p[b], u = b64d(r.d), u16 = new Uint16Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)), f = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) { const k = i % 3; f[i] = r.lo[k] + (u16[i] / 65535) * (r.hi[k] - r.lo[k]); }
    p[b] = f;
  }
  return { times, q, p };
}

// the file -> { name: THREE.AnimationClip } with userData { dur, loop, hits, cues } on each clip
export function clipsFromFile(THREE, file) {
  const out = {};
  for (const name in file.moves) {
    const rec = file.moves[name], d = decodeMove(rec, file.fps), tracks = [];
    for (const b in d.q) tracks.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', d.times, d.q[b]));
    for (const b in d.p) tracks.push(new THREE.VectorKeyframeTrack(b + '.position', d.times, d.p[b]));
    const clip = new THREE.AnimationClip(name, rec.dur, tracks);
    clip.userData = { dur: rec.dur, loop: !!rec.loop, hits: rec.hits || [], cues: rec.cues || [], src: rec.src || name, label: rec.label || name };
    out[name] = clip;
  }
  return out;
}
