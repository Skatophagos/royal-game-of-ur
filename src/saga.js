/* The player's book: a name, the results against the opponents, and the seals. No DOM in this file.
   A result is { f: opponent, g: game, w: 1 won / 0 lost, d: day (as in a record), k: a short key of the game's record },
   so that the same game read in twice, from a saved file or another browser, is counted once.
   A book is { v: 1, name, led: [results], seals: { id: day it was won } }. */
const Saga = (() => {
  const node = typeof module !== 'undefined', R = node ? require('./record.js') : Rec, F = node ? require('./foes.js') : Foes, E = node ? require('./engine.js') : Engine;
  const MAXLED = 4000, MAXNAME = 24, IDS = F.SEALS.map(s => s.id), APP = 'royal-game-of-ur';
  const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  const blank = () => ({ v: 1, name: '', led: [], seals: {} });
  const name = t => (typeof t === 'string' ? t : '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAXNAME);
  /* a short key for a record: two running sums over its code, in base 36 */
  function key(c) { let a = 2166136261, b = 5381; for (let i = 0; i < c.length; i++) { const x = c.charCodeAt(i); a = Math.imul(a ^ x, 16777619); b = Math.imul(b, 33) + x | 0; } return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36); }
  const goodLed = q => !!q && typeof q === 'object' && !!F.MARK[q.f] && (q.g === 'ur' || q.g === 'bm') && (q.w === 0 || q.w === 1) && int(q.d, 0, 60000) && typeof q.k === 'string' && /^[0-9a-z]{1,8}\.[0-9a-z]{1,8}$/.test(q.k);
  /* whatever comes from storage or from a file, made safe: unknown things are dropped, nothing is trusted */
  function clean(o) {
    const s = blank(); if (!o || typeof o !== 'object') return s;
    s.name = name(o.name); const seen = new Set();
    for (const q of Array.isArray(o.led) ? o.led.slice(0, 4 * MAXLED) : []) if (goodLed(q) && !seen.has(q.k) && s.led.length < MAXLED) { seen.add(q.k); s.led.push({ f: q.f, g: q.g, w: q.w, d: q.d, k: q.k }); }
    if (o.seals && typeof o.seals === 'object') for (const id of IDS) if (int(o.seals[id], 0, 60000)) s.seals[id] = o.seals[id];
    return s;
  }
  /* what happened in a game, read from its record: pieces taken by each side, and whether a side threw nothing twice running */
  function look(x) {
    const fr = R.run(x).frames, end = fr[fr.length - 1].s, caps = [0, 0], run = [0, 0], twice = [false, false];
    for (const { ev } of fr) {
      if (ev.k === 'mv' && ev.cap >= 0) caps[ev.t]++;
      if (ev.k === 'roll') { run[ev.t] = ev.v === 0 ? run[ev.t] + 1 : 0; if (run[ev.t] > 1) twice[ev.t] = true; }
    }
    return { over: end.ph === 'over', w: end.w, caps, twice, n: end.p[0].length };
  }
  /* the seals a finished game against an opponent brings. a: { f, g, won, caps: [mine, theirs], twice, n, music } */
  function earned(a) {
    const s = [];
    if (a.won) s.push(a.f); else { if (a.f === 'eanasir') s.push('umma'); if (a.f === 'siduri') s.push('belly'); if (a.f === 'pupil') s.push('ring'); }
    if (a.f === 'hammurabi' && a.caps[0] + a.caps[1] === 0) s.push('misharum');
    if (a.won && a.g === 'ur' && a.n === 7 && a.caps[1] === 0 && a.f !== 'hammurabi' && a.f !== 'pupil') s.push('seven');
    if (a.caps[0] >= 6) s.push('flood');
    if (a.twice) s.push('twice');
    if (a.won && a.music) s.push('hymn');
    if (a.won && a.g === 'bm') s.push('dogs');
    return s;
  }
  /* seals are given once; the king's seal comes by itself when every opponent has been beaten. Returns the new ones */
  function grant(S, ids, day) {
    const got = []; for (const id of ids) if (IDS.includes(id) && S.seals[id] === undefined) { S.seals[id] = day; got.push(id); }
    if (S.seals.all === undefined && F.ORDER.every(f => S.seals[f] !== undefined)) { S.seals.all = day; got.push('all'); }
    return got;
  }
  /* a finished game goes into the book. x: its record, f: the opponent, me: the side of the player, music: the hymn was playing.
     Returns { fresh: it was not in the book yet, got: seals won by it } */
  function note(S, x, f, me, music) {
    const L = look(x); if (!L.over || !F.MARK[f]) return { fresh: false, got: [] };
    const k = key(R.code(x)); if (S.led.some(q => q.k === k)) return { fresh: false, got: [] };
    const won = L.w === me; S.led.unshift({ f, g: x.g, w: +won, d: x.day, k }); S.led.length = Math.min(S.led.length, MAXLED);
    return { fresh: true, got: grant(S, earned({ f, g: x.g, won, caps: [L.caps[me], L.caps[1 - me]], twice: L.twice[me], n: L.n, music }), x.day) };
  }
  const table = S => F.ORDER.map(f => { const a = S.led.filter(q => q.f === f); return { f, n: a.length, w: a.filter(q => q.w).length }; });
  /* everything in one text, to be carried to another browser, and read back there */
  const goodRec = q => !!q && typeof q.c === 'string' && q.c.length < 200000 && Array.isArray(q.n) && q.n.length === 2 && q.n.every(n => typeof n === 'string' && n.length <= 60) && (q.f === undefined || !!F.MARK[q.f]);
  const pack = (S, recs, day) => JSON.stringify({ app: APP, what: 'book', v: 1, day, name: S.name, led: S.led, seals: S.seals, recs: recs.map(q => ({ c: q.c, n: q.n, ...(q.f ? { f: q.f } : {}) })) });
  function unpack(text) {
    let o; try { o = JSON.parse(String(text).trim()); } catch (e) { return null; }
    if (!o || typeof o !== 'object' || o.app !== APP || o.what !== 'book' || o.v !== 1) return null;
    const recs = []; for (const q of Array.isArray(o.recs) ? o.recs.slice(0, 2000) : []) { if (!goodRec(q)) continue; try { R.run(R.decode(q.c)); } catch (e) { continue; } recs.push({ c: q.c, n: q.n.slice(), ...(q.f ? { f: q.f } : {}) }); } // only records that can be played through
    return { book: clean(o), recs };
  }
  /* what is read in is added to what is there: nothing is overwritten. Returns how much was new */
  function merge(S, B, recs, mine, max) {
    const have = new Set(S.led.map(q => q.k)); let led = 0, seals = 0, rec = 0;
    for (const q of B.led) if (!have.has(q.k) && S.led.length < MAXLED) { have.add(q.k); S.led.push(q); led++; }
    S.led.sort((a, b) => b.d - a.d);
    for (const id of IDS) if (B.seals[id] !== undefined) { if (S.seals[id] === undefined) seals++; S.seals[id] = Math.min(B.seals[id], S.seals[id] === undefined ? Infinity : S.seals[id]); }
    if (!S.name && B.name) S.name = B.name;
    const codes = new Set(mine.map(q => q.c)); for (const q of recs) if (!codes.has(q.c) && mine.length < max) { codes.add(q.c); mine.push(q); rec++; }
    return { led, seals, rec };
  }
  return { IDS, MAXNAME, blank, name, key, clean, look, earned, grant, note, table, pack, unpack, merge };
})();
if (typeof module !== 'undefined') module.exports = Saga;
