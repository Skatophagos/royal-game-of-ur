/* Background music: the Hurrian hymn h.6, once or round and round, or the listener's own files, which never leave the
   device. The panel is a small player; the workbench of the hymn, a page of its own in a frame (see build.js), opens below
   it on request. This file plays the music, reads what is set in the workbench and moves its strings and playhead.
   src/hymn.js has the same engine, so that nothing depends on the workbench being open. */
const Music = (() => {
const H = Hymn, KEY = 'ur-twenty-squares-music';
const LOOPS = ['once', 'one', 'all', 'rand']; // play once, repeat, all readings (or all files) in turn, readings drawn by lot
const { TURN, PIECES } = H, GAPS = ['asis', 'join', 'improv']; // PIECES: the other pieces from Ugarit that have enough left to be heard
const OCTS = [0, 1, -1, 'auto'];
const st = { src: 'hymn', preset: 'dumbrill', cfg: null, k: 0, line: 'all', bpm: 84, human: 70, vol: 45, tone: 'harp', oct: 'auto', loop: 'all', loopOwn: 'all', from: '', on: false, piece: 'h.6', list: '', order: 'row', gaps: 'asis', take: 0, read: null, chose: false, own: null, v: 2 }; // list, order: several pieces one after another, see follows in src/hymn.js; own: the reading of one's own made last, kept while others are played; // chose: the listener has chosen a reading, see below; from: the scholar whose reading a custom one started from; oct: how many octaves above or below the pitches in which the scholars write, or 'auto', as it suits the instrument; read: how the other pieces are read, if it is not the scholar's own way
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (['hymn', 'own'].includes(o.src)) st.src = o.src;
  if (H.PRESETS[o.preset]) st.preset = o.preset; st.chose = o.chose === true || o.preset === 'custom' || o.chose === undefined && !!H.PRESETS[o.preset] && o.preset !== 'dumbrill'; // before 1.4.1 it was Dumbrill's until another was chosen
  if (o.preset === 'custom' && o.cfg && H.READINGS[o.cfg.reading]) { st.preset = 'custom'; st.cfg = clean(o.cfg); if (H.PRESETS[o.from]) st.from = o.from; }
  for (const [n, a, b] of [['k', -21, 21], ['bpm', 40, 160], ['human', 0, 100], ['vol', 0, 100]]) if (Number.isFinite(o[n])) st[n] = Math.max(a, Math.min(b, Math.round(o[n])));
  if (['harp', 'lyre'].includes(o.tone)) st.tone = o.tone; if (OCTS.includes(o.oct)) st.oct = o.oct; st.on = o.on === true; st.off = o.off === true; st.seen = o.seen === true; // off: it was the listener who stopped the music
  if (PIECES.includes(o.piece)) st.piece = o.piece; if (GAPS.includes(o.gaps)) st.gaps = o.gaps; if (Number.isInteger(o.take) && o.take >= 0 && o.take < 1e6) st.take = o.take; if (o.read && TURN.includes(o.read.rule) && ['L', 'D'].includes(o.read.text)) st.read = o.read;
  if (LOOPS.includes(o.loop)) st.loop = o.loop; else if (o.turn === true) st.loop = 'all'; if (LOOPS.includes(o.loopOwn) && o.loopOwn !== 'rand') st.loopOwn = o.loopOwn; // turn: the switch of the first version
  if (o.v !== 2) { if (o.loop === 'one') st.loop = 'all'; if (o.oct === 0) st.oct = 'auto'; } // before 1.5 these two were the values everybody began with, chosen or not
  if (H.LISTS[o.list]) st.list = o.list; if (o.order === 'mix') st.order = 'mix';
  if (o.own && o.own.cfg && H.READINGS[o.own.cfg.reading]) st.own = { cfg: clean(o.own.cfg), from: H.PRESETS[o.own.from] ? o.own.from : '' }; else if (st.preset === 'custom') st.own = { cfg: st.cfg, from: st.from };
} catch (e) { /* storage may be blocked */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...st, line: undefined, cfg: st.preset === 'custom' ? st.cfg : undefined })); } catch (e) { /* fine */ } };
if (!st.chose) { const pool = TURN.filter(k => k !== st.preset); st.preset = pool[Math.floor(Math.random() * pool.length)]; st.cfg = st.read = null; st.k = 0; st.from = ''; store(); } // until the listener chooses a reading, another is drawn at every visit, never the same twice running; Gibson's, a tablature, is not among them
function clean(c) { const r = { ...H.DEFAULT_CFG }; for (const k in r) if (k in c && (typeof c[k] === typeof r[k] || k === 'double' || k === 'pub')) r[k] = c[k]; if (!H.PUB[r.pub]) r.pub = null; return r; } // pub: a published score, whose notes stay when only the strings are retuned

/* ---------- the instruments and the hand that plays them: src/strings.js and src/perform.js, the same as in the workbench ----------
   Here the notes are handed over more than a second before they are due, so that a move on the board does not disturb them. */
const AHEAD = 1.2, loud = () => Math.pow(st.vol / 100, 1.6) * 1.1, I = makeStrings({ latency: .1, tone: () => st.tone, gain: loud }), PF = makePerformer(H, I.octaves), { perform, begin } = PF, { SR, room, space, string, prepare, pluck, hush, held } = I;
let ctx = null; const bench1 = new Set(), ensure = () => ctx = I.ensure();
/* the harp's open strings answer in the tuning of the reading; a string that the score itself bends now one way, now another, is stopped */
const open = (cfg, k, when) => I.open(H.openStrings(cfg, k).map(f => f * octave(cfg)), when);
const octave = cfg => Math.pow(2, H.playOctave(cfg, st.oct)); // see octaveFault in src/hymn.js: what would be too low or too high to hear is not offered

/* ---------- what is played ---------- the notes, exactly as the workbench gives them */
const cfgOf = p => p === 'custom' ? st.cfg : { ...H.DEFAULT_CFG, ...H.PRESETS[p].cfg };
/* One of the other pieces: the rules of the chosen reading, taken from h.6, on the fragment, or what the scholar himself made
   of it (fragAs in src/hymn.js), or what has been set for it in the workbench. */
const ruleOf = p => p === 'custom' ? (TURN.includes(st.from) ? st.from : 'west') : TURN.includes(p) ? p : 'west';
const pieceOpt = p => ({ ...(st.read && st.read.rule === ruleOf(p) ? st.read : H.fragAs(ruleOf(p))), gaps: st.gaps, take: st.take });
function score(p, line = 'all') {
  if (st.piece !== 'h.6') { const R = H.realizePiece(st.piece, pieceOpt(p));
    return { p, piece: st.piece, rule: ruleOf(p), cfg: R.cfg, units: R.units, plate: R.plate || 0, own: !!R.own, fills: R.fills || 0, all: [], ev: R.events.slice().sort((x, y) => x.t - y.t), segs: R.lineSpans.map(q => [q.start, q.end]).filter(q => q[1] > q[0]), t0: 0, total: R.total }; }
  const R = H.realize(cfgOf(p)); let ev = R.events, t0 = 0, t1 = R.total, segs = R.segs;
  if (line !== 'all' && segs[line]) { segs = [segs[line]]; t0 = segs[0].start; t1 = segs[0].end; ev = ev.filter(e => e.t >= t0 - 1e-9 && e.t < t1 - 1e-9); }
  return { p, cfg: R.cfg, units: R.units, pub: R.pub, all: R.segs, ev: ev.map(e => ({ ...e, t: e.t - t0 })).sort((x, y) => x.t - y.t), segs: segs.map(q => [q.start - t0, q.end - t0]).filter(q => q[1] > q[0]), t0, total: t1 - t0 };
}
const how = () => ({ human: st.human, bpm: st.bpm, k: st.k, tone: st.tone, oct: st.oct });
async function render(p, secs, o = {}) { // the same thing written into a buffer, for listening tests
  const keep = { ...st }; Object.assign(st, o); const S = score(p), P = perform(S, how()), q = 60 / st.bpm, c = new OfflineAudioContext(2, SR * secs, SR), to = room(st.tone, c, c.destination), hold = new Map(); if (st.tone === 'harp') space(to, H.openStrings(S.cfg, st.k).map(f => f * octave(S.cfg)), 0, c);
  for (const n of P.notes) { const w = .1 + n.at * q + n.off; if (w < secs - .1) pluck(n, w, c, st.tone, to, hold); }
  Object.assign(st, keep); return c.startRendering();
}

/* ---------- playing it, once or round and round ---------- */
let S = null, P = null, timer = 0, playing = false; // P: the performance on its way, see begin() in src/perform.js
const spb = () => 60 / st.bpm, GAP = 3, RING = .6, BREAK = 3.2, DONE = []; // GAP: beats of silence before the next round; before another reading or another piece the strings ring on for RING seconds, are stilled, and two seconds pass: BREAK in all; DONE: what a shuffled list has played
function round(when) { S = score(st.preset, st.line); P = begin(S, how, spb); P.go(when); open(S.cfg, st.k, when); prepare(P.rest); follow(); }
const turnOf = () => H.LISTS[st.list] && H.LISTS[st.list].includes(st.piece) ? st : { ...st, list: '' };
function move(N) { // on to what follows: the same again, the next scholar's reading, another piece; in the workbench too
  const rule = ruleOf(st.preset); if (N.piece === st.piece && N.rule === rule) return;
  st.piece = N.piece; if (N.rule !== rule) { st.preset = N.rule; st.cfg = st.read = null; st.from = ''; } st.k = 0; st.line = 'all'; store(); tell();
}
function hand(n, when) { pluck(n, when); if (H6 && wide()) H6.vib(n.s, (when - ctx.currentTime) * 1000, Math.min(1, .25 + n.v * .8)); }
function fill() { // notes are handed over shortly before they are due; a hidden page is woken less often
  if (!playing || st.src !== 'hymn' || !ctx) return;
  const till = ctx.currentTime + (document.hidden ? 3 : AHEAD);
  while (P.feed(till, hand)) { const o = turnOf();
    if (H.ends(st.piece, o, DONE)) { if (ctx.currentTime > P.end + .4) finish(); break; } // the strings ring on
    const apart = !!o.list || o.loop !== 'one', last = apart ? P.done : P.end, end = last + (apart ? BREAK : GAP * spb()); if (apart && !P.stilled) { P.stilled = true; I.still(last + RING); }
    if (end > till) break; move(H.follows(st.piece, ruleOf(st.preset), o, DONE)); round(Math.max(end, ctx.currentTime + .1)); draw(); if (!P.rest.length) break; }
}
const change = (what, anew) => { if (playing && P && st.src === 'hymn') P.change(ctx.currentTime, what, anew); else what(); }; // another tempo, or with anew another manner, in the middle
function retune() { S = score(st.preset, st.line); P.tune(S); open(S.cfg, st.k); prepare(P.rest); store(); draw(); } // only the strings stand differently: the same performance goes on with the new pitches
async function start() {
  st.on = playing = true; st.off = false; store(); clearInterval(timer); hush();
  if (st.src === 'own') { if (!files.length) { playing = st.on = false; store(); } else playFile(); draw(); return; }
  audio.pause(); if (!ensure()) { playing = false; draw(); return; }
  round(ctx.currentTime + .2); timer = setInterval(fill, 150); fill(); draw();
}
function stop(ring) { playing = st.on = false; clearInterval(timer); if (!ring) hush(); audio.pause(); store(); if (H6 && mine && H6.S.playing === mine) { mine = null; H6.stop(); } mine = null; if (H6 && wide()) H6.settle(); draw(); }
const finish = () => stop(true); // played once: nothing is cut off
const again = () => { store(); if (playing) start(); else draw(); };
const live = () => { if (playing && st.src === 'hymn') { ensure(); retune(); } else { store(); draw(); } }; // another instrument or pitch: what is playing goes on with it
document.addEventListener('visibilitychange', fill);

/* ---------- the workbench in its frame ---------- */
let H6 = null, shown = '', sig = '', mine = null; // mine: what the workbench believes to be playing, while the loop runs
const signature = () => JSON.stringify([H6.S.preset, H6.S.cfg, H6.S.k, H6.S.line]);
const beat = () => S.t0 + P.place(ctx.currentTime); // where the loop is, in beats of the score
function lend(d) { try { for (const s of document.styleSheets) for (const r of s.cssRules) if (r.cssText.startsWith('@font-face') && r.cssText.includes('Cuneiform')) { const e = d.createElement('style'); e.textContent = r.cssText; d.head.append(e); return; } } catch (e) { /* a style sheet from elsewhere: the workbench has its own link */ } } // cuneiform without the net
function follow() { if (!H6 || !playing || !P || st.src !== 'hymn') return; H6.stop(); mine = H6.follow(st.piece, beat, S.t0, S.t0 + S.total); }
function tell(show) { if (H6) { mine = null; H6.take({ piece: st.piece, read: pieceOpt(st.preset), preset: st.preset, cfg: cfgOf(st.preset), k: st.k, line: st.line, bpm: st.bpm, own: st.own && st.own.cfg, from: st.preset === 'custom' ? st.from : st.own ? st.own.from : '' }, show); sig = signature(); } } // the workbench takes over what is chosen here
const steady = () => { if (st.loop === 'all' || st.loop === 'rand') st.loop = 'one'; }; // a reading of one's own would be gone with the next round: it is repeated instead
function taken() { // and the other way round
  st.piece = H6.S.piece; sig = signature(); if (st.piece !== 'h.6') { const { gaps, take, ...o } = H6.frag(); if (o.rule !== ruleOf(st.preset)) { st.preset = o.rule; st.cfg = null; st.from = ''; st.chose = true; } Object.assign(st, { read: o, gaps, take, k: 0, line: 'all' }); return; }
  const W = H6.S, c = W.preset === 'custom' ? clean(W.cfg) : null, back = c && st.own && JSON.stringify(c) === JSON.stringify(st.own.cfg); // back: the reading of one's own, taken up again as it was left
  if (W.preset !== st.preset) st.chose = true; st.from = !c ? '' : back ? st.own.from : st.preset !== 'custom' ? st.preset : st.from; st.preset = W.preset; st.cfg = c; st.k = W.k; st.line = W.line; if (c) { st.own = { cfg: c, from: st.from }; steady(); }
}
/* What the workbench finds when it looks out of its frame (HOST in its ui.js): the settings of the sound, which are the very
   same object; the instruments, with a set of strings of its own that can be hushed without stopping the loop; and somebody
   to tell when it is ready, when something has been changed and when Play is pressed. The page itself is that of
   github.com/Skatophagos/Hurrian-6, not a letter changed. */
window.H6HOST = {
  name: 'ur', get lang() { return M.bench; }, sound: st,
  strings: { ensure, volume: I.volume, string, prepare, octaves: I.octaves, get ctx() { return ctx; },
    open: (fr, when) => { if (!playing) I.open(fr, when); }, // while the loop plays, the open strings are its own
    pluck: (n, when) => pluck(n, when, ctx, st.tone, undefined, held, bench1), hush: () => hush(bench1), still: when => I.still(when) },
  ready: W => { H6 = W; lend(W.document); tell(st.piece !== 'h.6'); follow();
    W.document.addEventListener('keydown', e => { if (e.target.closest('input,textarea,select') || e.ctrlKey || e.altKey || e.metaKey) return; if (e.key === 'm' || e.key === 'M') toggle(); if (e.key === 'Escape') full ? stretch(false) : $('mdlg').close(); }); },
  changed: k => { if (k === 'tone' || k === 'oct') live(); else if (k === 'human') change(() => {}, true); if (k !== 'tone' && k !== 'oct') { if (k === 'vol') louder(); store(); draw(); } },
  chosen: () => { const was = plays(); taken(); if (playing && st.src === 'hymn' && (H6.S.playing !== mine || plays() !== was)) start(); else { store(); draw(); } }, // another piece there, or another way of reading it
  toggle: () => { if (playing && st.piece === H6.S.piece) { st.off = true; return stop(); } taken(); st.bpm = H6.S.bpm; start(); }, // its Play button and the one of the panel are the same switch
  still: () => { if (playing) stop(); } // something else is about to sound there
};
const toggle = () => { if (!playing) return start(); st.off = true; stop(); }, louder = () => { I.volume(); audio.volume = Math.min(1, loud()); };
function bench() { // put the workbench up, in the language of the page
  if (shown === M.bench) return; const f = $('mframe'), first = !shown; shown = M.bench; H6 = null;
  if (typeof H6PAGE === 'string') f.srcdoc = H6PAGE; else if (first) f.src = 'h6.html'; else f.contentWindow.location.reload(); // inside the page, or as a file beside it (see build.js)
}
let full = false; // the workbench over the whole window, and over the whole screen where the browser allows it
async function stretch(on) {
  const near = H6 && H6.near(); full = on; draw(); if (H6) H6.kick(); if (near) setTimeout(() => H6 && H6.page(), 60); const all = document.documentElement;
  try { if (!on) { if (document.fullscreenElement) await document.exitFullscreen(); } else if (all.requestFullscreen && innerHeight < screen.height - 2) await all.requestFullscreen(); } catch (e) { /* not allowed, as in some frames: the window has to do */ }
}
document.addEventListener('fullscreenchange', () => { if (full && !document.fullscreenElement) stretch(false); }); // left with Esc
const plays = () => JSON.stringify([st.piece, { ...cfgOf(st.preset), micro: '' }, st.line, st.piece !== 'h.6' && pieceOpt(st.preset)]); // what is played, apart from how the strings stand
function watch() { // has anything been changed in the workbench?
  if (!H6 || !$('mdlg').open) return; const W = H6.S;
  if (W.bpm !== st.bpm) { change(() => { st.bpm = W.bpm; }); store(); draw(); }
  if (signature() !== sig) { sig = signature(); if (st.piece !== 'h.6') return; const was = plays(); taken(); if (!playing || st.src !== 'hymn') { store(); draw(); } else if (plays() === was) retune(); else start(); }
  else if (playing && st.src === 'hymn' && mine && W.playing !== mine) stop(); // stopped there, or something else is being played there: one thing at a time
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
const wake = e => { if (e.target.closest && e.target.closest('#mbtn,#mdlg,#gate')) return; removeEventListener('pointerdown', wake, true); removeEventListener('keydown', wake, true); if (st.on && !playing) ready.then(start); };
if (st.on) { addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true); }

/* ---------- the panel ---------- */
const $ = id => document.getElementById(id), esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let M = null; // texts in the language of the page
const title = p => p === 'custom' ? M.custom : H.PRESETS[p].name + ' ' + H.PRESETS[p].year;
let benchOpen = false; const wide = () => $('mdlg').open && benchOpen && st.src === 'hymn';
function draw() {
  $('mbtn').setAttribute('aria-pressed', playing); if (!M) return;
  $('mbtn').title = M.h + (playing ? M.col + (st.src === 'own' ? files[fi] ? files[fi].name : '' : (st.piece === 'h.6' ? title(st.preset) : st.piece + ', ' + title(ruleOf(st.preset)))) : '') + ' (M)'; $('mbtn').setAttribute('aria-label', M.h); $('mbtn').lastElementChild.textContent = M.short;
  if (!$('mdlg').open) return;
  const own = st.src === 'own', w = wide(); $('mdlg').classList.toggle('wide', w); $('mdlg').classList.toggle('full', w && full); $('mfull').hidden = $('mshut').hidden = !w; $('mfull').lastElementChild.textContent = full ? M.unfull : M.full; $('mtitle').textContent = w ? M.wb : M.h; $('mshut').textContent = M.shut; $('mframe').hidden = !w; $('mown').hidden = !own; if (w) bench();
  document.querySelectorAll('#msrc button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.s === st.src); b.textContent = M.src[b.dataset.s]; });
  document.querySelectorAll('#mdlg [data-h]').forEach(e => { e.hidden = own; });
  $('mplay').textContent = playing ? M.stop : M.play; $('mplay').setAttribute('aria-pressed', playing); $('mplay').disabled = own && !files.length;
  for (const n of ['vol', 'human', 'bpm']) { $('m' + n).value = st[n]; $('m' + n + 'o').textContent = n === 'bpm' ? st.bpm : n === 'human' && !st.human ? M.stiff : st[n] + ' %'; }
  const list = (id, o, v) => { const h = o.map(([k, t, off]) => `<option value="${k}"${off ? ' disabled' : ''}>${esc(t)}</option>`).join(''), e = $(id); if (e.dataset.k !== h) { e.innerHTML = h; e.dataset.k = h; } e.value = v; }; // an open list is left alone
  list('mloop', LOOPS.filter(k => !own || k !== 'rand').map(k => [k, M.loops[k === 'all' && own ? 'files' : k]]), own ? st.loopOwn : st.loop); $('mloop').setAttribute('aria-label', M.loop);
  const fr = st.piece !== 'h.6', rd = fr ? ruleOf(st.preset) : st.preset; list('mpreset', (fr ? TURN : [...H.PRESET_ORDER, 'custom']).map(k => [k, title(k)]), rd);
  list('mpiece', [['h.6', M.h6], ...Object.keys(M.lists).map(l => ['*' + l, M.lists[l](H.LISTS[l].length)]), ...PIECES.map(id => [id, M.frag(id, H.fragTerms(H.FRAG.find(f => f.id === id)))])], st.list ? '*' + st.list : st.piece); $('mprow').hidden = own || !fr; $('morderl').hidden = own || !st.list; list('morder', Object.entries(M.orders), st.order);
  if (fr && !own) { list('mgaps', GAPS.map(k => [k, M.gapsO[k]]), st.gaps); $('mtake').hidden = st.gaps !== 'improv'; const X = shownScore();
    $('mpnote').textContent = (X.plate ? M.pn.plate(X.plate) : X.own ? M.pn.own : M.pn.rule(H.PRESETS[X.rule].name)) + (X.fills ? M.pn.fill(X.fills) : st.gaps === 'join' ? M.pn.join : ''); }
  list('mtone', Object.entries(M.tones), st.tone); const c = fr && !own ? shownScore().cfg : cfgOf(st.preset), bad = o => o === 'auto' ? '' : H.octaveFault(c, o);
  list('mlow', OCTS.map(o => [o, o === 'auto' ? M.auto : M.octs[o] + (bad(o) ? M.octno[bad(o)] : ''), bad(o)]), st.oct === 'auto' ? 'auto' : H.playOctave(c, st.oct)); // one that cannot be had here says why
  $('mbench').textContent = M.open;
  $('mfiles').innerHTML = files.map((x, i) => `<li${playing && i === fi ? ' class="on"' : ''}><button class="plain" data-f="${i}">${esc(x.name)}</button><button class="plain" data-d="${i}" aria-label="${esc(M.remove + ' ' + x.name)}">×</button></li>`).join('');
  $('mbad').textContent = broken ? M.bad(broken) : '';
}
let seenScore = null; // what the chosen piece comes to, worked out once for the line under the lists
function shownScore() { const id = plays() + st.preset; if (!seenScore || seenScore.id !== id) seenScore = { id, ...score(st.preset) }; return seenScore; }
function words(m) { M = m; document.querySelectorAll('#mdlg [data-m]').forEach(e => { e.textContent = M[e.dataset.m]; }); draw(); }
function pick(p) { st.chose = true; st.preset = p; st.cfg = st.read = null; st.k = 0; st.line = 'all'; st.from = ''; tell(); again(); } // another scholar's reading, whole and untransposed
$('mbtn').classList.toggle('new', !st.seen); // it calls for attention until it has been opened once
$('mbtn').addEventListener('click', () => { if (!st.seen) { st.seen = true; store(); $('mbtn').classList.remove('new'); } $('mdlg').showModal(); draw(); if (H6) H6.kick(); });
$('mclose').addEventListener('click', () => $('mdlg').close());
$('mdlg').addEventListener('click', e => { if (e.target === $('mdlg')) $('mdlg').close(); });
$('msrc').addEventListener('click', e => { const s = e.target.dataset.s; if (!s || s === st.src) return; const was = playing; if (was) stop(); st.src = s; store(); if (was && (s === 'hymn' || files.length)) start(); else draw(); });
$('mplay').addEventListener('click', toggle);
$('mloop').addEventListener('change', e => { if (!LOOPS.includes(e.target.value)) return; st[st.src === 'own' ? 'loopOwn' : 'loop'] = e.target.value; audio.loop = again1(); store(); if (H6) H6.show(); });
$('mbpm').addEventListener('input', e => { const v = +e.target.value; change(() => { st.bpm = v; }); $('mbpmo').textContent = v; if (H6) H6.tempo(v); store(); });
function own() { // a reading of one's own: the one made last, or else the rules of the scholar chosen now; to be changed in the workbench, which opens
  st.chose = true; if (st.preset !== 'custom') { if (st.own) { st.cfg = clean(st.own.cfg); st.from = st.own.from; } else { st.from = st.preset; st.cfg = clean(cfgOf(st.preset)); st.own = { cfg: st.cfg, from: st.from }; } st.preset = 'custom'; st.k = 0; st.line = 'all'; steady(); tell(true); }
  benchOpen = true; again(); draw(); if (H6) H6.kick(); $('mdlg').scrollTop = 0;
}
$('mpreset').addEventListener('change', e => { if (H.PRESETS[e.target.value]) pick(e.target.value); else own(); });
$('mpiece').addEventListener('change', e => { let v = e.target.value; const L = v[0] === '*' && H.LISTS[v.slice(1)]; if (!L && v !== 'h.6' && !PIECES.includes(v)) return; DONE.length = 0; st.list = L ? v.slice(1) : '';
  if (L) v = st.order === 'mix' ? L[Math.floor(Math.random() * L.length)] : L.includes(st.piece) ? st.piece : L[0]; // a list goes on from the piece that stands there, or begins with its first
  st.piece = v; if (v !== 'h.6') { st.k = 0; st.line = 'all'; } tell(true); again(); }); // by the same rules
$('morder').addEventListener('change', e => { st.order = e.target.value === 'mix' ? 'mix' : 'row'; DONE.length = 0; store(); if (H6) H6.show(); });
$('mgaps').addEventListener('change', e => { if (GAPS.includes(e.target.value)) { st.gaps = e.target.value; tell(); again(); } });
$('mtake').addEventListener('click', () => { st.take = (st.take + 1) % 1e6; tell(); again(); });
$('mfull').addEventListener('click', () => stretch(!full));
$('mdlg').addEventListener('cancel', e => { if (full) { e.preventDefault(); stretch(false); } }); $('mdlg').addEventListener('close', () => { if (full) stretch(false); if (H6 && !playing) H6.stop(); });
$('mbench').addEventListener('click', () => { benchOpen = true; draw(); if (H6) { H6.kick(); if (st.piece !== 'h.6') requestAnimationFrame(() => H6 && H6.page()); } $('mdlg').scrollTop = 0; });
$('mshut').addEventListener('click', () => { if (full) stretch(false); benchOpen = false; if (H6 && !playing) H6.stop(); draw(); }); // the music goes on; what was tried out in the workbench ends with it
$('mvol').addEventListener('input', e => { st.vol = +e.target.value; louder(); store(); draw(); if (H6) H6.show(); });
$('mhuman').addEventListener('input', e => { change(() => { st.human = +e.target.value; }, true); store(); draw(); if (H6) H6.show(); });
$('mtone').addEventListener('change', e => { st.tone = e.target.value; if (H6) H6.show(); live(); });
$('mlow').addEventListener('change', e => { const v = e.target.value; st.oct = v === 'auto' ? v : +v; if (H6) H6.show(); live(); });
$('madd').addEventListener('click', () => $('minput').click());
$('minput').addEventListener('change', e => { addFiles([...e.target.files]); e.target.value = ''; });
$('mdlg').addEventListener('dragover', e => e.preventDefault());
$('mdlg').addEventListener('drop', e => { e.preventDefault(); const a = [...e.dataTransfer.files].filter(f => /^audio\/|^video\//.test(f.type) || /\.(mp3|m4a|ogg|opus|wav|flac|aac)$/i.test(f.name)); if (a.length) addFiles(a); });
$('mfiles').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; broken = '';
  if (b.dataset.f) { fi = +b.dataset.f; start(); return; }
  const i = +b.dataset.d, cur = i === fi; files.splice(i, 1); if (i < fi) fi--; keepFiles(); if (cur && playing) { files.length ? playFile() : stop(); } draw(); });
document.addEventListener('keydown', e => { if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && !e.target.closest('input,textarea,select')) playing ? stop() : start(); });
return { words, st, score, perform, render, string, start, stop, addFiles, enter: on => { if (on) ready.then(start); else if (on === false) { st.on = false; st.off = true; store(); } }, // from the opening screen: with music, or without
   get playing() { return playing; }, get ctx() { return ctx; }, get bench() { return H6; }, get audio() { return audio; }, get beat() { return playing && P && ctx ? beat() : null; } };
})();
