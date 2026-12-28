/* Background music: the Hurrian hymn h.6 on a synthetic lyre, after any of the readings in src/hymn.js, or the listener's
   own files. Nothing is loaded from elsewhere and no file leaves the device. The interface is at the end. */
const Music = (() => {
const H = Hymn, KEY = 'ur-twenty-squares-music', TURN = H.PRESET_ORDER.filter(k => k !== 'gibson'); // Gibson's is a tablature, not a tune
const st = { src: 'hymn', preset: 'dumbrill', cfg: null, k: 0, line: 'all', bpm: 84, human: 70, vol: 45, tone: 'harp', low: true, on: false }; // low: an octave below the pitches in which the scholars write
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (['hymn', 'own'].includes(o.src)) st.src = o.src;
  if (H.PRESETS[o.preset] || o.preset === 'turn') st.preset = o.preset;
  if (o.preset === 'custom' && o.cfg && H.READINGS[o.cfg.reading]) { st.preset = 'custom'; st.cfg = clean(o.cfg); }
  for (const [n, a, b] of [['k', 0, 6], ['bpm', 40, 160], ['human', 0, 100], ['vol', 0, 100]]) if (Number.isFinite(o[n])) st[n] = Math.max(a, Math.min(b, Math.round(o[n])));
  if (['harp', 'lyre'].includes(o.tone)) st.tone = o.tone; st.low = o.low !== false; st.on = o.on === true;
} catch (e) { /* storage may be blocked */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...st, line: undefined })); } catch (e) { /* fine */ } };
function clean(c) { const r = { ...H.DEFAULT_CFG }; for (const k in r) if (k in c && (typeof c[k] === typeof r[k] || k === 'double' || k === 'pub')) r[k] = c[k]; r.pub = null; return r; }

/* ---------- two instruments ----------
   lyre: the plucked string of the workbench, short and bright, in a small room.
   harp: built to behave like recorded harps. Low partials ring on for many seconds and high ones die quickly, the string
   is set off in the shape a finger gives it, it swings in two planes that are not quite in tune, and it stands in a hall.
   Both are Karplus-Strong delay lines worked out here; no recording is used. */
let ctx = null, out = null; const bus = {}, cache = new Map(), live = new Set(), held = new Map();
function ensure() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); out = ctx.createGain(); out.gain.value = loud(); out.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume();
  room(st.tone); return ctx;
}
const loud = () => Math.pow(st.vol / 100, 1.6) * 1.1;
function room(tone, c = ctx, to = out) { // body of the instrument and the space around it
  if (c === ctx && bus[tone]) return bus[tone];
  const harp = tone === 'harp', f = (type, hz, q, db) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = hz; if (q) b.Q.value = q; if (db) b.gain.value = db; return b; };
  const comp = c.createDynamicsCompressor(); comp.threshold.value = harp ? -14 : -16; comp.knee.value = 12; comp.ratio.value = harp ? 2 : 3; comp.attack.value = harp ? .012 : .004; comp.release.value = .25; comp.connect(to);
  const inp = c.createGain(); inp.gain.value = harp ? .5 : .62; let n = inp;
  for (const x of harp ? [f('highpass', 45), f('peaking', 110, .8, 2.5), f('peaking', 240, 1, 3), f('peaking', 620, 1.2, -2), f('lowpass', 6500)] : [f('highpass', 55), f('peaking', 230, 1.1, 4), f('peaking', 1400, .9, 2.5), f('lowpass', 6800)]) n = n.connect(x);
  n.connect(comp);
  const sr = c.sampleRate, len = Math.floor(sr * (harp ? 3.4 : 1.8)), ir = c.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let p = 0;
    for (let i = 0; i < len; i++) { const x = i / len, r = Math.random() * 2 - 1; if (harp) { const k = .75 - .62 * Math.min(1, x * 2.2); p += k * (r - p); d[i] = p * Math.exp(-6.2 * x) * Math.min(1, i / (sr * .03)) * 1.6; } else d[i] = r * Math.pow(1 - x, 3.4) * Math.min(1, i / (sr * .012)); } } // a hall swallows the high tones first
  const conv = c.createConvolver(), wet = c.createGain(); conv.buffer = ir; wet.gain.value = harp ? .55 : .2; n.connect(conv).connect(wet).connect(comp);
  return c === ctx ? bus[tone] = inp : inp;
}
function loop(exc, len, rho, a) { // the delay line: what comes round again is a little weaker (rho) and a little duller (a)
  const N = exc.length, y = new Float32Array(len); y.set(exc.subarray(0, Math.min(N, len))); let p = 0;
  for (let i = N; i < len; i++) y[i] = p = rho * (1 - a) * y[i - N] + a * p;
  return y;
}
function string(freq, take, tone, c = ctx) {
  const sr = c.sampleRate, id = tone + Math.round(sr / freq * 2) + '.' + take; if (c === ctx && cache.has(id)) return cache.get(id);
  let y, f0, N;
  if (tone === 'lyre') {
    N = Math.max(4, Math.round(sr / freq - .5)); f0 = sr / (N + .5); const T60 = Math.max(1, Math.min(3.3, 3.3 - Math.log2(Math.max(f0, 80) / 80) * .55)), len = Math.floor(sr * Math.min(T60 * 1.05, 3.5)), rho = Math.pow(.001, 1 / (T60 * f0)), exc = new Float32Array(N), P = Math.max(1, Math.round(N * [.17, .14, .21][take])); y = new Float32Array(len);
    for (let i = 0, p = 0; i < N; i++) exc[i] = p = p * .42 + (Math.random() * 2 - 1) * .58;
    for (let i = 0; i < N; i++) y[i] = exc[i] - (i >= P ? exc[i - P] * .85 : 0);
    for (let i = N; i < len; i++) y[i] = rho * .5 * (y[i - N] + (i > N ? y[i - N - 1] : 0));
  } else {
    const w = 2 * Math.PI * 1600 / sr, k = 17 / (freq * 4.343 * w * w), a = (2 * k + 1 - Math.sqrt(4 * k + 1)) / (2 * k); // 17 dB a second at 1600 Hz, on every string
    N = Math.max(4, Math.round(sr / freq - a / (1 - a))); f0 = sr / (N + a / (1 - a));
    const low = 5 + 3.2 * Math.max(0, Math.log2(f0 / 90)), len = Math.floor(sr * Math.min(6.5, 58 / low)), spot = [.2, .27, .15][take], exc = new Float32Array(N), top = Math.min(40, Math.floor(7000 / f0));
    for (let h = 1; h <= top; h++) { const g = Math.sin(h * Math.PI * spot) / Math.pow(h, 1.05) * (1 + (Math.random() - .5) * .35); for (let i = 0; i < N; i++) exc[i] += g * Math.sin(2 * Math.PI * h * i / N); }
    const one = loop(exc, len, Math.pow(10, -(low * 1.7) / 20 / f0), a), two = loop(exc, len, Math.pow(10, -(low * .8) / 20 / f0), a); y = new Float32Array(len);
    for (let i = 0; i < len; i++) { const q = i * 1.00035, j = Math.floor(q); y[i] = .62 * one[i] + .38 * (j + 1 < len ? two[j] + (two[j + 1] - two[j]) * (q - j) : 0); }
    let p = 0; const n = Math.floor(sr * .03); for (let i = 0; i < n; i++) { p += .22 * (Math.random() * 2 - 1 - p); y[i] = y[i] * Math.min(1, i / (sr * .0012)) + p * .7 * Math.pow(1 - i / n, 3); } // the finger on the string
  }
  const len = y.length, m = Math.min(len, Math.floor(sr * .12)); let e = 0; for (let i = 0; i < m; i++) e += y[i] * y[i]; // equal strength, so that loudness comes from the playing alone
  const g = .2 / Math.sqrt(e / m || 1), fade = Math.floor(sr * .08), buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = y[i] * g * (i > len - fade ? (len - i) / fade : 1);
  const r = { buf, f0 }; if (c === ctx) cache.set(id, r); return r;
}
function pluck(n, when, c = ctx, tone = st.tone, to = c === ctx ? bus[tone] : null, hold = held) {
  const { buf, f0 } = string(n.hz, n.take, tone, c), src = c.createBufferSource(), g = c.createGain(); when = Math.max(when, c.currentTime); src.buffer = buf; src.playbackRate.value = n.hz / f0 * Math.pow(2, n.c / 1200); g.gain.value = n.v;
  const b = c.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = .3; b.frequency.value = 900 * Math.pow(7.5, n.b); let x = src.connect(g).connect(b);
  if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = (Math.max(1, Math.min(9, n.s)) - 5) * (tone === 'harp' ? .1 : .06); x = x.connect(p); }
  x.connect(to); src.start(when); const was = hold.get(n.s); if (was) was.gain.setTargetAtTime(0, when, .02); hold.set(n.s, g); // touching a string again ends its old tone
  if (c === ctx) { live.add(src); src.onended = () => { live.delete(src); if (held.get(n.s) === g) held.delete(n.s); }; }
}
function hush() { for (const s of live) try { s.stop(); } catch (e) { /* over already */ } live.clear(); held.clear(); }

/* ---------- from a reading to a performance ----------
   score(): the notes, exactly as the workbench gives them.
   perform(): when and how each is played. With human = 0 everything is even. Above that the player takes a few terms of
   the notation in one breath and lets the strings ring before the next, longer at the end of a line; inside a breath the
   playing first gains and then loses speed and strength, high notes are a little louder, repeated notes are not all alike,
   and the strings of a pair are rolled, mostly from below. How much of each was set after two recorded performances of
   the hymn on harp and lyre: a breath every four to six seconds, strokes 3 to 50 ms apart, strengths spread by about 3 dB.
   No note is added, left out or changed, and each round comes out differently. Times are in beats of the chosen tempo. */
const cfgOf = p => p === 'custom' ? st.cfg : { ...H.DEFAULT_CFG, ...H.PRESETS[p].cfg };
function score(p, line = 'all') {
  const R = H.realize(cfgOf(p)); let ev = R.events, t0 = 0, t1 = R.total, segs = R.segs;
  if (line !== 'all' && segs[line]) { segs = [segs[line]]; t0 = segs[0].start; t1 = segs[0].end; ev = ev.filter(e => e.t >= t0 - 1e-9 && e.t < t1 - 1e-9); }
  return { p, cfg: R.cfg, units: R.units, pub: R.pub, all: R.segs, ev: ev.map(e => ({ ...e, t: e.t - t0 })).sort((x, y) => x.t - y.t), segs: segs.map(q => [q.start - t0, q.end - t0]).filter(q => q[1] > q[0]), total: t1 - t0 };
}
function breaths(S, beatsPer, rnd) { // where to breathe: at the end of every line, and inside it between two terms once enough has been played
  const cuts = []; let from = 0, want = beatsPer * (.8 + rnd() * .5);
  S.ev.forEach((e, i) => { const p = S.ev[i - 1]; if (!p || e.t <= p.t + 1e-9) return;
    const line = S.segs.some(q => Math.abs(q[0] - e.t) < 1e-6 && e.t > 0), term = p.u !== e.u, left = (S.segs.find(q => q[1] > e.t + 1e-6) || [0, S.total])[1] - e.t;
    if (line || term && e.t - from >= want && left > beatsPer * .35 || e.t - from >= want * 1.7 && String(p.s) !== String(e.s)) { cuts.push([e.t, line]); from = e.t; want = beatsPer * (.8 + rnd() * .5); } });
  return cuts;
}
function perform(S, human, rnd = Math.random, bpm = st.bpm) {
  const a = human / 100, bell = () => (rnd() + rnd() + rnd() - 1.5) / .5, fr = H.freqs(S.cfg, st.k, 0), at0 = s => H.freqAt(fr, S.cfg, s), all = S.ev.flatMap(e => e.s.map(at0));
  const oct = st.low && all.length && Math.min(...all) >= 130 ? .5 : 1, hz = s => at0(s) * oct, mean = all.reduce((x, y) => x + Math.log2(y * oct), 0) / (all.length || 1), sec = bpm / 60; // sec: beats in a second
  const VEL = { dyad: .55, note: .78, emb: .55, drone: .32, aud: .65 }, cuts = a ? breaths(S, 4.6 * sec, rnd) : [], notes = [];
  let time = 0, beat = 0, k = 0, drift = 0, touch = 0, rep = 0, last = '';
  const x = b => { const p = k ? cuts[k - 1][0] : 0, q = cuts[k] ? cuts[k][0] : S.total; return Math.max(0, Math.min(1, (b - p) / (q - p || 1))); };
  for (const e of S.ev) {
    if (e.t > beat + 1e-9) {
      const u = x(beat), end = Math.max(0, (u - .7) / .3), close = !cuts[k] || cuts[k][1]; drift = drift * .8 + bell() * .03;
      time += (e.t - beat) / (1 + a * (.13 * (4 * u * (1 - u)) - (close ? .3 : .22) * end * end - .04 * Math.max(0, 1 - u * 5) + drift)); beat = e.t;
      if (cuts[k] && e.t >= cuts[k][0] - 1e-9) { time += a * (cuts[k][1] ? .9 + rnd() * .7 : .35 + rnd() * .55) * sec; k++; }
    }
    if (!e.s.length) continue;
    const u = x(e.t), id = e.u + ':' + e.s; if (e.kind !== 'drone') { rep = id === last ? rep + 1 : 0; last = id; }
    touch = touch * .6 + bell() * .8;
    const db = a * (6.5 * (4 * u * (1 - u)) - 4.4 + touch * 1.5 + (rep ? rep % 2 ? -3.4 : -1.4 : 1) + (e.d >= 2 ? 1.2 : 0)), late = a * bell() * .02 * sec, wide = a * (e.d >= 2 || !rep && rnd() < .18 ? .03 + rnd() * .05 : rnd() * .026), up = !a || rnd() < .74 ? 1 : -1;
    [...e.s].sort((p, q) => up * (hz(p) - hz(q))).forEach((s, j) => { const high = 2 * a * (Math.log2(hz(s)) - mean), g = Math.pow(10, (db + high + a * bell() * .5) / 20);
      notes.push({ at: time, off: Math.max(-.03, late / sec) + j * (a ? .004 + wide : .013), hz: hz(s), s, u: e.u, v: Math.min(1.2, VEL[e.kind] * (e.s.length > 2 ? .85 : 1) * g), b: st.tone === 'harp' ? Math.max(.2, Math.min(1, .72 + a * (db + high) * .05)) : 1 - a * Math.max(0, Math.min(.75, .38 - (db + high) * .06)), take: a ? Math.floor(rnd() * 3) : 0, c: a * bell() * 1.5 }); });
  }
  return { notes, total: time + (S.total - beat) * (1 + a * .3), cuts: cuts.length };
}
async function render(p, secs, o = {}) { // the same thing written into a buffer, for listening tests
  const keep = { ...st }; Object.assign(st, o); const S = score(p), P = perform(S, st.human), q = 60 / st.bpm, c = new OfflineAudioContext(2, 44100 * secs, 44100), to = room(st.tone, c, c.destination), hold = new Map();
  for (const n of P.notes) { const w = .1 + n.at * q + n.off; if (w < secs - .1) pluck(n, w, c, st.tone, to, hold); }
  Object.assign(st, keep); return c.startRendering();
}

/* ---------- playing it round and round ---------- */
let S = null, P = null, idx = 0, base = 0, timer = 0, now = null, playing = false, turnAt = Math.floor(Math.random() * TURN.length);
const spb = () => 60 / st.bpm, GAP = 3; // beats of silence before the next round
const preset = () => st.preset === 'turn' ? TURN[turnAt] : st.preset;
function round(when) { S = score(preset(), st.preset === 'turn' ? 'all' : st.line); P = perform(S, st.human); idx = 0; base = when; }
function fill() { // notes are handed over shortly before they are due; a hidden page is woken less often
  if (!playing || st.src !== 'hymn' || !ctx) return;
  const till = ctx.currentTime + (document.hidden ? 3 : .45);
  for (let guard = 0; guard < 400; guard++) {
    if (idx >= P.notes.length) { const end = base + (P.total + GAP) * spb(); if (end > till) break; if (st.preset === 'turn') turnAt = (turnAt + 1) % TURN.length; round(Math.max(end, ctx.currentTime + .1)); draw(); if (!P.notes.length) break; continue; }
    const n = P.notes[idx], w = base + n.at * spb() + n.off; if (w > till) break;
    pluck(n, w); n.w = w; idx++;
  }
  const t = ctx.currentTime; let cur = null; for (let i = idx - 1; i >= 0 && i > idx - 40; i--) if (P.notes[i].w <= t) { cur = P.notes[i]; break; }
  if (cur && cur.u !== now) { now = cur.u; tell(); }
}
function rebase(change) { // tempo or manner change in the middle: the next note comes when it was due, the rest follows
  if (!playing || !P || idx >= P.notes.length) return change();
  const due = base + P.notes[idx].at * spb(); change(); base = due - P.notes[idx].at * spb();
}
async function start() {
  st.on = playing = true; store();
  if (st.src === 'own') { hush(); clearInterval(timer); if (!files.length) { playing = st.on = false; store(); } else playFile(); draw(); return; }
  audio.pause(); if (!ensure()) { playing = false; draw(); return; }
  hush(); now = null; round(ctx.currentTime + .2); clearInterval(timer); timer = setInterval(fill, 150); fill(); draw();
}
function stop() { playing = st.on = false; clearInterval(timer); hush(); audio.pause(); now = null; store(); draw(); }
const again = () => { store(); if (playing) start(); else draw(); };
document.addEventListener('visibilitychange', fill);

/* ---------- the listener's own files: kept in this browser, never sent anywhere ---------- */
const audio = new Audio(); let files = [], fi = 0, url = '';
const db = () => new Promise((ok, no) => { const r = indexedDB.open(KEY, 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const box = async (mode, f) => { try { const d = await db(); return await new Promise((ok, no) => { const q = f(d.transaction('f', mode).objectStore('f')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } catch (e) { return null; } }; // without storage the files last until the page is closed
const keepFiles = () => box('readwrite', o => o.put(files.map(f => ({ name: f.name, blob: f.blob })), 'list'));
const ready = box('readonly', o => o.get('list')).then(a => { if (Array.isArray(a) && !files.length) files = a.filter(f => f && f.blob instanceof Blob); draw(); });
let broken = '';
function playFile() { if (!files.length) return stop(); fi %= files.length; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(files[fi].blob); audio.src = url; audio.loop = files.length === 1; audio.volume = Math.min(1, loud()); audio.play().catch(() => {}); draw(); }
audio.addEventListener('ended', () => { if (playing && st.src === 'own') { fi++; playFile(); } });
audio.addEventListener('error', () => { if (!playing || st.src !== 'own' || !audio.src) return; broken = files[fi] ? files[fi].name : ''; files.splice(fi, 1); keepFiles(); files.length ? playFile() : stop(); });
function addFiles(list) { broken = ''; const n = files.length; for (const f of list) files.push({ name: f.name, blob: f }); if (files.length === n) return; keepFiles(); fi = n; st.src = 'own'; start(); }

/* a browser plays nothing before the first click, so music left on last time starts with it */
const wake = e => { if (e.target.closest && e.target.closest('#mbtn,#mdlg')) return; removeEventListener('pointerdown', wake, true); removeEventListener('keydown', wake, true); if (st.on && !playing) ready.then(start); };
if (st.on) { addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true); }

/* ---------- the panel ---------- */
const $ = id => document.getElementById(id), esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let M = null; // texts in the language of the page
const frames = () => { const o = []; for (let q = 2; q <= 5; q++) for (let l = 0; l < 7; l++) o.push(['CDEFGAB'[l] + q, H.helm({ L: l, o: q, acc: 0 })]); return o; };
/* the workbench's settings, with the conditions under which each one matters */
const OFF = { path: c => c.mode !== 'run', num: c => c.mode === 'tab', unit: c => c.mode === 'tab' || c.num === 'bars', double: c => c.mode !== 'dyad' || !c.use89, tenRest: c => c.mode !== 'run' || c.num !== 'select', vitale: c => c.num !== 'bars' };
const VALUES = { reading: () => Object.keys(H.READINGS).map(k => [k, H.READINGS[k].name]), frame: frames };
const same = (v, s) => String(v) === s, back = { false: false, true: true };
const title = p => p === 'custom' ? M.own_set : H.PRESETS[p].name + ' ' + H.PRESETS[p].year;
function draw() {
  $('mbtn').setAttribute('aria-pressed', playing); if (!M) return;
  $('mbtn').title = M.h + (playing ? M.col + (st.src === 'own' ? files[fi] ? files[fi].name : '' : title(preset())) : '') + ' (M)'; $('mbtn').setAttribute('aria-label', M.h);
  if (!$('mdlg').open) return;
  document.querySelectorAll('#msrc button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.s === st.src); b.textContent = M.src[b.dataset.s]; });
  $('mhymn').hidden = st.src !== 'hymn'; $('mown').hidden = st.src !== 'own'; $('mbeat').hidden = $('mhum').hidden = st.src !== 'hymn';
  $('mplay').textContent = playing ? M.stop : M.play; $('mplay').disabled = st.src === 'own' && !files.length;
  for (const n of ['vol', 'bpm', 'human']) { $('m' + n).value = st[n]; $('m' + n + 'o').textContent = n === 'bpm' ? st.bpm : n === 'human' && !st.human ? M.stiff : st[n] + ' %'; }
  $('mlist').innerHTML = [...H.PRESET_ORDER, ...(st.cfg ? ['custom'] : []), 'turn'].map(p => `<button data-p="${p}" aria-pressed="${p === st.preset}">${p === 'turn' ? `<b>${esc(M.turn)}</b><small>${esc(M.turn2)}</small>` : p === 'custom' ? `<b>${esc(M.own_set)}</b>` : `<b>${esc(H.PRESETS[p].name)}</b><small>${esc(H.PRESETS[p].year)}</small>`}</button>`).join('');
  const p = preset(), q = score(p), c = q.cfg, secs = Math.round(perform(score(p, st.preset === 'turn' ? 'all' : st.line), 0).total * spb());
  const say = k => M.set[k][0] + M.col + (M.set[k][1][c[k]] || '');
  $('mdesc').innerHTML = `<b>${esc(title(p))}</b> · ${esc([p === 'gibson' ? M.tab : say('mode') + M.semi + say('num'), q.pub ? M.pub(q.pub) : M.rule, M.dur(Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'))].join(M.dot) + M.dot.trim())}`;
  $('mline').innerHTML = `<option value="all">${esc(M.all)}</option>` + (st.preset === 'turn' ? '' : q.all.map((s, i) => `<option value="${i}">${esc(s.label.replace(/^l\. (\d+)$/, (m, n) => M.line(n)))}</option>`).join('')); $('mline').value = st.preset === 'turn' ? 'all' : st.line; $('mline').disabled = st.preset === 'turn'; if ($('mline').selectedIndex < 0) $('mline').value = st.line = 'all';
  $('mtun').innerHTML = H.CYCLE.map((n, i) => `<option value="${i}">${esc(H.DICH[n].akk)}</option>`).join(''); $('mtun').value = st.k;
  $('mtone').innerHTML = Object.entries(M.tones).map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join(''); $('mtone').value = st.tone; $('mlow').innerHTML = [1, 0].map(v => `<option value="${v}">${esc(M.lows[v])}</option>`).join(''); $('mlow').value = +st.low;
  const f = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : '';
  $('mset').innerHTML = Object.keys(M.set).map(k => { const [name, vals] = M.set[k], list = VALUES[k] ? VALUES[k]() : Object.entries(vals), off = OFF[k] && OFF[k](c);
    return `<label${off ? ' class="off"' : ''}><span>${esc(name)}</span><select data-k="${k}"${off ? ' disabled' : ''}>${list.map(([v, t]) => `<option value="${esc(v)}"${same(c[k], v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`; }).join('');
  if (f) { const el = $('mset').querySelector(`[data-k="${f}"]`); if (el) el.focus(); }
  $('mfiles').innerHTML = files.map((x, i) => `<li${playing && i === fi ? ' class="on"' : ''}><button class="plain" data-f="${i}">${esc(x.name)}</button><button class="plain" data-d="${i}" aria-label="${esc(M.remove + ' ' + x.name)}">×</button></li>`).join('');
  $('mbad').textContent = broken ? M.bad(broken) : ''; tell();
}
function tell() { // what is sounding, in the terms of the tablet
  if (!M || !$('mdlg').open) return; const u = playing && st.src === 'hymn' && S && now !== null ? S.units.find(x => x.idx === now) : null;
  $('mnow').textContent = !u || !H.DICH[u.k] ? '\u00a0' : [M.line(u.line), u.tl + ' ' + u.num.d, M.strings(H.DICH[u.k].pair.join('·'))].join(' · ');
}
function words(m) { M = m; document.querySelectorAll('[data-m]').forEach(e => { e.textContent = M[e.dataset.m]; }); draw(); }
$('mbtn').addEventListener('click', () => { $('mdlg').showModal(); $('mdlg').scrollTop = 0; draw(); });
$('mclose').addEventListener('click', () => $('mdlg').close());
$('mdlg').addEventListener('click', e => { if (e.target === $('mdlg')) $('mdlg').close(); });
$('msrc').addEventListener('click', e => { const s = e.target.dataset.s; if (!s || s === st.src) return; const was = playing; if (was) stop(); st.src = s; store(); if (was && (s === 'hymn' || files.length)) start(); else draw(); });
$('mplay').addEventListener('click', () => playing ? stop() : start());
$('mvol').addEventListener('input', e => { st.vol = +e.target.value; $('mvolo').textContent = st.vol + ' %'; if (out) out.gain.setTargetAtTime(loud(), ctx.currentTime, .03); audio.volume = Math.min(1, loud()); store(); });
$('mbpm').addEventListener('input', e => { rebase(() => { st.bpm = +e.target.value; }); $('mbpmo').textContent = st.bpm; store(); }); $('mbpm').addEventListener('change', () => draw());
$('mhuman').addEventListener('input', e => { rebase(() => { st.human = +e.target.value; if (S && playing) P = perform(S, st.human); }); $('mhumano').textContent = st.human ? st.human + ' %' : M.stiff; store(); });
$('mlist').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.preset = b.dataset.p; st.line = 'all'; again(); });
$('mline').addEventListener('change', e => { st.line = e.target.value; again(); });
$('mtun').addEventListener('change', e => { st.k = +e.target.value; again(); });
$('mtone').addEventListener('change', e => { st.tone = e.target.value; again(); });
$('mlow').addEventListener('change', e => { st.low = e.target.value === '1'; again(); });
$('mset').addEventListener('change', e => { const k = e.target.dataset.k, v = e.target.value, d = H.DEFAULT_CFG[k]; st.cfg = { ...cfgOf(preset()), [k]: v in back ? back[v] : typeof d === 'number' ? +v : v, pub: null }; st.preset = 'custom'; st.line = 'all'; again(); });
$('madd').addEventListener('click', () => $('minput').click());
$('minput').addEventListener('change', e => { addFiles([...e.target.files]); e.target.value = ''; });
$('mdlg').addEventListener('dragover', e => e.preventDefault());
$('mdlg').addEventListener('drop', e => { e.preventDefault(); const a = [...e.dataTransfer.files].filter(f => /^audio\/|^video\//.test(f.type) || /\.(mp3|m4a|ogg|opus|wav|flac|aac)$/i.test(f.name)); if (a.length) addFiles(a); });
$('mfiles').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; broken = '';
  if (b.dataset.f) { fi = +b.dataset.f; start(); return; }
  const i = +b.dataset.d, cur = i === fi; files.splice(i, 1); if (i < fi) fi--; keepFiles(); if (cur && playing) { files.length ? playFile() : stop(); } draw(); });
document.addEventListener('keydown', e => { if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && !e.target.closest('input,textarea,select')) playing ? stop() : start(); });
return { words, st, score, perform, render, string, start, stop, addFiles, get playing() { return playing; }, get ctx() { return ctx; }, get reading() { return S && S.p; } };
})();
