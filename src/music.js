/* Background music: the Hurrian hymn h.6, once or round and round, or the listener's own files, which never leave the
   device. The panel is a small player; the workbench of the hymn, a page of its own in a frame (see build.js), opens below
   it on request. This file plays the music, reads what is set in the workbench and moves its strings and playhead.
   src/hymn.js has the same engine, so that nothing depends on the workbench being open. */
const Music = (() => {
const H = Hymn, KEY = 'ur-twenty-squares-music', TURN = H.PRESET_ORDER.filter(k => k !== 'gibson'); // Gibson's is a tablature, not a tune
const LOOPS = ['once', 'one', 'all']; // play once, repeat, all readings (or all files) in turn
const terms = f => f.mus.reduce((n, [, slots]) => n + slots.filter(x => H.DICH[x[0]]).length, 0), PIECES = H.FRAG.filter(f => terms(f) >= 4).map(f => f.id), GAPS = ['asis', 'join', 'improv']; // the other pieces from Ugarit that have enough left to be heard
const st = { src: 'hymn', preset: 'dumbrill', cfg: null, k: 0, line: 'all', bpm: 84, human: 70, vol: 45, tone: 'harp', low: true, loop: 'one', loopOwn: 'all', from: '', on: false, piece: 'h.6', gaps: 'asis', take: 0 }; // from: the scholar whose reading a custom one started from // low: an octave below the pitches in which the scholars write
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (['hymn', 'own'].includes(o.src)) st.src = o.src;
  if (H.PRESETS[o.preset]) st.preset = o.preset;
  if (o.preset === 'custom' && o.cfg && H.READINGS[o.cfg.reading]) { st.preset = 'custom'; st.cfg = clean(o.cfg); if (H.PRESETS[o.from]) st.from = o.from; }
  for (const [n, a, b] of [['k', -21, 21], ['bpm', 40, 160], ['human', 0, 100], ['vol', 0, 100]]) if (Number.isFinite(o[n])) st[n] = Math.max(a, Math.min(b, Math.round(o[n])));
  if (['harp', 'lyre'].includes(o.tone)) st.tone = o.tone; st.low = o.low !== false; st.on = o.on === true; st.seen = o.seen === true;
  if (PIECES.includes(o.piece)) st.piece = o.piece; if (GAPS.includes(o.gaps)) st.gaps = o.gaps; if (Number.isInteger(o.take) && o.take >= 0 && o.take < 1e6) st.take = o.take;
  if (LOOPS.includes(o.loop)) st.loop = o.loop; else if (o.turn === true) st.loop = 'all'; if (LOOPS.includes(o.loopOwn)) st.loopOwn = o.loopOwn; // turn: the switch of the first version
} catch (e) { /* storage may be blocked */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...st, line: undefined, cfg: st.preset === 'custom' ? st.cfg : undefined })); } catch (e) { /* fine */ } };
function clean(c) { const r = { ...H.DEFAULT_CFG }; for (const k in r) if (k in c && (typeof c[k] === typeof r[k] || k === 'double' || k === 'pub')) r[k] = c[k]; if (!H.PUB[r.pub]) r.pub = null; return r; } // pub: a published score, whose notes stay when only the strings are retuned

/* ---------- the instruments: src/strings.js, the same as in the workbench ----------
   Here the notes are handed over more than a second before they are due, so that a move on the board does not disturb them. */
const AHEAD = 1.2, loud = () => Math.pow(st.vol / 100, 1.6) * 1.1, I = makeStrings({ latency: .1, tone: () => st.tone, gain: loud }), { SR, room, space, string, prepare, pluck, hush, held } = I;
let ctx = null; const bench1 = new Set(), ensure = () => ctx = I.ensure();
/* the harp's open strings answer in the tuning of the reading; a string that the score itself bends now one way, now another, is stopped */
const open = (cfg, k, when) => I.open(H.openStrings(cfg, k).map(f => f * octave(cfg, k)), when);
/* the scholars write up to e''; harp and lyre recordings lie about an octave lower */
const octave = (cfg, k) => st.low && Math.min(...H.freqs(cfg, k, 0).slice(1, 10)) >= 130 ? .5 : 1;

/* ---------- from a reading to a performance ----------
   score(): the notes, exactly as the workbench gives them.
   perform(): when and how each is played. With human = 0 everything is even. Above that
   - the player takes a few terms of the notation in one breath and lets the strings ring before the next, longer at the end
     of a line; inside a breath the playing first gains and then loses speed and strength;
   - every line has a pace and a strength of its own, and a line that comes twice in a row is softer the second time;
   - a run leans towards its goal: quick and light on the way, the last note a little late and stronger;
   - repeated strokes go in twos, the first longer and stronger;
   - high notes are a little louder, a louder stroke is also a brighter one, and the strings of a pair are rolled, mostly
     from below; tempo and strength drift slowly, as no hand is a clock.
   The amounts follow two recorded performances of the hymn on harp and lyre: a breath every four to six seconds, strokes 3
   to 50 ms apart, strengths spread by about 3 dB. No note is added, left out or changed, and each round comes out
   differently. Times are in beats of the chosen tempo. */
const cfgOf = p => p === 'custom' ? st.cfg : { ...H.DEFAULT_CFG, ...H.PRESETS[p].cfg };
/* One of the other pieces: the rules of the chosen reading, taken from h.6, on the fragment. Three scholars realised the
   pieces themselves, each from a text and with a way of his own with the qualifiers; then it is theirs that is played:
   Hagel's files of 1998, Dumbrill's plates of 2005, West's string lists. Everyone else plays Laroche's text. */
const AS = { hagel: { text: 'L', qual: 'none', singles: false }, dumbrill: { text: 'D', qual: 'none', singles: false }, west: { text: 'D', qual: 'west', singles: true } };
const ruleOf = p => p === 'custom' ? (H.PRESETS[st.from] && st.from !== 'gibson' ? st.from : 'west') : p === 'gibson' ? 'west' : p;
const pieceOpt = p => ({ text: 'L', qual: 'octave', singles: false, ...AS[ruleOf(p)], rule: ruleOf(p), gaps: st.gaps, take: st.take });
function score(p, line = 'all') {
  if (st.piece !== 'h.6') { const R = H.realizePiece(st.piece, pieceOpt(p));
    return { p, piece: st.piece, rule: ruleOf(p), cfg: R.cfg, units: R.units, plate: R.plate || 0, own: !!R.own, fills: R.fills || 0, all: [], ev: R.events.slice().sort((x, y) => x.t - y.t), segs: R.lineSpans.map(q => [q.start, q.end]).filter(q => q[1] > q[0]), t0: 0, total: R.total }; }
  const R = H.realize(cfgOf(p)); let ev = R.events, t0 = 0, t1 = R.total, segs = R.segs;
  if (line !== 'all' && segs[line]) { segs = [segs[line]]; t0 = segs[0].start; t1 = segs[0].end; ev = ev.filter(e => e.t >= t0 - 1e-9 && e.t < t1 - 1e-9); }
  return { p, cfg: R.cfg, units: R.units, pub: R.pub, all: R.segs, ev: ev.map(e => ({ ...e, t: e.t - t0 })).sort((x, y) => x.t - y.t), segs: segs.map(q => [q.start - t0, q.end - t0]).filter(q => q[1] > q[0]), t0, total: t1 - t0 };
}
function breaths(S, beatsPer, rnd) { // where to breathe: at the end of every line, and inside it between two terms once enough has been played
  const cuts = []; let from = 0, want = beatsPer * (.8 + rnd() * .5);
  S.ev.forEach((e, i) => { const p = S.ev[i - 1]; if (!p || e.t <= p.t + 1e-9) return;
    const line = S.segs.some(q => Math.abs(q[0] - e.t) < 1e-6 && e.t > 0), term = p.u !== e.u, left = (S.segs.find(q => q[1] > e.t + 1e-6) || [0, S.total])[1] - e.t;
    if (line || term && e.t - from >= want && left > beatsPer * .35 || e.t - from >= want * 1.7 && String(p.s) !== String(e.s)) { cuts.push([e.t, line]); from = e.t; want = beatsPer * (.8 + rnd() * .5); } });
  return cuts;
}
function pitches(S, tune) { // what string s of the event e sounds, in Hz
  const fr = H.freqs(S.cfg, tune, 0), oct = octave(S.cfg, tune);
  return (e, s) => (e.c ? Math.pow(2, e.c[e.s.indexOf(s)] / 1200) : 1) * (e.sharp7 && s === 7 ? fr[4] * Math.pow(2, (S.cfg.dir === 'desc' ? -1 : 1) * 498.045 / 1200) : H.freqAt(fr, S.cfg, s)) * Math.pow(2, e.oct || 0) * oct;
}
function perform(S, human, rnd = Math.random, bpm = st.bpm, tune = st.k) {
  const a = human / 100, bell = () => (rnd() + rnd() + rnd() - 1.5) / .5, sec = bpm / 60; // sec: beats in a second
  const hz = pitches(S, tune), all = S.ev.flatMap(e => e.s.map(s => Math.log2(hz(e, s)))), mean = all.reduce((x, y) => x + y, 0) / (all.length || 1);
  const VEL = { dyad: .55, note: .78, emb: .55, drone: .32, aud: .65 }, cuts = a ? breaths(S, 4.6 * sec, rnd) : [], notes = [], map = [[0, 0]];
  const lines = S.segs.map((q, i) => { const id = n => S.ev.filter(e => e.t >= S.segs[n][0] - 1e-9 && e.t < S.segs[n][1] - 1e-9).map(e => e.s + ':' + e.d).join(), echo = i > 0 && id(i) === id(i - 1); return { db: a * (bell() * 1.3 - (echo ? 3 : 0)), pace: 1 + a * bell() * .04 }; }), lineAt = t => lines[Math.max(0, S.segs.findIndex(q => t < q[1] - 1e-9))] || { db: 0, pace: 1 };
  const group = new Map(); S.ev.forEach((e, i) => { if (e.kind === 'note' || e.kind === 'emb') { const g = group.get(e.u) || []; g.push(i); group.set(e.u, g); } }); // the notes of one term
  let time = 0, beat = 0, k = 0, drift = 0, touch = 0, rep = 0, last = '', stretch = 1;
  const x = b => { const p = k ? cuts[k - 1][0] : 0, q = cuts[k] ? cuts[k][0] : S.total; return Math.max(0, Math.min(1, (b - p) / (q - p || 1))); };
  S.ev.forEach((e, i) => {
    if (e.t > beat + 1e-9) {
      const u = x(beat), end = Math.max(0, (u - .7) / .3), close = !cuts[k] || cuts[k][1]; drift = drift * .8 + bell() * .04;
      time += (e.t - beat) * stretch / (lineAt(beat).pace * (1 + a * (.13 * (4 * u * (1 - u)) - (close ? .3 : .22) * end * end - .04 * Math.max(0, 1 - u * 5) + drift))); beat = e.t; stretch = 1;
      if (cuts[k] && e.t >= cuts[k][0] - 1e-9) { time += a * (cuts[k][1] ? .9 + rnd() * .7 : .35 + rnd() * .55) * sec; k++; }
      map.push([time, beat]);
    }
    if (!e.s.length) return;
    const u = x(e.t), id = e.u + ':' + e.s; if (e.kind !== 'drone') { rep = id === last ? rep + 1 : 0; last = id; }
    const g = group.get(e.u) || [], pos = g.indexOf(i), run = g.length > 2 && pos >= 0, goal = run && pos === g.length - 1, way = run ? pos / (g.length - 1) : 0;
    if (e.kind !== 'drone') stretch = run ? goal ? 1 : 1 + a * (.07 - .2 * way) : S.ev[i + 1] && S.ev[i + 1].u === e.u || rep ? 1 + a * (rep % 2 ? -.055 : .055) : 1;
    touch = touch * .6 + bell() * .8;
    const nx = S.ev.find((q, j) => j > i && q.t > e.t + 1e-9 && q.s.length && q.kind !== 'drone'), gap = ((nx ? nx.t : S.total) - e.t) / sec, quick = e.s.length > 1 || e.kind === 'drone' ? 0 : Math.max(0, Math.min(1, (.6 - gap) / .4)); // quick: 1 for single notes a fifth of a second apart, 0 from .6 s on. A hand that hurries plucks lightly
    const db = lineAt(e.t).db - 3.5 * quick + a * (7.5 * (4 * u * (1 - u)) - 5 + touch * 2 + (run ? goal ? 1.8 : pos ? -1.6 : .6 : rep ? rep % 2 ? -3.2 : -1.2 : .9) + (e.d >= 2 && !run ? 1.2 : 0)), late = a * (bell() * .016 + (goal ? .012 + rnd() * .02 : 0)), wide = a * (e.d >= 2 || !rep && rnd() < .18 ? .03 + rnd() * .05 : rnd() * .026), up = !a || rnd() < .74 ? 1 : -1;
    [...e.s].sort((p, q) => up * (hz(e, p) - hz(e, q))).forEach((s, j) => { const f = hz(e, s), high = 2 * a * (Math.log2(f) - mean), v = Math.pow(10, (db + high + a * bell() * .5) / 20);
      notes.push({ at: time, off: Math.max(-.03, late) + j * (a ? .004 + wide : .013), hz: f, s, u: e.u, e: i, v: Math.min(1.2, VEL[e.kind] * (e.s.length > 2 ? .85 : 1) * v * (e.w ? e.w[e.s.indexOf(s)] : 1)), b: (st.tone === 'harp' ? Math.max(.35, Math.min(1.1, .95 + a * (db + high) * .06)) : 1 - a * Math.max(0, Math.min(.75, .38 - (db + high) * .06))) - .16 * quick, take: a ? Math.floor(rnd() * 3) : 0, c: a * bell() * 1.5 }); });
  });
  I.octaves(notes);
  const total = time + (S.total - beat) * (1 + a * .3); map.push([total, S.total]); return { notes, total, map, cuts: cuts.length };
}
async function render(p, secs, o = {}) { // the same thing written into a buffer, for listening tests
  const keep = { ...st }; Object.assign(st, o); const S = score(p), P = perform(S, st.human), q = 60 / st.bpm, c = new OfflineAudioContext(2, SR * secs, SR), to = room(st.tone, c, c.destination), hold = new Map(); if (st.tone === 'harp') space(to, H.openStrings(S.cfg, st.k).map(f => f * octave(S.cfg, st.k)), 0, c);
  for (const n of P.notes) { const w = .1 + n.at * q + n.off; if (w < secs - .1) pluck(n, w, c, st.tone, to, hold); }
  Object.assign(st, keep); return c.startRendering();
}

/* ---------- playing it, once or round and round ---------- */
let S = null, P = null, idx = 0, base = 0, timer = 0, playing = false;
const spb = () => 60 / st.bpm, GAP = 3; // beats of silence before the next round
function round(when) { S = score(st.preset, st.line); P = perform(S, st.human); idx = 0; base = when; open(S.cfg, st.k, when); prepare(P.notes); follow(); }
function next() { // all in turn: the next scholar's reading, in the workbench too
  const i = TURN.indexOf(st.preset); st.preset = TURN[(i + 1) % TURN.length]; st.k = 0; st.line = 'all'; store();
  if (H6) { mine = null; H6.preset(st.preset); H6.S.line = 'all'; sig = signature(); }
}
function fill() { // notes are handed over shortly before they are due; a hidden page is woken less often
  if (!playing || st.src !== 'hymn' || !ctx) return;
  const till = ctx.currentTime + (document.hidden ? 3 : AHEAD);
  for (let guard = 0; guard < 400; guard++) {
    if (idx >= P.notes.length) { const end = base + (P.total + GAP) * spb();
      if (st.loop === 'once') { if (ctx.currentTime > base + P.total * spb() + .4) finish(); break; } // the strings ring on
      if (end > till) break; if (st.loop === 'all') next(); round(Math.max(end, ctx.currentTime + .1)); draw(); if (!P.notes.length) break; continue; }
    const n = P.notes[idx], w = base + n.at * spb() + n.off; if (w > till) break;
    pluck(n, w); if (H6 && wide()) H6.vib(n.s, (w - ctx.currentTime) * 1000, Math.min(1, .25 + n.v * .8)); idx++;
  }
}
function rebase(change) { // tempo or manner change in the middle: the next note comes when it was due, the rest follows
  if (!playing || !P || st.src !== 'hymn' || idx >= P.notes.length) return change();
  const due = base + P.notes[idx].at * spb(); change(); base = due - P.notes[idx].at * spb();
}
function retune() { // only the strings stand differently: the same performance goes on with the new pitches
  S = score(st.preset, st.line); const hz = pitches(S, st.k); for (let i = idx; i < P.notes.length; i++) { const n = P.notes[i]; n.hz = hz(S.ev[n.e], n.s); }
  open(S.cfg, st.k); prepare(P.notes.slice(idx)); store(); draw();
}
async function start() {
  st.on = playing = true; store(); clearInterval(timer); hush();
  if (st.src === 'own') { if (!files.length) { playing = st.on = false; store(); } else playFile(); draw(); return; }
  audio.pause(); if (!ensure()) { playing = false; draw(); return; }
  round(ctx.currentTime + .2); timer = setInterval(fill, 150); fill(); draw();
}
function stop(ring) { playing = st.on = false; clearInterval(timer); if (!ring) hush(); audio.pause(); store(); if (H6 && mine && H6.S.playing === mine) { mine = null; H6.stop(); } mine = null; draw(); }
const finish = () => stop(true); // played once: nothing is cut off
const again = () => { store(); if (playing) start(); else draw(); };
document.addEventListener('visibilitychange', fill);

/* ---------- the workbench in its frame ---------- */
let H6 = null, shown = '', sig = '', mine = null; // mine: what the workbench believes to be playing, while the loop runs
const signature = () => JSON.stringify([H6.S.preset, H6.S.cfg, H6.S.k, H6.S.line]);
const along = (map, t) => { let a = 0, b = map.length - 1; while (a < b - 1) { const c = a + b >> 1; if (map[c][0] <= t) a = c; else b = c; } return map[a][1] + (map[b][1] - map[a][1]) * Math.max(0, Math.min(1, (t - map[a][0]) / (map[b][0] - map[a][0] || 1))); };
const beat = () => S.t0 + along(P.map, (ctx.currentTime - base) / spb()); // where the loop is, in beats of the score
function hands(W) { // everything the workbench plays by itself, from a single string to a whole piece, with this instrument and this touch
  const A = W.AU, low = f => f * octave(W.S.cfg, W.S.k); let one = null, more = 0;
  W.S.sound = true; // its own switch is hidden here: the panel above decides
  A.ensure = (cfg = W.S.cfg, k = W.S.k) => { if (!ensure()) return null; if (!playing) open(cfg, k); return A.ctx = ctx; }; // while the loop plays, the open strings are its own
  A.ready = A.tune = () => {}; // its strings are made here
  A.pluck = (f, when, v, s, to) => pluck({ hz: low(f), to: to && low(to), v, s: s || 5, b: st.tone === 'harp' ? .95 : .75, take: Math.floor(Math.random() * 3), c: 0, free: true }, when, ctx, st.tone, undefined, held, bench1);
  A.stopAll = () => { clearTimeout(more); hush(bench1); };
  W.play = (evs, t0, cfg, k) => { // called where the workbench would hand over its notes one by one
    const q = 60 / W.S.bpm; if (!A.ensure(cfg, k)) return { start: 0, spb: q, ctx: null };
    const real = W.S.real, whole = real && evs === real.events, end = Math.max(...evs.map(e => e.t + e.d)) - t0, X = { cfg, ev: evs.map(e => ({ ...e, t: e.t - t0 })).sort((x, y) => x.t - y.t), segs: whole ? real.segs.map(z => [z.start, z.end]).filter(z => z[1] > z[0]) : [[0, end]], total: end }, Y = perform(X, st.human, Math.random, W.S.bpm, k);
    for (const n of Y.notes.slice(0, 4)) string(n.hz, n.take, st.tone); prepare(Y.notes); // ready before the first stroke; the rest are made on the way
    const start = ctx.currentTime + .12; let j = 0; clearTimeout(more);
    const go = () => { for (const till = ctx.currentTime + (document.hidden ? 3 : AHEAD); j < Y.notes.length; j++) { const n = Y.notes[j], w = start + n.at * q + n.off; if (w > till) break; pluck(n, w, ctx, st.tone, undefined, held, bench1); W.vib(n.s, (w - ctx.currentTime) * 1000, Math.min(1, .25 + n.v * .8)); } if (j < Y.notes.length) more = setTimeout(go, 200); }; go();
    one = t => { const x = (t - start) / q; return x > Y.total ? t0 + end + x - Y.total : t0 + along(Y.map, x); }; return { start, spb: q, ctx };
  };
  W.where = p => one ? one(ctx.currentTime) : p.t0 + (ctx.currentTime - p.start) / p.spb;
}
function lend(d) { try { for (const s of document.styleSheets) for (const r of s.cssRules) if (r.cssText.startsWith('@font-face') && r.cssText.includes('Cuneiform')) { const e = d.createElement('style'); e.textContent = r.cssText; d.head.append(e); return; } } catch (e) { /* a style sheet from elsewhere: the workbench has its own link */ } } // cuneiform without the net
function follow() { if (!H6 || !playing || !P || st.src !== 'hymn') return; if (H6.S.playing) H6.stop(); if (st.piece !== 'h.6') { mine = null; return; } // the workbench shows the place in the hymn only
  H6.S.playing = mine = { kind: 'score', start: 0, spb: 1, t0: S.t0, t1: S.t0 + S.total, beat }; H6.button(); H6.kick(); }
function bench() { // put the workbench up, in the language of the page as far as it has it
  if (shown === M.bench) return; shown = M.bench; H6 = null; const f = $('mframe');
  f.onload = () => { const w = f.contentWindow; if (!w || !w.H6) return; H6 = w.H6; hands(H6); H6.low(st.low); lend(w.document); H6.set({ preset: st.preset, cfg: cfgOf(st.preset), bpm: st.bpm, k: st.k, line: st.line }); sig = signature(); follow();
    const pb = w.document.getElementById('playBtn'); if (pb) pb.onclick = () => { watch(); if (st.piece !== 'h.6') { st.piece = 'h.6'; start(); } else playing ? stop() : start(); }; // its Play button and the one above are one and the same; it stands under the hymn, so it plays the hymn
    w.document.addEventListener('keydown', e => { if (e.target.closest('input,textarea,select') || e.ctrlKey || e.altKey || e.metaKey) return; if (e.key === 'm' || e.key === 'M') playing ? stop() : start(); if (e.key === 'Escape') $('mdlg').close(); }); };
  if (typeof H6PAGE === 'string') f.srcdoc = H6PAGE.replace('{{LANG}}', shown); else f.src = `h6-${shown}.html`; // inside the page, or as a file beside it (see build.js)
}
function watch() { // has anything been changed in the workbench?
  if (!H6 || !$('mdlg').open) return; const W = H6.S;
  if (W.bpm !== st.bpm) { rebase(() => { st.bpm = W.bpm; }); store(); draw(); }
  if (signature() !== sig) { const plays = () => JSON.stringify([{ ...cfgOf(st.preset), micro: '' }, st.line]), was = plays(); sig = signature(); st.from = W.preset !== 'custom' ? '' : st.preset !== 'custom' ? st.preset : st.from; st.preset = W.preset; st.cfg = W.preset === 'custom' ? clean(W.cfg) : null; st.k = W.k; st.line = W.line; if (!playing || st.src !== 'hymn') { store(); draw(); } else if (st.piece === 'h.6' && plays() === was) retune(); else start(); }
  else if (playing && st.src === 'hymn' && mine && W.playing !== mine) stop(); // stopped there, or something else is being played there
  else if (playing && st.src === 'hymn' && !mine && W.playing) stop(); // a fragment plays above and something is started there: one thing at a time
}
setInterval(watch, 200);

/* ---------- the listener's own files: kept in this browser, never sent anywhere ---------- */
const audio = new Audio(); let files = [], fi = 0, url = '';
const db = () => new Promise((ok, no) => { const r = indexedDB.open(KEY, 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const box = async (mode, f) => { try { const d = await db(); return await new Promise((ok, no) => { const q = f(d.transaction('f', mode).objectStore('f')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } catch (e) { return null; } }; // without storage the files last until the page is closed
const keepFiles = () => box('readwrite', o => o.put(files.map(f => ({ name: f.name, blob: f.blob })), 'list'));
const ready = box('readonly', o => o.get('list')).then(a => { if (Array.isArray(a) && !files.length) files = a.filter(f => f && f.blob instanceof Blob); draw(); });
let broken = '';
const again1 = () => st.loopOwn === 'one' || st.loopOwn === 'all' && files.length === 1;
function playFile() { if (!files.length) return stop(); fi %= files.length; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(files[fi].blob); audio.src = url; audio.loop = again1(); audio.volume = Math.min(1, loud()); audio.play().catch(() => {}); draw(); }
audio.addEventListener('ended', () => { if (!playing || st.src !== 'own') return; if (st.loopOwn === 'once') return stop(); fi++; playFile(); });
audio.addEventListener('error', () => { if (!playing || st.src !== 'own' || !audio.src) return; broken = files[fi] ? files[fi].name : ''; files.splice(fi, 1); keepFiles(); files.length ? playFile() : stop(); });
function addFiles(list) { broken = ''; const n = files.length; for (const f of list) files.push({ name: f.name, blob: f }); if (files.length === n) return; keepFiles(); fi = n; st.src = 'own'; start(); }

/* a browser plays nothing before the first click, so music left on last time starts with it */
const wake = e => { if (e.target.closest && e.target.closest('#mbtn,#mdlg')) return; removeEventListener('pointerdown', wake, true); removeEventListener('keydown', wake, true); if (st.on && !playing) ready.then(start); };
if (st.on) { addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true); }

/* ---------- the panel ---------- */
const $ = id => document.getElementById(id), esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let M = null; // texts in the language of the page
const title = p => p === 'custom' ? M.custom : H.PRESETS[p].name + ' ' + H.PRESETS[p].year;
let benchOpen = false; const wide = () => $('mdlg').open && benchOpen && st.src === 'hymn';
function draw() {
  $('mbtn').setAttribute('aria-pressed', playing); if (!M) return;
  $('mbtn').title = M.h + (playing ? M.col + (st.src === 'own' ? files[fi] ? files[fi].name : '' : (st.piece === 'h.6' ? '' : st.piece + ', ') + title(st.preset)) : '') + ' (M)'; $('mbtn').setAttribute('aria-label', M.h); $('mbtn').lastElementChild.textContent = M.short;
  if (!$('mdlg').open) return;
  const own = st.src === 'own', w = wide(); $('mdlg').classList.toggle('wide', w); $('mframe').hidden = !w; $('mown').hidden = !own; if (w) bench();
  document.querySelectorAll('#msrc button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.s === st.src); b.textContent = M.src[b.dataset.s]; });
  document.querySelectorAll('#mdlg [data-h]').forEach(e => { e.hidden = own; });
  $('mplay').textContent = playing ? M.stop : M.play; $('mplay').setAttribute('aria-pressed', playing); $('mplay').disabled = own && !files.length;
  for (const n of ['vol', 'human', 'bpm']) { $('m' + n).value = st[n]; $('m' + n + 'o').textContent = n === 'bpm' ? st.bpm : n === 'human' && !st.human ? M.stiff : st[n] + ' %'; }
  const list = (id, o, v) => { const h = o.map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join(''), e = $(id); if (e.dataset.k !== h) { e.innerHTML = h; e.dataset.k = h; } e.value = v; }; // an open list is left alone
  list('mloop', LOOPS.map(k => [k, M.loops[k === 'all' && own ? 'files' : k]]), own ? st.loopOwn : st.loop); $('mloop').setAttribute('aria-label', M.loop);
  list('mpreset', [...H.PRESET_ORDER, 'custom'].map(k => [k, title(k)]), st.preset);
  list('mpiece', [['h.6', M.h6], ...PIECES.map(id => [id, M.frag(id, terms(H.FRAG.find(f => f.id === id)))])], st.piece); const fr = st.piece !== 'h.6'; $('mprow').hidden = own || !fr;
  if (fr && !own) { list('mgaps', GAPS.map(k => [k, M.gapsO[k]]), st.gaps); $('mtake').hidden = st.gaps !== 'improv'; const X = shownScore();
    $('mpnote').textContent = (X.plate ? M.pn.plate(X.plate) : X.own ? M.pn.own : M.pn.rule(H.PRESETS[X.rule].name)) + (X.fills ? M.pn.fill(X.fills) : st.gaps === 'join' ? M.pn.join : ''); }
  $('mhint').hidden = !(w && st.preset === 'custom'); $('mhint').textContent = M.hint(st.from ? title(st.from) : '');
  list('mtone', Object.entries(M.tones), st.tone); list('mlow', [[1, M.lows[1]], [0, M.lows[0]]], +st.low);
  $('mbench').textContent = benchOpen ? M.shut : M.open; $('mbench').setAttribute('aria-expanded', benchOpen);
  $('mfiles').innerHTML = files.map((x, i) => `<li${playing && i === fi ? ' class="on"' : ''}><button class="plain" data-f="${i}">${esc(x.name)}</button><button class="plain" data-d="${i}" aria-label="${esc(M.remove + ' ' + x.name)}">×</button></li>`).join('');
  $('mbad').textContent = broken ? M.bad(broken) : '';
}
let seenScore = null; // what the chosen piece comes to, worked out once for the line under the lists
function shownScore() { const id = JSON.stringify([st.piece, st.preset, st.from, st.gaps, st.take]); if (!seenScore || seenScore.id !== id) seenScore = { id, ...score(st.preset) }; return seenScore; }
function words(m) { M = m; document.querySelectorAll('#mdlg [data-m]').forEach(e => { e.textContent = M[e.dataset.m]; }); draw(); }
function pick(p) { // another scholar's reading, whole and untransposed
  st.preset = p; st.cfg = null; st.k = 0; st.line = 'all'; st.from = '';
  if (H6) { mine = null; H6.set({ preset: p, cfg: cfgOf(p), bpm: st.bpm, k: 0, line: 'all' }); sig = signature(); }
  again();
}
$('mbtn').classList.toggle('new', !st.seen); // it calls for attention until it has been opened once
$('mbtn').addEventListener('click', () => { if (!st.seen) { st.seen = true; store(); $('mbtn').classList.remove('new'); } $('mdlg').showModal(); draw(); if (H6) H6.kick(); });
$('mclose').addEventListener('click', () => $('mdlg').close());
$('mdlg').addEventListener('click', e => { if (e.target === $('mdlg')) $('mdlg').close(); });
$('msrc').addEventListener('click', e => { const s = e.target.dataset.s; if (!s || s === st.src) return; const was = playing; if (was) stop(); st.src = s; store(); if (was && (s === 'hymn' || files.length)) start(); else draw(); });
$('mplay').addEventListener('click', () => playing ? stop() : start());
$('mloop').addEventListener('change', e => { if (!LOOPS.includes(e.target.value)) return; st[st.src === 'own' ? 'loopOwn' : 'loop'] = e.target.value; audio.loop = again1(); store(); });
$('mbpm').addEventListener('input', e => { const v = +e.target.value; rebase(() => { st.bpm = v; }); $('mbpmo').textContent = v; if (H6) H6.tempo(v); store(); });
function own() { // a reading of one's own: the rules of the scholar chosen now, to be changed in the workbench, which opens
  if (st.preset !== 'custom') { st.from = st.preset; st.cfg = clean(cfgOf(st.preset)); st.preset = 'custom'; if (H6) { mine = null; H6.set({ preset: 'custom', cfg: st.cfg, bpm: st.bpm, k: st.k, line: st.line }); sig = signature(); } }
  benchOpen = true; again(); draw(); if (H6) H6.kick(); $('mdlg').scrollTop = 0;
}
$('mpreset').addEventListener('change', e => { if (H.PRESETS[e.target.value]) pick(e.target.value); else own(); });
$('mpiece').addEventListener('change', e => { const v = e.target.value; if (v !== 'h.6' && !PIECES.includes(v)) return; st.piece = v; st.line = v === 'h.6' ? st.line : 'all'; if (H6 && mine && H6.S.playing === mine) { mine = null; H6.stop(); } again(); });
$('mgaps').addEventListener('change', e => { if (GAPS.includes(e.target.value)) { st.gaps = e.target.value; again(); } });
$('mtake').addEventListener('click', () => { st.take = (st.take + 1) % 1e6; again(); });
$('mbench').addEventListener('click', () => { benchOpen = !benchOpen; draw(); if (benchOpen && H6) H6.kick(); $('mdlg').scrollTop = 0; });
$('mvol').addEventListener('input', e => { st.vol = +e.target.value; $('mvolo').textContent = st.vol + ' %'; I.volume(); audio.volume = Math.min(1, loud()); store(); });
$('mhuman').addEventListener('input', e => { rebase(() => { st.human = +e.target.value; if (S && playing) P = perform(S, st.human); }); $('mhumano').textContent = st.human ? st.human + ' %' : M.stiff; store(); });
$('mtone').addEventListener('change', e => { st.tone = e.target.value; again(); });
$('mlow').addEventListener('change', e => { st.low = e.target.value === '1'; if (H6) H6.low(st.low); again(); });
$('madd').addEventListener('click', () => $('minput').click());
$('minput').addEventListener('change', e => { addFiles([...e.target.files]); e.target.value = ''; });
$('mdlg').addEventListener('dragover', e => e.preventDefault());
$('mdlg').addEventListener('drop', e => { e.preventDefault(); const a = [...e.dataTransfer.files].filter(f => /^audio\/|^video\//.test(f.type) || /\.(mp3|m4a|ogg|opus|wav|flac|aac)$/i.test(f.name)); if (a.length) addFiles(a); });
$('mfiles').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; broken = '';
  if (b.dataset.f) { fi = +b.dataset.f; start(); return; }
  const i = +b.dataset.d, cur = i === fi; files.splice(i, 1); if (i < fi) fi--; keepFiles(); if (cur && playing) { files.length ? playFile() : stop(); } draw(); });
document.addEventListener('keydown', e => { if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && !e.target.closest('input,textarea,select')) playing ? stop() : start(); });
return { words, st, score, perform, render, string, start, stop, addFiles, get playing() { return playing; }, get ctx() { return ctx; }, get bench() { return H6; }, get audio() { return audio; }, get beat() { return playing && P && ctx ? beat() : null; } };
})();
