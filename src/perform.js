/* From a reading to a performance: when and how each note is played. Like strings.js this file is used in the workbench for
   the Hurrian hymn (github.com/Skatophagos/Hurrian-6) and, unchanged, in the Royal Game of Ur
   (github.com/Skatophagos/royal-game-of-ur), so that a reading is played by the same hand in both.

   With human = 0 everything is even, just as the rules or the score have it. Above that
   - the player takes a few terms of the notation in one breath and lets the strings ring before the next, longer at the end
     of a line; inside a breath the playing first gains and then loses speed and strength;
   - every line has a pace and a strength of its own, and a line that comes twice in a row is softer the second time;
   - a run leans towards its goal: quick and light on the way, the last note a little late and stronger;
   - repeated strokes go in twos, the first longer and stronger;
   - nobody sits out a long silence: one of more than three beats lasts half as long (the line breaks of Hagel's files);
   - high notes are a little louder, a louder stroke is also a brighter one, and the strings of a pair are rolled, mostly
     from below; tempo and strength drift slowly, as no hand is a clock.
   The amounts follow two recorded performances of the hymn on harp and lyre: a breath every four to six seconds, strokes 3
   to 50 ms apart, strengths spread by about 3 dB. No note is added, left out or changed, and each time comes out
   differently.

   makePerformer(H, octaves)   H: freqs, freqAt and playOctave of engine.js; octaves: that of strings.js
   pitches(cfg, k, oct)        a function of e and s: what string s sounds at the event e, in Hz
   perform(S, o)               S: { cfg, ev: the events in their order, from beat 0 on, segs: [start, end] of every line, total }
                               o: { human: 0-100, bpm, k: steps of retuning, oct: see playOctave, tone, rnd }
                               gives { notes, total, map }: each note with its moment in beats of the chosen tempo, the
                               length of the whole, and pairs of beats, in the performance and in the score
   begin(S, o, spb)            a performance on its way. o() gives what perform() wants and spb() the seconds in a beat, as both
                               can change in the middle
     go(t)                     it begins at the moment t; all moments are in seconds
     feed(till, hand)          calls hand(note, moment) for everything that is due before till, shortly before it is due: a
                               whole piece handed over at once would keep hundreds of idle nodes busy; true when nothing is left
     change(now, what, anew)   what() changes the tempo or, with anew, the manner: the next note comes when it was due, the
                               rest follows
     tune(S)                   the strings stand differently: the same performance goes on with other pitches
     place(t), end, rest       the place in the score at the moment t; when it is over; the notes that are still to come
     done                      when its last note has had its time: what follows another piece or reading counts from here, so that
                               the silence of a tablet broken at its end is not added to the pause between two pieces */
function makePerformer(H, octaves) {
function breaths(S, beatsPer, rnd) { // where to breathe: at the end of every line, and inside it between two terms once enough has been played
  const cuts = []; let from = 0, want = beatsPer * (.8 + rnd() * .5);
  S.ev.forEach((e, i) => { const p = S.ev[i - 1]; if (!p || e.t <= p.t + 1e-9) return;
    const line = S.segs.some(q => Math.abs(q[0] - e.t) < 1e-6 && e.t > 0), term = p.u !== e.u, left = (S.segs.find(q => q[1] > e.t + 1e-6) || [0, S.total])[1] - e.t;
    if (line || term && e.t - from >= want && left > beatsPer * .35 || e.t - from >= want * 1.7 && String(p.s) !== String(e.s)) { cuts.push([e.t, line]); from = e.t; want = beatsPer * (.8 + rnd() * .5); } });
  return cuts;
}
function pitches(cfg, k, oct) {
  const fr = H.freqs(cfg, k, 0), m = Math.pow(2, H.playOctave(cfg, oct));
  return (e, s) => (e.c ? Math.pow(2, e.c[e.s.indexOf(s)] / 1200) : 1) * (e.sharp7 && s === 7 ? fr[4] * Math.pow(2, (cfg.dir === 'desc' ? -1 : 1) * 498.045 / 1200) : H.freqAt(fr, cfg, s)) * Math.pow(2, e.oct || 0) * m;
}
function perform(S, o) {
  const rnd = o.rnd || Math.random, a = o.human / 100, bell = () => (rnd() + rnd() + rnd() - 1.5) / .5, sec = o.bpm / 60; // sec: beats in a second
  const hz = pitches(S.cfg, o.k, o.oct), all = S.ev.flatMap(e => e.s.map(s => Math.log2(hz(e, s)))), mean = all.reduce((x, y) => x + y, 0) / (all.length || 1);
  const VEL = { dyad: .55, note: .78, emb: .55, drone: .32, aud: .65 }, cuts = a ? breaths(S, 4.6 * sec, rnd) : [], notes = [], map = [[0, 0]];
  const lines = S.segs.map((q, i) => { const id = n => S.ev.filter(e => e.t >= S.segs[n][0] - 1e-9 && e.t < S.segs[n][1] - 1e-9).map(e => e.s + ':' + e.d).join(), echo = i > 0 && id(i) === id(i - 1); return { db: a * (bell() * 1.3 - (echo ? 3 : 0)), pace: 1 + a * bell() * .04 }; }), lineAt = t => lines[Math.max(0, S.segs.findIndex(q => t < q[1] - 1e-9))] || { db: 0, pace: 1 };
  const group = new Map(); S.ev.forEach((e, i) => { if (e.kind === 'note' || e.kind === 'emb') { const g = group.get(e.u) || []; g.push(i); group.set(e.u, g); } }); // the notes of one term
  let time = 0, beat = 0, k = 0, drift = 0, touch = 0, rep = 0, last = '', stretch = 1, held = 0, cut = 0; // held: where the last note ends; cut: how much of the silence after it has passed
  const x = b => { const p = k ? cuts[k - 1][0] : 0, q = cuts[k] ? cuts[k][0] : S.total; return Math.max(0, Math.min(1, (b - p) / (q - p || 1))); };
  S.ev.forEach((e, i) => {
    if (e.t > beat + 1e-9) {
      const u = x(beat), end = Math.max(0, (u - .7) / .3), close = !cuts[k] || cuts[k][1]; drift = drift * .8 + bell() * .04;
      const still = Math.max(0, e.t - Math.max(beat, held)), long = a > 0 && e.t - held > 3, wait = long ? Math.max(0, (e.t - held) / 2 - cut) : 0; cut += long ? wait : still; // still: the silent part of this step; a long silence takes half its time, counted evenly, and is the breath
      time += (e.t - beat - (long ? still : 0)) * stretch / (lineAt(beat).pace * (1 + a * (.13 * (4 * u * (1 - u)) - (close ? .3 : .22) * end * end - .04 * Math.max(0, 1 - u * 5) + drift))) + wait; beat = e.t; stretch = 1;
      if (cuts[k] && e.t >= cuts[k][0] - 1e-9) { if (!long) time += a * (cuts[k][1] ? .9 + rnd() * .7 : .35 + rnd() * .55) * sec; k++; }
      map.push([time, beat]);
    }
    if (!e.s.length) return; held = Math.max(held, e.t + e.d); cut = 0;
    const u = x(e.t), id = e.u + ':' + e.s; if (e.kind !== 'drone') { rep = id === last ? rep + 1 : 0; last = id; }
    const g = group.get(e.u) || [], pos = g.indexOf(i), run = g.length > 2 && pos >= 0, goal = run && pos === g.length - 1, way = run ? pos / (g.length - 1) : 0;
    if (e.kind !== 'drone') stretch = run ? goal ? 1 : 1 + a * (.07 - .2 * way) : S.ev[i + 1] && S.ev[i + 1].u === e.u || rep ? 1 + a * (rep % 2 ? -.055 : .055) : 1;
    touch = touch * .6 + bell() * .8;
    const nx = S.ev.find((q, j) => j > i && q.t > e.t + 1e-9 && q.s.length && q.kind !== 'drone'), gap = ((nx ? nx.t : S.total) - e.t) / sec, quick = e.s.length > 1 || e.kind === 'drone' ? 0 : Math.max(0, Math.min(1, (.6 - gap) / .4)); // quick: 1 for single notes a fifth of a second apart, 0 from .6 s on. A hand that hurries plucks lightly
    const db = lineAt(e.t).db - 3.5 * quick + a * (7.5 * (4 * u * (1 - u)) - 5 + touch * 2 + (run ? goal ? 1.8 : pos ? -1.6 : .6 : rep ? rep % 2 ? -3.2 : -1.2 : .9) + (e.d >= 2 && !run ? 1.2 : 0)), late = a * (bell() * .016 + (goal ? .012 + rnd() * .02 : 0)), wide = a * (e.d >= 2 || !rep && rnd() < .18 ? .03 + rnd() * .05 : rnd() * .026), up = !a || rnd() < .74 ? 1 : -1;
    [...e.s].sort((p, q) => up * (hz(e, p) - hz(e, q))).forEach((s, j) => { const f = hz(e, s), high = 2 * a * (Math.log2(f) - mean), v = Math.pow(10, (db + high + a * bell() * .5) / 20);
      notes.push({ at: time, off: Math.max(-.03, late) + j * (a ? .004 + wide : .013), hz: f, s, u: e.u, e: i, v: Math.min(1.2, VEL[e.kind] * (e.s.length > 2 ? .85 : 1) * v * (e.w ? e.w[e.s.indexOf(s)] : 1)), b: (o.tone === 'harp' ? Math.max(.35, Math.min(1.1, .95 + a * (db + high) * .06)) : 1 - a * Math.max(0, Math.min(.75, .38 - (db + high) * .06))) - .16 * quick, take: a ? Math.floor(rnd() * 3) : 0, c: a * bell() * 1.5 }); });
  });
  octaves(notes);
  const total = time + (S.total - beat) * (1 + a * .3); map.push([total, S.total]); return { notes, total, sound: total - Math.max(0, S.total - held) * (1 + a * .3), map, cuts: cuts.length }; // sound: where the last note has had its time; after it a broken tablet may still be silent
}
const along = (map, t) => /* the place in the score at beat t of the performance */ { let a = 0, b = map.length - 1; while (a < b - 1) { const c = a + b >> 1; if (map[c][0] <= t) a = c; else b = c; } return map[a][1] + (map[b][1] - map[a][1]) * Math.max(0, Math.min(1, (t - map[a][0]) / (map[b][0] - map[a][0] || 1))); };
function begin(S, o, spb) {
  let P = perform(S, o()), j = 0, start = 0, hand = null, way = null; // way: from where the playhead was at a change to where the next note stands
  const N = () => P.notes[j], when = n => start + n.at * spb() + n.off;
  return {
    go(t) { start = t; }, get end() { return start + P.total * spb(); }, get done() { return start + P.sound * spb(); }, get rest() { return P.notes.slice(j); },
    feed(till, h) { hand = h; for (; N(); j++) { const w = when(N()); if (w > till) return false; h(N(), w); } return true; },
    change(now, what, anew) {
      while (hand && j && N() && N().e === P.notes[j - 1].e) { hand(N(), when(N())); j++; } // no pair is torn apart
      const n = N(), p = this.place(now), x = (now - start) / spb(), due = n ? start + n.at * spb() : now; what(); if (anew && n) P = perform(S, o());
      start = due - (n ? N().at : x) * spb(); way = n ? { t: now, p, due, q: S.ev[n.e].t } : null;
    },
    tune(S2) { S = S2; const q = o(), hz = pitches(S.cfg, q.k, q.oct); for (const n of this.rest) n.hz = hz(S.ev[n.e], n.s); },
    place(t) { if (way && t < way.due) return way.p + (way.q - way.p) * Math.max(0, t - way.t) / (way.due - way.t); const x = (t - start) / spb(); return x > P.total ? S.total + x - P.total : along(P.map, x); }
  };
}
return { pitches, perform, begin };
}
if (typeof module !== 'undefined') module.exports = { makePerformer };
