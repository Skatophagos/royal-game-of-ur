// the player's book: results, seals, and the file that carries them to another browser
const E = require('../src/engine.js'), Rec = require('../src/record.js'), F = require('../src/foes.js'), Saga = require('../src/saga.js');
let seed = 7, bad = 0; const rnd = n => { let t = seed = seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) % n; };
const no = (...a) => { if (++bad < 14) console.log('!!', ...a.map(x => String(x).slice(0, 160))); };
const J = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(q => [q, v[q]])) : v), same = (a, b, what) => { if (J(a) !== J(b)) no(what, J(a), 'instead of', J(b)); }; // keys in order, so that only the content counts
/* a whole game as the page plays it: side 1 is the opponent f, side 0 plays like `me` */
function game(g, f, me, day, o = E.norm(g)) {
  let s = E.start(g, rnd(2), o); const r = [Rec.item({ k: 'start', t: s.t })], k = [0, 0], put = (n, ev) => { if (ev.k === 'mv' && ev.cap >= 0) k[ev.t]++; s = n; r.push(Rec.item(ev)); };
  while (s.ph !== 'over') {
    const t = s.t;
    if (s.ph === 'roll') { const c = E.cast(s, rnd); put(E.rolled(s, c.v), { k: 'roll', t, ...c }); continue; }
    const c = E.chooseAs(s, t ? f : me, { lost: k[1 - t], took: k[t] }, () => rnd(1000) / 1000);
    if (c.m) put(...E.play(s, c.m));
    else if (c.ox) { const yes = rnd(2) === 1, n = E.oxed(s, yes); put(n || E.pass(s), { k: 'ox', t, yes, ...(n ? { v: n.d } : {}) }); }
    else put(E.pass(s), { k: 'pass', t });
  }
  return { x: Rec.whole({ g, o, r, kind: E.FOES[f].lvl, day, names: ['', ''] }), s, k };
}
// 1. what a record says about its game agrees with the game as it was played
const S = Saga.blank(); let n = 0, wins = 0; const seenSeals = new Set();
for (const g of ['ur', 'bm']) for (const f of F.ORDER) for (let i = 0; i < 6; i++) {
  const { x, s, k } = game(g, f, i % 2 ? 'ea' : 'siduri', 2500 + n), L = Saga.look(x); n++;
  if (!L.over || L.w !== s.w) no('result', g, f); same(L.caps, k, 'pieces taken ' + g + ' ' + f);
  const before = J(S.seals), a = Saga.note(S, x, f, 0, i === 0); if (!a.fresh) no('not counted', g, f);
  for (const id of a.got) { seenSeals.add(id); if (J(JSON.parse(before)[id]) !== undefined) no('seal given twice', id); }
  if (s.w === 0) { wins++; if (S.seals[f] === undefined) no('no seal for beating', f); if (g === 'bm' && S.seals.dogs === undefined) no('no seal for the game of the tablet'); }
  const again = Saga.note(S, x, f, 0, true); if (again.fresh || again.got.length) no('the same game counted twice');
}
same(S.led.length, n, 'results in the book'); same(Saga.table(S).reduce((a, r) => a + r.n, 0), n, 'results in the table'); same(Saga.table(S).reduce((a, r) => a + r.w, 0), wins, 'wins in the table');
// 2. each seal by its rule
const A = (o) => Saga.earned({ f: 'scribe', g: 'ur', won: true, caps: [2, 1], twice: false, n: 7, music: false, ...o }).join();
same(A({}), 'scribe', 'a plain win'); same(A({ won: false }), '', 'a plain loss'); same(A({ won: false, f: 'eanasir' }), 'umma', 'lost to Ea-nāṣir'); same(A({ won: false, f: 'siduri' }), 'belly', 'lost to Šiduri'); same(A({ won: false, f: 'pupil' }), 'ring', 'lost to the schoolboy'); same(A({ f: 'pupil', caps: [3, 0] }), 'pupil', 'seven safe pieces are no feat against the schoolboy');
same(A({ f: 'hammurabi', caps: [0, 0] }), 'hammurabi,misharum', 'no piece taken against Hammurabi'); same(A({ f: 'hammurabi', caps: [0, 0], won: false }), 'misharum', 'the same, lost');
same(A({ caps: [3, 0] }), 'scribe,seven', 'seven safe'); same(A({ caps: [3, 0], n: 5 }), 'scribe', 'five pieces are not seven'); same(A({ caps: [0, 0], g: 'bm', n: 5 }), 'scribe,dogs', 'the game of the tablet');
same(A({ caps: [6, 2] }), 'scribe,flood', 'six taken'); same(A({ twice: true, won: false }), 'twice', 'nothing twice'); same(A({ music: true }), 'scribe,hymn', 'with the hymn'); same(A({ music: true, won: false }), '', 'the hymn does not help the loser');
// 3. the king's seal comes with the last opponent, once
{ const B = Saga.blank(); for (const f of F.ORDER.slice(0, -1)) Saga.grant(B, [f], 10); if (B.seals.all !== undefined) no('king too early'); { const z = F.ORDER[F.ORDER.length - 1]; same(Saga.grant(B, [z], 11), [z, 'all'], 'the king of the four quarters'); } same(Saga.grant(B, ['all', 'ea', 'nonsense'], 12), [], 'nothing twice, nothing unknown'); }
// 4. nothing twice in a row is found in a record, for the side that threw it
{ let x = null; for (let i = 0; i < 4000 && !x; i++) { const q = game('ur', 'scribe', 'scribe', 1).x, L = Saga.look(q); if (L.twice[0] || L.twice[1]) x = [q, L]; }
  if (!x) no('no game with two empty throws in 4000'); else { const [q, L] = x, fr = Rec.run(q).frames, by = [[], []]; fr.forEach(f => { if (f.ev.k === 'roll') by[f.ev.t].push(f.ev.v); });
    for (const t of [0, 1]) same(L.twice[t], by[t].some((v, i) => v === 0 && by[t][i + 1] === 0), 'empty throws of side ' + t); } }
// 5. the file: out and in again, into an empty book and into a full one
const recs = []; for (let i = 0; i < 5; i++) { const { x } = game('ur', 'ea', 'scribe', 3000 + i); recs.push({ c: Rec.code(x), n: ['Nanni', ''], f: 'ea' }); }
S.name = Saga.name('  Nanni\n of  Ur ' + 'x'.repeat(40)); same(S.name.length, Saga.MAXNAME, 'a long name is cut'); same(S.name.startsWith('Nanni of Ur'), true, 'spaces in a name');
const text = Saga.pack(S, recs, 3100), U = Saga.unpack(text); if (!U) no('the file is not read'); else {
  same(U.book, S, 'the book from the file'); same(U.recs, recs, 'the records from the file');
  const T2 = Saga.blank(), mine = [], m = Saga.merge(T2, U.book, U.recs, mine, 200); same([m.led, m.rec, m.seals], [S.led.length, 5, Object.keys(S.seals).length], 'everything new in an empty book'); same(T2.name, S.name, 'the name comes along');
  const m2 = Saga.merge(T2, U.book, U.recs, mine, 200); same([m2.led, m2.rec, m2.seals], [0, 0, 0], 'nothing new the second time'); same(T2.led.length, S.led.length, 'no result twice');
  const T3 = Saga.blank(); T3.name = 'Ea-nāṣir'; T3.seals.ea = 5; Saga.merge(T3, U.book, U.recs, [], 2); same(T3.name, 'Ea-nāṣir', 'a name is not overwritten'); if (S.seals.ea !== undefined) same(T3.seals.ea, Math.min(5, S.seals.ea), 'the earlier day of a seal stays');
  const few = []; same(Saga.merge(Saga.blank(), U.book, U.recs, few, 2).rec, 2, 'no more records than there is room for');
}
for (const junk of ['', 'hello', '{}', '[]', J({ app: 'royal-game-of-ur', what: 'book', v: 2 }), J({ app: 'other', what: 'book', v: 1 }), text.slice(0, 50)]) if (Saga.unpack(junk)) no('junk accepted', junk.slice(0, 30));
{ const o = JSON.parse(text); o.led.push({ f: 'nobody', g: 'ur', w: 1, d: 1, k: 'a.b' }, { f: 'ea', g: 'ur', w: 2, d: 1, k: 'a.c' }, { f: 'ea', g: 'ur', w: 1, d: 1, k: '<script>' }, o.led[0]); o.seals.evil = 3; o.seals.ea = 'x'; o.recs.push({ c: 'not a record', n: ['', ''] }, { c: recs[0].c, n: ['a'] }); o.name = { toString: 1 };
  const V = Saga.unpack(J(o)); if (!V) no('a file with bad entries is refused whole'); else { same(V.book.led.length, S.led.length, 'bad results are dropped'); same(V.book.seals.evil, undefined, 'unknown seals are dropped'); same(V.recs.length, 5, 'bad records are dropped'); same(typeof V.book.name, 'string', 'the name is text'); } }
// 6. a record written as text names its opponent, and the opponent is known again when the text is read
for (const f of F.ORDER) { const { x } = game('ur', f, 'scribe', 3200); x.foe = f; const t = Rec.write(x, ''), b = Rec.read(t);
  if (!t.includes(`[Dark "${E.FOES[f].name}"]`)) no('the text does not name', f); same([b.foe, b.kind, b.names, b.r], [f, E.FOES[f].lvl, ['', ''], x.r], 'read back ' + f);
  x.names = ['Nanni', '']; const c = Rec.read(Rec.write(x, '')); same([c.foe, c.names], [f, ['Nanni', '']], 'with the name of the player ' + f); }
{ const { x } = game('ur', 'scribe', 'scribe', 3201); const b = Rec.read(Rec.write(x, '')); same([b.foe, b.kind], [undefined, 2], 'a record from before there were opponents'); }
// 6. the opponents' data hang together
for (const f of F.ORDER) { if (!E.FOES[f]) no('no way of playing for', f); if (!F.SEALS.some(s => s.id === f)) no('no seal for', f); }
same(Object.keys(E.FOES).sort(), F.ORDER.slice().sort(), 'opponents of the engine and of the cards'); same(new Set(F.SEALS.map(s => s.id)).size, 20, 'twenty seals'); same(F.SEALS.filter(s => s.hid).length, 10, 'ten hidden');
console.log(`book: ${n} games against the nine opponents, ${wins} won, seals met on the way: ${[...seenSeals].join(' ')}`);
console.log(bad ? `book: ${bad} problem${bad > 1 ? 's' : ''}` : 'book: no problems'); process.exit(bad ? 1 : 0);
