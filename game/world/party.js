// party.js: Kore leads, Io and Pip follow along her trail (FF9 style), on Eleven Altars' real ground.
// ES module; three.js, the hero maker and the land are handed in, so this file has no imports.
//
// Each hero is game/room/hero.js (her model, her idle, walk and jog/run blended by speed, springs on cloth, tail and ears).
// This file only decides where each one goes:
//   - Kore goes where the stick says. Her speed: a gentle push walks, a full push runs.
//   - Kore leaves a trail of points as she walks. Io walks to the point 1.7 m back along the trail, Pip to 3.4 m back,
//     so they go round the same rocks she did, and stop in a line when she stops. No pathfinding is needed.
//   - They never stand inside each other (a soft push keeps 0.8 m between any two), and nobody walks into a tree, a wall
//     or deep water (the land's own collision: world.collide, solids.push, the edge wall).
//   - A follower left more than 20 m behind (stuck behind a rock) reappears on the trail in a puff of light.
//
//   const party = await makeParty(THREE, { makeHero, heroDeps, land, heroes: [{ name, glb, anims, springs, walk, jog }] })
//   each frame: party.update(dt, { x, z, m } (a direction on the ground and how hard the stick is pushed))
export async function makeParty(THREE, { makeHero, heroDeps, land, heroes, opts = {} }) {
  const RUN = opts.runSpeed || 3.2, SPACING = opts.spacing || 1.7, MIN_GAP = opts.minGap || 0.8;
  const members = [];
  for (const H of heroes) {
    const hero = await makeHero(THREE, { ...heroDeps, springs: H.springs }, { glb: H.glb, anims: H.anims },
      { walkSpeed: H.walk, jogSpeed: H.jog, jogRate: 1.5, fix: false, radius: 0.3, height: H.height });
    hero.model.traverse((o) => { if (o.isMesh) { o.castShadow = false; if (opts.toneMapped === false) o.material.toneMapped = false; } });
    members.push({ name: H.name, hero, root: hero.root, pos: hero.root.position, y: 0, vy: 0, stuck: 0, lastD: 0 });
  }
  const lead = members[0];
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // the ground under a point: the land, or a structure's floor (a stair, a bridge, the observatory floor)
  function groundAt(x, z, y) {
    let g = land.world.h(x, z);
    const sf = land.solids.floor(x, y + 0.01, z, 0.55, 2.5);
    if (sf !== null && sf > g) g = sf;
    return g;
  }
  const deep = (x, z) => land.world.h(x, z) < land.WL - 0.9 && !(land.solids.floor(x, land.WL + 2, z, 0.55, 4) > land.WL - 0.9);
  // the walk map handed to hero.js: where a step from here to (nx, nz) really ends up
  function walker(m) {
    const p = new THREE.Vector3(), fake = { pos: p, ground: true, vy: 0 };
    return {
      resolve(nx, nz, r) {
        if (deep(nx, nz) && !deep(m.pos.x, m.pos.z)) { nx = m.pos.x; nz = m.pos.z; }    // the shore: wade in to the knees, no deeper
        p.set(nx, m.y, nz);
        if (land.edges) land.edges.step(fake, land.dt || 0, null);                       // the valley's rim: a wall on foot
        land.world.collide(p, r);                                                        // trees and rocks
        land.solids.push(p, r, 1.6);                                                     // towers, walls, the cave
        return [p.x, p.z];
      }
    };
  }
  for (const m of members) m.walk = walker(m);

  // the trail: Kore's footsteps, newest first, one point every 0.12 m of walking, about 40 m long
  const trail = [];
  function dropCrumb(force) {
    const p = lead.pos, t0 = trail[0];
    if (force || !t0 || Math.hypot(p.x - t0.x, p.z - t0.z) > 0.12) { trail.unshift({ x: p.x, z: p.z, y: lead.y }); if (trail.length > 340) trail.pop(); }
  }
  // the point `back` metres behind Kore along her trail
  function trailPoint(back) {
    let px = lead.pos.x, pz = lead.pos.z, left = back;
    for (const c of trail) {
      const d = Math.hypot(c.x - px, c.z - pz);
      if (d >= left) { const k = left / d; return { x: px + (c.x - px) * k, z: pz + (c.z - pz) * k }; }
      left -= d; px = c.x; pz = c.z;
    }
    return { x: px, z: pz };
  }

  function settle(m, dt) {
    const g = groundAt(m.pos.x, m.pos.z, m.y);
    if (g < m.y - 0.6) { m.vy -= 20 * dt; m.y = Math.max(g, m.y + m.vy * dt); }       // stepped off a ledge: fall
    else { m.y = g < m.y ? g : m.y + (g - m.y) * Math.min(1, dt * 18); m.vy = 0; }  // walk down at once, up a step smoothly
    if (m.y < g) m.y = g;
    m.pos.y = m.y;
  }
  function place(x, z, yaw = 0) {
    trail.length = 0;
    members.forEach((m, i) => {
      const bx = x - Math.sin(yaw) * SPACING * i, bz = z - Math.cos(yaw) * SPACING * i;
      m.hero.place(bx, bz, yaw); m.y = groundAt(bx, bz, land.world.h(bx, bz) + 1); m.pos.y = m.y; m.vy = 0;
    });
    for (let i = 60; i >= 0; i--) { trail.unshift({ x: x - Math.sin(yaw) * i * 0.12, z: z - Math.cos(yaw) * i * 0.12, y: lead.y }); }
  }
  let poof = null;
  function update(dt, stick) {
    land.dt = dt;
    // Kore: the stick's direction, at the speed its push asks for
    const m = stick.m;
    const speed = m < 0.12 ? 0 : m < 0.7 ? 0.6 + 0.6 * sm(0.12, 0.7, m) : 1.2 + (RUN - 1.2) * sm(0.7, 1, m);
    lead.hero.update(dt, { x: stick.x, z: stick.z, m, speed }, lead.walk);
    settle(lead, dt);
    dropCrumb();
    const leadSpeed = lead.hero.state.speed;
    // the followers: each to her own point on the trail
    members.forEach((f, i) => {
      if (i === 0) return;
      const T = trailPoint(SPACING * i), dx = T.x - f.pos.x, dz = T.z - f.pos.z, d = Math.hypot(dx, dz);
      const toLead = Math.hypot(lead.pos.x - f.pos.x, lead.pos.z - f.pos.z);
      // left far behind or stuck: reappear on the trail
      f.stuck = d > 3 && d >= f.lastD - 0.01 ? f.stuck + dt : 0; f.lastD = d;
      if (toLead > 20 || f.stuck > 2.5) {
        f.hero.place(T.x, T.z, lead.hero.state.yaw); f.y = groundAt(T.x, T.z, lead.y + 1); f.pos.y = f.y; f.stuck = 0;
        if (poof) poof(f.pos); return;
      }
      let want = d < 0.12 && leadSpeed < 0.05 ? 0 : Math.min(RUN * 1.15, leadSpeed * 0.9 + d * 2.4);
      if (d < 0.05) want = 0;
      const k = d > 1e-4 ? 1 / d : 0;
      if (want > 0.05) f.hero.update(dt, { x: dx * k, z: dz * k, m: 1, speed: want }, f.walk);
      else {
        f.hero.state.face = Math.atan2(lead.pos.x - f.pos.x, lead.pos.z - f.pos.z);    // standing: turn to look at Kore
        f.hero.update(dt, { x: 0, z: 0, m: 0 }, f.walk);
      }
    });
    // nobody stands inside anybody: push followers apart (Kore is never pushed)
    for (let i = 0; i < members.length; i++) for (let j = i + 1; j < members.length; j++) {
      const a = members[i], b = members[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
      if (d >= MIN_GAP || d < 1e-5) continue;
      const push = (MIN_GAP - d), nx = dx / d, nz = dz / d;
      const move = (m, s) => { const [x, z] = m.walk.resolve(m.pos.x + nx * s, m.pos.z + nz * s, 0.3); m.pos.x = x; m.pos.z = z; };
      if (i === 0) move(b, push); else { move(a, -push / 2); move(b, push / 2); }
    }
    for (let i = 1; i < members.length; i++) settle(members[i], dt);
  }
  return { members, lead, trail, update, place, trailPoint, set onPoof(f) { poof = f; }, runSpeed: RUN };
}
