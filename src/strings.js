/* Two plucked instruments, worked out in the browser, the room they stand in, and the hand that looks after the strings.
   This file is used in the workbench for the Hurrian hymn (github.com/Skatophagos/Hurrian-6) and, unchanged, in the Royal
   Game of Ur (github.com/Skatophagos/royal-game-of-ur), so that a reading is played on the same instruments in both.

   lyre: a plucked string (Karplus and Strong), short and bright, in a small room.
   harp: every partial worked out by itself, after measurements of single notes in two recordings of the hymn: the first
   partial rings for ten seconds, whatever lies above 700 Hz is gone in one or two; low strings have a weak fundamental;
   each partial swings in two planes that are not quite in tune and do not die at the same rate; finger and wood sound with
   the stroke, the open strings answer softly, and the whole stands in a hall. No recording is used in the sound itself.
   What costs time is the hall (one convolution, for harp and open strings together) and the making of a string. So the
   sound runs at 32 kHz, as nothing here lies above 9 kHz; a string is made once for every quarter of a semitone and kept;
   strings are made ahead, one at a time.

   makeStrings(o)   o.latency: the buffer in seconds; o.tone(): 'harp' or 'lyre'; o.gain(): how loud the whole is
   pluck(n, when)   n: { hz, v strength, s string, b brightness, take 0-3 where it is plucked, c cents, to: a pitch to be
                    tuned to, free: a hand on the lyre rather than a reading being played } */
function makeStrings(o) {
const HALL = .5; // how much is heard of the harp's hall and of its open strings
const SR = 32000, MID = 3, FADE = [1, 1, .8, .55, .3, .1, .03]; // MID: plucked at the middle, where the even partials do not sound; FADE: see pluck
let ctx = null, out = null, making = 0, tuned = ''; const bus = {}, cache = new Map(), live = new Set(), held = new Map();
function ensure() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { ctx = new C({ latencyHint: o.latency, sampleRate: SR }); } catch (e) { ctx = new C(); } out = ctx.createGain(); out.gain.value = o.gain(); out.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume();
  room(o.tone()); return ctx;
}
const volume = () => { if (out) out.gain.setTargetAtTime(o.gain(), ctx.currentTime, .02); };
function room(tone, c = ctx, to = out) { // body of the instrument and the space around it
  if (c === ctx && bus[tone]) return bus[tone];
  const harp = tone === 'harp', f = (type, hz, q, db) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = hz; if (q) b.Q.value = q; if (db) b.gain.value = db; return b; };
  const comp = c.createDynamicsCompressor(); comp.threshold.value = harp ? -14 : -16; comp.knee.value = 12; comp.ratio.value = harp ? 2 : 3; comp.attack.value = harp ? .012 : .004; comp.release.value = .25; comp.connect(to);
  const inp = c.createGain(); inp.gain.value = harp ? .56 : .62; let n = inp;
  for (const x of harp ? [f('highpass', 45), f('peaking', 210, .9, 1.5), f('lowpass', 9000)] : [f('highpass', 55), f('peaking', 230, 1.1, 4), f('peaking', 1400, .9, 2.5), f('lowpass', 6800)]) n = n.connect(x);
  n.connect(comp); inp.body = n; inp.comp = comp; if (c === ctx) bus[tone] = inp; if (!harp) space(inp, null, 0, c); return inp;
}
const halls = {}, power = (d, sr) => { let e = 0; for (const x of d) for (let i = 0; i < x.length; i++) e += x[i] * x[i]; return .00125 * 44100 / sr / Math.max(.000125, Math.sqrt(e / d.length / d[0].length)); }; // the scale a convolver would choose for itself
function hall(harp, sr) { // two channels of dying noise
  const id = harp + '.' + sr; if (halls[id]) return halls[id]; const len = Math.floor(sr * (harp ? 3.4 : 1.8)), r = [];
  for (let ch = 0; ch < 2; ch++) { const d = new Float32Array(len); let p = 0;
    for (let i = 0; i < len; i++) { const x = i / len, r = Math.random() * 2 - 1; if (harp) { const k = 1 - Math.pow(.25 + .62 * Math.min(1, x * 2.2), 48000 / sr); p += k * (r - p); d[i] = p * Math.exp(-6.2 * x) * Math.min(1, i / (sr * .03)); } else d[i] = r * Math.pow(1 - x, 3.4) * Math.min(1, i / (sr * .012)); } r.push(d); } // a hall swallows the high tones first
  const g = power(r, sr) * (harp ? .85 * HALL : .2); for (const d of r) for (let i = 0; i < len; i++) d[i] *= g; return halls[id] = r;
}
function space(inp, fr, when, c = ctx) { // the hall, and in it the strings nobody touches (fr): they answer when a neighbour of the same pitch is played
  const sr = c.sampleRate, d = hall(!!fr, sr).map(x => x.slice());
  if (fr) { const len = Math.floor(sr * 3), h2 = [0, 1].map(() => { const d = new Float32Array(len); for (const f of fr) for (let h = 1; h < 4; h++) { const w = 2 * Math.PI * f * h / sr, q = Math.pow(10, -(9 + 9 * h) / 20 / sr), c = 2 * q * Math.cos(w), e = q * q, ph = Math.random() * 6.28; let x = Math.sin(ph) / h, y = Math.sin(ph - w) / h / q; for (let i = 0; i < len; i++) { d[i] += x; const n = c * x - e * y; y = x; x = n; } } return d; });
    const g = power(h2, sr) * .1 * HALL; for (let ch = 0; ch < 2; ch++) for (let i = 0; i < len; i++) d[ch][i] += h2[ch][i] * g; }
  const b = c.createBuffer(2, d[0].length, sr), v = c.createConvolver(), gate = c.createGain(); d.forEach((x, ch) => b.copyToChannel(x, ch)); v.normalize = false; v.buffer = b;
  if (inp.gate) { const old = inp.gate, end = inp.tail; clearTimeout(inp.more); if (inp.last) inp.last(); old.gain.setTargetAtTime(0, when, .03); gate.gain.value = 0; gate.gain.setTargetAtTime(1, when, .03); inp.last = () => { try { inp.body.disconnect(old); end.disconnect(); } catch (e) { /* gone already */ } inp.last = null; }; inp.more = setTimeout(() => inp.last && inp.last(), (when - c.currentTime + 4) * 1000); } // the old hall rings out
  inp.body.connect(gate).connect(v).connect(inp.comp); inp.gate = gate; inp.tail = v;
}
const name = (freq, take, tone) => tone + Math.round(48 * Math.log2(freq / 440)) + '.' + take;
function string(freq, take, tone) {
  const id = name(freq, take, tone), sr = tone === 'harp' ? SR : 48000; if (cache.has(id)) { const r = cache.get(id); cache.delete(id); cache.set(id, r); return r; } freq = 440 * Math.pow(2, Math.round(48 * Math.log2(freq / 440)) / 48);
  let y, f0, N, buf; const room = len => (buf = new AudioBuffer({ length: len, sampleRate: sr })).getChannelData(0); // worked out where it will be kept: a string is nearly a megabyte
  if (tone === 'lyre') {
    N = Math.max(4, Math.round(sr / freq - .5)); f0 = sr / (N + .5); const T60 = Math.max(1, Math.min(3.3, 3.3 - Math.log2(Math.max(f0, 80) / 80) * .55)), len = Math.floor(sr * Math.min(T60 * 1.05, 3.5)), rho = Math.pow(.001, 1 / (T60 * f0)), exc = new Float32Array(N), P = Math.max(1, Math.round(N * [.17, .14, .21, .5][take])); y = room(len);
    for (let i = 0, p = 0; i < N; i++) exc[i] = p = p * .42 + (Math.random() * 2 - 1) * .58;
    for (let i = 0; i < N; i++) y[i] = take === MID ? (i < P ? exc[i] : .1 * exc[i] - .9 * y[i - P]) : exc[i] - (i >= P ? exc[i - P] * .85 : 0);
    for (let i = N; i < len; i++) y[i] = rho * .5 * (y[i - N] + (i > N ? y[i - N - 1] : 0));
  } else {
    f0 = freq; const len = Math.floor(sr * 7), spot = [.22, .27, .18, .5][take], slope = .95 + .45 * Math.max(0, Math.min(1, Math.log2(f0 / 95) / 1.6)), top = Math.min(48, Math.floor(9500 / f0)); y = room(len);
    const mode = (hz, amp, loss, phase = 0) => { // one decaying sine, by recursion; loss in dB a second
      const q = Math.pow(10, -loss / 20 / sr), w = 2 * Math.PI * hz / sr, c = 2 * q * Math.cos(w), d = q * q, end = Math.min(len, Math.floor(sr * 72 / loss)); let a = amp * Math.sin(phase), b = amp * Math.sin(phase - w) / q;
      for (let i = 0; i < end; i++) { y[i] += a; const n = c * a - d * b; b = a; a = n; } };
    for (let h = 1; h <= top; h++) {
      const hz = h * f0 * Math.sqrt(1 + 3e-5 * h * h), loss = 2 + .032 * hz, amp = Math.abs(Math.sin(h * Math.PI * spot)) / Math.pow(h, slope) / Math.sqrt(1 + Math.pow(205 / hz, 4)) * (1 + (Math.random() - .5) * .3) + .012 / h;
      mode(hz, amp * .68, loss * 1.3); mode(hz * (1 + (.0002 + Math.random() * .0004) * (Math.random() < .5 ? -1 : 1)), amp * .32, loss * .55);
    }
    for (const [hz, amp] of [[104, .04], [178, .10], [271, .08], [430, .06], [760, .03]]) mode(hz * (1 + (Math.random() - .5) * .04), amp, 110 + Math.random() * 40); // the wood
    const lp = k => 1 - Math.pow(1 - k, 48000 / sr), k1 = lp(.45), k2 = lp(.06); let p = 0, o = 0; const n = Math.floor(sr * .022); for (let i = 0; i < n; i++) { const x = (Math.random() * 2 - 1) * Math.sqrt(sr / 48000); p += k1 * (x - p); o += k2 * (p - o); y[i] = y[i] * Math.min(1, (i + 4) / (sr * .0014)) + (p - o) * .72 * Math.min(1, i / 20) * Math.pow(1 - i / n, 3); } // the finger
  }
  const len = y.length, m = Math.min(len, Math.floor(sr * .12)); let e = 0; for (let i = 0; i < m; i++) e += y[i] * y[i]; // equal strength, so that loudness comes from the playing alone
  const g = .2 / Math.sqrt(e / m || 1), fade = Math.floor(sr * .08); for (let i = 0; i < len; i++) y[i] *= g * (i > len - fade ? (len - i) / fade : 1);
  const r = { buf, f0 }; cache.set(id, r); if (cache.size > 54) cache.delete(cache.keys().next().value); return r;
}
function prepare(notes, i = 0) { // the strings a piece will need, one at a time and in good time
  clearTimeout(making); const want = [], seen = new Set(); for (const n of notes) { const id = name(n.hz, n.take, o.tone()); if (!seen.has(id)) { seen.add(id); want.push([n.hz, n.take]); } }
  const go = () => { while (i < want.length && cache.has(name(...want[i], o.tone()))) i++; if (i >= want.length || i >= 50) return; string(...want[i], o.tone()); making = setTimeout(go, 45); }; making = setTimeout(go, 60);
}
function pluck(n, when, c = ctx, tone = o.tone(), to = c === ctx ? bus[tone] : null, hold = held, set = live) {
  const { buf, f0 } = string(n.hz, n.take, tone), src = c.createBufferSource(), g = c.createGain(); when = Math.max(when, c.currentTime); src.buffer = buf; src.playbackRate.value = n.hz / f0 * Math.pow(2, n.c / 1200); g.gain.value = n.v; if (n.to) { const p = src.playbackRate; p.setValueAtTime(n.hz / f0, when + .25); p.exponentialRampToValueAtTime(n.to / f0, when + .85); } // a string being tuned
  const b = c.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = .3; b.frequency.value = 900 * Math.pow(7.5, n.b); let x = src.connect(g).connect(b);
  if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = (Math.max(1, Math.min(9, n.s)) - 5) * (tone === 'harp' ? .15 : .06); x = x.connect(p); }
  x.connect(to); src.start(when); const was = hold.get(n.s); if (was) { was.g.gain.setTargetAtTime(0, when, .02); was.src.stop(when + .25); } // touching a string again ends its old tone
  if (!n.free) { /* In a reading the hand looks after what it has played; a hand on the lyre of the workbench (free) lets everything
    ring. A tone is left alone while the next stroke sounds. From the stroke after that on it dies away, faster with every
    stroke: FADE says what one stroke leaves of a tone struck so many strokes ago, and the time is that between the last two
    strokes, so that the count holds at any tempo. After five strokes little is left, the sixth ends it. A neighbour of the
    string now struck is a step ahead, as seconds cloud a line sooner than thirds do. */
    if (when > (hold.t1 || -9) + .09) { hold.t0 = hold.t1 || -9; hold.t1 = when; hold.n = (hold.n || 0) + 1; } // a new stroke; t0 is the one before
    const gap = Math.max(.1, Math.min(1.5, hold.t1 - hold.t0)), at = hold.t1 + .02, last = FADE.length - 1;
    for (const [k, h] of hold) if (k !== n.s && h.at < hold.t1 - .045) {
      let step = h.n === hold.n ? 0 : 1; h.n = hold.n; if (!h.near && Math.abs(k - n.s) === 1) { h.near = true; step++; } if (!step) continue;
      h.age += step; const left = FADE[Math.min(h.age, last)]; if (left === 1) continue;
      const tau = gap / Math.log(1 / left); h.g.gain.setTargetAtTime(0, at, tau); if (h.age >= last && !h.end) { h.end = true; h.src.stop(at + 8 * tau); } // what can no longer be heard is taken off the sound thread
    }
  }
  hold.set(n.s, { g, src, at: when, age: 0, n: hold.n });
  if (c === ctx) { set.add(src); src.onended = () => { set.delete(src); const h = held.get(n.s); if (h && h.g === g) held.delete(n.s); }; }
}
function still(when = ctx ? ctx.currentTime : 0, hold = held, tau = .18) { // a hand laid on the strings: what rings is gone within a second
  for (const h of hold.values()) if (!h.end) { h.end = true; h.g.gain.setTargetAtTime(0, when, tau); h.src.stop(when + 8 * tau); }
}
function hush(set = live) { for (const s of set) try { s.stop(); } catch (e) { /* over already */ } set.clear(); held.clear(); }
function open(fr, when = ctx ? ctx.currentTime : 0) { // the harp's open strings follow the tuning; fr: their pitches
  if (!ctx || o.tone() !== 'harp') return; const id = fr.map(f => f.toFixed(1)).join(); if (id === tuned) return; tuned = id; space(room('harp'), fr, when);
}
/* A string struck together with its own octave. The second partial of the lower string lies exactly on the upper string and
   is, in both instruments, about as strong as the whole of it: at equal strength the upper one is hardly heard as a string
   of its own, and the two together are louder than anything round them. So the lower one is plucked at its middle, where
   the even partials do not sound; if it was the stronger of the two, both get the same strength, together no more than
   the louder one had; and the upper one follows a thirtieth of a second later, as two fingers do.
   notes: { at, hz, v, off, take }, at: the moment of the stroke, off: seconds after it. Changed in place. */
function octaves(notes) {
  const by = new Map(); for (const n of notes) { const k = n.at.toFixed(6), g = by.get(k); g ? g.push(n) : by.set(k, [n]); }
  for (const g of by.values()) if (g.length > 1) for (const a of g) for (const b of g) {
    const x = Math.log2(b.hz / a.hz); if (x < .9 || Math.abs(x - Math.round(x)) > .03) continue; // b an octave or more above a
    a.take = MID; if (b.v < a.v) a.v = b.v = a.v * Math.SQRT1_2; b.off = Math.max(b.off, a.off + .03);
  }
  return notes;
}
return { SR, MID, ensure, volume, room, space, string, prepare, pluck, hush, still, open, octaves, live, held, get ctx() { return ctx; } };
}
if (typeof module !== 'undefined') module.exports = { makeStrings };
