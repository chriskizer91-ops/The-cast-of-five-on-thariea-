// sound.js: the sounds of Kore's moves, made in the browser with Web Audio (nothing recorded). Ported as an ES module from
// Chris's Coven of the Moon Faire (game/sound/sound.js, makeBattleSound): the mixing desk, the tool box, and the sounds her
// spells use (docs/spells/plan.md, section 2). The music is not ported.
//   const snd = makeSound(); snd.init() from a tap (browsers only start sound after a touch); snd.sfx.jesterJab(); snd.setMuted(true)
//   snd.play(name, ...args) is the same as snd.sfx[name](...args)
export function makeSound(opts) {
  opts = opts || {};
  let ctx = null, master = null, sfxBus = null, sfxWet = null, muted = false;
  const BUF = {};
  // how loud each bus sits before the limiter
  const MASTER = 0.9, SFX = 0.62, WET = 0.5;
  const missing = new Set(), errors = [];

  // ================================================== 1. THE DESK ==================================================
  // a little random generator of our own, so the noise and the reverb are the same on every phone and in every test
  let seed = 20261116;
  const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  function init() {
    if (ctx) { if (ctx.state === 'suspended' && ctx.resume) ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = opts.context || (AC ? new AC() : null); if (!ctx) return;
    const sr = ctx.sampleRate;
    // the limiter: a compressor that holds the whole mix down when a lot lands at once (slow enough to let the crack of
    // a blow through), then a soft ceiling that cannot be passed (0.9 at the very most), so nothing clips on a phone
    master = gain(muted ? 0 : MASTER);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -8; comp.knee.value = 6; comp.ratio.value = 6; comp.attack.value = 0.008; comp.release.value = 0.2;
    const pre = gain(0.5), ceil = ctx.createWaveShaper(), curve = new Float32Array(4097);
    for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2; curve[i] = 0.9 * Math.tanh(x / 0.9); }
    ceil.curve = curve;
    if (opts.noLimiter) master.connect(ctx.destination);      // only for the measuring tool, to see a sound's level before the limiter
    else { master.connect(comp); comp.connect(pre); pre.connect(ceil); ceil.connect(ctx.destination); }
    sfxBus = gain(SFX); sfxBus.connect(master);
    // noise to cut sounds from: white (hiss), pink (softer, like wind and fire), brown (rumble)
    const mk = (fn) => { const b = ctx.createBuffer(1, sr * 2, sr), d = b.getChannelData(0); fn(d); return b; };
    BUF.white = mk((d) => { for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1; });
    BUF.pink = mk((d) => { let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < d.length; i++) { const w = rand() * 2 - 1; b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22; } });
    BUF.brown = mk((d) => { let v = 0; for (let i = 0; i < d.length; i++) { v = (v + (rand() * 2 - 1) * 0.02) / 1.02; d[i] = v * 3.5; } });
    // the reverb: a room made of fading noise (2.4 seconds, darker as it fades), shared by every sound that asks for it
    const len = Math.floor(sr * 2.4), ir = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < len; i++) { const x = i / len, a = i < sr * 0.012 ? 0 : Math.pow(1 - x, 2) * Math.exp(-3.2 * x); lp += ((rand() * 2 - 1) - lp) * (0.75 - 0.6 * x); d[i] = lp * a; }
    }
    const conv = ctx.createConvolver(); conv.buffer = ir; const ret = gain(WET); conv.connect(ret); ret.connect(master);
    sfxWet = gain(SFX); sfxWet.connect(conv);
  }
  const now = () => ctx.currentTime;
  // the balance between the sounds: how much louder than written each of the quiet ones plays (measured with
  // sound/measure.mjs, so a swish or a menu tap is still heard over the music on a phone). 1 when a sound isn't listed
  const LEVEL = { swing: 1.8, swish: 1.4, chainLash: 1.8, fateRipple: 1.6, moonBladeFly: 2.2, moonBladeHit: 1.3, seedSow: 1.5, prayer: 1.5 };
  let lvl = 1;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  // a channel for one sound: where in the stereo picture it sits (pan, -1 left to 1 right) and how much room it gets (wet)
  function chan(o) {
    o = o || {}; const g = gain((o.g == null ? 1 : o.g) * lvl); let n = g;
    if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; if (o.panTo != null) p.pan.linearRampToValueAtTime(o.panTo, now() + (o.panT || 1)); g.connect(p); n = p; }
    n.connect(sfxBus);
    if (o.wet) { const w = gain(o.wet); n.connect(w); w.connect(sfxWet); }
    return g;
  }

  // ================================================ 2. THE TOOL BOX ================================================
  // loudness shapes: struck (up at once, dying away) and swelled (rising, held, falling)
  // (struck: `dur` is how long it takes to fall to a hundredth of its peak; it is silent a moment after)
  function perc(p, t, a, peak, dur) { peak = Math.max(0.0002, peak); dur = Math.max(dur, a + 0.01); p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(peak, t + a); p.exponentialRampToValueAtTime(peak * 0.01, t + dur); p.setTargetAtTime(0, t + dur, 0.012); }
  function swell(p, t, a, peak, dur, rel) { a = Math.min(a, dur * 0.6); rel = Math.min(rel, dur - a); p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(peak, t + a); p.setValueAtTime(peak, t + dur - rel); p.linearRampToValueAtTime(0.0001, t + dur); }
  const shape = (p, t, dur, peak, o) => (o.swell ? swell(p, t, o.att || dur * 0.4, peak, dur, o.rel || dur * 0.4) : perc(p, t, o.att || 0.004, peak, dur));
  // a wobble in pitch (vibrato) for anything that sings
  function vibrato(param, t, dur, hz, depth) { const l = ctx.createOscillator(), g = gain(depth); l.frequency.value = hz; l.connect(g); g.connect(param); l.start(t); l.stop(t + dur + 0.1); }
  // one plain note. o: to (glide to this pitch), glide (seconds), swell/att/rel, vib (Hz), vibD (depth in Hz), det (cents)
  function tone(d, type, f, t, dur, peak, o) {
    o = o || {}; const os = ctx.createOscillator(), g = ctx.createGain();
    os.type = type; os.frequency.setValueAtTime(f, t); if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur));
    if (o.det) os.detune.value = o.det; if (o.vib) vibrato(os.frequency, t, dur, o.vib, o.vibD || f * 0.012);
    shape(g.gain, t, dur, peak, o); os.connect(g); g.connect(d); os.start(t); os.stop(t + dur + 0.05); return os;
  }
  // a cut of noise through a filter. o: buf (white, pink, brown), type and f and q (the filter), to (sweep the filter)
  function noise(d, t, dur, peak, o) {
    o = o || {}; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = BUF[o.buf || 'white']; s.loop = true; f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f || 1000, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur));
    shape(g.gain, t, dur, peak, o); s.connect(f); f.connect(g); g.connect(d); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return f;
  }
  // a note with a second note shaking its pitch very fast (FM): metal, glass, zaps. ratio: the shaker's pitch against the
  // note's; idx: how hard it shakes at the start; o.idx1: at the end
  function fm(d, f, ratio, idx, t, dur, peak, o) {
    o = o || {}; const c = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    c.type = o.type || 'sine'; c.frequency.setValueAtTime(f, t); m.frequency.setValueAtTime(f * ratio, t);
    if (o.to) { c.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur)); m.frequency.exponentialRampToValueAtTime(o.to * ratio, t + (o.glide || dur)); }
    mg.gain.setValueAtTime(Math.max(0.01, f * ratio * idx), t); mg.gain.exponentialRampToValueAtTime(Math.max(0.01, f * ratio * (o.idx1 == null ? idx * 0.1 : o.idx1)), t + (o.idxT || dur));
    shape(g.gain, t, dur, peak, o); m.connect(mg); mg.connect(c.frequency); c.connect(g); g.connect(d);
    c.start(t); m.start(t); c.stop(t + dur + 0.05); m.stop(t + dur + 0.05);
  }
  // a loudness flutter for whatever plays through it (wings, flames, a moth): returns the channel to play into
  function trem(d, hz, depth, t, dur, type) { const g = gain(1 - depth / 2), l = ctx.createOscillator(), lg = gain(depth / 2); l.type = type || 'sine'; l.frequency.value = hz; l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(t + dur + 0.3); g.connect(d); return g; }
  // several pure notes at once, each [pitch against f, loudness, seconds]: how struck things ring
  function partials(d, f, t, list, peak, len) { for (const p of list) if (f * p[0] < 15000) tone(d, 'sine', f * p[0], t, Math.max(0.03, p[2] * (len || 1)), peak * p[1], { att: 0.002 }); }
  const RING = {
    // a small cast bell (Kore's gold bells): hum, strike note (twice, a hair apart, so it shimmers), minor third, fifth,
    // octave and the bright crown above
    bell: [[0.5, 0.22, 1], [1, 1, 1], [1.004, 0.5, 0.9], [1.2, 0.34, 0.7], [1.5, 0.28, 0.6], [2, 0.7, 0.55], [2.51, 0.3, 0.4], [3.01, 0.42, 0.3], [4.1, 0.28, 0.2], [5.43, 0.2, 0.14], [6.8, 0.12, 0.09]],
    // a great church bell (Risset's bell): its low pairs beat slowly against each other for the long tail
    toll: [[0.56, 1, 1], [0.563, 0.67, 0.9], [0.92, 1, 0.65], [0.923, 1.8, 0.55], [1.19, 2.67, 0.325], [1.7, 1.67, 0.35], [2, 1.46, 0.25], [2.74, 1.33, 0.2], [3, 1.33, 0.15], [3.76, 1, 0.1], [4.07, 1.33, 0.075]],
    glass: [[1, 1, 1], [2.32, 0.45, 0.55], [4.25, 0.22, 0.3], [6.63, 0.1, 0.18]],        // a struck glass: Io's moonlight
    wood: [[1, 1, 1], [3.93, 0.32, 0.35], [9.2, 0.1, 0.15]],                              // a struck bar of wood
    steel: [[1, 1, 1], [1.47, 0.7, 0.8], [2.09, 0.55, 0.6], [2.56, 0.5, 0.5], [3.39, 0.3, 0.35], [4.1, 0.25, 0.25], [5.2, 0.15, 0.15]], // a sword
  };
  // a struck bell at pitch f. o.set: which of RING; o.len: seconds its lowest note rings; o.strike: how hard the clapper clicks
  function bell(d, f, t, peak, o) {
    o = o || {}; const set = RING[o.set || 'bell']; let sum = 0; for (const p of set) sum += p[1];
    partials(d, f, t, set, peak / (sum * 0.45), o.len || 1.2);
    const st = o.strike == null ? 1 : o.strike;
    if (st) { noise(d, t, 0.03, peak * 0.45 * st, { type: 'highpass', f: 4500, att: 0.001 }); fm(d, Math.min(9000, f * 2.9), 1.41, 3, t, 0.07, peak * 0.28 * st, { idx1: 0.2 }); }
  }
  // one small tinkle of a pellet bell, and a shake of several
  function jingle(d, t, peak, f) { f = f || rnd(2600, 4300); partials(d, f, t, [[1, 1, 0.17], [1.48, 0.6, 0.11], [2.37, 0.45, 0.07]], peak * 0.5); noise(d, t, 0.02, peak * 0.6, { f: Math.min(12000, f * 2.2), q: 3, att: 0.001 }); }
  function jingles(d, t, dur, n, peak) { for (let i = 0; i < n; i++) jingle(d, t + dur * (i + Math.random() * 0.7) / n, peak * rnd(0.5, 1)); }
  // a chain: many tiny bright ticks tumbling over each other, and a few links that ring
  function chain(d, t, dur, peak) {
    const n = Math.max(4, Math.round(dur * 42));
    for (let i = 0; i < n; i++) noise(d, t + dur * Math.pow(Math.random(), 1.4), rnd(0.012, 0.03), peak * rnd(0.6, 2), { f: rnd(2400, 6500), q: rnd(4, 9), att: 0.001 });
    for (let i = 0; i < 3; i++) partials(d, rnd(1900, 3100), t + dur * Math.random() * 0.8, [[1, 1, 0.06], [1.47, 0.7, 0.045], [2.56, 0.4, 0.03]], peak * 0.4);
  }
  // a low thump that still speaks on a phone speaker: the deep note, and a buzzier one an octave up for small speakers
  function thump(d, t, f0, f1, dur, peak) {
    tone(d, 'sine', f0, t, dur, peak * 0.8, { to: f1, att: 0.003 });
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1300; lp.connect(d); tone(lp, 'sawtooth', f0 * 2, t, dur * 0.7, peak * 0.4, { to: f1 * 2, att: 0.003 });
  }
  // wood: one knock, and a creak (a slow buzz through a narrow filter, the way a bending branch sticks and slips)
  function knock(d, t, f, peak, len) { partials(d, f, t, RING.wood, peak, len || 0.13); noise(d, t, 0.016, peak * 0.7, { f: f * 2.6, q: 1.5, att: 0.001 }); }
  function creak(d, t, dur, peak, o) {
    o = o || {}; const os = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), f0 = o.f || 900;
    os.type = 'sawtooth'; os.frequency.setValueAtTime(o.r0 || 22, t); os.frequency.exponentialRampToValueAtTime(o.r1 || 55, t + dur);
    f.type = 'bandpass'; f.Q.value = o.q || 7; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(o.f1 || f0 * 1.5, t + dur);
    swell(g.gain, t, dur * 0.3, peak * 3, dur, dur * 0.35); os.connect(f); f.connect(g); g.connect(d); os.start(t); os.stop(t + dur + 0.05);
  }
  // leaves, paper, cloth: a cloud of tiny grains of hiss. o: n (grains a second), f0 to f1 (how bright), g0 to g1 (grain seconds)
  function rustle(d, t, dur, peak, o) {
    o = o || {}; const n = Math.max(3, Math.round(dur * (o.n || 34)));
    for (let i = 0; i < n; i++) { const x = (i + Math.random()) / n, k = o.rise ? x : Math.sin(Math.PI * Math.min(1, x * 1.05)); noise(d, t + dur * x, rnd(o.g0 || 0.02, o.g1 || 0.07), peak * (0.35 + 0.65 * k) * rnd(0.5, 1), { f: rnd(o.f0 || 3000, o.f1 || 7000), q: o.q || 1.4, att: 0.004 }); }
  }
  // a voice: a buzz through the mouth shapes of a vowel (form: [pitch, narrowness, loudness] each). Laughter, prayers, moans
  const AH = [[850, 5, 1], [1300, 7, 0.6], [2700, 6, 0.2]], OO = [[380, 5, 1], [820, 6, 0.45], [2500, 6, 0.1]], OH = [[500, 5, 1], [900, 6, 0.5], [2500, 6, 0.15]];
  function voice(d, f, t, dur, peak, o) {
    o = o || {}; const os = ctx.createOscillator(), g = ctx.createGain(); os.type = 'sawtooth'; os.frequency.setValueAtTime(f, t);
    if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur)); if (o.vib) vibrato(os.frequency, t, dur, o.vib, o.vibD || f * 0.015);
    for (const p of o.form || AH) { const b = ctx.createBiquadFilter(), bg = gain(p[2] * 2.2); b.type = 'bandpass'; b.frequency.value = p[0]; b.Q.value = p[1]; os.connect(b); b.connect(bg); bg.connect(g); }
    shape(g.gain, t, dur, peak, o); g.connect(d); os.start(t); os.stop(t + dur + 0.05);
  }
  // a hollow note, like breath over the neck of a bottle: what a wisp sounds like
  function hollow(d, f, t, dur, peak, o) {
    o = o || {}; const q = { swell: true, att: o.att || dur * 0.3, rel: o.rel || dur * 0.45, to: o.to, glide: o.glide, vib: o.vib == null ? 6 : o.vib, vibD: f * 0.012 };
    tone(d, 'sine', f, t, dur, peak * 0.6, q); tone(d, 'triangle', f * 2.01, t, dur, peak * 0.12, q);
    noise(d, t, dur, peak * 2.2, { f, to: o.to, glide: o.glide, q: 16, swell: true, att: q.att, rel: q.rel, buf: 'pink' });
  }
  // fire: a roar that flutters, with crackles. o: f0 to f1 (how bright the roar), crack (how many crackles)
  function fire(d, t, dur, peak, o) {
    o = o || {}; const fl = trem(d, o.flutter || 17, 0.5, t, dur, 'triangle');
    noise(fl, t, dur, peak, { buf: 'pink', f: o.f0 || 500, to: o.f1 || 1300, q: 0.7, swell: true, att: o.att || dur * 0.25, rel: o.rel || dur * 0.5 });
    noise(d, t, dur, peak * 0.5, { buf: 'brown', type: 'lowpass', f: 260, swell: true, att: dur * 0.3, rel: dur * 0.5 });
    for (let i = 0; i < (o.crack == null ? Math.round(dur * 9) : o.crack); i++) noise(d, t + dur * Math.random() * 0.9, rnd(0.008, 0.02), peak * rnd(0.3, 0.9), { type: 'highpass', f: rnd(2500, 6000), att: 0.001 });
  }
  // air moving: a swing, a rush. f0 to f1: where the hiss sweeps
  function whoosh(d, t, dur, peak, f0, f1, o) { o = o || {}; noise(d, t, dur, peak, { buf: o.buf, f: f0, to: f1, q: o.q || 1.5, swell: true, att: o.att || dur * 0.55, rel: o.rel || dur * 0.4 }); }
  // a soft round drop: potion, sap, water
  function bloop(d, t, f, peak, up) { tone(d, 'sine', f, t, 0.09, peak, { to: f * (up || 1.9), att: 0.008 }); }
  // note names to pitches: 'e5', 'f#4', 'bb3'
  const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  function hz(n) { const m = /^([a-g])([#b]?)(-?\d)$/.exec(n); return 440 * Math.pow(2, (SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1) - 69) / 12); }
  const H = (s) => s.split(' ').map(hz);

  // ================================================= THE SOUNDS =================================================
  const RAW = {}, catalog = [];
  const def = (name, what, beats, fn) => { if (RAW[name]) return; RAW[name] = fn; catalog.push({ name, what }); };      // the first of a name stands
  const family = () => {}, lift = () => {};      // Coven's catalogue headings and its music lift: not ported
  const KORE = H('e6 g6 b6 d7');     // Kore's four gold bells (E, G, B, D)
  const GOLD = 0xffd890;
  function bellBlow(t, p) {
    const n = p > 1 ? 4 : 3;
    for (let i = 0; i < n; i++) bell(chan({ pan: (i - (n - 1) / 2) * 0.35, wet: 0.25 }), KORE[i] * rnd(0.995, 1.005), t + i * rnd(0.006, 0.018), 0.36 * p, { len: 0.9 + 0.2 * i });
    const d = chan({ wet: 0.1 }); thump(d, t, 190, 70, 0.14, 0.5 * p); noise(d, t, 0.05, 0.4 * p, { type: 'lowpass', f: 2400, to: 500, att: 0.001 });
  }
  function laugh(d, t, n, f0, peak, gap) {
    for (let i = 0; i < n; i++) {
      const tt = t + i * (gap || 0.115), f = f0 * Math.pow(2, -i * 1.5 / 12), a = peak * (1 - i * 0.1);
      voice(d, f * 1.07, tt, 0.085, a, { to: f * 0.93, att: 0.012 }); noise(d, tt, 0.035, a * 0.3, { f: 1800, q: 1, att: 0.003 });
      partials(d, f * 4, tt, [[1, 1, 0.1], [2.76, 0.4, 0.05]], a * 0.4);
    }
  }
  function tranceSwell(t) {
    const d = chan({ wet: 0.35 }); whoosh(d, t, 1.0, 0.26, 400, 3200, { buf: 'pink', att: 0.85, rel: 0.12 }); tone(d, 'sine', 220, t, 1.0, 0.16, { to: 880, swell: true, att: 0.85, rel: 0.1 });
    thump(d, t, 110, 70, 0.16, 0.4); thump(d, t + 0.42, 120, 75, 0.16, 0.45);
  }
  def('strike', 'A hero’s blow lands on a foe. The Jester’s (gold) is her bells struck together with the blow’s weight under them; Io’s is her golden sickle: a keen slice, the blade’s ring and a leafy thwack.',
    'screen.js strikeFx: every blow of melee() (Io’s Harvest Crescent) and of jesterCast() (the Jester’s blows). Arguments: how hard (0.9, or 1.2 for a big blow), and the blow’s colour (gold is the Jester)',
    (t, p, color) => { p = p || 1; if (color === GOLD || color === 'gold') bellBlow(t, p); else RAW.hit(t, p); }, [1.2, GOLD], { 'The Jester, a big blow': [1.2, GOLD], 'The Jester': [0.9, GOLD], 'Io’s sickle': [0.9], 'Io’s sickle, a big blow': [1.2] });
  def('chainLash', 'The chain of her flail whipping through after the bells: a rattle of links and a last jingle.', 'screen.js jesterCast: with each of the Jester’s blows, on top of `strike`', (t, p) => {
    p = p || 1; chain(chan({ pan: -0.2, wet: 0.15 }), t, 0.24, 0.3 * p); jingles(chan({ pan: 0.3, wet: 0.25 }), t + 0.05, 0.3, 4, 0.22 * p);
  }, [0.9]);
  def('bellFlail', 'She swings the flail up for Gilded Rebuke: the bells ring round through the air on their chain.', 'screen.js JESTER_MOVES.rebuke (as her move starts)', (t) => {
    whoosh(chan({ wet: 0.15 }), t, 0.36, 0.3, 900, 2600); chain(chan({ pan: -0.3 }), t + 0.02, 0.32, 0.2); jingles(chan({ pan: 0.3, wet: 0.2 }), t, 0.36, 7, 0.32);
  });
  def('jesterJab', 'Her taunting jab: a caper, a mocking laugh and a flick of the bells.', 'screen.js JESTER_MOVES.jab (as her move starts)', (t) => {
    const d = chan({ wet: 0.22 }); laugh(d, t, 4, 700, 0.32); whoosh(d, t + 0.3, 0.2, 0.2, 1200, 3200); jingles(chan({ pan: 0.25, wet: 0.2 }), t + 0.28, 0.25, 5, 0.3);
  });
  def('jesterHeal', 'Her taunt that heals her: bright laughter, and her bells climbing.', 'screen.js JESTER_MOVES.hheal (as her move starts)', (t) => {
    const d = chan({ wet: 0.3 }); laugh(d, t, 5, 780, 0.28, 0.105);
    H('e6 g#6 b6 e7').forEach((f, i) => bell(chan({ pan: -0.3 + i * 0.2, wet: 0.35 }), f, t + 0.5 + i * 0.09, 0.2, { len: 0.8, strike: 0.5 }));
    tone(d, 'sine', 659.3, t + 0.5, 1.1, 0.08, { swell: true });
  });
  def('sealToll', 'A foe’s Fate has met its Life: she closes the seal, and one deep bell tolls for everyone to hear. Its tail rings for seven seconds.', 'screen.js apply(): the engine’s `sealed` event (the word SEALED over the foe)', (t) => {
    const d = chan({ wet: 0.55 }), f = 164.81;
    bell(d, f, t, 1.0, { set: 'toll', len: 7, strike: 0 });
    noise(d, t, 0.07, 0.5, { type: 'lowpass', f: 1400, to: 300, att: 0.002 });                    // the clapper's weight
    partials(d, f, t, [[5.4, 0.3, 0.7], [6.8, 0.22, 0.5], [8.2, 0.14, 0.35]], 0.3);               // the bright crown of the strike
    tone(d, 'sine', f / 2, t, 4.5, 0.3, { att: 0.01 });
  });
  def('sealBegin', 'She begins Sealed Fate: her small bells tick like a clock running out, faster and faster, over a low held note. At a Curtain Call two curtains of night sweep in from the sides as well.',
    'screen.js sealedFate (as the move starts). Argument: true at a Curtain Call', (t, curtain) => {
      const d = chan({ wet: 0.3 }); fm(d, 82.4, 0.5, 2, t, 1.9, 0.26, { swell: true, to: 98, idx1: 4 }); tone(d, 'triangle', 329.6, t, 1.9, 0.07, { swell: true, to: 392 });
      let tt = t; for (let i = 0; i < 9; i++) { jingle(chan({ pan: i % 2 ? 0.4 : -0.4, wet: 0.3 }), tt, 0.3 + i * 0.02, i % 2 ? 2637 : 3136); tt += 0.36 * Math.pow(0.8, i); }
      if (curtain) [-0.85, 0.85].forEach((pan, i) => noise(chan({ pan, panTo: pan * 0.1, panT: 1.6, wet: 0.2 }), t + 0.15 + i * 0.12, 1.6, 0.5, { buf: 'pink', type: 'lowpass', f: 300, to: 1500, swell: true, att: 1.0, rel: 0.5 }));
    }, [false], { 'Sealed Fate': [false], 'Curtain Call': [true] });
  def('fateEnds', 'The seal closes and the sealed foe is ended: a deep bell struck and stopped short, a heavy gilded lock, the chain falling slack.', 'screen.js sealedFate (the word Ended)', (t, p) => {
    p = p || 1; const d = chan({ wet: 0.4 });
    bell(d, 164.81, t, 0.8 * p, { set: 'toll', len: 0.9, strike: 0.6 }); thump(d, t, 150, 45, 0.5, 0.7 * p);
    noise(d, t, 0.18, 0.5 * p, { type: 'lowpass', f: 3000, to: 200, att: 0.001 }); fm(d, 420, 1.41, 4, t, 0.22, 0.3 * p, { idx1: 0.3 });
    chain(chan({ pan: 0.2, wet: 0.2 }), t + 0.04, 0.3, 0.26 * p);
  }, [1.2]);
  def('fateRipple', 'The ended foe’s end runs out along the ground to every other foe: a gold zing and a scatter of bells.', 'screen.js sealedFate (each other foe it wounds)', (t, p) => {
    p = p || 1; const d = chan({ wet: 0.3, pan: rnd(-0.5, 0.5) });
    fm(d, 660, 2, 1.5, t, 0.3, 0.2 * p, { to: 1320, idx1: 0.2 }); jingles(d, t + 0.04, 0.22, 4, 0.3 * p); thump(d, t + 0.05, 200, 90, 0.12, 0.35 * p);
  }, [0.8]);
  def('curtainCall', 'Curtain Call begins: every bell she has rolls up together over a stage drum, and the music lifts.', 'screen.js sealedFate, at a Curtain Call (before she moves). It also starts the music’s lift', (t) => {
    const d = chan({ wet: 0.45 });
    for (let i = 0; i < 16; i++) jingle(chan({ pan: rnd(-0.7, 0.7), wet: 0.35 }), t + i * 0.07, 0.12 + i * 0.022, pick(KORE) * 2);
    noise(trem(d, 15, 0.8, t, 1.2), t, 1.2, 0.6, { buf: 'brown', type: 'lowpass', f: 420, swell: true, att: 1.0, rel: 0.15 });
    tone(d, 'sine', 220, t, 1.2, 0.14, { to: 880, swell: true, att: 1.0, rel: 0.15 });
    [659.3, 987.8, 1318.5].forEach((f, i) => bell(chan({ pan: (i - 1) * 0.5, wet: 0.5 }), f, t + 1.18, 0.34, { len: 2.2 }));
    thump(d, t + 1.18, 160, 55, 0.4, 0.5);
  });
  def('curtainBow', 'The fainted friends get up for the bow: her bells run up a bright scale, with a breath of air under them.', 'screen.js sealedFate, at a Curtain Call (the fallen rise)', (t) => {
    H('e5 g#5 b5 e6 g#6 b6').forEach((f, i) => bell(chan({ pan: -0.5 + i * 0.2, wet: 0.4 }), f, t + i * 0.085, 0.24, { len: 1.3, strike: 0.6 }));
    const d = chan({ wet: 0.4 }); whoosh(d, t, 0.9, 0.2, 800, 4000, { buf: 'pink' }); tone(d, 'sine', 329.6, t, 1.6, 0.1, { swell: true }); tone(d, 'sine', 493.9, t, 1.6, 0.08, { swell: true });
  });
  def('doomDance', 'Her trance, the Doom Dance: her bells dance up and down in a whirl from ear to ear, with stars twinkling over a dark, sweet chord.', 'screen.js transform (the Jester’s trance begins)', (t) => {
    const fig = H('e6 b6 g6 d7 b6 e7 d7 g7 e7 b6 d7 g6');
    fig.forEach((f, i) => bell(chan({ pan: Math.sin(i * 1.3) * 0.8, wet: 0.35 }), f, t + 0.25 + i * 0.1, 0.18, { len: 0.5, strike: 0.5 }));
    const d = chan({ wet: 0.45 }); H('e4 g4 b4 f#5').forEach((f) => { tone(d, 'sawtooth', f, t, 2.2, 0.02, { swell: true, att: 0.9, rel: 0.8, det: 6 }); tone(d, 'sine', f, t, 2.2, 0.05, { swell: true, att: 0.7, rel: 0.9 }); });
    for (let i = 0; i < 9; i++) partials(chan({ pan: rnd(-0.9, 0.9), wet: 0.5 }), rnd(3200, 6000), t + rnd(0.2, 2.0), RING.glass, 0.05, 0.3);
  });
  def('witchfire', 'Flame Bolt: purple witch-fire kindles in her hand with a whump, flutters, and whistles like wet glass as she throws it.', 'screen.js IO_MOVES.flame (as she throws)', (t) => {
    const d = chan({ wet: 0.2 }); noise(d, t, 0.3, 0.5, { type: 'lowpass', f: 300, to: 1800, swell: true, att: 0.2, rel: 0.1 });
    fire(d, t + 0.1, 0.8, 0.5, { f0: 700, f1: 1600, flutter: 26, crack: 5 }); fm(d, 880, 2, 2.5, t + 0.15, 0.7, 0.1, { to: 1760, idx1: 0.3, swell: true });
  });
  def('moonBlades', 'Five blades of moonlight rise round her: five glass notes climbing, each a little further across, over a soft held hum.', 'screen.js IO_MOVES.crescent (as she raises them)', (t) => {
    H('e6 g6 a6 b6 d7').forEach((f, i) => { const d = chan({ pan: -0.6 + i * 0.3, wet: 0.4 }); partials(d, f, t + 0.1 + i * 0.11, RING.glass, 0.2, 0.8); noise(d, t + 0.1 + i * 0.11, 0.02, 0.08, { type: 'highpass', f: 6000, att: 0.001 }); });
    const d = chan({ wet: 0.3 }); tone(d, 'sine', 659.3, t, 1.0, 0.08, { swell: true }); tone(d, 'sine', 987.8, t, 1.0, 0.05, { swell: true }); noise(d, t, 0.9, 0.06, { type: 'highpass', f: 6000, swell: true });
  });
  def('waxingLight', 'Waxing Light: moonlight gathers over the party in a slow silver swell, then falls on them in glints.', 'screen.js IO_MOVES.waxing (as she casts)', (t) => {
    const d = chan({ wet: 0.45 }); H('e4 b4 e5 b5').forEach((f, i) => tone(d, 'sine', f, t, 2.0, 0.08 - i * 0.012, { swell: true, att: 0.9, rel: 0.8, vib: 0.4 + i * 0.2, vibD: 1.5 }));
    noise(d, t, 1.8, 0.05, { type: 'highpass', f: 6500, swell: true });
    H('b6 g#6 e6 b5 g#5 e5').forEach((f, i) => partials(chan({ pan: rnd(-0.6, 0.6), wet: 0.4 }), f, t + 0.8 + i * 0.12, RING.glass, 0.16, 0.7));
  });
  def('blessCast', 'She blesses a friend’s weapon: a short hummed note rising, a leaf’s shiver, one glass ping.', 'screen.js IO_MOVES.moonsteel and IO_MOVES.harvest (as she casts)', (t) => {
    const d = chan({ wet: 0.3 }); voice(d, 330, t, 0.6, 0.2, { to: 392, form: OO, swell: true, vib: 5 }); rustle(d, t, 0.3, 0.08); partials(d, 1568, t + 0.45, RING.glass, 0.14, 0.6);
  });
  def('tranceBegin', 'A witch steps into her trance: two heartbeats, and air and a note climbing. The music lifts with it, and comes back down when her trance ends.',
    'screen.js transform (as she begins). Arguments: who, and a function that says whether her trance is still on (the music asks it at each bar)', (t, who, still) => { tranceSwell(t); }, ['io']);
  def('tranceBurst', 'The change itself: a bright flash of sound, a thud, and light falling away.', 'screen.js transform (the flash as she changes)', (t, p) => {
    p = p || 1; const d = chan({ wet: 0.45 }); noise(d, t, 0.4, 0.7 * p, { type: 'highpass', f: 2000, att: 0.001 }); thump(d, t, 200, 60, 0.35, 0.8 * p); tone(d, 'sine', 3000, t, 0.7, 0.1 * p, { to: 500 });
  }, [0.7]);
  def('tranceShine', 'After the flash, her chord rings on. Io: glass, bright and open. The Jester: her bells, sweet and dark.', 'screen.js transform (with the flash). Argument: who', (t, who) => {
    if (who === 'jester') H('e5 g5 b5 f#6').forEach((f, i) => bell(chan({ pan: -0.6 + i * 0.4, wet: 0.5 }), f, t + i * 0.03, 0.2, { len: 2.4, strike: 0.5 }));
    else H('e5 b5 f#6 g#6').forEach((f, i) => partials(chan({ pan: -0.6 + i * 0.4, wet: 0.5 }), f, t + i * 0.03, RING.glass, 0.2, 2.2));
  }, ['io'], { 'Io': ['io'], 'The Jester': ['jester'] });

  def('hit', 'A plain blow landing: a punchy thud with a crack on top.', 'screen.js anyMove (a foe with no sounds of its own); kit.js hurt (the Spell Book and Final Boss pages)', (t, p) => {
    p = p || 1; const d = chan({ wet: 0.15 }); thump(d, t, 180, 60, 0.18, 0.8 * p); noise(d, t, 0.08, 0.7 * p, { type: 'lowpass', f: 2600, to: 400, att: 0.001 }); noise(d, t, 0.02, 0.4 * p, { type: 'highpass', f: 3500, att: 0.001 });
  }, [1]);

  // sfx.name(...) plays a sound now. Before the first tap, or while muted, it does nothing.
  // ------------------------------------- Io, the Herbal Witch: wood, leaf and glass (Coven sound.js 304-458) -------------------------------------
  function herbNotes(t, notes, gap, peak, wet) { notes.forEach((f, i) => { const d = chan({ pan: -0.3 + 0.6 * i / notes.length, wet: wet || 0.35 }); partials(d, f, t + i * gap, RING.wood, peak, 0.5); partials(d, f * 2, t + i * gap, RING.glass, peak * 0.3, 0.6); }); }
  def('swish', 'A plain swing through the air.', '', (t) => { whoosh(chan({ wet: 0.1 }), t, 0.2, 0.44, 1000, 3400, { q: 1.4 }); });
  def('swing', 'A hero’s blow on its way, just before it lands. Io’s sickle: a quick keen swish with a thread of gold ringing in it. Anyone else: a plain swish.', 'screen.js melee (before each blow). Argument: who is striking', (t, who) => {
    if (who !== 'io') { RAW.swish(t); return; }
    const d = chan({ wet: 0.1, pan: -0.2, panTo: 0.3, panT: 0.15 }); whoosh(d, t, 0.14, 0.34, 2600, 6500, { q: 1.2 }); fm(d, 2400, 2.76, 0.6, t, 0.16, 0.05, { idx1: 0.1 });
  }, ['io'], { 'Io': ['io'], 'Anyone else': ['jester'] });
  def('witchfire', 'Flame Bolt: purple witch-fire kindles in her hand with a whump, flutters, and whistles like wet glass as she throws it.', 'screen.js IO_MOVES.flame (as she throws)', (t) => {
    const d = chan({ wet: 0.2 }); noise(d, t, 0.3, 0.5, { type: 'lowpass', f: 300, to: 1800, swell: true, att: 0.2, rel: 0.1 });
    fire(d, t + 0.1, 0.8, 0.5, { f0: 700, f1: 1600, flutter: 26, crack: 5 }); fm(d, 880, 2, 2.5, t + 0.15, 0.7, 0.1, { to: 1760, idx1: 0.3, swell: true });
  });
  def('witchfireBurst', 'The witch-fire bursts on its foe: a burst of flame, crackles, and a splinter of purple glass.', 'screen.js IO_MOVES.flame (it lands)', (t, p) => {
    p = p || 1; const d = chan({ wet: 0.3 }); noise(d, t, 0.5, 0.75 * p, { type: 'lowpass', f: 3200, to: 300, att: 0.002 }); thump(d, t, 160, 50, 0.3, 0.7 * p);
    fire(d, t + 0.03, 0.5, 0.36 * p, { f0: 1400, f1: 500, att: 0.03, crack: 7 }); partials(d, 1760, t, RING.glass, 0.16 * p, 0.5); partials(d, 2489, t + 0.03, RING.glass, 0.1 * p, 0.4);
  }, [0.8]);
  def('moonBlades', 'Five blades of moonlight rise round her: five glass notes climbing, each a little further across, over a soft held hum.', 'screen.js IO_MOVES.crescent (as she raises them)', (t) => {
    H('e6 g6 a6 b6 d7').forEach((f, i) => { const d = chan({ pan: -0.6 + i * 0.3, wet: 0.4 }); partials(d, f, t + 0.1 + i * 0.11, RING.glass, 0.2, 0.8); noise(d, t + 0.1 + i * 0.11, 0.02, 0.08, { type: 'highpass', f: 6000, att: 0.001 }); });
    const d = chan({ wet: 0.3 }); tone(d, 'sine', 659.3, t, 1.0, 0.08, { swell: true }); tone(d, 'sine', 987.8, t, 1.0, 0.05, { swell: true }); noise(d, t, 0.9, 0.06, { type: 'highpass', f: 6000, swell: true });
  });
  def('moonBladeFly', 'One blade of moonlight flies: a thin glass zip, a little different each time.', 'screen.js IO_MOVES.crescent (each of the five as it leaves)', (t) => {
    const k = rnd(0.85, 1.2), d = chan({ pan: rnd(-0.4, 0.4), wet: 0.15 }); whoosh(d, t, 0.16, 0.26, 5200 * k, 2600 * k, { q: 3 }); tone(d, 'sine', 3200 * k, t, 0.14, 0.07, { to: 1800 * k });
  });
  def('moonBladeHit', 'A blade of moonlight lands: a glass tink and a small clean cut.', 'screen.js IO_MOVES.crescent (each blade landing)', (t, p) => {
    p = p || 1; const d = chan({ pan: rnd(-0.3, 0.3), wet: 0.25 }); partials(d, rnd(2000, 2900), t, RING.glass, 0.26 * p, 0.3); noise(d, t, 0.03, 0.4 * p, { type: 'highpass', f: 4000, att: 0.001 }); thump(d, t, 220, 110, 0.08, 0.4 * p);
  }, [0.7]);
  def('rootCast', 'Briar Grasp: she calls the roots. Earth stirs, three hollow knocks climb, leaves shiver.', 'screen.js IO_MOVES.briars (as she casts)', (t) => {
    const d = chan({ wet: 0.2 }); noise(d, t, 0.6, 0.6, { buf: 'brown', type: 'lowpass', f: 320, swell: true }); noise(d, t, 0.6, 0.12, { buf: 'pink', f: 700, q: 1, swell: true });
    [196, 247, 294].forEach((f, i) => knock(d, t + 0.08 + i * 0.13, f, 0.4, 0.2)); rustle(chan({ pan: 0.3, wet: 0.2 }), t + 0.1, 0.5, 0.14);
  });
  def('briarsRise', 'Roots and briars burst up out of the ground: a creak that climbs, soil breaking, and a run of woody snaps going up.', 'screen.js IO_MOVES.briars and IO_MOVES.thorn (the briars come up)', (t) => {
    const d = chan({ wet: 0.2 }); creak(d, t, 0.5, 0.2, { f: 700, f1: 1500, r0: 20, r1: 60 }); noise(d, t, 0.3, 0.5, { type: 'lowpass', f: 1100, to: 300, att: 0.01 });
    for (let i = 0; i < 7; i++) knock(chan({ pan: rnd(-0.4, 0.4), wet: 0.15 }), t + 0.05 + i * 0.055, 320 * Math.pow(1.16, i), 0.3, 0.08);
    rustle(d, t + 0.1, 0.4, 0.14);
  });
  def('thornHit', 'A thorn drives home: a sharp woody snap, the prick of the point, and the weight behind it.', 'screen.js IO_MOVES.briars and IO_MOVES.thorn (the blow)', (t, p) => {
    p = p || 1; const d = chan({ wet: 0.15 }); knock(d, t, 520, 0.6 * p, 0.12); noise(d, t, 0.04, 0.6 * p, { f: 2600, q: 1, att: 0.001 }); thump(d, t, 180, 70, 0.14, 0.6 * p); fm(d, 3200, 1.5, 1, t, 0.05, 0.1 * p);
  }, [1.1]);
  // her healing: soft struck notes of wood and glass together, climbing
  def('mend', 'Her healing touch: leaves stir, and four soft notes of wood and glass climb in a warm chord.', 'screen.js IO_MOVES.mend (as she casts)', (t) => {
    rustle(chan({ wet: 0.2 }), t, 0.5, 0.12); herbNotes(t + 0.08, H('e5 g#5 b5 e6'), 0.1, 0.24); const d = chan({ wet: 0.4 }); tone(d, 'sine', 329.6, t, 1.1, 0.09, { swell: true }); tone(d, 'sine', 415.3, t, 1.1, 0.06, { swell: true });
  });
  def('waxingLight', 'Waxing Light: moonlight gathers over the party in a slow silver swell, then falls on them in glints.', 'screen.js IO_MOVES.waxing (as she casts)', (t) => {
    const d = chan({ wet: 0.45 }); H('e4 b4 e5 b5').forEach((f, i) => tone(d, 'sine', f, t, 2.0, 0.08 - i * 0.012, { swell: true, att: 0.9, rel: 0.8, vib: 0.4 + i * 0.2, vibD: 1.5 }));
    noise(d, t, 1.8, 0.05, { type: 'highpass', f: 6500, swell: true });
    H('b6 g#6 e6 b5 g#5 e5').forEach((f, i) => partials(chan({ pan: rnd(-0.6, 0.6), wet: 0.4 }), f, t + 0.8 + i * 0.12, RING.glass, 0.16, 0.7));
  });
  def('blessCast', 'She blesses a friend’s weapon: a short hummed note rising, a leaf’s shiver, one glass ping.', 'screen.js IO_MOVES.moonsteel and IO_MOVES.harvest (as she casts)', (t) => {
    const d = chan({ wet: 0.3 }); voice(d, 330, t, 0.6, 0.2, { to: 392, form: OO, swell: true, vib: 5 }); rustle(d, t, 0.3, 0.08); partials(d, 1568, t + 0.45, RING.glass, 0.14, 0.6);
  });
  def('moonsteel', 'Moonsteel sinks into the weapon: a long cold shimmer, like a wet finger round a glass rim, and a silver "shing".', 'screen.js IO_MOVES.moonsteel (it lands)', (t) => {
    const d = chan({ wet: 0.4 }); fm(d, 2637, 1.5, 0.8, t, 1.3, 0.12, { idx1: 0.05 }); tone(d, 'sine', 1318.5, t, 1.3, 0.1, { swell: true, att: 0.15, rel: 0.9, vib: 7, vibD: 5 });
    noise(d, t, 0.5, 0.2, { type: 'highpass', f: 6000, att: 0.03 }); partials(d, 1976, t + 0.05, RING.glass, 0.12, 1);
  });
  def('harvestMoon', 'Harvest Moon sinks into a friend: a warm amber swell, low and round, with a hearth’s flutter in it.', 'screen.js IO_MOVES.harvest (it lands)', (t) => {
    const d = chan({ wet: 0.35 }); H('a3 c#4 e4').forEach((f) => { tone(d, 'triangle', f, t, 1.5, 0.12, { swell: true, att: 0.4, rel: 0.8 }); tone(d, 'sine', f * 2, t, 1.5, 0.04, { swell: true, att: 0.5, rel: 0.8 }); });
    fire(d, t, 1.0, 0.16, { f0: 500, f1: 900, crack: 3 }); partials(d, 440, t + 0.1, RING.glass, 0.18, 1.6);
  });
  def('ioGuard', 'Io’s Defend: her moon shield closes round her: a rising glass "whum" and one clear ping.', 'screen.js IO_MOVES.defend', (t) => {
    const d = chan({ wet: 0.3 }); fm(d, 440, 2, 1.6, t, 0.5, 0.2, { swell: true, att: 0.25, rel: 0.2, idx1: 0.2 }); tone(d, 'triangle', 220, t, 0.45, 0.16, { to: 330, swell: true }); partials(d, 1318.5, t + 0.25, RING.glass, 0.2, 0.9);
  });
  def('moonlight', 'Moonlight, her great spell: voices gather and rise, glints climb, and the air draws up toward the moon. The beam’s blows follow as `moonlightHit`.', 'screen.js IO_MOVES.moonlight (as she casts)', (t) => {
    const d = chan({ wet: 0.5 }); H('d4 a4 d5').forEach((f, i) => voice(chan({ pan: (i - 1) * 0.5, wet: 0.5 }), f, t, 2.6, 0.14, { swell: true, att: 1.2, rel: 0.8, vib: 4.5, to: f * 1.122, glide: 2.4 }));
    whoosh(d, t + 0.4, 2.0, 0.1, 800, 5000, { buf: 'pink', q: 1 }); H('a5 d6 e6 a6 d7 e7').forEach((f, i) => partials(chan({ pan: rnd(-0.6, 0.6), wet: 0.5 }), f, t + 0.9 + i * 0.22, RING.glass, 0.1, 0.9));
  });
  def('moonlightHit', 'The moonbeam strikes: a bright zip straight down, a burst of glass and a hard white thud.', 'screen.js IO_MOVES.moonlight (each blow of the beam)', (t, p) => {
    p = p || 1; const d = chan({ wet: 0.4 }); tone(d, 'sine', 4200, t, 0.12, 0.2 * p, { to: 600 }); noise(d, t, 0.25, 0.6 * p, { type: 'highpass', f: 2500, att: 0.001 });
    thump(d, t + 0.02, 190, 55, 0.35, 0.8 * p); [1568, 2093, 3136].forEach((f) => partials(d, f, t + 0.02, RING.glass, 0.14 * p, 0.8));
  }, [1.1]);
  def('thornwakeCast', 'Thornwake: her sickle rings as she cuts the air, and the thorns begin to wake under it.', 'screen.js IO_MOVES.thorn (as she casts)', (t) => {
    const d = chan({ wet: 0.2 }); whoosh(d, t, 0.18, 0.3, 2400, 6000); fm(d, 2100, 2.76, 1.2, t + 0.05, 0.5, 0.1, { idx1: 0.1 }); creak(d, t + 0.15, 0.45, 0.12, { f: 600, f1: 1100 }); rustle(d, t + 0.15, 0.4, 0.1);
  });
  def('salveOpen', 'Silverleaf Salve: a cork pops, the potion glugs, leaves are crushed.', 'screen.js IO_MOVES.salve (as she starts)', (t) => {
    const d = chan({ wet: 0.15 }); tone(d, 'sine', 950, t, 0.05, 0.36, { to: 320 }); noise(d, t, 0.03, 0.3, { f: 1500, q: 1.2, att: 0.001 });
    [0.2, 0.31, 0.4].forEach((x, i) => bloop(d, t + x, 300 + i * 70, 0.26)); rustle(d, t + 0.15, 0.4, 0.14, { f0: 2000, f1: 5000 });
  });
  def('salve', 'The salve soothes: round drops climbing, and a warm chord of glass under them.', 'screen.js IO_MOVES.salve (it heals)', (t) => {
    const d = chan({ wet: 0.35 }); [392, 494, 587, 784, 988].forEach((f, i) => bloop(d, t + i * 0.07, f, 0.2, 1.25)); herbNotes(t + 0.15, H('e5 b5 g#5 e6'), 0.09, 0.18, 0.4);
    noise(d, t, 0.8, 0.05, { type: 'highpass', f: 5500, swell: true });
  });
  def('seedSow', 'Seeds are sown: a handful of tiny ticks pattering down, and a pat of earth. Moonflower Garden, and the Elderwood Guardian’s seed.', 'screen.js IO_MOVES.garden (as she starts)', (t) => {
    for (let i = 0; i < 8; i++) knock(chan({ pan: rnd(-0.5, 0.5), wet: 0.12 }), t + 0.05 + i * 0.05 + rnd(0, 0.03), rnd(1300, 2500), 0.2, 0.04);
    const d = chan({ wet: 0.15 }); noise(d, t + 0.5, 0.12, 0.4, { type: 'lowpass', f: 700, att: 0.01 }); thump(d, t + 0.5, 150, 90, 0.1, 0.3);
  });
  def('gardenBloom', 'The moonflowers open: four soft puffs, each with a glass note, and a shimmer over them.', 'screen.js IO_MOVES.garden (the flowers heal)', (t) => {
    H('e5 b5 g#5 e6').forEach((f, i) => { const d = chan({ pan: -0.5 + i * 0.33, wet: 0.4 }), tt = t + i * 0.13; tone(d, 'sine', 500, tt, 0.1, 0.14, { to: 900, att: 0.02 }); noise(d, tt, 0.12, 0.14, { buf: 'pink', f: 1800, q: 0.8, att: 0.03 }); partials(d, f, tt + 0.04, RING.glass, 0.2, 0.9); });
    noise(chan({ wet: 0.3 }), t, 1.0, 0.05, { type: 'highpass', f: 6500, swell: true });
  });
  def('rootCall', 'Rootbound Return begins: roots stir under a fallen friend: a low creak, earth shifting, a hummed note.', 'screen.js IO_MOVES.revive (as she starts)', (t) => {
    const d = chan({ wet: 0.25 }); creak(d, t, 0.7, 0.16, { f: 450, f1: 700, r0: 14, r1: 30 }); noise(d, t, 0.8, 0.5, { buf: 'brown', type: 'lowpass', f: 300, swell: true }); voice(d, 196, t + 0.1, 0.7, 0.14, { form: OO, swell: true, vib: 4 });
  });
  def('rootboundReturn', 'The roots lift her friend back up: a creak that climbs, and warm notes of wood climbing after it to a held glass chord.', 'screen.js IO_MOVES.revive (the friend rises)', (t) => {
    const d = chan({ wet: 0.3 }); creak(d, t, 0.6, 0.16, { f: 500, f1: 1600, r0: 18, r1: 70 }); rustle(d, t + 0.1, 0.6, 0.12);
    herbNotes(t + 0.1, H('e4 b4 e5 g#5 b5'), 0.1, 0.26, 0.4); H('e5 g#5 b5').forEach((f) => partials(chan({ wet: 0.5 }), f * 2, t + 0.65, RING.glass, 0.1, 1.6));
  });
  def('brambleCradle', 'Bramble Cradle: brambles weave round her from both sides, creaking, and lock shut with a woody clack.', 'screen.js IO_MOVES.cradle', (t) => {
    [0, 1, 2].forEach((i) => creak(chan({ pan: i % 2 ? 0.6 : -0.6, wet: 0.2 }), t + i * 0.2, 0.3, 0.16, { f: 600 + i * 150, f1: 900 + i * 200 }));
    const d = chan({ wet: 0.2 }); for (let i = 0; i < 4; i++) knock(d, t + 0.1 + i * 0.16, rnd(500, 900), 0.2, 0.06); rustle(d, t, 0.7, 0.14); knock(d, t + 0.72, 260, 0.6, 0.2); knock(d, t + 0.735, 390, 0.4, 0.15);
  });
  def('herb', 'A herb from the bag: a leaf crushed between the fingers, and two soft notes.', 'screen.js useHerb (either hero)', (t) => {
    const d = chan({ wet: 0.25 }); rustle(d, t, 0.2, 0.3, { f0: 2000, f1: 5200, n: 60, g1: 0.04 }); herbNotes(t + 0.18, H('b5 e6'), 0.1, 0.22);
  });
  def('lunarTrance', 'Her trance, moonlight in silver and green: a high shimmering chord that beats slowly, glass notes climbing through it, leaves stirring under it.', 'screen.js transform (Io’s trance begins)', (t) => {
    const d = chan({ wet: 0.5 }); [880, 1318.5, 1760].forEach((f, i) => { tone(d, 'sine', f, t, 2.4, 0.06, { swell: true, att: 0.8, rel: 1.0 }); tone(d, 'sine', f * 1.003, t, 2.4, 0.05, { swell: true, att: 1.0, rel: 1.0 }); });
    noise(d, t, 2.2, 0.06, { type: 'highpass', f: 5000, swell: true }); rustle(chan({ pan: -0.4, wet: 0.3 }), t + 0.2, 1.6, 0.08);
    H('e5 b5 e6 f#6 b6 e7').forEach((f, i) => partials(chan({ pan: -0.6 + i * 0.24, wet: 0.5 }), f, t + 0.4 + i * 0.2, RING.glass, 0.12, 1));
  });

  // ---------------------------------------------- the trance (either witch) ----------------------------------------------
  family('Trance', 'A witch’s gauge fills, and she changes. Io’s is silver-green moonlight; the Jester’s is purple.');
  def('tranceReady', 'A Trance gauge is full. Io: two glass notes rising a fourth, with a leaf’s shiver. The Jester: two of her bells, and a tick of chain.', 'screen.js apply(): the engine’s `tranceReady` event. Argument: whose', (t, who) => {
    if (who === 'jester') { bell(chan({ pan: -0.2, wet: 0.35 }), KORE[0], t, 0.26, { len: 0.8 }); bell(chan({ pan: 0.2, wet: 0.35 }), KORE[2], t + 0.11, 0.26, { len: 1.1 }); chain(chan(), t, 0.1, 0.1); return; }
    const d = chan({ wet: 0.4 }); partials(d, 987.8, t, RING.glass, 0.24, 0.7); partials(d, 1318.5, t + 0.11, RING.glass, 0.24, 1.1); rustle(d, t, 0.25, 0.08);
  }, ['io'], { 'Io': ['io'], 'The Jester': ['jester'] });
  // the swell every trance starts with: air and a note climbing, over two heartbeats
  function tranceSwell(t) {
    const d = chan({ wet: 0.35 }); whoosh(d, t, 1.0, 0.26, 400, 3200, { buf: 'pink', att: 0.85, rel: 0.12 }); tone(d, 'sine', 220, t, 1.0, 0.16, { to: 880, swell: true, att: 0.85, rel: 0.1 });
    thump(d, t, 110, 70, 0.16, 0.4); thump(d, t + 0.42, 120, 75, 0.16, 0.45);
  }
  def('tranceBegin', 'A witch steps into her trance: two heartbeats, and air and a note climbing. The music lifts with it, and comes back down when her trance ends.',
    'screen.js transform (as she begins). Arguments: who, and a function that says whether her trance is still on (the music asks it at each bar)', (t, who, still) => { tranceSwell(t); lift(still || 14, PLAN.trance); }, ['io']);
  def('tranceBurst', 'The change itself: a bright flash of sound, a thud, and light falling away.', 'screen.js transform (the flash as she changes)', (t, p) => {
    p = p || 1; const d = chan({ wet: 0.45 }); noise(d, t, 0.4, 0.7 * p, { type: 'highpass', f: 2000, att: 0.001 }); thump(d, t, 200, 60, 0.35, 0.8 * p); tone(d, 'sine', 3000, t, 0.7, 0.1 * p, { to: 500 });
  }, [0.7]);
  def('tranceShine', 'After the flash, her chord rings on. Io: glass, bright and open. The Jester: her bells, sweet and dark.', 'screen.js transform (with the flash). Argument: who', (t, who) => {
    if (who === 'jester') H('e5 g5 b5 f#6').forEach((f, i) => bell(chan({ pan: -0.6 + i * 0.4, wet: 0.5 }), f, t + i * 0.03, 0.2, { len: 2.4, strike: 0.5 }));
    else H('e5 b5 f#6 g#6').forEach((f, i) => partials(chan({ pan: -0.6 + i * 0.4, wet: 0.5 }), f, t + i * 0.03, RING.glass, 0.2, 2.2));
  }, ['io'], { 'Io': ['io'], 'The Jester': ['jester'] });

  // ------------------------------------------------ Io's summons ------------------------------------------------
  family('Summons', 'Her summons are prayers that take a moment to come: the Elderwood Guardian (a stag of living wood), Lunara (the moth goddess) and Envoi (a wyrm of folded letters with a lantern heart).');
  def('prayer', 'Io prays for a summon: three hummed notes and a breath, ending on one glass note. The tune differs for each: Lunara’s rises, the Guardian’s is low, Envoi’s falls and lifts.',
    'screen.js IO_MOVES.guardian, summonLunara, summonEnvoi, envoiMade and finaleEnding (as she begins). Argument: who she calls', (t, who) => {
      const tune = who === 'guardian' ? H('e4 g4 a4') : who === 'envoi' ? H('b4 a4 e5') : H('b4 d5 e5'), d = chan({ wet: 0.45 });
      tune.forEach((f, i) => voice(d, f, t + i * 0.27, i === 2 ? 0.6 : 0.3, 0.2, { form: OO, swell: true, att: 0.07, rel: i === 2 ? 0.35 : 0.1, vib: 5 }));
      noise(d, t, 1.0, 0.04, { buf: 'pink', f: 2200, q: 0.8, swell: true }); partials(d, tune[2] * 2, t + 0.8, RING.glass, 0.14, 1.2);
    }, ['lunara'], { 'For Lunara': ['lunara'], 'For the Guardian': ['guardian'], 'For Envoi': ['envoi'] });
  // the Elderwood Guardian
  def('guardianGrow', 'The seed splits and the stag grows: a crack, wood creaking upward three times through rustling leaves, then the stag’s call: a low, two-note bell of a voice.', 'screen.js IO_MOVES.guardian (the stag takes shape)', (t) => {
    const d = chan({ wet: 0.3 }); knock(d, t, 420, 0.5, 0.1); noise(d, t, 0.04, 0.4, { f: 2400, q: 1, att: 0.001 });
    [0, 1, 2].forEach((i) => creak(chan({ pan: (i - 1) * 0.4, wet: 0.25 }), t + 0.1 + i * 0.3, 0.34, 0.16, { f: 420 + i * 200, f1: 700 + i * 320, r0: 16 + i * 6, r1: 40 + i * 14 }));
    rustle(chan({ wet: 0.25 }), t + 0.1, 1.1, 0.16, { rise: true });
    const v = chan({ wet: 0.5 }), form = [[520, 4, 1], [1100, 6, 0.5], [2300, 6, 0.12]];
    voice(v, 196, t + 1.15, 0.4, 0.3, { form, to: 262, glide: 0.15, swell: true, att: 0.06, rel: 0.1 }); voice(v, 262, t + 1.5, 0.75, 0.32, { form, to: 233, swell: true, att: 0.05, rel: 0.5, vib: 5 });
  });
  def('guardianCharge', 'The stag charges: hooves of wood at a gallop, leaves streaming behind, the air rushing up.', 'screen.js IO_MOVES.guardian (it charges)', (t) => {
    [0, 0.09, 0.2, 0.36, 0.45, 0.56, 0.7, 0.78].forEach((x, i) => { const d = chan({ pan: -0.5 + i * 0.13, wet: 0.15 }); knock(d, t + x, 150 + (i % 3) * 22, 0.5, 0.1); noise(d, t + x, 0.03, 0.3, { type: 'lowpass', f: 900, att: 0.002 }); });
    const d = chan({ wet: 0.2, pan: -0.4, panTo: 0.5, panT: 0.9 }); whoosh(d, t, 0.95, 0.24, 500, 2400, { att: 0.8, rel: 0.12 }); rustle(d, t, 0.9, 0.14, { rise: true });
  });
  def('guardianBurst', 'The stag strikes and bursts into vines: a great crack of wood, a deep thud, leaves flying, vines creaking as they take hold.', 'screen.js IO_MOVES.guardian (the blow)', (t, p) => {
    p = p || 1; const d = chan({ wet: 0.35 }); knock(d, t, 190, 0.8 * p, 0.3); knock(d, t + 0.012, 310, 0.5 * p, 0.2); noise(d, t, 0.1, 0.7 * p, { f: 1800, q: 0.7, att: 0.001 }); thump(d, t, 140, 40, 0.5, 0.8 * p);
    rustle(chan({ wet: 0.3 }), t + 0.02, 0.7, 0.3 * p, { n: 50 }); for (let i = 0; i < 5; i++) knock(chan({ pan: rnd(-0.6, 0.6), wet: 0.2 }), t + rnd(0.08, 0.5), rnd(400, 900), 0.2 * p, 0.06);
    creak(chan({ pan: 0.3, wet: 0.25 }), t + 0.3, 0.5, 0.1 * p, { f: 700, f1: 500, r0: 40, r1: 16 });
  }, [1.3]);
  // Lunara, the moth goddess

  // ------------------------------------------- Pip's sword: steel (Coven sound.js: blade, bladeSwing, bladeHit) -------------------------------------------
  family('Steel', 'Pip’s short sword: the shing as it leaves the scabbard, its swing, and the clang when it lands.');
  def('blade', 'A plain bright "shing" of a blade.', 'spellbook.js (Envoi Io’s Crescent and Moonsteel); here: Pip draws his sword', (t) => {
    const d = chan({ wet: 0.3 }); fm(d, 1900, 1.41, 1, t, 0.4, 0.14, { to: 2600, idx1: 0.1 }); noise(d, t, 0.15, 0.3, { type: 'highpass', f: 5500, att: 0.01 });
  });
  def('bladeSwing', 'A blade swings: a hard bright swish with steel singing in it.', 'screen.js counterBlow, halMelee (Halcyon’s swing); here: Pip’s cuts', (t) => {
    const d = chan({ wet: 0.2, pan: -0.4, panTo: 0.4, panT: 0.18 }); whoosh(d, t, 0.17, 0.44, 3000, 7500, { q: 1.2 }); fm(d, 1850, 1.41, 0.8, t, 0.32, 0.06, { idx1: 0.1 });
  });
  def('bladeHit', 'A blade lands: a clang of steel, a hard thud, and a light ringing for a moment.', 'screen.js counterBlow and halHitFx (Halcyon’s blows); here: Pip’s cuts land', (t, p) => {
    p = p || 1; const d = chan({ wet: 0.35 }); partials(d, 880 * rnd(0.97, 1.03), t, RING.steel, 0.14 * p, 0.55); noise(d, t, 0.05, 0.8 * p, { type: 'highpass', f: 2200, att: 0.001 }); thump(d, t, 160, 60, 0.18, 0.8 * p);
    tone(d, 'sine', 1318.5, t, 0.5, 0.06 * p); tone(d, 'sine', 1323, t, 0.5, 0.06 * p);
  }, [1.2]);

  // ------------------------------------------- Pip's spells: sounds borrowed from Coven (sound.js), as they are there -------------------------------------------
  family('Pip’s spells', 'Pip’s spells borrow their sounds from Coven, like his moves: a rush of light, sparks, a falling moon, a quill, glass, a sip.');
  def('wellSurge', 'Light bursts up out of the well: a rush upward and a soft deep thud.', 'Coven screen.js summonLunara; here: Tide Edge, the foxfire takes his blade', (t, p) => {
    p = p || 1; const d = chan({ wet: 0.35 }); whoosh(d, t, 0.7, 0.5 * p, 300, 4200, { buf: 'pink', att: 0.5, rel: 0.2 }); thump(d, t, 130, 50, 0.4, 0.6 * p);
  }, [0.6]);
  def('lanternSpark', 'Two bells and a bright spit of fire.', 'Coven screen.js summonEnvoi; here: Starfall Cut’s sparks and Pilfer’s catch', (t) => {
    bell(chan({ pan: -0.3, wet: 0.3 }), KORE[1], t, 0.3, { len: 0.7 }); bell(chan({ pan: 0.3, wet: 0.3 }), KORE[3], t + 0.05, 0.28, { len: 0.7 });
    const d = chan({ wet: 0.2 }); fm(d, 900, 3.1, 4, t + 0.06, 0.22, 0.16, { to: 3600, idx1: 0.5 }); for (let i = 0; i < 6; i++) noise(d, t + 0.06 + i * rnd(0.01, 0.04), 0.012, 0.3, { type: 'highpass', f: rnd(3000, 7000), att: 0.001 });
  });
  def('moonfallDrop', 'The moon comes down: a long falling whistle that grows, and the ground beginning to rumble.', 'Coven screen.js lunaraStrike; here: Starfall Cut', (t) => {
    const d = chan({ wet: 0.4 }); tone(d, 'sine', 2600, t, 1.5, 0.16, { to: 280, swell: true, att: 1.3, rel: 0.1 }); tone(d, 'triangle', 1300, t, 1.5, 0.08, { to: 140, swell: true, att: 1.3, rel: 0.1 });
    whoosh(d, t, 1.5, 0.3, 4000, 500, { buf: 'pink', att: 1.3, rel: 0.1 }); noise(d, t, 1.5, 0.8, { buf: 'brown', type: 'lowpass', f: 300, swell: true, att: 1.35, rel: 0.1 });
  });
  def('moonfallImpact', 'The moon lands: a deep slam, a white crack, and glass breaking everywhere.', 'Coven screen.js lunaraStrike; here: Starfall Cut lands', (t, p) => {
    p = p || 1; const d = chan({ wet: 0.55 }); thump(d, t, 120, 30, 0.9, 0.9 * p); tone(d, 'sawtooth', 220, t, 0.5, 0.2 * p, { to: 55 });
    noise(d, t, 0.7, 0.9 * p, { type: 'lowpass', f: 5000, to: 200, att: 0.002 }); noise(d, t, 0.2, 0.5 * p, { type: 'highpass', f: 3000, att: 0.001 });
    for (let i = 0; i < 12; i++) partials(chan({ pan: rnd(-0.9, 0.9), wet: 0.5 }), rnd(1800, 5200), t + rnd(0, 0.45), RING.glass, 0.1 * p, 0.5);
  }, [1.5]);
  def('fateWrite', 'A quill’s quick scratch and one small gold bell.', 'Coven sound.js (a spare); here: Chart, the map is drawn', (t) => {
    const d = chan({ wet: 0.2 }); noise(trem(d, 38, 0.9, t, 0.22, 'square'), t, 0.22, 0.25, { f: 3600, to: 4800, q: 2.5, swell: true, att: 0.03, rel: 0.08 }); jingle(d, t + 0.2, 0.28, 3136);
  });
  def('shardHit', 'Glass cracking, a small hard knock.', 'Coven screen.js crownShards; here: Chart, the pane breaks', (t, p) => {
    p = p || 1; const d = chan({ pan: rnd(-0.4, 0.4), wet: 0.3 }); noise(d, t, 0.03, 0.8 * p, { type: 'highpass', f: 4000, att: 0.001 }); partials(d, rnd(2600, 3300), t, RING.glass, 0.2 * p, 0.2); thump(d, t, 200, 90, 0.1, 0.5 * p);
  }, [0.8]);
  def('wispSip', 'A short hollow slurp.', 'Coven screen.js WISP_MOVES.cling; here: Pilfer, the thing he takes flies to him', (t, p) => {
    p = p || 1; const d = chan({ wet: 0.25 }); whoosh(d, t, 0.13, 0.5 * p, 500, 1700, { q: 3, att: 0.1, rel: 0.02 }); hollow(d, 600, t, 0.14, 0.3 * p, { to: 800, att: 0.02, rel: 0.08, vib: 0 });
  }, [0.6]);

  const sfx = new Proxy(RAW, { get: (o, k) => (...a) => {
    if (!ctx || muted) return;
    if (typeof o[k] !== 'function') { missing.add(String(k)); return; }
    lvl = LEVEL[k] || 1;
    try { o[k](ctx.currentTime, ...a); } catch (e) { errors.push(String(k) + ': ' + e.message); }
    lvl = 1;
  } });
  function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : MASTER, ctx.currentTime, 0.05); }
  return { init, sfx, play: (name, ...a) => sfx[name](...a), setMuted, get muted() { return muted; }, get ready() { return !!ctx; }, get context() { return ctx; }, names: Object.keys(RAW), catalog, missing, errors };
}
