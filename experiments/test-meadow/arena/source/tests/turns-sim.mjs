// sim2.mjs: the arena's three fights as the page sets them (level 10, Io and Kore, every flag on), N each, three play styles
import path from 'path'; import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const R = process.env.COVEN_COPY ? process.env.COVEN_COPY + '/game' : '/home/claude/work/arena/coven/game';
for (const f of ['battle/rules', 'battle/engine', 'battle/sim', 'encounters/words', 'encounters/slots']) require(path.join(R, f + '.js'));
const S = globalThis.BattleSim, E = globalThis.BattleEngine;
S.setParty(['io', 'jester']);
const L = 10, N = +(process.env.N || 500);
const FIGHTS = {
  pair: [{ id: 'swarmling', hpMul: 2 }, { id: 'swarmling', hpMul: 2 }],
  mixed: [{ id: 'swarmling' }, { id: 'wraith' }, { id: 'wisp' }],
  tough: [{ id: 'heavyOne', hpMul: 1.6, dmgMul: 2 }],
};
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
for (const [name, foes] of Object.entries(FIGHTS)) for (const pol of ['careless', 'sensible', 'expert']) {
  let win = 0, menus = [], io = [], ko = [], mins = [];
  for (let i = 0; i < N; i++) {
    const rand = E.rng(i * 2654435761 + 97);
    const B = E.create({ seed: i + 1, party: [{ id: 'io', level: L }, { id: 'jester', level: L }], foes: foes.map((f) => Object.assign({ level: L }, f)), flags: { party: true, refit: true, envoi: true, stoop: true, charge: true }, herbs: {}, ends: { canFlee: true } });
    let s, m = 0, a = 0, b = 0, g = 0;
    while ((s = B.turn()).type !== 'end') { if (s.type === 'choose') { m++; if (s.unit.id === 'io') a++; else b++; const [id, t] = S.POLICIES[pol](B, s, rand); B.choose(id, t); } if (++g > 20000) break; }
    const r = B.result(); if (r.outcome === 'win') win++; menus.push(m); io.push(a); ko.push(b); mins.push((r.time + m * 1.5) / 60);
  }
  console.log(name.padEnd(6), pol.padEnd(9), 'won ' + Math.round(win / N * 100) + '%', ' turns: both ' + med(menus) + ', Io ' + med(io) + ', Kore ' + med(ko), ' minutes ' + med(mins).toFixed(1));
}
