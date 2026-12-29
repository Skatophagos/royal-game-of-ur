// records in cuneiform: every game that test/records.js would play, written in signs and read back
const E = require('../src/engine.js'), Rec = require('../src/record.js'), Akk = require('../src/akkad.js');
let seed = 7, bad = 0, games = 0; const rnd = n => { let t = seed = seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) % n; }, J = JSON.stringify;
const no = (...a) => { if (++bad < 12) console.log('!!', ...a); };
for (let n = 0; n < 60; n++) if (Akk.un(Akk.num(n)) !== n) no('numeral', n);
const seen = new Set();
for (const g of ['ur', 'bm']) for (const k of [null, ...Object.keys(E.OPTS[g])]) for (const v of k ? E.OPTS[g][k] : [0]) for (let i = 0; i < 12; i++) {
  const o = E.norm(g, k ? { [k]: v } : {}), r = ['LD'[rnd(2)]], stop = i % 4 ? 9e3 : 20 + rnd(60); let s = E.start(g, +(r[0] === 'D'), o);
  while (s.ph !== 'over' && r.length < stop) { const a = Rec.options(s), q = a[rnd(a.length)]; r.push(q); s = Rec.step(s, q).s; }
  const x = Rec.whole({ g, o, r, kind: rnd(5), day: 1 + rnd(9000), names: i % 3 ? ['', ''] : ['Ea-nāṣir', 'Nanni | son'], notes: { 0: 'before | all' } }); const ws = Rec.run(x).words; if (ws.length) x.notes[ws[rnd(ws.length)].b] = 'too early? 𒀭 | so';
  let y; try { y = Rec.read(Akk.read(Akk.write(x))); } catch (e) { no(g, k, v, e.why, e.txt || e.message); continue; }
  for (const f of ['g', 'o', 'r', 'kind', 'day', 'names', 'notes']) if ((f !== 'kind' || !x.names[0]) && J(y[f]) !== J(x[f])) no(g, k, v, f, J(x[f]).slice(0, 80), J(y[f]).slice(0, 80));
  Rec.run(x).words.forEach(w => { const a = w.txt.replace(/\d+/g, '#'); if (!seen.has(a)) seen.add(a); if (Akk.back(Akk.word(w.txt, w.t)[0]) !== w.txt) no('word', w.txt); }); games++;
}
const d = Akk.date(Rec.dayOf(2026, 12, 28)); if (d.g[1] !== 'ITI.AB U₄.18.KAM MU 2 LIM 3 ME 37.KAM') no('date', d.g[1]);
if (Akk.read(Rec.write(Rec.whole({ g: 'ur', o: E.norm('ur'), r: ['L'], kind: 0, day: 0, names: ['', ''] }))) !== null) no('an ordinary record taken for cuneiform');
console.log(`${games} games in cuneiform and back, ${seen.size} kinds of words; ${bad ? bad + ' problems' : 'no problems'}`); process.exit(bad ? 1 : 0);
