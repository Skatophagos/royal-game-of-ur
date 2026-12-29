// game records: every combination of assumptions, written as text and as a code and read back
const E = require('../src/engine.js'), Rec = require('../src/record.js');
let seed = 99, bad = 0, games = 0; const rnd = n => { let t = seed = seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) % n; };
const no = (...a) => { if (++bad < 12) console.log('!!', ...a); }, J = JSON.stringify;
const combos = g => { let a = [{}]; for (const k in E.OPTS[g]) a = a.flatMap(o => E.OPTS[g][k].map(v => ({ ...o, [k]: v }))); return [...new Map(a.map(o => [J(E.norm(g, o)), E.norm(g, o)])).values()]; };
/* a game as the page plays it, with the page's own events */
function game(g, o, stop) {
  let s = E.start(g, rnd(2), o); const r = [Rec.item({ k: 'start', t: s.t })], put = (n, ev) => { s = n; r.push(Rec.item(ev)); };
  while (s.ph !== 'over' && r.length < stop) {
    const t = s.t;
    if (s.ph === 'roll') { const c = E.cast(s, rnd); put(E.rolled(s, c.v), { k: 'roll', t, ...c }); continue; }
    const c = E.choose(s, 2 - rnd(2), () => rnd(1000) / 1000);
    if (c.m) put(...E.play(s, c.m));
    else if (c.ox) { const yes = rnd(2) === 1, n = E.oxed(s, yes); put(n || E.pass(s), { k: 'ox', t, yes, ...(n ? { v: n.d } : {}) }); }
    else put(E.pass(s), { k: 'pass', t });
  }
  return { x: { g, o, r, kind: rnd(5), day: rnd(9000), names: ['', ''] }, s };
}
const size = { ur: [], bm: [] };
for (const g of ['ur', 'bm']) for (const o of combos(g)) for (let i = 0; i < 3; i++) {
  const { x, s } = game(g, o, i === 2 ? 40 : 1e4), id = g + J(o); games++;
  const f = Rec.run(x).frames; if (J(f[f.length - 1].s) !== J(s)) no('replay ends elsewhere', id);
  const w = Rec.whole(x), t = Rec.write(w, 'https://example.org'), b = Rec.read(t), c = Rec.code(w), d = Rec.decode(c);
  if (J([b.g, b.o, b.r, b.day, b.kind]) !== J([w.g, w.o, w.r, w.day, w.kind])) no('text', id, w.kind, b.kind);
  if (J([d.g, d.o, d.r, d.day, d.kind]) !== J([w.g, w.o, w.r, w.day, w.kind])) no('code', id);
  if (i < 2 && !E.diff(g, o).length || i < 2 && games % 9 === 0) size[g].push([t.length, c.length, x.r.length]);
  if (Rec.write(b, 'https://example.org') !== t) no('text again', id);
}
// remarks and names survive, small differences in typing do not matter
let x = Rec.whole(game('ur', E.norm('ur'), 60).x); x.names = ['Ea-nāṣir', 'Nanni "the" buyer']; x.kind = 0; x.notes = { 0: 'a remark first', [Rec.run(x).words[3].b]: 'a poor move' };
let t = Rec.write(x), b = Rec.read(t.replace(/-/g, '–').replace(/\n/g, '\r\n').replace(/\. +/g, '.'));
if (J(b.r) !== J(x.r) || J(b.notes) !== J(x.notes) || b.names[0] !== 'Ea-nāṣir') no('names, remarks or typing', J(b.names), J(b.notes));
// what must be refused, and why
const why = f => { try { f(); return 'accepted'; } catch (e) { return [e.why, e.turn, e.t, e.txt].filter(v => v !== undefined).join(' '); } };
const want = (a, f) => { const w = why(f); if (w !== a) no('expected', a, 'got', w); };
want('form', () => Rec.read('hello there')); want('form', () => Rec.read('')); want('form', () => Rec.read('[Board "Chess"]\n1. 2:0-2'));
want('move 2 0 2:0-2', () => Rec.read('1. 2:0-2 2:0-2 2. 2:0-2')); want('word 1 0 2:0~2', () => Rec.read('1. 2:0~2')); want('move 1 1 3:0-2', () => Rec.read('[Board "Ur"]\n1. ... 3:0-2'));
want('rule dice=7', () => Rec.read('[Board "Ur"]\n[Assumptions "dice=7"]\n1. 2:0-2')); want('rule constructor=1', () => Rec.read('[Board "Ur"]\n[Assumptions "constructor=1"]\n1. 2:0-2'));
const c = Rec.code(x); want('code', () => Rec.decode(c.slice(0, -3))); want('code', () => Rec.decode('AAAA!')); want('code', () => Rec.decode('Zm9vYmFy'));
const show = g => { const a = size[g], m = i => a.map(q => q[i]).sort((p, q) => p - q); return `${g}: text ${m(0)[a.length >> 1]} characters, code ${m(1)[a.length >> 1]} (longest ${m(1)[a.length - 1]})`; };
console.log(games, 'games written and read back;', show('ur') + ';', show('bm')); console.log(bad ? 'PROBLEMS ' + bad : 'no problems'); process.exitCode = bad ? 1 : 0;
if (process.argv[2]) for (const g of ['ur', 'bm']) { const q = Rec.whole(game(g, E.norm(g), 1e4).x); console.log('\n' + Rec.write(q, 'https://koprophagos.neocities.org/royal-game-of-ur') + '\n' + Rec.code(q)); }
