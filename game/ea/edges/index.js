// Region edges: where a region ends (docs/slips/edges.md). One module the game uses with a few lines (README.md):
//   edges = new Edges({ scene, world, U, quality }); await edges.build(prog);   // after the valley is built
//   edges.step(w, dt, want)        in stepWitch, in place of the old "rim's crest is the edge of the world" line
//   edges.update(dt, player, camera.position)   in the loop, after the camera has moved
// It brings: the wind in the air (pushes back, harder the further out), the wind seen (streaming leaves and mist),
// the far land past the rim (the real Aethermoor at low detail), and the airship call when you push hard against it.
import { makeRegion } from './region.js';
import { WindFX, pushAt } from './wind.js';
import { FarLand } from './farland.js';
import { AirshipPrompt } from './prompt.js';
import { FARLAND } from './farland_data.js';
import { PLACES } from './places.js';
import { footPush } from './wallkit.js';
import * as THREE from 'three';
import { edgeD, WL } from '../world.js';

const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const SEAM = 1.03; // the far land takes over from the valley's own ground just past the rim's crest

export class Edges {
  // o: { scene, world, U, quality: 'phone' | 'laptop' | 'ultra', place: 'home', farLand: true }
  constructor(o) {
    this.o = o; this.t = 0; this.state = { d: 0, push: 0, out: 0 }; this.pushT = 0; this.cool = 0; this.choices = [];
    this.onAirship = null; window.__E = this;
  }
  async build(progress) {
    const o = this.o, place = PLACES[o.place || 'home'], q = o.quality || 'laptop';
    if (progress) await progress('Raising the wind at the edge', 0.95);
    // the home valley's distance to its border is world.js's edgeD: 0 in the middle, 1 at the rim's crest
    const reg = this.region = makeRegion({ id: place.id, name: place.name, dist: place.id === 'home' ? edgeD : place.dist, style: place.style, wind: place.wind, walls: place.walls, foot: place.foot });
    const world = o.world;
    if (o.farLand !== false) {
      this.far = new FarLand({ scene: o.scene, region: reg, data: FARLAND, U: o.U, innerH: (x, z) => world.h(x, z), seam: SEAM, quality: q });
      await this.far.build();
      this.adaptValley();
    }
    this.fx = new WindFX({ scene: o.scene, region: reg, U: o.U, groundAt: (x, z) => world.h(x, z), count: { phone: 700, laptop: 1500, ultra: 2400 }[q] || 1500 });
    this.prompt = new AirshipPrompt();
    this.prompt.onChoice = yes => {
      this.choices.push({ yes, t: Math.round(this.t * 10) / 10 }); this.cool = yes ? 60 : 25; this.pushT = 0;
      if (this.onAirship) this.onAirship(yes);
      window.dispatchEvent(new CustomEvent('edges:airship', { detail: { yes } }));
    };
    this.fog0 = o.U.uFogDensity.value; this.sfog0 = o.scene.fog ? o.scene.fog.density : 0;
    this.tris = (this.far ? this.far.tris : 0) + this.fx.tris;
  }
  // past the crest the valley's own ground (a high shelf out to the 2 km square) is lowered under the far land, and its
  // grass cleared, so the rim's outer side falls away to the sea as it does on the map. world.js itself is untouched:
  // this reshapes the built valley (its height map, the height picture the shaders read, and the ground's sheet).
  adaptValley() {
    const w = this.o.world, far = this.far, t = w.terrain; if (!t || !w.HM) return;
    const HM = w.HM, N = Math.round(Math.sqrt(HM.length)), half = 1000, step = 2000 / (N - 1);
    // what the wind holds her up to, out past the wall: the crest's height on that side (kept before the change)
    this.crestT = this.region.contour(1.0, 360).map((r, i) => { const a = i / 360 * Math.PI * 2; return w.h(Math.cos(a) * r, Math.sin(a) * r); });
    const hTex = this.o.U.uH.value, half16 = hTex && hTex.image.data instanceof Uint16Array ? hTex.image.data : null;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -half + i * step, z = -half + j * step, d = edgeD(x, z); if (d <= SEAM) continue;
      const k = sm(SEAM, SEAM + 0.015, d), ix = j * N + i;
      HM[ix] = HM[ix] * (1 - k) + Math.max(far.heightAt(x, z) - 2.5, WL + 0.4) * k;   // never below the water line: the lake's sheet stays away
      if (half16) half16[ix] = THREE.DataUtils.toHalfFloat(HM[ix]);
      const b = ix * 4; w.BM[b] = 0; w.BM[b + 2] = 0;                                 // no grass or flowers out here
    }
    if (hTex) hTex.needsUpdate = true; if (this.o.U.uB.value) this.o.U.uB.value.needsUpdate = true;
    const p = t.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (edgeD(x, z) > SEAM - 0.005) p.setY(i, w.h(x, z)); }
    p.needsUpdate = true; t.geometry.computeVertexNormals();
    if (w.td) { const T = w.TILE, n = w.TN; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (edgeD(-half + (i + 0.5) * T, -half + (j + 0.5) * T) > 1.0) { w.td[j * n + i] = 0; w.tf[j * n + i] = 0; } }
  }
  crestH(x, z) { const T = this.crestT; if (!T) return -1e9; const n = T.length; let f = ((Math.atan2(z, x) / (Math.PI * 2)) % 1 + 1) % 1 * n; const i = f | 0, t = f - i; return T[i] * (1 - t) + T[(i + 1) % n] * t; }
  // what she stands on or floats over out here
  groundAt(x, z) { const h = this.o.world.h(x, z); return this.far && this.region.dist(x, z) > SEAM ? Math.max(h, this.far.ground(x, z)) : h; }
  // in stepWitch, in place of the old crest line: on foot she stops at the wall; in the air the wind pushes her back
  step(w, dt, want) {
    const reg = this.region, wind = reg.wind, P = w.pos;
    let d = reg.dist(P.x, P.z);
    const toward = target => { for (let k = 0; k < 3 && d > target; k++) { const g = reg.grad(P.x, P.z); const s = (d - target) / g.per; P.x -= g.x * s; P.z -= g.z * s; d = reg.dist(P.x, P.z); } };
    if (w.ground) {
      // weather and water walls (sandstorm, whiteout, currents) walk her back the way the wind does in the air
      const fp = reg.walls.length ? footPush(reg, d, this.o.world.h(P.x, P.z) < WL - 0.9) : 0;
      if (fp > 0) { const g = reg.grad(P.x, P.z); P.x -= g.x * fp * dt; P.z -= g.z * fp * dt; d = reg.dist(P.x, P.z); }
      if (d > reg.foot) toward(reg.foot); if (want) this.track(d, fp, want, w); return;
    }
    const push = pushAt(d, wind, this.t);
    if (push > 0) { const g = reg.grad(P.x, P.z); P.x -= g.x * push * dt; P.z -= g.z * push * dt; d = reg.dist(P.x, P.z); }
    if (d > wind.hard) toward(wind.hard);                       // the last hard limit, far inside the wind
    if (d > reg.foot) {                                         // out over the wall the wind holds her up at the crest's height: she never lands out here
      const floor = Math.max(this.groundAt(P.x, P.z), this.crestH(P.x, P.z)) + 3;
      if (P.y < floor + 3) w.vy = Math.max(w.vy, (floor + 3 - P.y) * 2.5);
      if (P.y < floor) P.y = floor;
    }
    if (want) this.track(d, push, want, w);
  }
  track(d, push, want, w) {
    this.state.d = d; this.state.push = push; this.state.air = !w.ground;
    const g = this.region.grad(w.pos.x, w.pos.z), wl = Math.hypot(want.x, want.z);
    this.state.out = wl > 1e-3 ? (want.x * g.x + want.z * g.z) / wl : 0; this.state.want = wl;
  }
  // every frame after the camera moved: the wind's look, the haze, the airship call
  update(dt, player, cam) {
    this.t += dt; this.cool -= dt;
    const fx = this.fx.update(dt, cam, this.t);
    // the haze thins when you are up on the rim or high in the air, so you can see out over the sea
    const k = 1 - 0.55 * Math.max(sm(0.84, 1.0, fx.d), sm(150, 420, cam.y));
    this.o.U.uFogDensity.value = this.fog0 * k; if (this.o.scene.fog) this.o.scene.fog.density = this.sfog0 * k;
    // pushing hard against the wind for a moment brings up "Call the airship?"
    const s = this.state, hard = !player.ground && s.d > 1.12 && s.out > 0.55 && s.want > 2;
    this.pushT = hard ? this.pushT + dt : Math.max(0, this.pushT - dt * 0.5);
    if (!this.prompt.open && this.pushT > 1.0 && this.cool <= 0) { this.prompt.show(); this.asked = (this.asked || 0) + 1; this.shownAt = this.t; }
    if (this.prompt.open) { if (s.d < 1.0 || player.ground) this.awayT = (this.awayT || 0) + dt; else this.awayT = 0; if (this.awayT > 2) { this.prompt.hide(); this.awayT = 0; } }
  }
  // the numbers for the report: the push in metres a second at the crest and further out (no gusts)
  numbers() {
    const w = this.region.wind, at = d => Math.round(pushAt(d, { ...w, gust: 0 }) * 10) / 10;
    const r = lv => Math.round(this.region.contour(lv, 10)[0]);
    return { crest: at(1.0), out10: at(1.1), out25: at(1.25), out50: at(1.5), hard: w.hard, start: w.start, crestR: r(1.0), hardR: r(w.hard), farTris: this.far ? this.far.tris : 0, windTris: this.fx.tris };
  }
}
