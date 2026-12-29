/* Game records. No DOM in this file.
   A game is kept as a list of short strings (x.r): the side that began, then one item for everything that happened:
     L D        who has the first throw
     3  2+5     a throw: the dice counted together, or two bones that are added
     >7 >0 >3   the ox bone: what the throw became, 0 = the turn is lost, the same number = it still counts
     2.6        piece 2 goes to place 6
     -          nothing can move
   Positions, captures and counters are not written down: the engine works them out again, and with them whether
   everything was allowed. A record x is { g, o, r, kind, day, names, notes }; kind: 0 two people here, 1-3 the computer
   at that strength, 4 online; day: days since 1 January 2020; notes: { index of a frame: remark }. x.foe names the
   opponent of a game against the computer (a key of the engine's FOES): the text of a record gives that name for the
   dark side, and from the name the opponent is known again when the text is read. */
const Rec = (() => {
  const E = typeof Engine !== 'undefined' ? Engine : require('./engine.js');
  /* The birds by the signs that write them on the tablet (ll. 1-6): SIM, U4.GAL (U4 is the sign UD), UGA, DAR.LUGAL, TE8 */
  const SIGN = ['SIM', 'UD', 'UGA', 'DAR', 'TE'];
  const DAY0 = Date.UTC(2020, 0, 1), dayOf = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - DAY0) / 864e5);
  const ymd = n => new Date(DAY0 + n * 864e5).toISOString().slice(0, 10).split('-');
  const fail = (why, more) => { throw Object.assign(new Error(why), { why, ...more }); };

  /* ---------- items and frames ---------- */
  const item = ev => ev.k === 'start' ? 'LD'[ev.t] : ev.k === 'roll' ? (Array.isArray(ev.f) && ev.f.length === 2 ? ev.f.join('+') : String(ev.v))
    : ev.k === 'ox' ? '>' + (ev.v || 0) : ev.k === 'pass' ? '-' : ev.i + '.' + ev.to;
  const good = r => Array.isArray(r) && r.length > 0 && r.length < 60000 && /^[LD]$/.test(r[0]) && r.every(q => typeof q === 'string' && q.length < 6);
  /* everything that may come next */
  function options(s) {
    const o = E.rules(s).o;
    if (s.ph === 'over') return [];
    if (s.ph === 'roll') {
      if (s.g === 'ur') return o.dice === 'bell' ? ['0', '1', '4', '5'] : o.dice === '3' ? ['1', '2', '3', '4'] : ['0', '1', '2', '3', '4'];
      return o.dice === 'ox' ? ['1', '2', '3', '4'] : [1, 2, 3, 5].flatMap(a => [1, 2, 3, 5].map(b => a + '+' + b));
    }
    const m = E.moves(s, s.d).map(m => m.i + '.' + m.to);
    return [...m, ...(s.ph === 'ox' ? ['>' + E.OX[s.raw], '>' + (o.oxno === 'keep' ? s.raw : 0)] : []), ...(m.length ? [] : ['-'])];
  }
  const DICE = { 4: [[0, 0, 0, 0], [0, 1, 0, 0], [1, 0, 1, 0], [1, 1, 0, 1], [1, 1, 1, 1]], 3: [, [0, 1, 0], [1, 0, 1], [1, 1, 1], [0, 0, 0]], bell: [[1, 0, 1], [0, 1, 0], , , [1, 1, 1], [0, 0, 0]] }; // one way for each throw to lie
  function step(s, q) {
    if (!options(s).includes(q)) fail('move', { item: q });
    const t = s.t;
    if (s.ph === 'roll') { const a = q.split('+').map(Number), v = a.reduce((x, y) => x + y, 0); return { s: E.rolled(s, v), ev: { k: 'roll', t, v, f: a.length > 1 ? a : s.g === 'ur' ? DICE[E.rules(s).o.dice][v] : [] } }; }
    if (q === '-') return { s: E.pass(s), ev: { k: 'pass', t } };
    if (q[0] === '>') {
      const v = +q.slice(1), yes = v === E.OX[s.raw], n = E.oxed(s, yes);
      return n ? { s: n, ev: { k: 'ox', t, yes, v, ...(yes ? {} : { kept: true }) } } : { s: E.pass(s), ev: { k: 'ox', t, yes } };
    }
    const [i, to] = q.split('.').map(Number), [n, ev] = E.play(s, E.moves(s, s.d).find(m => m.i === i && m.to === to));
    return { s: n, ev };
  }
  /* one throw and what came of it, as it is written; fr: the frames from the throw on */
  function word(fr) {
    const s0 = fr[0].s, end = E.rules(s0).end, ox = fr.find(f => f.ev.k === 'ox'), mv = fr.find(f => f.ev.k === 'mv'), e = mv && mv.ev;
    return item(fr[0].ev) + (ox ? item(ox.ev) : '') + ':' + (!e ? '-' : (s0.g === 'bm' ? SIGN[e.i] : '') + e.from + (e.cap >= 0 ? 'x' : '-') + (e.to === end ? 'off' : e.to) + (E.rules(s0).ros.includes(e.to) ? '*' : ''));
  }
  /* play a record through: every position (frames) and every throw with its first and last frame (words) */
  function run(x) {
    if (!good(x.r)) fail('form');
    const t = +(x.r[0] === 'D'), frames = [{ s: E.start(x.g, t, x.o), ev: { k: 'start', t } }], words = [];
    for (let j = 1; j < x.r.length; j++) {
      const f = step(frames[j - 1].s, x.r[j]); frames.push(f);
      if (f.ev.k === 'roll') words.push({ t: f.ev.t, a: j, b: j }); else words[words.length - 1].b = j;
    }
    for (const w of words) w.txt = word(frames.slice(w.a, w.b + 1));
    return { frames, words };
  }
  /* without a last throw that nobody has played yet */
  function whole(x) { const f = run(x).frames; let k = f.length; while (k > 1 && !['roll', 'over'].includes(f[k - 1].s.ph)) k--; return { ...x, r: x.r.slice(0, k) }; }
  /* the turns: a row has one cell for Light and one for Dark; throws after a rosette stay in the cell */
  function rows(words) {
    const out = []; let last = -1;
    words.forEach(w => { if (w.t !== last) { if (!out.length || w.t === 0 || out[out.length - 1][1].length) out.push([[], []]); last = w.t; } out[out.length - 1][w.t].push(w); });
    return out;
  }
  function result(s) { const end = E.rules(s).end; return s.p.map(a => a.filter(p => p === end).length); }

  /* ---------- as text ---------- */
  const NAME = { n: 'pieces', again: 'rosette', sw: 'swallow', swpay: 'entrypay' }, VAL = { 1: 'yes', 0: 'no' };
  const player = (x, t) => x.names && x.names[t] || (x.kind === 4 ? ['Host', 'Guest'] : x.kind ? ['Player', E.FOES[x.foe] ? E.FOES[x.foe].name : 'Computer, strength ' + x.kind] : ['Light', 'Dark'])[t];
  function write(x, site) {
    const { frames, words } = run(x), s = frames[frames.length - 1].s, clean = t => String(t).replace(/["\\\r\n]/g, ' ').trim();
    const chg = E.diff(x.g, x.o).map(k => (NAME[k] || k) + '=' + (typeof x.o[k] === 'number' && x.o[k] < 2 ? VAL[x.o[k]] : x.o[k])).join(', ');
    const res = result(s).join('-') + (s.ph === 'over' ? '' : ' *');
    const tag = [['Game', 'Royal Game of Ur'], ['Board', x.g === 'ur' ? 'Ur' : 'Tablet'], ['Site', site], ['Date', x.day && ymd(x.day).join('.')], ['Light', player(x, 0)], ['Dark', player(x, 1)], ['Assumptions', chg || 'default'], ['Result', res]];
    if (x.g === 'bm' && E.rules(s).o.stake !== 'none') tag.push(['Counters', s.c.join('-')]);
    const note = k => x.notes && x.notes[k] ? ` {${x.notes[k].replace(/[{}]/g, ' ')}}` : '', cell = c => c.map(w => w.txt + note(w.b)).join(' ');
    const rs = rows(words), width = Math.min(46, Math.max(8, ...rs.map(r => cell(r[0]).length)));
    const lines = rs.map((r, i) => String(i + 1).padStart(String(rs.length).length) + '. ' + (cell(r[0]) || (i ? '' : '...')).padEnd(width) + '  ' + cell(r[1]));
    return tag.filter(t => t[1]).map(t => `[${t[0]} "${clean(t[1])}"]`).join('\n') + '\n\n' + (note(0) ? note(0).trim() + '\n' : '') + lines.map(l => l.trimEnd()).join('\n') + '\n' + res + '\n';
  }
  function read(text) {
    if (typeof text !== 'string' || text.length > 5e5) fail('form');
    text = text.replace(/^\uFEFF/, '').replace(/[–—−‐‑]/g, '-').replace(/×/g, 'x').replace(/[✻＊]/g, '*').replace(/：/g, ':').replace(/…/g, '...');
    const tags = {}, body = text.replace(/^[ \t]*\[(\w+)\s+"([^"]*)"\][ \t]*$/gm, (m, k, v) => { tags[k.toLowerCase()] = v.trim(); return ''; });
    const all = body.match(/\{[^}]*\}|[^\s{]+/g) || [], isWord = q => /^\d(\+\d)?(>\d+)?:/.test(q);
    const list = all.flatMap(q => q[0] === '{' ? [q] : q.replace(/^(\d+\.+)(?=\S)/, '$1 ').split(' '));
    if (!list.some(isWord) && !tags.board) fail('form');
    const g = tags.board ? { ur: 'ur', tablet: 'bm' }[tags.board.toLowerCase()] : list.some(q => /:[A-Z]/.test(q)) ? 'bm' : 'ur';
    if (!g) fail('form');
    const raw = {}, key = Object.fromEntries(Object.entries(NAME).map(([a, b]) => [b, a]));
    for (const a of (tags.assumptions || 'default').split(',').map(q => q.trim()).filter(q => q && q !== 'default')) {
      const [n, v] = a.split('=').map(q => q.trim()), k = key[n] || n, L = Object.hasOwn(E.OPTS[g], k) ? E.OPTS[g][k] : [], h = L.find(q => String(q) === v || VAL[q] === v && typeof q === 'number' && q < 2);
      if (h === undefined) fail('rule', { txt: a });
      raw[k] = h;
    }
    const o = E.norm(g, raw), first = list.find(q => !/^\d+\.+$/.test(q) && q[0] !== '{'), dark = /^\.+$/.test(first || '') || /^1\.{3,}$/.test(list.find(q => q[0] !== '{') || '');
    const r = [dark ? 'D' : 'L'], notes = {}; let s = E.start(g, +dark, o), turn = 0, last = -1;
    for (const q of list) {
      if (q[0] === '{') { const n = q.slice(1, -1).replace(/\s+/g, ' ').trim(); if (n) notes[r.length - 1] = (notes[r.length - 1] ? notes[r.length - 1] + ' ' : '') + n; continue; }
      if (/^(\d+)?\.+$/.test(q) || q === '*' || /^\d+-\d+$/.test(q)) continue; // numbers, a missing cell, the result
      const at = { txt: q, t: s.t }; if (s.t !== last && (s.t === 0 || !turn || last === 1)) turn++; last = s.t; at.turn = turn;
      const m = /^(\d(?:\+\d)?)(>\d+)?:(?:-|([A-Z]+)?(\d+)[-x](\d+|off)\*?)[!?]*$/i.exec(q); if (!m) fail('word', at);
      try {
        const go = i => { s = step(s, i).s; r.push(i); };
        go(m[1]); if (m[2]) go(m[2]);
        if (m[4] === undefined) { if (m[2] !== '>0') go('-'); continue; }
        const from = +m[4], to = /off/i.test(m[5]) ? E.rules(s).end : +m[5], b = m[3] ? SIGN.indexOf(m[3].toUpperCase()) : -1;
        const c = s.ph === 'roll' ? [] : E.moves(s, s.d).filter(k => k.from === from && k.to === to && (m[3] ? k.i === b : true)); if (c.length !== 1) fail('move');
        go(c[0].i + '.' + to);
      } catch (e) { fail(e.why || 'move', at); }
    }
    const d = /^(\d{4})[.\-/](\d\d?)[.\-/](\d\d?)$/.exec(tags.date || ''), n = [tags.light || '', tags.dark || ''].map(q => q.slice(0, 40)), cs = /^Computer, strength ([123])$/.exec(n[1]), foe = Object.keys(E.FOES).find(f => E.FOES[f].name === n[1]);
    const kind = foe ? E.FOES[foe].lvl : cs ? +cs[1] : n[0] === 'Host' || n[1] === 'Guest' ? 4 : 0, day = d ? dayOf(+d[1], +d[2], +d[3]) : 0, x = { g, o, r, kind, day: day > 0 && day < NEW ? day : 0, names: ['', ''], notes, ...(foe ? { foe } : {}) };
    x.names = n.map((q, t) => q === player(x, t) ? '' : q);
    return x;
  }

  /* ---------- as a short code, for links and for the list in the browser ----------
     Each item is written as its place among the things that were possible at that moment. A forced move costs nothing,
     and a whole game fits into about a hundred characters. One function serves both ways: io(n, v) writes v, one of n
     possibilities, or reads it. Links from version 1.2 stay valid: the lists of choices are written with the length they
     had then, and only a game that uses a newer choice says so, by the last possible day, and then lists its choices anew. */
  const THEN = { ur: { route: 2, dice: 2 }, bm: {} }, NEW = 36524;
  function walk(io, x) {
    const g = ['ur', 'bm'][io(2, x && +(x.g === 'bm'))], raw = {};
    const L = E.OPTS[g], len = k => THEN[g][k] || L[k].length, at = k => L[k].indexOf(x.o[k]), later = x && Object.keys(L).some(k => at(k) >= len(k));
    for (const k in L) raw[k] = L[k][io(len(k), x && (later ? 0 : at(k)))];
    const kind = io(5, x && x.kind); let day = io(36525, x && (later ? NEW : x.day));
    if (day === NEW) { for (const k in L) { raw[k] = L[k][io(16, x && at(k))]; if (raw[k] === undefined) fail('code'); } day = io(36525, x && x.day); }
    const dark = io(2, x && +(x.r[0] === 'D')), n = io(65536, x && x.r.length - 1), o = E.norm(g, raw), r = [dark ? 'D' : 'L'];
    let s = E.start(g, dark, o);
    for (let j = 1; j <= n; j++) { const a = options(s); if (!a.length) fail('code'); const q = a[io(a.length, x && a.indexOf(x.r[j]))]; r.push(q); s = step(s, q).s; }
    return { g, o, r, kind, day, names: ['', ''] };
  }
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function code(x) {
    const d = []; walk((n, v) => { if (!(v >= 0 && v < n)) fail('move'); d.push([n, v]); return v; }, x);
    let N = d.reduceRight((a, [n, v]) => a * BigInt(n) + BigInt(v), 0n), c = '';
    for (N = N * 4093n + N % 4093n; N; N >>= 6n) c += ABC[Number(N & 63n)]; // the remainder tells a damaged link
    return c;
  }
  function decode(c) {
    if (typeof c !== 'string' || !/^[\w-]{4,20000}$/.test(c)) fail('code');
    let N = 0n; for (let i = c.length - 1; i >= 0; i--) N = N << 6n | BigInt(ABC.indexOf(c[i]));
    const k = N % 4093n; N /= 4093n; if (N % 4093n !== k) fail('code');
    return walk(n => { const b = BigInt(n), v = Number(N % b); N /= b; return v; });
  }
  return { SIGN, item, good, options, step, run, whole, rows, result, player, write, read, code, decode, dayOf, ymd };
})();
if (typeof module !== 'undefined') module.exports = Rec;
