/* The figures quoted in "How much is luck" (view "The tablet", open questions), under the default rules.
   node tools/simulate.js [games]   20,000 games a line by default; a minute or two */
const E = require('../src/engine.js'), N = +process.argv[2] || 20000, rnd = n => Math.floor(Math.random() * n);
function game(g, levels, first) {
  let s = E.start(g, first), turns = 0, idle = 0;
  while (s.ph !== 'over') {
    if (s.ph === 'roll') { turns++; s = E.rolled(s, E.cast(s, rnd).v); }
    const c = E.choose(s, levels[s.t]);
    if (c.m) s = E.play(s, c.m)[0];
    else if (c.ox) { const n = E.oxed(s, rnd(2) === 1); if (n) s = n; else { s = E.pass(s); idle++; } }
    else { s = E.pass(s); idle++; }
  }
  return { won: s.w === 0, turns, idle };
}
const NAME = { ur: 'Board from Ur', bm: 'Game of the tablet' };
for (const [g, levels, what] of [['ur', [2, 1], 'sensible against careless'], ['bm', [2, 1], 'sensible against careless'], ['bm', [2, 2], 'sensible against sensible']]) {
  let won = 0, turns = 0, idle = 0;
  for (let i = 0; i < N; i++) { const r = game(g, levels, i % 2); won += r.won; turns += r.turns; idle += r.idle; }
  console.log(`${NAME[g]}, ${what}: first side wins ${(100 * won / N).toFixed(1)}%, ${(turns / N).toFixed(0)} turns a game, ${(100 * idle / turns).toFixed(1)}% of turns move nothing`);
}
