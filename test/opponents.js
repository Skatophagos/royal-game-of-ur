/* The opponents: each must keep its habit in every position, give only legal answers, and finish its games.
   Then how strong each is against the plain player, which the page shows as one to three marks. */
const E = require('../src/engine.js');
let seed = 20261229; const rnd = n => { let t = seed = seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) % n; };
const frac = () => rnd(1e6) / 1e6, bad = [], fail = (...a) => { if (bad.length < 12) bad.push(a.join(' ')); };
const same = (a, b) => a.i === b.i && a.from === b.from && a.to === b.to && a.cap === b.cap;
function game(g, o, A, B, first, look) {
  let s = E.start(g, first, o), t = 0; const who = [A, B], k = [0, 0];
  while (s.ph !== 'over' && t < 60000) {
    if (s.ph === 'roll') { s = E.rolled(s, E.cast(s, rnd).v); t++; continue; }
    const me = s.t, ctx = { lost: k[1 - me], took: k[me] }, ms = E.moves(s, s.d), c = E.chooseAs(s, who[me], ctx, frac);
    if (c.m) { if (!ms.some(m => same(m, c.m))) fail(who[me], 'played a move that is not allowed'); }
    else if (c.ox) { if (s.ph !== 'ox') fail(who[me], 'threw the ox bone out of turn'); }
    else if (!c.pass || ms.length && s.ph === 'move') fail(who[me], 'passed with a move to make');
    if (look) look(s, who[me], ms, c, ctx);
    if (c.m) { if (c.m.cap >= 0) k[me]++; s = E.play(s, c.m)[0]; } else if (c.ox) s = E.oxed(s, rnd(2) === 1) || E.pass(s); else s = E.pass(s);
  }
  if (s.ph !== 'over') fail(A, 'against', B, 'no end after', t, 'throws', g, JSON.stringify(o));
  return { w: s.w, t, k };
}
const seen = {}, count = k => { seen[k] = (seen[k] || 0) + 1; };
let riskSafe = 0, riskPlain = 0;
function habits(s, id, ms, c, ctx) {
  if (!ms.length || !c.m) return;
  const R = E.rules(s), m = c.m, t = s.t, caps = ms.filter(x => x.cap >= 0);
  if (id === 'assur' && caps.length) { count('assur could take'); if (m.cap < 0) fail('Ashurbanipal did not take'); else if (s.p[1 - t][m.cap] < Math.max(...caps.map(x => s.p[1 - t][x.cap]))) fail('Ashurbanipal took a lesser piece'); }
  if (id === 'eanasir') { const r = ms.filter(x => x.to < R.end && R.ros.includes(x.to)); if (r.length) { count('eanasir could reach a rosette'); if (!r.some(x => same(x, m))) fail('Ea-nasir passed a rosette by'); } }
  if (id === 'shulgi') { count('shulgi moved'); if (m.from < Math.max(...ms.map(x => x.from))) fail('Shulgi moved a piece that was not in front'); }
  if (id === 'hammurabi' && caps.length) { const owed = ctx.lost > ctx.took;
    if (owed) { count('hammurabi was owed'); if (m.cap < 0) fail('Hammurabi let a debt stand'); } else if (caps.length < ms.length) { count('hammurabi was not owed'); if (m.cap >= 0) fail('Hammurabi took first'); } }
  if (id === 'gilgamesh' && s.g === 'ur') { const p = E.choose(s, 2).m; riskSafe += E.risk(E.play(s, m)[0], 1 - t); riskPlain += E.risk(E.play(s, p)[0], 1 - t); count('gilgamesh moved'); }
}
const ids = Object.keys(E.FOES);
for (const o of [{}, { route: 'masters', dice: '3' }, { route: 'murray', n: 5, exit: 'any' }, { dice: 'bell', safe: 0 }, { again: 0, n: 5 }]) for (const id of ids) for (let i = 0; i < 14; i++) game('ur', o, id, ids[rnd(ids.length)], i % 2, habits);
for (const o of [{}, { dice: 'sum' }, { sw: 'wild', order: 'free', oxno: 'keep' }, { stake: 'none', safe: 0 }]) for (const id of ids) for (let i = 0; i < 8; i++) game('bm', o, id, ids[rnd(ids.length)], i % 2, habits);
if (E.chooseAs(E.rolled(E.start('ur', 0), 2), 'nobody').m === undefined) fail('an unknown name got no answer');
for (const k of ['assur could take', 'eanasir could reach a rosette', 'shulgi moved', 'hammurabi was owed', 'hammurabi was not owed', 'gilgamesh moved']) if (!(seen[k] > 200)) fail('too few cases:', k, seen[k]);
if (!(riskSafe < .8 * riskPlain)) fail('Gilgamesh leaves as much at risk as the plain player', riskSafe.toFixed(0), riskPlain.toFixed(0));
console.log(Object.entries(seen).map(([k, v]) => `${k} ${v}`).join(', '));
console.log(`at risk after a move, in houses: Gilgamesh ${(riskSafe / seen['gilgamesh moved']).toFixed(2)}, the plain player ${(riskPlain / seen['gilgamesh moved']).toFixed(2)}`);
if (process.argv.includes('--strength')) { const N = 1500;
  for (const id of ids) { let w = 0, T = 0, c = 0, l = 0; for (let i = 0; i < N; i++) { const r = game('ur', {}, id, 'scribe', i % 2); w += r.w === 0; T += r.t; c += r.k[0]; l += r.k[1]; }
    console.log(id.padEnd(10), 'wins', (100 * w / N).toFixed(0).padStart(2) + '% against the scribe;', Math.round(T / N), 'throws; takes', (c / N).toFixed(1) + ', loses', (l / N).toFixed(1)); } }
console.log(bad.length ? bad.join('\n') : 'opponents: no problems'); process.exit(bad.length ? 1 : 0);
