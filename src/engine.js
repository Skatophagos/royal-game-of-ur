/* Rules engine for two games on the twenty squares. No DOM in this file.
   'ur' = simple race on the board from the Royal Cemetery (seven pieces, four tetrahedra)
   'bm' = tablet game after BM 33333B as reconstructed by Finkel 2007 (five birds, two astragals)
   A piece's place: 0 = in hand, 1..end-1 = house on its own route, end = home.
   Much of each game is assumption. The assumptions that can reasonably be made otherwise are choices (s.o). */
const Engine = (() => {
  /* Where the houses lie: [column, row] for each step of one side's route.
     Row 2 is that side's own edge, row 1 the middle, row 0 the opponent's edge. The other side is the mirror image. */
  const own = [[3, 2], [2, 2], [1, 2], [0, 2]], mid = (a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => [a < b ? a + i : a - i, 1]);
  const block = [[6, 0], [7, 0], [7, 1], [7, 2], [6, 2]]; // round the far block, in at the opponent's edge
  const ROUTES = {
    bell: [...own, ...mid(0, 7), [7, 2], [6, 2]],                          // Bell's route, the one Finkel follows
    masters: [...own, ...mid(0, 6), ...block],                             // Masters: round the far block
    /* The routes below run down the middle row and back again, so that one square can be two houses. */
    skiriuk: [...own, ...mid(0, 6), ...block, ...mid(6, 0)],                // Skiriuk: off at the near end of the middle row
    botermans: [...own.slice().reverse(), ...mid(3, 6), ...block.slice().reverse(), ...mid(6, 0)], // Botermans et al. 1987, as drawn by Soubeyrand
    murray: [...own, ...mid(0, 6), ...block, ...mid(6, 0), ...own.slice().reverse()],              // Murray 1952, home along one's own edge
    murray2: [...own, ...mid(0, 6), ...block, ...mid(6, 0), [0, 0], [1, 0], [2, 0], [3, 0]],       // the same, home along the opponent's edge
    bm: [...own, ...mid(0, 11)]
  };
  const ROSES = { ur: ['0,0', '0,2', '3,1', '6,0', '6,2'], bm: ['0,0', '0,2', '3,1', '7,1', '11,1'] };
  /* The assumptions that can be changed. The first value in each list is the default. New values go to the end (see Rec.code). */
  const OPTS = {
    ur: { route: ['bell', 'masters', 'skiriuk', 'botermans', 'murray', 'murray2'], n: [7, 5], dice: ['4', '3', 'bell'], again: [1, 0], safe: [1, 0], exit: ['exact', 'any'] },
    bm: { dice: ['ox', 'sum'], oxno: ['lose', 'keep'], sw: ['ros', 'before', 'wild'], order: ['list', 'strict', 'free'],
      safe: [1, 0], exit: ['exact', 'any'], stake: ['full', 'gain', 'none'], swpay: [1, 0] }
  };
  /* a complete, valid set of choices; anything unknown falls back to the default */
  function norm(g, o) {
    const r = {}; o = o && typeof o === 'object' ? o : {};
    for (const k in OPTS[g]) r[k] = OPTS[g][k].includes(o[k]) ? o[k] : OPTS[g][k][0];
    if (g === 'bm' && r.dice === 'sum') { r.exit = 'any'; r.oxno = 'lose'; } // 1, 2, 3, 5 twice never add up to 1, so no bird could leave house 16
    if (g === 'bm' && r.sw === 'before') r.swpay = 1;                        // it never enters on a rosette then
    return r;
  }
  const DEF = { ur: norm('ur'), bm: norm('bm') };
  const diff = (g, o) => { const n = norm(g, o); return Object.keys(n).filter(k => n[k] !== DEF[g][k]); };
  const made = new WeakMap();
  function rules(s) { // everything about the game that depends on the choices
    const o = s.o || DEF[s.g]; let R = made.get(o);
    if (!R || R.g !== s.g) {
      const path = ROUTES[s.g === 'bm' ? 'bm' : o.route], ros = [];
      const ids = t => [-1, ...path.map(([c, r]) => c * 3 + (t ? 2 - r : r))];
      path.forEach(([c, r], i) => { if (ROSES[s.g].includes(c + ',' + r)) ros.push(i + 1); });
      const sq = ids(0), back = sq.findIndex((c, i) => i && sq.indexOf(c) < i); // back: the first house on a square passed before
      made.set(o, R = { g: s.g, o, n: s.g === 'ur' ? o.n : 5, end: path.length + 1, back: back < 0 ? Infinity : back, path, ros, sq: [sq, ids(1)] });
    }
    return R;
  }
  const key = s => s.g + JSON.stringify(s.o || DEF[s.g]);
  const RULES = { ur: { ...rules({ g: 'ur' }), shared: [5, 12] }, bm: { ...rules({ g: 'bm' }), shared: [5, 16] } }; // under the defaults
  const BIRDS = [ // order in which the rules introduce them (ll. 9-32)
    { id: 'swallow', thr: 2, at: 4, val: 3 },
    { id: 'storm', thr: 5, at: 5, val: 4 },
    { id: 'raven', thr: 6, at: 6, val: 4 },
    { id: 'rooster', thr: 7, at: 7, val: 4 },
    { id: 'eagle', thr: 10, at: 10, val: 5 }
  ];
  const OX = { 1: 5, 2: 6, 3: 7, 4: 10 }, SIDES = [1, 2, 3, 5];
  const BELL = [5, 1, 0, 4]; // three dice: what no, one, two, three marked corners count
  const UR_ODDS = [1 / 16, 4 / 16, 6 / 16, 4 / 16, 1 / 16];
  const SUM_ODDS = [[2, 1 / 16], [3, 2 / 16], [4, 3 / 16], [5, 2 / 16], [6, 3 / 16], [7, 2 / 16], [8, 2 / 16], [10, 1 / 16]];

  const isRos = (g, p) => RULES[g].ros.includes(p);
  const isShared = (g, p) => p >= RULES[g].shared[0] && p <= RULES[g].shared[1];
  const usesOx = s => s.g === 'bm' && rules(s).o.dice === 'ox';
  /* has this bird been on the board before? With free entry, e is a set of bits; otherwise a count */
  const was = (s, t, i) => rules(s).o.order === 'free' ? (s.e[t] >> i & 1) === 1 : i < s.e[t];

  function start(g, first, o) {
    o = norm(g, o);
    const n = rules({ g, o }).n, z = () => Array(n).fill(0);
    const s = { g, o, t: first, ph: 'roll', d: null, raw: null, p: [z(), z()], w: null };
    if (g === 'bm') Object.assign(s, { e: [0, 0], c: [15, 15], pool: 20 });
    return s;
  }
  const copy = s => ({ ...s, p: [s.p[0].slice(), s.p[1].slice()], ...(s.g === 'bm' ? { e: s.e.slice(), c: s.c.slice() } : {}) });

  const big = s => s.g === 'ur' && rules(s).o.dice === 'bell' && s.d > 3; // Bell's 4 and 5: they alone bring a piece on or off, and earn another throw
  function moves(s, v) {
    const R = rules(s), o = R.o, t = s.t, me = s.p[t], op = s.p[1 - t], out = [];
    if (!v) return out;
    const on = (side, list, c) => list.findIndex(q => q > 0 && q < R.end && R.sq[side][q] === c);
    const tryTo = (i, from, to) => {
      if (o.dice === 'bell') {
        if (from === 0) { if (v < 4) return; to = 1; }
        if (to >= R.end) { if (v < 4 || from !== R.end - 1 && o.exit !== 'any') return; to = R.end; }
      }
      if (to > R.end) { if (o.exit !== 'any') return; to = R.end; }
      let cap = -1;
      if (to < R.end) {
        const c = R.sq[t][to];
        if (on(t, me, c) >= 0) return;
        cap = on(1 - t, op, c);
        if (cap >= 0 && o.safe && R.ros.includes(to)) return; // rosettes are safe
      }
      const m = { i, from, to, cap };
      if (s.g === 'bm') {
        const val = BIRDS[i].val;
        m.pay = from && o.stake === 'full' ? val * R.ros.filter(r => r > from && r < to).length : 0;
        m.gain = o.stake !== 'none' && to < R.end && R.ros.includes(to) && (from || o.swpay) ? val : 0;
      }
      out.push(m);
    };
    let handDone = false; const first = me.indexOf(0);
    me.forEach((p, i) => {
      if (p === R.end) return;
      if (p > 0) return tryTo(i, p, p + v);
      if (s.g === 'ur') { if (!handDone) { handDone = true; tryTo(i, 0, v); } return; }
      const b = BIRDS[i];
      if (v !== b.thr || o.order === 'list' && i > s.e[t] || o.order === 'strict' && i !== first) return;
      if (i === 0 && o.sw === 'wild' && was(s, t, 0)) [3, 7, 11, 15].forEach(q => tryTo(0, 0, q));
      else tryTo(i, 0, i === 0 && o.sw === 'before' ? 3 : b.at);
    });
    return out;
  }

  /* play a move; ev collects what happened, for the log and the animation */
  function play(s, m) {
    const R = rules(s), o = R.o, n = copy(s), t = s.t, ev = { k: 'mv', t, i: m.i, from: m.from, to: m.to, cap: m.cap };
    n.p[t][m.i] = m.to;
    if (m.cap >= 0) n.p[1 - t][m.cap] = 0;
    if (s.g === 'bm') {
      if (m.from === 0) { if (o.order === 'free') n.e[t] |= 1 << m.i; else if (m.i === n.e[t]) n.e[t]++; }
      if (m.pay) { const x = Math.min(m.pay, n.c[t]); n.c[t] -= x; n.pool += x; ev.pay = x; }
      if (m.gain) { const x = Math.min(m.gain, n.pool); n.pool -= x; n.c[t] += x; ev.gain = x; }
    }
    n.d = n.raw = null;
    if (n.p[t].every(p => p === R.end)) {
      n.ph = 'over'; n.w = t;
      if (s.g === 'bm' && o.stake !== 'none') {
        let fine = 0;
        n.p[1 - t].forEach((p, i) => { if (p > 0 && p < R.end) fine += BIRDS[i].val; });
        fine = Math.min(fine, n.c[1 - t]);
        n.c[1 - t] -= fine; n.c[t] += fine + n.pool; ev.fine = fine; ev.sweep = n.pool; n.pool = 0;
      }
    } else {
      n.ph = 'roll';
      ev.again = big(s) || s.g === 'ur' && !!o.again && m.to < R.end && R.ros.includes(m.to);
      if (!ev.again) n.t = 1 - t;
    }
    return [n, ev];
  }
  const pass = s => ({ ...copy(s), ph: 'roll', d: null, raw: null, t: big(s) ? s.t : 1 - s.t });

  /* a throw of the dice this game uses; rnd(n) must give a whole number from 0 to n-1 */
  function cast(s, rnd) {
    const o = rules(s).o;
    if (s.g === 'ur') { const f = Array.from({ length: o.dice === '4' ? 4 : 3 }, () => rnd(2)), k = f.reduce((a, b) => a + b, 0); if (o.dice === 'bell') return { v: BELL[k], f }; return { v: k || (o.dice === '3' ? 4 : 0), f }; }
    if (o.dice === 'sum') { const f = [SIDES[rnd(4)], SIDES[rnd(4)]]; return { v: f[0] + f[1], f }; }
    return { v: 1 + rnd(4), f: [] };
  }
  /* after the first throw */
  function rolled(s, v) {
    const n = copy(s);
    n.d = n.raw = v; n.ph = usesOx(s) ? 'ox' : 'move';
    return n;
  }
  /* after the ox bone; null when it says no and the turn is lost */
  function oxed(s, yes) {
    if (!yes && rules(s).o.oxno !== 'keep') return null;
    const n = copy(s); n.d = yes ? OX[s.raw] : s.raw; n.ph = 'move'; return n;
  }

  /* ---------- computer player: expectimax over a hand-made evaluation ---------- */
  /* Weights fitted by logistic regression on self-play (log-odds of winning the race).
     UR_W: one weight per place 0..15, then the turn. BM_W: places 0..17, five birds still to enter,
     five birds knocked off, counters / 10, the turn. */
  const UR_W = [-.564, -.473, -.37, -.311, -.36, -.276, -.209, -.152, .059, .024, .12, .172, .341, .463, .403, .673, .127];
  const BM_W = [0, 0, 0, 0, .277, .136, .069, .017, .173, .269, .163, .18, .29, .227, .212, .226, .392, .431,
    .045, -.321, -.368, -.478, -.476, .078, -.062, -.402, -.437, -.627, .2, .058];
  function score(s, me) {
    const R = rules(s), cash = s.g === 'bm' ? (s.c[me] - s.c[1 - me]) * .02 : 0;
    if (s.ph === 'over') return (s.w === me ? 6 : -6) + cash;
    // the weights were fitted under the default rules; other routes are read off the same curve
    const side = t => s.p[t].reduce((x, p, i) => x + (s.g === 'ur' ? UR_W[Math.round(p * 15 / R.end)] : p ? (p < 4 ? .2 : BM_W[p]) : BM_W[18 + (was(s, t, i) ? 5 : 0) + i]), 0);
    return side(me) - side(1 - me) + cash + (s.t === me ? 1 : -1) * (s.g === 'ur' ? UR_W[16] : BM_W[29]);
  }
  const odds = s => s.g === 'ur' ? (rules(s).o.dice === 'bell' ? [[0, 3 / 8], [1, 3 / 8], [4, 1 / 8], [5, 1 / 8]] : rules(s).o.dice === '3' ? [[1, 3 / 8], [2, 3 / 8], [3, 1 / 8], [4, 1 / 8]] : UR_ODDS.map((p, v) => [v, p])) : SUM_ODDS;
  function value(s, me, depth) {
    if (s.ph === 'over' || depth === 0) return score(s, me);
    const mine = s.t === me, best = a => mine ? Math.max(...a) : Math.min(...a);
    const after = ms => ms.map(m => value(play(s, m)[0], me, depth - 1));
    let sum = 0;
    if (!usesOx(s)) {
      for (const [v, pr] of odds(s)) {
        const ms = moves(s, v);
        sum += pr * (ms.length ? best(after(ms)) : value(pass(s), me, depth - 1));
      }
      return sum;
    }
    const skip = value(pass(s), me, depth - 1), keep = rules(s).o.oxno === 'keep';
    for (let v = 1; v < 5; v++) {
      const a = after(moves(s, v)), b = after(moves(s, OX[v]));
      const ox = .5 * (keep && a.length ? best(a) : skip) + .5 * (b.length ? best(b) : skip);
      sum += .25 * best(a.length ? [...a, ox] : [ox, skip]);
    }
    return sum;
  }
  /* returns {m} to play a move, {ox:1} to throw the ox bone, {pass:1} */
  /* level 1 plays the simple policy but errs often, 2 looks at its own move, 3 looks two turns further */
  function choose(s, level, rnd = Math.random) {
    const depth = level === 3 ? 2 : 0, ms = moves(s, s.d), pick = [];
    ms.forEach(m => pick.push([{ m }, value(play(s, m)[0], s.t, depth)]));
    if (s.ph === 'ox') {
      const skip = value(pass(s), s.t, depth), o = moves(s, OX[s.raw]).map(m => value(play(s, m)[0], s.t, depth));
      const no = rules(s).o.oxno === 'keep' && pick.length ? Math.max(...pick.map(x => x[1])) : skip;
      pick.push([{ ox: 1 }, .5 * no + .5 * (o.length ? Math.max(...o) : skip) - (o.length ? 0 : 1e-6)]);
      if (!ms.length) pick.push([{ pass: 1 }, skip]);
    }
    if (!pick.length) return { pass: 1 };
    if (level === 1 && rnd() < .45) return pick[Math.floor(rnd() * pick.length)][0];
    return pick.reduce((a, b) => b[1] > a[1] ? b : a)[0];
  }
  return { RULES, ROUTES, OPTS, BIRDS, OX, norm, diff, rules, key, start, moves, play, pass, cast, rolled, oxed, choose, isRos, isShared, copy };
})();
if (typeof module !== 'undefined') module.exports = Engine;
