{
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const E = Engine, esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LANGS = ['en', 'de', 'zh'], KEY = 'ur-twenty-squares';
const set = { lang: 'en', mode: 'ai', foe: 'scribe', g: 'ur', route: true, sound: true, games: {}, opts: { ur: E.norm('ur'), bm: E.norm('bm') } }; // opts: the assumptions chosen for each game
let L = T.en, G = null, my = 0, sel = null, timer = 0, vert = null, drawn = '', sure = 0;
let link = null, code = '', netSt = 'off', isHost = false;

/* ---------- saved state ---------- */
const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
function goodState(s) {
  if (!s || typeof s !== 'object' || !['ur', 'bm'].includes(s.g) || !int(s.t, 0, 1) || !['roll', 'ox', 'move', 'over'].includes(s.ph)) return false;
  if (s.o !== undefined && JSON.stringify(s.o) !== JSON.stringify(E.norm(s.g, s.o))) return false; // only sets of assumptions this page knows
  const R = E.rules(s), v = x => x === null || int(x, 0, 10);
  if (!v(s.d) || !v(s.raw) || !(s.w === null || int(s.w, 0, 1))) return false;
  if (!Array.isArray(s.p) || s.p.length !== 2 || !s.p.every(a => Array.isArray(a) && a.length === R.n && a.every(x => int(x, 0, R.end)))) return false;
  return s.g === 'ur' || [s.e, s.c].every(a => Array.isArray(a) && a.length === 2 && a.every(x => int(x, 0, 60))) && int(s.pool, 0, 60);
}
const goodEv = h => h && int(h.n, 0, 1e7) && h.ev && typeof h.ev.k === 'string' && int(h.ev.t, 0, 1) &&
  Object.values(h.ev).every(x => ['string', 'boolean'].includes(typeof x) || int(x, -1, 60) || Array.isArray(x) && x.length <= 4) && h.ev.k.length < 6;
const goodGame = m => m && int(m.n, 0, 1e7) && goodState(m.s) && Array.isArray(m.h) && m.h.length <= 40 && m.h.every(goodEv);
const fill = m => { if (!m.s.o) m.s.o = E.norm(m.s.g); if (!Rec.good(m.r)) m.r = fromLog(m.h); return m; }; // games from before there were choices or records
/* the record of a game (r) from its list of events, if that still reaches back to the first throw */
function fromLog(h) { const k = h.findIndex(x => x.ev.k === 'start'); return k < 0 ? null : h.slice(0, k + 1).reverse().map(x => Rec.item(x.ev)); }
try {
  const o = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (LANGS.includes(o.lang)) set.lang = o.lang;
  if (['ai', 'two'].includes(o.mode)) set.mode = o.mode;
  set.foe = Foes.MARK[o.foe] ? o.foe : Foes.OLD[o.lvl] || 'scribe'; // lvl: the three strengths of the versions before 1.4
  if (E.RULES[o.g]) set.g = o.g;
  set.route = o.route !== false; set.sound = o.sound !== false; set.akk = o.akk === true;
  for (const g in E.OPTS) set.opts[g] = E.norm(g, { ...(o.opts && o.opts[g]), ...(g === 'bm' && o.wild ? { sw: 'wild' } : {}) }); // o.wild: a switch of the first version
  for (const g in E.OPTS) for (const m of ['ai', 'two']) { const x = o.games && o.games[m + g];
    if (x && x.s && x.s.wild !== undefined) { if (x.s.wild && !x.s.o) x.s.o = E.norm('bm', { sw: 'wild' }); delete x.s.wild; }
    if (goodGame(x)) { set.games[m + g] = fill(x); if (m === 'ai' && !E.FOES[x.f]) x.f = set.foe; if (m !== 'ai') delete x.f; } } // f: the opponent of a game against the computer; a game from before there were opponents gets the one its strength has become
} catch (e) { /* storage may be blocked */ }
function save() {
  if (cx !== 'local') return void store();
  set.games[set.mode + set.g] = G; store();
}
function store() { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { /* fine */ } }

/* ---------- chance ---------- */
const rnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };

/* ---------- geometry: everything is laid out lying down, then transposed for narrow screens ---------- */
const P = (x, y) => vert ? [y, x] : [x, y];
function house(g, side, p) { // centre of a house, side 0 = nearest the viewer
  const q = E.rules(G.s).path[p - 1]; // the route depends on the assumptions in play
  return q ? [q[0] * 100 + 50, (side ? 2 - q[1] : q[1]) * 100 + 50] : [0, 0];
}
/* beside the board: on the left the pieces that wait, close together, and well away from them those that are home */
function handSpot(g, side, i) { // the seven pieces are all alike and move up; the birds keep their places
  if (g === 'bm') return [474 + i * 76, side ? 14 : 286];
  const k = G.s.p[side ? 1 - viewer() : viewer()].filter((p, j) => !p && j < i).length; return [32 + k * 42, side ? -84 : 384];
}
function homeSpot(g, side, k) { return g === 'ur' ? [770 - k * 30, side ? -84 : 384] : [1172 - k * 40, side ? 14 : 286]; }
const trays = (g, side) => g === 'ur' ? [[-12, side ? -126 : 342, 342, 84], [544, side ? -126 : 342, 268, 84]] : [[430, side ? -34 : 238, 396, 96], [966, side ? -34 : 238, 254, 96]];
const lit = (g, side, cls) => trays(g, side).map(q => { const [x, y] = P(q[0], q[1]), [w, h] = P(q[2], q[3]); return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="none" stroke="#ffe07a" ${cls}/>`; }).join('');

/* ---------- drawing the boards ---------- */
const pts = a => a.map(([x, y]) => P(x, y).join(',')).join(' ');
const DARK = '#2a2018', BLUE = '#1f3f9c', RED = '#b03a22';
const zig = (h, n) => { const s = 2 * h / n, a = s * .55, q = []; for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) {
  const u = -h + i * s, w = i % 2 ? h - a : h, c = [[u, -w], [w, u], [-u, w], [-w, -u]][k]; q.push(c.map(v => v.toFixed(1)).join(' ')); } return 'M' + q.join('L') + 'Z'; };
const five = (d, r, c = BLUE) => [[0, 0], [-d, -d], [d, -d], [-d, d], [d, d]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
const petals = (cols, st = DARK) => [0, 1, 2, 3, 4, 5, 6, 7].map(k => `<path transform="rotate(${k * 45})" d="M0-8C-11-17-11-31 0-41C11-31 11-17 0-8Z" fill="${cols[k % cols.length]}" stroke="${st}" stroke-width="2.6"/>`).join('');
const ART = {
  ros: `<path d="${[...Array(16)].map((_, i) => { const r = i % 2 ? 33 : 44, t = i * Math.PI / 8; return (i ? 'L' : 'M') + (r * Math.sin(t)).toFixed(1) + ' ' + (-r * Math.cos(t)).toFixed(1); }).join('')}Z" fill="none" stroke="${DARK}" stroke-width="1.8" opacity=".6"/>${petals([RED, BLUE])}<circle r="8" fill="${RED}" stroke="${DARK}" stroke-width="2"/>`,
  eye: `<g fill="none" stroke="${DARK}" stroke-width="2">${[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => `<g transform="translate(${a * 26} ${b * 21})"><path d="M-16 0Q0-17 16 0Q0 17-16 0Z"/><path d="M-10 0Q0-10 10 0Q0 10-10 0Z"/><circle r="4.6" fill="${BLUE}" stroke="none"/></g>`).join('')}<path d="M-9-42V42M9-42V42M-42 0H-9M9 0H42M-9-32H3V-22H-3V-12H9M-9 12H3V22H-3V32H9M-9-4H9M-9 4H9" stroke-width="1.7"/></g>`,
  cir: `<g fill="none" stroke="${DARK}">${[[0, 0], [-26, -26], [26, -26], [-26, 26], [26, 26]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="12.5" stroke-width="3"/>`).join('')}</g>${five(26, 5.6)}`,
  zig: `<path d="${zig(39, 10)}" fill="none" stroke="${DARK}" stroke-width="2.2"/><path d="${zig(28, 8)}" fill="none" stroke="${DARK}" stroke-width="2"/>${five(9.5, 5)}`,
  quad: [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => `<g transform="translate(${a * 21} ${b * 21})"><path d="${zig(18.5, 8)}" fill="none" stroke="${DARK}" stroke-width="1.8"/>${five(6.5, 3.4)}</g>`).join('') + `<path d="M0-43V43M-43 0H43" stroke="${DARK}" stroke-width="2"/>`,
  grid: `<g fill="none" stroke="${DARK}" stroke-width="1.8">${[-31, -10.5, 10.5, 31].flatMap(x => [-31, -10.5, 10.5, 31].map(y => `<rect x="${x - 8.6}" y="${y - 8.6}" width="17.2" height="17.2"/><circle cx="${x}" cy="${y}" r="3.6" fill="${BLUE}" stroke="none"/>`)).join('')}<path d="M0-43V43M-43 0H43" stroke-width="2.4"/></g>`,
  cut: `${petals(['#a4452c'], '#4a2a18')}<circle r="8" fill="#e6d3a8" stroke="#4a2a18" stroke-width="2.4"/>`
};
/* order of the plaques on BM 120834, read from the Museum's photograph */
const UR_TILES = [['ros', 'eye', 'cir', 'eye', , , 'ros', 'zig'], ['grid', 'cir', 'quad', 'ros', 'cir', 'quad', 'eye', 'cir'], ['ros', 'eye', 'cir', 'eye', , , 'ros', 'zig']];
const BIRD = {
  swallow: 'M50 14C54 14 57 18 57 24C72 25 87 32 97 47C83 41 70 41 59 44C58 55 61 69 70 93C59 82 53 73 50 63C47 73 41 82 30 93C39 69 42 55 41 44C30 41 17 41 3 47C13 32 28 25 43 24C43 18 46 14 50 14Z',
  storm: 'M50 12L56 18L62 13C64 20 63 27 60 31L70 27L94 12L90 27L98 30L88 39L92 45L80 49L82 56L68 56L61 61L68 72L64 86L57 78L50 92L43 78L36 86L32 72L39 61L32 56L18 56L20 49L8 45L12 39L2 30L10 27L6 12L30 27L40 31C37 27 36 20 38 13L44 18Z',
  raven: 'M4 34L27 27C32 17 46 15 53 24C68 31 82 48 97 74L82 70L86 84L68 72C62 76 56 77 52 77L54 88L62 92L42 92L47 88L45 76C28 71 23 55 27 39Z',
  rooster: 'M13 37L21 32L18 26L24 25L22 17L29 20L32 12L37 19L43 16L42 26C45 40 56 46 66 43C75 40 80 31 77 17C93 29 97 47 90 70C88 58 84 53 80 52C79 65 68 73 56 74L57 86L64 91L43 91L50 86L49 74C31 71 23 56 24 43L20 49L18 41Z',
  eagle: 'M27 93C16 63 22 27 52 15C71 9 88 21 92 38C97 41 98 52 91 63C89 53 82 50 75 52C64 56 63 70 71 93C60 84 38 84 27 93ZM68 29A5.5 5.5 0 1 0 68 40A5.5 5.5 0 1 0 68 29Z'
};
const bird = (id, fill, size, extra = '') => `<path d="${BIRD[id]}" fill="${fill}" fill-rule="evenodd" transform="scale(${size / 100}) translate(-50 -50)" ${extra}/>`;

function drawBoard() {
  const g = G.s.g, svg = $('board'), ur = g === 'ur';
  const box = ur ? [-34, -136, 868, 572] : [-34, -42, 1268, 384], [bx, by] = P(box[0], box[1]), [bw, bh] = P(box[2], box[3]);
  svg.setAttribute('viewBox', `${bx} ${by} ${bw} ${bh}`);
  const shells = ['#eed9ad', '#e6cb98', '#f2e1ba', '#e0c48e', '#ead3a4'];
  let o = `<defs><pattern id="laz" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="#1c3c9b"/><path d="M0 0H26M0 13H26M0 0V26M13 0V26" stroke="#0f2260" stroke-width="1.6"/><rect x="2" y="2" width="10" height="10" fill="#2a50b8"/><rect x="15" y="15" width="10" height="10" fill="#17318a"/></pattern>
    <linearGradient id="wood" x2="1" y2="1"><stop stop-color="#5c3320"/><stop offset="1" stop-color="#3d2014"/></linearGradient></defs>`;
  for (const side of [1, 0]) trays(g, side).forEach(([x, y, w, h], home) => { const [a, b] = P(x, y), [c, d] = P(w, h), [i, j] = P(...homeSpot(g, side, 0));
    o += `<rect x="${a}" y="${b}" width="${c}" height="${d}" rx="14" fill="${home ? '#0c1c47' : '#17337c'}"${home ? ' stroke="#c99b52" stroke-width="2.5" stroke-dasharray="7 6"' : ''}/>` + (home ? `<path d="M${i - 17} ${j + 1}l12 12l23-26" fill="none" stroke="#c99b52" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>` : ''); });
  const frame = ur ? [[-28, -28], [428, -28], [428, 72], [572, 72], [572, -28], [828, -28], [828, 328], [572, 328], [572, 228], [428, 228], [428, 328], [-28, 328]]
    : [[-28, -28], [428, -28], [428, 72], [1228, 72], [1228, 228], [428, 228], [428, 328], [-28, 328]];
  o += `<polygon points="${pts(frame.map(([x, y]) => [x + 5, y + 7]))}" fill="#081538"/><polygon points="${pts(frame)}" fill="${ur ? '#1c1714' : 'url(#wood)'}" stroke="${ur ? '#c99b52' : '#8a5a3a'}" stroke-width="4" stroke-linejoin="round"/>`;
  const rect = (x, y, w, h, f) => { const [a, b] = P(x, y), [c, d] = P(w, h); return `<rect x="${a}" y="${b}" width="${c}" height="${d}" fill="${f}"/>`; };
  if (ur) {
    o += rect(0, 0, 400, 300, 'url(#laz)') + rect(400, 94, 200, 112, 'url(#laz)') + rect(600, 0, 200, 300, 'url(#laz)');
    const run = (x1, y1, x2, y2) => { const n = Math.round(Math.hypot(x2 - x1, y2 - y1) / 17); for (let i = 0; i <= n; i++) { const [x, y] = P(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n); o += `<path d="M${x} ${y - 7.5}l7.5 7.5l-7.5 7.5l-7.5-7.5Z" fill="${(i * 7) % 5 === 3 ? '#a8492f' : shells[i % 5]}"/>`; } };
    run(190, -14, 330, -14); run(140, 314, 300, 314); run(414, 6, 414, 58); run(436, 83, 564, 83); run(814, 90, 814, 290); run(612, 314, 700, 314); run(-14, 110, -14, 190);
  } else o += rect(0, 0, 400, 300, '#2e170d') + rect(400, 94, 800, 112, '#2e170d');
  for (let r = 0; r < 3; r++) for (let c = 0; c < (ur ? 8 : 12); c++) {
    const art = ur ? UR_TILES[r][c] : (r === 1 || c < 4) ? ((r !== 1 && c === 0) || (r === 1 && c % 4 === 3) ? 'cut' : 'plain') : null;
    if (!art) continue;
    const [x, y] = P(c * 100 + 50, r * 100 + 50);
    o += `<g transform="translate(${x} ${y})"><rect x="-44" y="-44" width="88" height="88" rx="${ur ? 1 : 3}" fill="${ur ? shells[(r * 3 + c * 2) % 5] : ['#d9c598', '#d2bc8c', '#dfcda3'][(r + c) % 3]}"/><path d="M-43 43V-43H43" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2"/>${ART[art] || ''}`;
    if (!ur && r === 1) {
      const b = { 0: 'storm', 1: 'raven', 2: 'rooster', 5: 'eagle' }[c];
      if (b) o += bird(b, '#5a3a24', 58, 'opacity=".34"');
      if (art === 'plain') o += `<text class="zod" x="-38" y="-25" font-size="17" fill="#5a3a24" font-family="Gentium Book Plus,Georgia,serif">${OBV[c][0]}</text>`;
    }
    o += '</g>';
  }
  o += '<g id="path"></g><g id="trail" pointer-events="none"></g><g id="tgts"></g><g id="pcs"></g><g id="keys" pointer-events="none"></g><g id="ghost" class="gh" style="display:none"><circle r="34" fill="#fbf1da" fill-opacity=".9" stroke="#ffe07a" stroke-width="7"/></g>';
  svg.innerHTML = o;
  const pcs = $('pcs');
  for (const t of [1, 0]) for (let i = E.rules(G.s).n - 1; i >= 0; i--) { // the first piece lies on top, as it is the one that enters
    const el = document.createElementNS(NS, 'g'), lt = t === 0;
    el.setAttribute('class', 'pc'); el.dataset.t = t; el.dataset.k = i;
    el.innerHTML = `<circle r="46" fill="transparent"/><circle cy="4" cx="2" r="35" fill="#000" opacity=".38"/><circle class="ring" r="41" fill="none" stroke="#ffe07a" stroke-width="6"/>
      <circle r="34" fill="${lt ? '#fbf1da' : '#23262f'}" stroke="${lt ? '#8d6f3a' : '#0a0b0e'}" stroke-width="2.5"/><circle r="28" fill="none" stroke="${lt ? '#cbb27c' : '#5b6172'}" stroke-width="1.8"/>` +
      (ur ? `<g class="face">${five(12, 5.2, lt ? BLUE : '#f3e2bb')}</g><g class="rev"><circle r="28" fill="${lt ? '#e9cf97' : '#454b5c'}"/><circle r="13" fill="none" stroke="${lt ? BLUE : '#f3e2bb'}" stroke-width="6"/></g>` : bird(E.BIRDS[i].id, lt ? '#2a2018' : '#f3e2bb', 47) + `<g class="need"><circle cx="25" cy="25" r="14.5" fill="${RED}" stroke="#fff" stroke-width="2"/><text x="25" y="31.5" text-anchor="middle" font-size="19" font-weight="700" fill="#fff" font-family="Alegreya Sans,system-ui,sans-serif">${E.BIRDS[i].thr}</text></g>`);
    pcs.append(el);
  }
}

/* ---------- three games side by side: at this screen, in an online room, in the lesson ----------
   G is always the one on show; the others wait in `kept`. */
let cx = 'local', view = 'play'; const kept = {};
const mode = () => cx === 'local' ? set.mode : cx;
function enter(c) { if (c === cx) return; kept[cx] = G; clearTimeout(timer); clearTimeout(repT); if (rep) rep.on = false; clearTimeout(tutT); clearInterval(ghostT); sel = null; cx = c; G = kept[c] || null; }

/* ---------- the lesson: a scripted game, one small action per step ---------- */
let lg = 'ur', lk = 0, ldone = false, lbusy = false, tutT = 0, ghostT = 0;
const FACES = [[0, 0, 0, 0], [0, 1, 0, 0], [1, 0, 1, 0], [1, 1, 0, 1], [1, 1, 1, 1]]; // which dice show a white corner for each throw
const step = () => LESSON[lg][lk];
function setStep(g, k, keep) { // keep: the game on the board simply carries on
  clearTimeout(tutT); lg = g; lk = k; ldone = false; sel = null;
  const st = step(); lbusy = st.want === 'watch';
  if (!keep) {
    const s = E.copy(st.s), h = [];
    if (s.raw !== null) h.push({ n: 1, ev: { k: 'roll', t: s.t, v: s.raw, f: FACES[s.raw] || [] } });
    if (g === 'bm' && s.ph === 'move') h.unshift({ n: 2, ev: { k: 'ox', t: s.t, yes: true, v: s.d } });
    G = { s, n: 2, h };
  }
  render(); walk();
  if (lbusy) later(watch, 1100);
}
function later(f, ms) { const g = lg, k = lk; tutT = setTimeout(() => { if (cx === 'tut' && lg === g && lk === k) f(); }, ms); }
function watch() { // the opponent's turn, played from the script
  const o = step().opp, move = () => doMove(E.moves(G.s, G.s.d).find(m => m.i === o.i));
  commit(E.rolled(G.s, o.v), { k: 'roll', t: 1, v: o.v, f: FACES[o.v] || [] });
  if (o.ox === undefined) return later(move, 1000);
  later(() => { const n = E.oxed(G.s, o.ox);
    if (n) { commit(n, { k: 'ox', t: 1, yes: true, v: n.d }); later(move, 1000); } else { commit(E.pass(G.s), { k: 'ox', t: 1, yes: false }); tutDone(); } }, 1000);
}
function tutDone() { // the step's one action has happened: explain it, or go straight on
  const st = step();
  if (st.pass) G.s = E.pass(G.s);
  if (st.x[0].length > 1) { ldone = true; lbusy = false; render(); } else { lbusy = true; render(); later(() => setStep(lg, lk + 1, true), 700); }
}
function walk() { // while the step about the route is open, a pale piece runs the route again and again
  clearInterval(ghostT); const el = $('ghost'); if (el) el.style.display = 'none';
  if (cx !== 'tut' || !step().walk) return;
  const g = lg, end = E.RULES[g].end, seq = []; for (let p = g === 'ur' ? 0 : 4; p <= end; p++) seq.push(p);
  seq.push(-1, -2); let i = -1; // two frames out of sight, to get back to the start
  const tick = () => { const el = $('ghost'); if (!el) return; i = (i + 1) % seq.length;
    const p = seq[i] === -1 ? end : seq[i] === -2 ? seq[0] : seq[i], [x, y] = P(...(p === 0 ? handSpot(g, 0, 0) : p === end ? homeSpot(g, 0, 0) : house(g, 0, p)));
    el.style.transform = `translate(${x}px,${y}px)`; el.style.display = seq[i] < 0 ? 'none' : ''; };
  tick(); ghostT = setInterval(tick, 480);
}

/* ---------- who may act ---------- */
const viewer = () => cx === 'net' ? my : 0;
const canAct = () => {
  if (cx === 'rep') return false;
  if (cx === 'tut') { const w = step().want, ph = G.s.ph; return !ldone && !lbusy && G.s.t === 0 && (w === 'roll' ? ph === 'roll' : w === 'ox' ? ph === 'ox' : w === 'move' && ph !== 'roll'); }
  return G.s.ph !== 'over' && (cx === 'net' ? netSt === 'on' && G.s.t === my && !needAck() : set.mode === 'two' || G.s.t === 0);
};
const foeOf = (g = G) => E.FOES[g && g.f] ? g.f : set.foe, foeName = f => Foes.T[set.lang][f].name.replace(/[（(].*$/, '').trim(); // the short name: without the Latin spelling in brackets
const who = t => cx === 'rep' ? recName(rep.x, t) : mode() === 'two' ? [L.light, L.dark][t] : t === viewer() ? L.you : cx === 'local' ? foeName(foeOf()) : L.other;
const legal = () => !['ox', 'move'].includes(G.s.ph) ? [] : cx !== 'tut' ? E.moves(G.s, G.s.d)
  : step().want === 'move' ? E.moves(G.s, G.s.d).filter(m => step().only === undefined || m.i === step().only) : [];

/* ---------- the opponents: who sits at the board, what they say, and what is won from them ----------
   Foes has their cards, lines and seals, NAMES their names in cuneiform, Saga the book of results. The engine plays
   each of them with a habit of their own (E.chooseAs). A game against the computer keeps its opponent (G.f). */
const BKEY = KEY + '-book';
let book = Saga.blank(), won = [], line = null, lineT = 0; // won: seals from the game just ended. line: what the opponent said last, { f, k: the occasion, i: which of its lines, out: faded }
try { book = Saga.clean(JSON.parse(localStorage.getItem(BKEY) || 'null')); } catch (e) { book = Saga.blank(); }
const storeBook = () => { try { localStorage.setItem(BKEY, JSON.stringify(book)); } catch (e) { /* fine */ } };
const tally = g => { try { return Saga.look({ g: g.s.g, o: g.s.o, r: g.r }).caps; } catch (e) { return [0, 0]; } }; // pieces taken so far by each side
function seat() { if (!G) return; if (cx === 'local' && set.mode === 'ai') { if (!E.FOES[G.f]) G.f = set.foe; } else delete G.f; }
function speak(kind, often = 1) {
  if (Math.random() > often) return; const f = foeOf(), a = Foes.T[set.lang][f].say[kind]; if (!a) return;
  let i = Math.floor(Math.random() * a.length); if (line && line.f === f && line.k === kind && line.i === i) i = (i + 1) % a.length; // not the same words twice running
  line = { f, k: kind, i, out: false }; clearTimeout(lineT); const mine = line; lineT = setTimeout(() => { if (line === mine) { line.out = true; if (cx === 'local' && G) render(); } }, 9000);
}
function greet() { won = []; if (cx === 'local' && set.mode === 'ai') speak('start'); else line = null; }
function react(ev, s) { // the opponent has something to say about what has just happened
  if (cx !== 'local' || set.mode !== 'ai') return;
  if (s.ph === 'over') return speak(s.w === 1 ? 'win' : 'lose');
  if (ev.k === 'roll' && ev.t === 1 && ev.v === 0) return speak('zero', .7);
  if (ev.k !== 'mv') return; const R = E.rules(s);
  if (ev.t === 0) { if (ev.cap >= 0) speak('lost', .8); return; }
  if (ev.cap >= 0) speak('cap', .85); else if (ev.to === R.end) speak('home', .45); else if (R.ros.includes(ev.to)) speak('ros', .45); else speak('caught', .28); // only the schoolboy has lines for this: somebody is always watching him
}
const sealOf = id => Foes.SEALS.find(q => q.id === id);
function sayHTML() { // under the status line: the opponent's words, in the language of the page, and a seal just won
  const q = line && line.f === foeOf() ? Foes.T[set.lang][line.f].say[line.k][line.i] : '';
  return (q ? `<q${line.out ? ' class="out"' : ''}><b>${esc(foeName(line.f))}</b> ${esc(L.qq[0] + q + L.qq[1])}</q>` : '') +
    won.map(id => `<span class="seal" data-seal="${id}"><span class="cu cs" aria-hidden="true">${sealOf(id).sign}</span>${esc(L.s_seal + L.col)}<i>${esc(sealOf(id).t)}</i> · ${esc(Foes.S[set.lang][id][0])}</span>`).join('');
}
function seal(ids) { const got = Saga.grant(book, ids, today()); if (got.length) { storeBook(); won = [...won, ...got]; } return got; } // a seal that does not come with a result
const rich = t => t.replace(/\{([^}]+)\}/g, '<sup>$1</sup>'); // the cards are written here, with their own <i>; only the determinatives are raised
const cun = n => `<svg class="cun" viewBox="${n.box.join(' ')}" role="img" aria-label="${esc(n.tl.replace(/[{}]/g, ''))}"><path d="${n.d}"/></svg>`;
const pic = (f, cls = '') => PORTRAITS[f] ? `<img class="por${cls}" src="${PORTRAITS[f]}" alt="" width="480" height="720">` : ''; // no words for it: it says nothing that the name beside it does not
function drawFoe() {
  const f = foeOf(), t = Foes.T[set.lang][f], caught = line && line.f === f && line.k === 'caught' && !line.out, h = (caught && PORTRAITS[f + '-caught'] ? pic(f + '-caught') : pic(f, caught ? ' caught' : '')) + cun(NAMES[f][0]) + `<span class="fw"><b>${esc(t.name)}</b><small>${t.ep}</small></span><span class="fc">${esc(L.f_change)}</span>`;
  if ($('foe').dataset.k !== h) { $('foe').dataset.k = h; $('foe').innerHTML = h; $('foe').setAttribute('aria-label', L.f_btn + L.col + t.name); }
}
const marks = n => `<span class="fmark" role="img" aria-label="${esc(L.f_str(n))}" title="${esc(L.f_str(n))}">${'●'.repeat(n)}<i>${'●'.repeat(5 - n)}</i></span>`;
function drawFoes() {
  const cur = foeOf(), on = G.s.ph !== 'over';
  $('flist').innerHTML = Foes.ORDER.map(f => { const t = Foes.T[set.lang][f], q = sealOf(f), beat = book.seals[f] !== undefined;
    return `<li${f === cur ? ' class="cur"' : ''}>${PORTRAITS[f] ? `<button class="fbig" aria-expanded="false" aria-label="${esc(L.f_big + L.col + t.name)}">${pic(f)}</button>` : ''}<div class="fhead"><div class="fmain"><h3>${esc(t.name)}${f === 'pupil' ? ` <span class="fnew">${esc(L.f_novice)}</span>` : ''}</h3><p class="fep">${t.ep}</p><p>${esc(t.when)}</p></div>
      <div class="fside">${beat ? `<span class="fwon cu" role="img" aria-label="${esc(L.f_beaten)}" title="${esc(L.f_beaten + L.col + q.t)}">${q.sign}</span>` : ''}${marks(Foes.MARK[f])}<button data-play="${f}">${esc(f === cur && on ? L.f_cur : L.f_play)}</button></div></div>
      <div class="fnames">${NAMES[f].map(n => `<figure>${cun(n)}<figcaption><span class="tl">${mark(n.tl)}</span> · ${esc(L.f_lang[n.l] + L.sep + L.f_script[Foes.SCRIPT[n.f]])}</figcaption></figure>`).join('')}</div>
      <p class="fstyle">${esc(t.style)}</p>
      <details><summary>${esc(L.f_tab)}</summary><p>${rich(t.tab)}</p><h4>${esc(L.f_read)}</h4><p>${rich(t.read)}</p><h4>${esc(L.f_src)}</h4><ul>${Foes.SRC[f].map(q2 => `<li>${q2[1] ? `<a href="${q2[1]}" target="_blank" rel="noopener">${q2[0]}</a>` : q2[0]}</li>`).join('')}</ul></details></li>`; }).join('');
}
$('foe').addEventListener('click', () => { drawFoes(); $('fdlg').showModal(); $('fdlg').scrollTop = 0; const c = $('flist').querySelector('.cur'); if (c) c.scrollIntoView({ block: 'nearest' }); });
$('flist').addEventListener('click', e => { const f = e.target.dataset.play, big = e.target.closest('.fbig');
  if (big) { const on = big.parentNode.classList.toggle('zoom'); big.setAttribute('aria-expanded', on); big.scrollIntoView({ block: 'nearest' }); return; } // the portrait at its full size, and back
  if (!f || !E.FOES[f]) return; $('fdlg').close();
  if (f === foeOf() && G.s.ph !== 'over') return; // the one who is at the board already
  set.foe = f; newGame(); });
function drawBook() {
  if (document.activeElement !== $('pname')) $('pname').value = book.name;
  const tb = Saga.table(book).filter(r => r.n), sum = tb.reduce((a, r) => [a[0] + r.n, a[1] + r.w], [0, 0]), row = (a, n, w) => `<tr><td>${a}</td><td class="n">${n}</td><td class="n">${w}</td><td class="n">${n - w}</td></tr>`;
  $('pled').innerHTML = tb.length ? `<table><thead><tr><th>${esc(L.p_col[0])}</th>${[1, 2, 3].map(i => `<th class="n">${esc(L.p_col[i])}</th>`).join('')}</tr></thead><tbody>${tb.map(r => row(esc(foeName(r.f)), r.n, r.w)).join('')}${tb.length > 1 ? row('', sum[0], sum[1]) : ''}</tbody></table>` : `<p>${esc(L.p_none)}</p>`;
  $('psealh').textContent = L.p_seals(Object.keys(book.seals).length, Foes.SEALS.length);
  $('pseals').innerHTML = Foes.SEALS.map(q => { const d = book.seals[q.id], x = Foes.S[set.lang][q.id];
    if (d === undefined && q.hid) return `<li class="no"><span class="cs" aria-hidden="true">?</span><b>${esc(L.p_hid)}</b><span>${esc(L.p_hid2)}</span></li>`; // what a hidden seal is for is not told before it is won
    return `<li${d === undefined ? ' class="no"' : ''}><span class="cu cs" title="${esc(q.sn)}" aria-hidden="true">${q.sign}</span><b lang="akk">${esc(q.t)}</b><span>${esc(L.qq[0] + x[0] + L.qq[1])}</span><span>${esc(x[1])}${d === undefined ? '' : ' ' + esc(x[2])}</span><small>${esc(d === undefined ? L.p_open : L.p_day(Rec.ymd(d).join('-')))}</small></li>`; }).join('');
}
const pmsg = t => { $('pmsg').textContent = t; };
$('pbtn').addEventListener('click', () => { pmsg(''); $('pbox').hidden = true; drawBook(); $('pdlg').showModal(); $('pdlg').scrollTop = 0; });
$('status').addEventListener('click', e => { if (e.target.closest('.seal')) $('pbtn').click(); });
for (const d of ['fdlg', 'pdlg']) { $(d).addEventListener('click', e => { if (e.target === $(d)) $(d).close(); }); $(d).addEventListener('close', () => render()); }
$('fclose').addEventListener('click', () => $('fdlg').close()); $('pclose').addEventListener('click', () => $('pdlg').close());
$('pname').addEventListener('input', e => { book.name = Saga.name(e.target.value); storeBook(); });
$('pname').addEventListener('change', e => { e.target.value = book.name; });
const bookText = () => Saga.pack(book, recs, today());
$('psave').addEventListener('click', () => give(new Blob([bookText()], { type: 'application/json' }), ['royal-game-of-ur', 'book', ...(book.name ? [book.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')] : []), Rec.ymd(today()).join('-')].filter(Boolean).join('_') + '.json'));
$('pcopy').addEventListener('click', e => copy(bookText(), e.currentTarget));
function readBook(text) { // what comes in is added to what is here
  const U = Saga.unpack(text); if (!U) return pmsg(L.p_bad);
  const m = Saga.merge(book, U.book, U.recs, recs, MAXREC); storeBook(); storeRecs(); drawBook(); if (!$('v-records').hidden && !rep) drawList();
  pmsg(m.led + m.rec + m.seals ? L.p_ok(m.led, m.rec, m.seals) : L.p_same);
}
$('pload').addEventListener('click', () => $('pinput').click());
$('pinput').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) readBook(f.size < 3e7 ? await f.text() : ''); });
$('ppaste').addEventListener('click', () => { $('pbox').hidden = !$('pbox').hidden; if (!$('pbox').hidden) $('ptext').focus(); });
$('pread').addEventListener('click', () => { readBook($('ptext').value); $('ptext').value = ''; $('pbox').hidden = true; });

/* ---------- one step of the game ---------- */
function commit(s, ev) {
  G = { s, n: G.n + 1, h: [{ n: G.n + 1, ev }, ...G.h].slice(0, 30), r: G.r && [...G.r, Rec.item(ev)], ...(G.f ? { f: G.f } : {}) }; hear([ev]); keep(); react(ev, s);
  sel = null;
  if (cx === 'net' && link) link.send(pack(G));
  save(); render(true); schedule();
}
const pack = g => ({ n: g.n, s: g.s, h: g.h.slice(0, 10) });
function fresh(g, n = 0, o = set.opts[g]) { const first = rnd(2); return { s: E.start(g, first, o), n: n + 1, h: [{ n: n + 1, ev: { k: 'start', t: first } }], r: [Rec.item({ k: 'start', t: first })] }; }
function newGame(g = G.s.g, o = g === G.s.g ? G.s.o : set.opts[g]) { // the same game again keeps its assumptions
  G = fresh(g, G.n, o); sel = null; seat(); greet();
  if (cx === 'local') set.g = g;
  if (cx === 'net' && link) { link.send(pack(G)); if (isHost) link.card({ g, o: G.s.o }); }
  save(); drawNet(); render(); schedule();
}
function doRoll() {
  if (G.s.ph !== 'roll') return;
  let v, f = [];
  if (cx === 'tut') { v = step().v; f = FACES[v] || []; lbusy = true; }
  else ({ v, f } = E.cast(G.s, rnd));
  commit(E.rolled(G.s, v), { k: 'roll', t: G.s.t, v, f });
  if (cx === 'tut') tutDone();
}
function doOx() {
  const t = G.s.t, yes = cx === 'tut' ? step().yes : rnd(2) === 1, n = E.oxed(G.s, yes);
  if (cx === 'tut') lbusy = true;
  if (yes) commit(n, { k: 'ox', t, yes, v: n.d }); else if (n) commit(n, { k: 'ox', t, yes, v: n.d, kept: true }); else commit(E.pass(G.s), { k: 'ox', t, yes });
  if (cx === 'tut') tutDone();
}
const doPass = () => commit(E.pass(G.s), { k: 'pass', t: G.s.t });
function doMove(m) { const [n, ev] = E.play(G.s, m); if (cx === 'tut') lbusy = true; commit(n, ev); if (cx === 'tut') tutDone(); }
function schedule() {
  clearTimeout(timer);
  if (cx === 'tut' || cx === 'rep' || !G) return;
  const s = G.s, auto = cx === 'local' && set.mode === 'ai' && s.t === 1;
  if (s.ph === 'over' || !(auto || canAct())) return;
  if (s.ph === 'move' && !legal().length) { timer = setTimeout(doPass, 1500); return; }
  if (!auto) return;
  timer = setTimeout(() => {
    if (G.s.ph === 'roll') return doRoll();
    const f = foeOf(), k = f === 'hammurabi' ? tally(G) : null, c = E.chooseAs(G.s, f, k && { lost: k[0], took: k[1] }); // Hammurabi keeps count of the pieces taken
    c.m ? doMove(c.m) : c.ox ? doOx() : doPass();
  }, s.ph === 'roll' ? 750 : 950);
}

/* ---------- rendering ---------- */
function say(h) {
  const e = h.ev, w = who(e.t), g = G.s.g, b = g === 'bm' && E.BIRDS[e.i] ? L.birds[E.BIRDS[e.i].id] : '';
  if (e.k === 'start') return esc(L.e_start(w));
  if (e.k === 'roll') return esc(w + L.col + L.e_roll(e.v));
  if (e.k === 'ox') return esc(w + L.col + (e.kept ? L.e_oxkeep(e.v) : L.e_ox(e.yes, e.v)));
  if (e.k === 'pass') return esc(w + L.col + L.e_pass);
  const R = E.rules(G.s), a = [];
  a.push(e.to === R.end ? L.e_home : (e.from ? L.e_move : L.e_enter)(e.to));
  if (R.ros.includes(e.to)) a.push(L.e_ros);
  if (e.cap >= 0) a.push(L.e_cap(g === 'bm' && E.BIRDS[e.cap] ? L.birds[E.BIRDS[e.cap].id] : ''));
  if (e.pay) a.push(L.e_pay(e.pay)); if (e.gain) a.push(L.e_gain(e.gain)); if (e.again) a.push(L.e_again);
  if (e.fine) a.push(L.e_fine(e.fine)); if (e.sweep) a.push(L.e_sweep(e.sweep));
  const om = g === 'bm' && e.to >= 5 && e.to <= 16 ? OBV[e.to - 5] : null, li = LANGS.indexOf(set.lang);
  return esc(w + (b ? L.sep + b : '') + L.col + a.join(L.sep)) + (om ? `<i>${esc(om[0] + ' ' + om[3][li] + L.col + om[4][li])}</i>` : '');
}
function statusText() {
  const s = G.s, two = mode() === 'two', mine = !two && s.t === viewer(), ms = legal(), act = canAct();
  if (s.ph === 'over') {
    const poor = s.g === 'bm' && s.c[s.w] < s.c[1 - s.w] ? ' ' + L.s_poor : '';
    return (!two && s.w === viewer() ? L.s_win : L.s_lose(who(s.w))) + poor;
  }
  if (cx === 'net' && netSt !== 'on') return { wait: L.s_net, left: isHost ? L.n_left : L.n_left2 }[netSt] || L.n_try;
  if (cx === 'net' && needAck()) return L.o_first;
  if (s.ph === 'roll') return mine ? L.s_roll : L.s_wait(who(s.t));
  if (s.ph === 'move' && !ms.length) return (mine ? '' : who(s.t) + L.col) + L.s_none(s.d);
  if (!act) return L.s_other(who(s.t));
  if (s.ph === 'ox') return ms.length ? L.s_ox(s.d) : L.s_ox0(s.d);
  if (s.g === 'bm' && s.d !== s.raw) return L.s_oxyes(s.raw, s.d);
  return mine ? L.s_pick(s.d) : L.s_pick2(who(s.t), s.d);
}
const BONE = 'M22 12C32 3 39 15 50 15C61 15 68 3 78 12C90 22 85 35 77 42C70 48 70 53 77 59C88 67 89 81 78 89C68 96 61 85 50 85C39 85 32 96 22 89C11 81 12 67 23 59C30 53 30 48 23 42C15 35 10 22 22 12Z';
function diceHTML() {
  const i = G.h.findIndex(h => h.ev.k === 'roll'), roll = i >= 0 ? G.h[i].ev : null, ox = G.h.slice(0, Math.max(i, 0)).find(h => h.ev.k === 'ox');
  if (G.s.g === 'ur') {
    const nd = E.rules(G.s).o.dice === '4' ? 4 : 3, f = roll && Array.isArray(roll.f) && roll.f.length === nd ? roll.f : Array(nd).fill(0);
    return f.map((k, j) => `<svg viewBox="0 0 100 92" aria-hidden="true" style="opacity:${roll ? 1 : .45}"><path d="M50 4L96 86H4Z" fill="#23262f" stroke="#0a0b0e" stroke-width="3" stroke-linejoin="round"/><path d="M50 4L${58 - j % 2 * 14} 60L4 86ZM50 4L${58 - j % 2 * 14} 60L96 86Z" fill="#fff" fill-opacity="${j % 2 ? .1 : .16}" stroke="#5b6172" stroke-width="2"/>${k ? '<path d="M50 4L62 26Q50 33 38 26Z" fill="#fbf1da"/>' : '<path d="M4 86L16 65Q26 72 28 86Z" fill="#fbf1da"/><path d="M96 86L84 65Q74 72 72 86Z" fill="#fbf1da"/>'}</svg>`).join('') + (roll ? `<b style="font-size:32px;margin-left:6px">${roll.v}</b>` : '');
  }
  const bone = (h, txt, cap, dim) => `<figure style="opacity:${dim ? .45 : 1}"><svg viewBox="0 0 100 100" style="height:${h}px" aria-hidden="true"><path d="${BONE}" fill="#f0dfba" stroke="#8d6f3a" stroke-width="3"/><path d="M34 26Q50 34 66 26M34 74Q50 66 66 74" fill="none" stroke="#c4a86f" stroke-width="3"/><text x="50" y="${txt.length > 1 ? 58 : 62}" text-anchor="middle" font-size="${txt.length > 2 ? 24 : txt.length > 1 ? 28 : 36}" font-weight="800" fill="#2a2018" font-family="Alegreya Sans,PingFang SC,system-ui,sans-serif">${esc(txt)}</text></svg><figcaption>${esc(cap)}</figcaption></figure>`;
  if (E.rules(G.s).o.dice === 'sum') { const f = roll && Array.isArray(roll.f) && roll.f.length === 2 ? roll.f : ['', '']; // two bones, added
    return bone(60, String(f[0]), L.sheep, !roll) + bone(60, String(f[1]), L.ox, !roll) + (roll ? `<b style="font-size:32px">${roll.v}</b>` : ''); }
  return bone(46, roll ? String(roll.v) : '', L.sheep, !roll) + bone(74, ox ? (ox.ev.yes ? L.yes : L.no) : '', L.ox, !ox) + (ox && ox.ev.yes ? `<b style="font-size:32px">${ox.ev.v}</b>` : '');
}
const narrow = (g, w) => w < (g === 'ur' ? 540 : 680);
/* How high the board may be so that the play area ends with the window: what is left under the top of the board. The style sheet reads it as
   --fit and, for the tablet's long board, takes a fixed share off for the row beneath it. It must not depend on anything that changes during a
   game (the line of status, the record): the board would change its size with every throw. */
let fitT = 0, fitN = 0;
function fit() {
  const p = $('play'); if (!p || $('v-game').hidden) return;
  const v = Math.round(innerHeight - (p.querySelector('.board').getBoundingClientRect().top + scrollY) - 14) + 'px'; if (p.style.getPropertyValue('--fit') === v) return;
  const now = performance.now(); if (now - fitT > 600) { fitT = now; fitN = 0; } if (++fitN > 6) return; // pushed back and forth, by a scroll bar that comes and goes: leave it
  p.style.setProperty('--fit', v);
}
function render(moved) {
  if (!G || $('v-game').hidden) return;
  const s = G.s, g = s.g, tut = cx === 'tut', st = tut ? step() : null, play = $('play'), v = narrow(g, play.clientWidth || innerWidth), key = g + v + E.rules(s).n;
  if (key !== drawn) { vert = v; drawn = key; drawBoard(); }
  play.className = `play ${g}${v ? ' v' : ''}${tut ? ' tut' : ''}${cx === 'rep' ? ' rep' : ''}`;
  const act = canAct(), ms = act ? legal() : [], end = E.rules(s).end, seen = [0, 0];
  $('board').setAttribute('aria-label', L.a_board);
  document.querySelectorAll('.pc').forEach(el => {
    const t = +el.dataset.t, i = +el.dataset.k, p = s.p[t][i], side = t === viewer() ? 0 : 1;
    const [x, y] = P(...(p === 0 ? handSpot(g, side, i) : p === end ? homeSpot(g, side, seen[side]++) : house(g, side, p)));
    el.style.transform = `translate(${x}px,${y}px)`;
    const can = t === s.t && ms.some(m => m.i === i);
    el.classList.toggle('can', can); el.classList.toggle('sel', can && sel === i);
    el.classList.toggle('back', p >= E.rules(s).back && p < end); // turned over: it is on its way back along squares it has passed before
    const need = el.querySelector('.need'); if (need) need.style.display = p ? 'none' : '';
    if (can) { el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0'); } else { el.removeAttribute('role'); el.removeAttribute('tabindex'); }
    el.setAttribute('aria-label', who(t) + L.sep + L.a_piece(g === 'bm' ? L.birds[E.BIRDS[i].id] : '', p));
  });
  const show = sel === null ? ms : ms.filter(m => m.i === sel), tos = [...new Set(show.map(m => m.to))];
  $('tgts').innerHTML = tos.map(to => {
    const side = s.t === viewer() ? 0 : 1, [x, y] = P(...(to === end ? homeSpot(g, side, s.p[s.t].filter(p => p === end).length) : house(g, side, to))), cap = show.some(m => m.to === to && m.cap >= 0);
    return `<g class="tgt${cap ? ' cap' : ''}" data-to="${to}" role="button" tabindex="0" aria-label="${esc(to === end ? L.a_home : L.a_to(to))}" transform="translate(${x} ${y})">${cap ? '' : '<circle class="u" r="30" fill="none" stroke="#1c1714" stroke-width="9" stroke-opacity=".6"/>'}<circle r="${cap ? 43 : 30}" fill="${cap ? '#c23f26' : '#ffe07a'}" fill-opacity="${cap ? .35 : .3}" stroke="${cap ? '#ff6a4a' : '#ffe07a'}" stroke-width="5" stroke-dasharray="${cap ? '' : '9 7'}"/></g>`;
  }).join('');
  aim(matchMedia('(hover:hover)').matches ? document.querySelector('#board .pc.can:hover,#board .tgt:hover') : null); // the pointer may already be resting on something
  const opt = kb && !tut && act ? options() : []; // once the keyboard is in use, the pieces show the number that moves them
  $('keys').innerHTML = opt.length < 2 ? '' : opt.map((m, i) => { const many = opt.filter(o => o.i === m.i).length > 1, side = s.t === viewer() ? 0 : 1, q = many ? m.to : m.from;
    const [x, y] = P(...(q === 0 ? handSpot(g, side, m.i) : house(g, side, q))); return `<g transform="translate(${x - 25} ${y - 25})"><circle r="15" fill="#ffe07a" stroke="#1c1714" stroke-width="2.5"/><text class="fs" y="7">${i + 1}</text></g>`; }).join('');
  let d = '';
  const tint = (p, c) => { const [x, y] = P(...house(g, 0, p)); d += `<rect x="${x - 44}" y="${y - 44}" width="88" height="88" fill="${c}" fill-opacity=".55"/>`; };
  if (st && st.own) st.own.forEach(p => tint(p, '#4f86ff'));
  if (st && st.both) for (let p = st.both[0]; p <= st.both[1]; p++) tint(p, '#e0401f');
  if (set.route || tut) { // small arrows in the gaps between houses
    const a = [], out = ([x, y]) => x < 100 ? [-50, y] : x < 400 ? [450, y] : x < 800 ? [550, y] : [1250, y], gap = (p, q) => String([p, q].sort((u, v) => u[0] - v[0] || u[1] - v[1])), used = {}; // out: the free end beside a first or last house
    for (let p = 1; p < end; p++) a.push(house(g, 0, p)); a.unshift(out(a[0])); a.push(out(a[a.length - 1])); for (let i = 1; i < a.length; i++) { const k = gap(a[i - 1], a[i]); used[k] = (used[k] || 0) + 1; }
    for (let i = 1; i < a.length; i++) { let u = a[i - 1], v = a[i]; if (used[gap(u, v)] > 1) { const n = Math.hypot(v[0] - u[0], v[1] - u[1]), sx = (u[1] - v[1]) / n * 24, sy = (v[0] - u[0]) / n * 24; u = [u[0] + sx, u[1] + sy]; v = [v[0] + sx, v[1] + sy]; } // two ways through one gap keep to their own side
      const [x1, y1] = P(...u), [x2, y2] = P(...v);
      d += `<path transform="translate(${(x1 + x2) / 2} ${(y1 + y2) / 2}) rotate(${Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI})" d="M-7-11L7 0L-7 11Z" fill="#fff" stroke="#0c1d4a" stroke-width="3" stroke-linejoin="round" paint-order="stroke"/>`; }
  }
  if (!tut && s.ph !== 'over') { // whose turn: that side's tray lights up
    d += lit(g, s.t !== viewer(), 'stroke-width="5" stroke-opacity=".8"'); }
  if (tut) {
    for (let p = 1; p < end; p++) { const [x, y] = P(...house(g, 0, p)); d += `<text class="hn" x="${x + 31}" y="${y + 40}">${p}</text>`; }
    const one = ms.length && ms.every(m => m.i === ms[0].i && m.to === ms[0].to) ? ms[0] : null; // count the squares of the move on offer
    if (one && (g === 'ur' || one.from)) for (let p = one.from + 1; p <= one.to; p++) {
      const [x, y] = P(...(p === end ? homeSpot(g, 0, s.p[0].filter(q => q === end).length) : house(g, 0, p)));
      d += `<g transform="translate(${x} ${y})"><circle r="17" fill="#ffe07a" stroke="#1c1714" stroke-width="2.5"/><text class="fs" y="7.5">${p - one.from}</text></g>`; }
    if (st.glow) d += lit(g, 0, 'class="glow" stroke-width="8"');
  }
  $('path').innerHTML = d;
  if (cx === 'rep') drawTrace();
  const gh = $('ghost'); if (gh && !(tut && st.walk)) gh.style.display = 'none';

  $('coach').hidden = !tut;
  if (tut) {
    const x = st.x[LANGS.indexOf(set.lang)], n = LESSON[lg].length;
    const put = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; };
    put('cstep', L.t_step(lk + 1, n)); $('cbar').style.width = (lk + 1) / n * 100 + '%'; put('ctext', x[0]); put('cdone', ldone && x[1] || '');
  } else if (cx === 'rep') drawRep(); else { if (cx === 'local' && set.mode === 'ai') drawFoe(); const h = esc(statusText()) + (cx === 'local' && set.mode === 'ai' ? sayHTML() : ''); if ($('status').dataset.k !== h) { $('status').dataset.k = h; $('status').innerHTML = h; } }
  $('dice').innerHTML = diceHTML();
  if (moved && ['roll', 'ox'].includes(G.h[0].ev.k)) { $('dice').classList.remove('go2'); void $('dice').offsetWidth; $('dice').classList.add('go2'); }
  const btn = [];
  if (cx === 'rep') btn.push(...repButtons());
  else if (tut) {
    if (st.want === 'end') btn.push(['toplay', L.t_play], ['topick', L.f_h, 'second'], ['other', lg === 'ur' ? L.t_other : L.t_other2, 'second']);
    else if (act && st.want === 'roll') btn.push(['roll', L.roll]);
    else if (act && st.want === 'ox') btn.push(['ox', L.rollox]);
    else if (act) btn.push(['', L.t_tap, 'hint', 1]);
    else if (st.want === 'next' || ldone) btn.push(['next', L.t_next]);
    else btn.push(['', st.want === 'watch' ? L.s_other(who(1)) : '…', 'hint', 1]);
    if (lk) btn.push(['back', L.t_back, 'second']);
  }
  else if (s.ph === 'over') { if (cx !== 'net' || netSt === 'on') btn.push(['again', L.play_again]); if (G.r) btn.push(['see', L.r_see, 'second']); }
  else if (act && s.ph === 'roll') btn.push(['roll', L.roll]);
  else if (act && s.ph === 'ox') { btn.push(['ox', L.rollox]); if (!ms.length) btn.push(['pass', L.skip, 'second']); }
  const html = btn.length ? btn.map(b => `<button data-a="${b[0]}" class="${b[2] || ''}"${b[3] ? ' disabled' : ''}${b[4] ? ` aria-label="${esc(b[1])}" title="${esc(b[1])}"` : ''}>${b[4] || esc(b[1])}</button>`).join('') : `<button disabled>${esc(L.roll)}</button>`;
  if ($('go').dataset.k !== html) { const f = $('go').contains(document.activeElement) && (document.activeElement.dataset.a || '-'); $('go').innerHTML = html; $('go').dataset.k = html; if (f) { const b = $('go').querySelector(`button[data-a="${f}"]:not(:disabled)`) || $('go').querySelector('button:not(:disabled)'); if (b) b.focus({ preventScroll: true }); } }
  $('purse').hidden = g !== 'bm' || E.rules(s).o.stake === 'none';
  if (g === 'bm') { const a = viewer(); $('purse').innerHTML = [[who(a), s.c[a]], [L.pool, s.pool], [who(1 - a), s.c[1 - a]]].map(([k, n]) => `<div><b>${n}</b>${esc(k)}</div>`).join(''); }
  $('log').innerHTML = G.h.map(h => `<li>${say(h)}</li>`).join('');
  const pressed = (q, f) => document.querySelectorAll(q).forEach(b => b.setAttribute('aria-pressed', f(b.dataset)));
  pressed('#sets button', d => d.g === g); pressed('#modes button', d => d.m === set.mode);
  $('sets').hidden = cx === 'rep' || cx === 'net' && (!isHost || s.ph !== 'over');
  $('modes').hidden = cx !== 'local'; $('foe').hidden = mode() !== 'ai'; $('pbtn').hidden = cx !== 'local'; $('net').hidden = cx !== 'net'; if (mode() === 'ai') drawFoe();
  $('pbtn').textContent = L.p_btn(Object.keys(book.seals).length, Foes.SEALS.length);
  $('anew').hidden = cx === 'net' && netSt !== 'on'; $('anew').textContent = sure ? L.sure : L.anew;
  $('rsheet').hidden = $('repbar').hidden = cx !== 'rep'; if (cx === 'rep') { const t = rep.from ? L.r_back : L.r_list; if ($('rback').dataset.k !== t) { $('rback').dataset.k = t; $('rback').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7"/></svg>' + esc(t); } }
  $('rbtn').hidden = cx === 'net' && !(G.r && G.r.length > 1);
  $('route').checked = set.route; $('sound').checked = set.sound; $('obtn').textContent = L.o_btn + L.col + sumText(g, s.o); $('obtn').classList.toggle('odd', E.diff(g, s.o).length > 0);
  fit();
}

/* ---------- views: game, lobby, lesson, tablet ---------- */
const PARTS = ['photos', 'front', 'back', 'questions', 'sources'];
function show(v) {
  const turn = v !== view; view = v;
  const room = inRoom();
  if (v === 'play') enter('local'); else if (v === 'lobby' && room) enter('net'); else if (v === 'tutorial') enter('tut'); else if (v === 'records' && rep) { enter('rep'); seek(rep.k); }
  $('v-game').hidden = v === 'tablet' || v === 'lobby' && !room || v === 'records' && !rep;
  $('v-records').hidden = v !== 'records' || !!rep; if (!$('v-records').hidden) drawList();
  $('v-lobby').hidden = v !== 'lobby' || room; $('v-rules').hidden = v !== 'tutorial'; $('v-tablet').hidden = v !== 'tablet';
  document.querySelectorAll('#views a').forEach(a => { if (a.dataset.w === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (v === 'play' && !G) { const had = set.games[set.mode + set.g]; G = had || fresh(set.g); seat(); if (!had) greet(); }
  if (v === 'tutorial') { if (!G || !ldone) setStep(lg, lk); drawRules(); }
  if (v === 'lobby' || room) openLobby(); else shutLobby();
  drawLobby(); drawNet(); dot(); render(); schedule();
  if (turn) scrollTo(0, 0);
}
function follow() { // the address decides the view
  const h = location.hash.slice(1), inv = /^join-([a-z0-9]{4})$/.exec(h);
  if (inv) { history.replaceState(null, '', '#lobby'); show('lobby'); $('jcode').value = inv[1].toUpperCase(); joinRoom(inv[1], ''); return; }
  if (PARTS.includes(h)) { if (view !== 'tablet') { show('tablet'); $(h).scrollIntoView(); } return; }
  const gm = /^game-([\w-]+)(?:~([^~]*)~([^~]*))?$/.exec(h); if (gm) { openText('#' + h); return; }
  const v = { start: 'play', lobby: 'lobby', tutorial: 'tutorial', records: 'records', tablet: 'tablet' }[h]; if (v && v !== view) show(v);
}
$('views').addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); if (a.dataset.w === 'records' && view === 'records') rep = null; show(a.dataset.w); try { location.hash = a.getAttribute('href'); } catch (x) { /* the view has changed anyway */ } });
addEventListener('hashchange', follow);

/* ---------- lobby ---------- */
let lob = null, lobSt = 'off', rooms = [], here = 1, lobTok = 0, gpick = 'ur', jerr = '';
/* Where an invitation should lead: the page's public address if it has one, because a copy inside another site, on disk or in the Windows program has none of its own */
const home = () => { const c = document.querySelector('link[rel=canonical]'); return c ? c.href : location.href.split('#')[0]; };
const inRoom = () => ['wait', 'on', 'left'].includes(netSt) || isHost && netSt === 'try';
async function openLobby() {
  if (lobSt !== 'off' || !Net.possible()) return;
  const k = ++lobTok; lobSt = 'try'; drawLobby();
  const l = await Net.lobby({ rooms: (r, n) => { if (k === lobTok) { rooms = r; here = n; drawLobby(); } }, status: s => { if (k === lobTok) { lobSt = s; drawLobby(); } } });
  if (k === lobTok) lob = l; else l.leave();
}
function shutLobby() { if (lobSt === 'off') return; lobTok++; if (lob) lob.leave(); lob = null; lobSt = 'off'; rooms = []; }
function drawLobby() {
  if ($('v-lobby').hidden) return;
  const ok = Net.possible() && lobSt !== 'none' && lobSt !== 'blocked', name = g => g === 'ur' ? L.tab_ur : L.tab_bm;
  $('forms').hidden = !ok;
  $('here').textContent = !ok ? (lobSt === 'blocked' ? L.n_blocked : L.n_none) : lobSt === 'on' ? L.lb_n(here) : lobSt === 'fail' ? L.lb_fail : L.lb_try;
  $('lhint').textContent = !ok ? '' : Net.inClaude() ? L.n_hint_c : L.n_hint_p;
  const html = !ok || lobSt !== 'on' ? '' : rooms.length ? rooms.map(r => { const c = r.code.toUpperCase();
    const ch = changes(r.g, r.o); // anyone can see what a room plays by before sitting down
    return `<li><div><b>${esc(r.name || L.lb_room(c))}</b><small>${esc([r.name ? c : '', name(r.g), r.full ? L.lb_busy : L.lb_free, r.lock ? L.lb_lock : ''].filter(Boolean).join(' · '))}</small>${ch.length ? `<small class="chg">${esc(L.o_btn + L.col + ch.join(' · '))}</small>` : ''}</div>${r.full ? '' : `<button data-c="${esc(r.code)}" data-lock="${+r.lock}">${esc(L.lb_join)}</button>`}</li>`; }).join('') : `<li class="none">${esc(L.lb_none)}</li>`;
  if ($('rooms').dataset.k !== html) { $('rooms').dataset.k = html; $('rooms').innerHTML = html; }
  document.querySelectorAll('#ggame button').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === gpick));
  $('osum').textContent = L.o_btn + L.col + sumText(gpick, set.opts[gpick]); $('ochg').innerHTML = changes(gpick, set.opts[gpick]).map(x => `<li>${esc(x)}</li>`).join('');
  const m = { nocode: L.n_nocode, full: L.n_full, badpw: L.n_badpw, needpw: L.n_needpw, gone: L.n_gone, nolink: L.n_nolink, fail: L.n_fail, none: L.n_none, try: L.n_try }[jerr] || '';
  $('jmsg').textContent = m; $('jmsg').hidden = !m;
  document.querySelectorAll('#forms form > button').forEach(b => { b.disabled = jerr === 'try'; });
}

/* ---------- a room ---------- */
let netTok = 0, netShown = '', locked = false;
/* A guest is shown the room's assumptions and must agree before moving, on sitting down and whenever the host changes them.
   seen: the rules of the last game received; ack: the rules agreed to; rchg: they changed while sitting here */
let seen = '', seenOdd = false, ack = '', rchg = false;
const needAck = () => !isHost && seen !== '' && ack !== seen;
const netG = () => cx === 'net' ? G : kept.net;
const setNetG = (g, moved) => { if (cx === 'net') { G = g; sel = null; render(moved); schedule(); } else kept.net = g; dot(); drawNet(); };
const dot = () => { const g = netG(); $('dot').hidden = !(view !== 'lobby' && netSt === 'on' && g && (g.s.ph === 'over' || g.s.t === my)); };
function drawNet() {
  const g = netG(), rk = g && g.n ? E.key(g.s) : '', k = netSt + code + set.lang + rk + needAck() + rchg; if (k === netShown) return; netShown = k;
  const c = Net.inClaude(), quit = `<button data-n="quit">${esc(L.n_quit)}</button>`, C = esc(code.toUpperCase());
  const ch = rk ? changes(g.s.g, g.s.o) : [], list = ch.length ? `<ul>${ch.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const rules = !rk ? '' : needAck()
    ? `<div class="ask" role="alert"><p><b>${esc(rchg ? L.o_host : L.o_room)}</b></p>${list || `<p>${esc(L.o_btn + L.col + L.o_std)}</p>`}<button data-n="ack">${esc(L.o_ack)}</button><button data-n="opts" class="plain">${esc(L.o_all)}</button></div>`
    : `<div class="chg"><p>${esc(L.o_btn + L.col + sumText(g.s.g, g.s.o))}</p>${list}<button data-n="opts" class="plain">${esc(isHost ? L.o_edit : L.o_all)}</button></div>`;
  $('net').innerHTML = (netSt === 'wait' ? `<p>${esc(L.n_wait)}</p><div class="code">${C}</div>${locked ? `<p>${esc(L.n_locked)}</p>` : ''}${c ? '' : `<button data-n="link">${esc(L.n_link)}</button>`}`
    : `<p><b>${esc(L.lb_room(''))}${C}</b> · ${esc(netSt === 'on' ? L.n_on : netSt === 'left' ? (isHost ? L.n_left : L.n_left2) : L.n_try)}</p>`) + rules + quit;
}
function netStatus(st, isNew) {
  const was = inRoom();
  if (st === 'on') {
    netSt = 'on'; jerr = '';
    let g = netG();
    if (isHost && isNew && g.h.length > 1) { g = fresh(g.s.g, g.n); setNetG(g); }
    if (link && (isHost || g.n > 1)) link.send(pack(g));
  } else if (['wait', 'left', 'try'].includes(st)) netSt = st;
  else { // it did not work out, or the room is gone
    if (link) link.close(); link = null; netTok++; netSt = 'off'; jerr = st; if (cx === 'net') { enter('local'); if (!G) G = fresh(set.g); } kept.net = null;
  }
  if (was !== inRoom() && view === 'lobby') show('lobby'); else { drawLobby(); drawNet(); render(); schedule(); dot(); }
  if (st === 'needpw' || st === 'badpw') { $('jpw').value = ''; if (view === 'lobby') $('jpw').focus(); }
}
function netData(m) {
  const g = netG(); if (!g || !goodGame(m)) return; fill(m);
  const other = E.key(m.s) !== E.key(g.s);
  if (isHost && other) { // only the host chooses the game and its assumptions: say so again, ahead of whatever came in
    if (m.n >= g.n) { const mine = { ...g, n: m.n + 1 }; setNetG(mine); if (link) link.send(pack(mine)); } // once: after this the host's game is the newer one
    return; }
  if (m.n < g.n) return;
  if (m.n === g.n && (isHost || JSON.stringify(m.s) === JSON.stringify(g.s))) return; // the host's version wins a tie
  const old = g.n;
  if (!isHost) { const k = E.key(m.s); if (k !== seen) { const odd = E.diff(m.s.g, m.s.o).length > 0; rchg = seen !== ''; if (!odd && !seenOdd) ack = k; seen = k; seenOdd = odd; } }
  if (cx === 'net' && !other) hear(m.h.filter(h => h.n > old).map(h => h.ev).reverse());
  const evs = m.h.filter(h => h.n > old).map(h => h.ev).reverse(), st = evs.map(e => e.k).lastIndexOf('start');
  const r = st >= 0 ? evs.slice(st).map(Rec.item) : other ? fromLog(m.h) : g.r && (evs.length === m.n - old ? [...g.r, ...evs.map(Rec.item)] : !evs.length && JSON.stringify(m.s) === JSON.stringify(g.s) ? g.r : null);
  setNetG({ s: m.s, n: m.n, r, h: (other ? m.h : [...m.h.filter(h => h.n > old), ...(m.h.some(h => h.ev.k === 'start' && h.n >= old) ? m.h.filter(h => h.n === old) : g.h)]).slice(0, 30) }, true); keep(netG());
}
function hangUp() { netTok++; if (link) link.close(); link = null; netSt = 'off'; code = ''; isHost = false; locked = false; kept.net = null; seen = ack = ''; seenOdd = rchg = false; }
async function connect(make) { // status and data may arrive before the call itself returns
  const k = ++netTok; let early = [];
  const l = await make({ status: (s, n) => { if (k !== netTok) return; early ? early.push([s, n]) : netStatus(s, n); }, data: m => { if (k === netTok && !early) netData(m); } });
  if (k !== netTok) { if (l) l.close(); return; }
  link = l; const q = early; early = null; q.forEach(a => { if (k === netTok || a[0] === 'on') netStatus(...a); });
}
function hostRoom(g, name, pass) {
  hangUp(); isHost = true; my = 0; code = Net.newCode(); netSt = 'try'; locked = !!pass; jerr = ''; kept.net = fresh(g); show('lobby');
  connect(o => Net.host({ code, name, g, o: kept.net.s.o, pass, data: o.data, status: (s, n) => { if (s === 'taken') hostRoom(g, name, pass); else o.status(s, n); } }));
}
function joinRoom(c, pass) {
  hangUp(); my = 1; code = c; jerr = 'try'; kept.net = { s: E.start('ur', 0), n: 0, h: [] }; drawLobby();
  connect(o => Net.join({ code: c, pass, ...o }));
}
$('ggame').addEventListener('click', e => { if (e.target.dataset.g) { gpick = e.target.dataset.g; drawLobby(); } });
$('fopen').addEventListener('submit', e => { e.preventDefault(); const n = $('oname').value.trim(), w = $('opw').value; try { localStorage.setItem(KEY + '-room', n); } catch (x) { /* fine */ } $('opw').value = ''; hostRoom(gpick, n, w); });
$('fjoin').addEventListener('submit', e => { e.preventDefault(); const c = $('jcode').value.trim().toLowerCase(); if (/^[a-z0-9]{4}$/.test(c)) joinRoom(c, $('jpw').value); else $('jcode').focus(); });
$('rooms').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('jcode').value = b.dataset.c.toUpperCase(); if (+b.dataset.lock) { jerr = 'needpw'; drawLobby(); $('jpw').focus(); } else joinRoom(b.dataset.c, ''); });
$('net').addEventListener('click', e => {
  const n = e.target.dataset.n;
  if (n === 'quit') { enter('local'); if (!G) G = set.games[set.mode + set.g] || fresh(set.g); hangUp(); show('lobby'); }
  if (n === 'link') copy(home() + '#join-' + code, e.target);
  if (n === 'ack') { ack = seen; drawNet(); render(); schedule(); }
  if (n === 'opts') openOpts(netG().s.g, isHost ? 'host' : 'view');
});

/* ---------- sound: a few knocks and plucks made on the spot, no recordings ---------- */
let au = null;
const RATIO = [1, 9 / 8, 5 / 4, 3 / 2, 2]; // plucked notes above 294 Hz
function knock(t, f, v, len = .07) { // wood or stone: a short burst of noise through a narrow filter
  const n = Math.ceil(au.sampleRate * len), b = au.createBuffer(1, n, au.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 7);
  const s = au.createBufferSource(), q = au.createBiquadFilter(), g = au.createGain();
  s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 3.5; g.gain.value = v * 2.5; s.connect(q).connect(g).connect(au.destination); s.start(t);
}
function pluck(t, r, v = .12) {
  const o = au.createOscillator(), g = au.createGain(); o.type = 'triangle'; o.frequency.value = 294 * r;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0005, t + .9); o.connect(g).connect(au.destination); o.start(t); o.stop(t + 1);
}
function hear(evs) {
  if (!set.sound || document.hidden) return;
  try {
    if (!au) au = new (window.AudioContext || window.webkitAudioContext)();
    if (au.state === 'suspended') au.resume(); // browsers keep it silent until the first click
    let t = au.currentTime + .02;
    for (const e of evs) {
      if (e.k === 'roll') { const n = Array.isArray(e.f) && e.f.length || 1; for (let i = 0; i < n; i++) { knock(t + i * .045 + Math.random() * .02, 1500 + Math.random() * 1400, .5); knock(t + .13 + i * .03, 900 + Math.random() * 700, .25); } t += .3; }
      if (e.k === 'ox') { knock(t, 520, .9, .1); if (e.yes) pluck(t + .08, RATIO[3], .07); t += .25; }
      if (e.k === 'mv') {
        knock(t, 430, 1, .09);
        if (e.cap >= 0) { knock(t + .1, 240, 3, .16); knock(t + .2, 180, 2.2, .16); }
        if (e.again || e.gain) { pluck(t + .08, RATIO[2]); pluck(t + .18, RATIO[3]); }
        if (e.sweep !== undefined || G.s.ph === 'over') RATIO.forEach((r, i) => pluck(t + .15 + i * .13, r));
        t += .3;
      }
    }
  } catch (x) { /* no sound here */ }
}

/* ---------- keyboard: space does the obvious thing, digits choose among the possible moves ---------- */
let kb = false;
const options = () => legal().slice().sort((a, b) => a.from - b.from || a.i - b.i || a.to - b.to);
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || $('v-game').hidden || document.querySelector('dialog[open]') || e.target.closest('input,textarea,select,summary')) return;
  if (cx === 'rep') { const a = { ArrowLeft: 'prev', ArrowRight: 'next', Home: 'first', End: 'last', ' ': 'play' }[e.key]; if (a && !(e.key === ' ' && e.target.closest('button,a'))) { e.preventDefault(); repDo(a); } return; }
  const space = e.key === ' ', d = /^[1-9]$/.test(e.key) ? +e.key : 0;
  if (!space && !d || space && e.target.closest('button,a,[role=button]')) return; // these answer the space bar themselves
  e.preventDefault(); if (!kb) { kb = true; render(); }
  const b = $('go').querySelector('button:not(:disabled):not(.second)'), o = canAct() ? options() : [];
  if (d) { if (o[d - 1]) doMove(o[d - 1]); } else if (b && ['roll', 'next', 'again'].includes(b.dataset.a)) b.click(); else if (o.length === 1) doMove(o[0]); else if (b && !o.length) b.click();
});

/* ---------- pointing at a piece or at a landing place: what belongs together stands out, the rest steps back ---------- */
function aim(el) {
  const ms = !el || !canAct() ? [] : legal().filter(m => el.classList.contains('tgt') ? m.to === +el.dataset.to && (sel === null || m.i === sel) : el.classList.contains('can') && m.i === +el.dataset.k && (sel === null || m.i === sel));
  const s = G.s, end = E.rules(s).end, side = s.t === viewer() ? 0 : 1;
  $('board').classList.toggle('aim', ms.length > 0);
  document.querySelectorAll('#pcs .pc').forEach(p => p.classList.toggle('hot', +p.dataset.t === s.t && ms.some(m => m.i === +p.dataset.k)));
  document.querySelectorAll('#tgts .tgt').forEach(t => t.classList.toggle('hot', ms.some(m => m.to === +t.dataset.to)));
  $('trail').innerHTML = ms.map(m => { // the way there, square by square; a bird enters straight on its house
    const a = [m.from ? house(s.g, side, m.from) : handSpot(s.g, side, m.i)];
    for (let p = s.g === 'bm' && !m.from ? m.to : m.from + 1; p <= m.to; p++) a.push(p === end ? homeSpot(s.g, side, s.p[s.t].filter(q => q === end).length) : house(s.g, side, p));
    const d = pts(a); return `<polyline class="under" points="${d}"/><polyline class="${m.cap >= 0 ? 'cap' : ''}" points="${d}"/>`; }).join('');
}
const spot = e => e.target.closest ? e.target.closest('.pc.can,.tgt') : null;
$('board').addEventListener('pointerover', e => { if (e.pointerType !== 'touch') aim(spot(e)); }); // a finger does not hover
$('board').addEventListener('pointerleave', () => aim(null));
$('board').addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) aim(spot(e)); });
$('board').addEventListener('focusout', () => aim(null));

/* ---------- events on the board ---------- */
function clickPiece(el) {
  if (!el.classList.contains('can')) return;
  const i = +el.dataset.k, mine = legal().filter(m => m.i === i);
  if (mine.length === 1) doMove(mine[0]); else { sel = sel === i ? null : i; render(); }
}
function clickTarget(el) {
  const c = legal().filter(m => m.to === +el.dataset.to && (sel === null || m.i === sel));
  if (c.length === 1) doMove(c[0]);
}
const hit = e => { const t = e.target.closest('.tgt'), p = e.target.closest('.pc'); if (!canAct()) return; if (t) clickTarget(t); else if (p) clickPiece(p); };
$('board').addEventListener('click', hit);
$('board').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(e); } });
$('go').addEventListener('click', e => {
  const a = e.target.dataset.a;
  if (cx === 'rep') return repDo(a);
  if (a === 'again') return newGame();
  if (a === 'see') return seeNow();
  if (a === 'next') return setStep(lg, lk + 1);
  if (a === 'back') return setStep(lg, lk - 1);
  if (a === 'other') { setStep(lg === 'ur' ? 'bm' : 'ur', 0); drawRules(); return; }
  if (a === 'toplay' || a === 'topick') { set.mode = 'ai'; set.foe = 'pupil'; set.g = lg; kept.local = null; set.games['ai' + lg] = fresh(lg, 0, E.norm(lg)) /* straight from the lesson: the rules it taught */; const g = lg; setStep(g, 0); show('play'); greet(); render(); save(); location.hash = 'start'; if (a === 'topick') $('foe').click(); return; } // the schoolboy is at the board, but anybody can be asked instead
  if (!canAct()) return;
  if (a === 'roll') doRoll();
  if (a === 'ox' && G.s.ph === 'ox') doOx();
  if (a === 'pass' && G.s.ph === 'ox') doPass();
});
const load = () => { const had = set.games[set.mode + set.g]; G = had || fresh(set.g); sel = null; seat(); if (!had) greet(); save(); render(); schedule(); };
$('sets').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.dataset.g === G.s.g) return;
  if (cx === 'tut') { setStep(b.dataset.g, 0); drawRules(); } else if (cx === 'net') newGame(b.dataset.g); else { set.g = b.dataset.g; load(); }
});
$('modes').addEventListener('click', e => { const m = e.target.dataset.m; if (!m || m === set.mode) return; set.mode = m; load(); });
$('sound').addEventListener('change', e => { set.sound = e.target.checked; save(); hear([{ k: 'mv' }]); });
$('rbtn').addEventListener('click', () => seeNow());
$('route').addEventListener('change', e => { set.route = e.target.checked; save(); render(); });
$('anew').addEventListener('click', () => { if (G.s.ph === 'over' || sure || G.h.length < 4) { clearTimeout(sure); sure = 0; newGame(); } else { sure = setTimeout(() => { sure = 0; render(); }, 3000); render(); } });
async function copy(text, btn) {
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch (e) { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } a.remove(); }
  if (ok) { const o = btn.textContent; btn.textContent = L.n_copied; setTimeout(() => { btn.textContent = o; }, 1600); }
}

/* ---------- game records: kept when a game ends, replayed on the same board, written out and read in ---------- */
let rep = null, repT = 0; // the record on show: { x, frames, words, k: the frame, on: playing, mine: its place in the list }
const RKEY = KEY + '-records', MAXREC = 200;
let recs = [];
try { recs = JSON.parse(localStorage.getItem(RKEY) || '[]').filter(q => q && typeof q.c === 'string' && Array.isArray(q.n) && q.n.length === 2 && q.n.every(n => typeof n === 'string')).slice(0, MAXREC); } catch (e) { recs = []; }
const storeRecs = () => { try { localStorage.setItem(RKEY, JSON.stringify(recs)); } catch (e) { /* fine */ } };
const recName = (x, t) => x.names[t] || (x.kind === 4 ? [L.r_host, L.r_guest] : x.kind ? [x.mine && book.name || L.r_player, x.foe ? foeName(x.foe) : L.comp + (set.lang === 'zh' ? `（${L['l' + x.kind]}）` : ` (${L['l' + x.kind]})`)] : [L.light, L.dark])[t]; // x.foe: the opponent of a game played here; x.mine: it was played in this browser
const today = () => { const d = new Date(); return Rec.dayOf(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
const recOf = (g, net = cx === 'net') => { // null if the events do not add up to the position on the board
  try { const x = { g: g.s.g, o: g.s.o, r: g.r, kind: net ? 4 : set.mode === 'ai' ? E.FOES[foeOf(g)].lvl : 0, day: today(), names: ['', ''] }, f = Rec.run(x).frames, e = f[f.length - 1].s;
    return JSON.stringify([e.p, e.t, e.ph, e.c]) === JSON.stringify([g.s.p, g.s.t, g.s.ph, g.s.c]) ? Rec.whole(x) : null; } catch (e) { return null; }
};
function keep(g = G) { // called after every step
  if (!g || g.s.ph !== 'over' || !g.r || cx === 'tut' || cx === 'rep') return;
  const x = recOf(g, g !== G || cx === 'net'); if (!x) return;
  const ai = g === G && cx === 'local' && set.mode === 'ai', f = ai ? foeOf(g) : '';
  if (ai) { const a = Saga.note(book, x, f, 0, Music.playing && Music.st.src === 'hymn'); if (a.fresh) storeBook(); if (a.got.length) won = a.got; } // the result and what it brings
  const c = Rec.code(x); if (recs.some(q => q.c === c)) return;
  recs.unshift({ c, n: ['', ''], ...(f ? { f } : {}) }); recs.length = Math.min(recs.length, MAXREC); storeRecs();
}
/* from: the view of the game a record was opened from, to go back there */
function openRec(x, mine = -1, k = 0, from = '') { if (recs[mine]) { x.mine = true; if (recs[mine].f) x.foe = recs[mine].f; } else if (x.kind >= 1 && x.kind <= 3) { const f = Foes.ORDER.find(q => Foes.LATIN[q] === x.names[1]); if (f) { x.foe = f; x.names[1] = ''; } } // a record written out here names its opponent
  rep = { x, ...Rec.run(x), k, on: false, mine, sheet: '', from }; if (view === 'records') { $('v-records').hidden = true; } show('records'); scrollTo(0, 0); }
function seeNow() { // the record of the game on the board, finished or not
  const x = recOf(G); if (!x) { $('status').textContent = L.r_gap; return; }
  const c = Rec.code(x), i = recs.findIndex(q => q.c === c); if (i >= 0) x.names = recs[i].n.slice(); else if (cx === 'local' && set.mode === 'ai') { x.mine = true; x.foe = foeOf(); }
  openRec(x, i, G.s.ph === 'over' ? 0 : x.r.length - 1, cx === 'net' ? 'lobby' : 'play');
  try { history.pushState(null, '', '#records'); } catch (e) { /* fine */ }
}
function openText(t) { // a pasted text, a file or a link
  let x, m = /#game-([\w-]+)(?:~([^~\s]*)~([^~\s]*))?/.exec(t); $('rerr').hidden = true;
  try {
    if (m) { x = Rec.decode(m[1]); x.names = [m[2], m[3]].map(n => { try { return decodeURIComponent(n || '').slice(0, 40); } catch (e) { return ''; } }); } else x = Rec.read(Akk.read(t) || t);
    openRec(x);
  } catch (e) { rep = null; show('records'); $('rerr').textContent = (L.r_err[e.why] || L.r_err.form)(e, [L.light, L.dark][e.t]); $('rerr').hidden = false; }
}
/* the replay */
function seek(k) { // put the board as it stood at frame k
  rep.k = Math.max(0, Math.min(k, rep.frames.length - 1));
  G = { s: rep.frames[rep.k].s, n: rep.k + 1, h: rep.frames.slice(Math.max(0, rep.k - 29), rep.k + 1).map((f, i, a) => ({ n: rep.k + 2 - a.length + i, ev: f.ev })).reverse(), r: null };
}
function repGo(k, sound) { seek(k); if (sound) hear([rep.frames[rep.k].ev]); render(sound); }
function repDo(a) {
  const { words, frames, k } = rep, end = frames.length - 1; clearTimeout(repT);
  if (a === 'play') { rep.on = !rep.on; if (rep.on && k === end) repGo(0); else render(); if (rep.on) repT = setTimeout(tickRep, 350); return; }
  rep.on = false;
  if (a === 'first') repGo(0); if (a === 'last') repGo(end);
  if (a === 'next') { const w = words.find(w => w.b > k); if (w) repGo(w.b, true); }
  if (a === 'prev') { const w = words.filter(w => w.b < k).pop(); repGo(w ? w.b : 0); }
}
function tickRep() { // throw by throw, with time to look at each
  if (cx !== 'rep' || !rep.on) return;
  repGo(rep.k + 1, true); if (rep.k >= rep.frames.length - 1) { rep.on = false; render(); return; }
  const e = rep.frames[rep.k].ev; repT = setTimeout(tickRep, e.k === 'pass' ? 450 : e.k === 'mv' ? 900 + (e.cap >= 0 ? 400 : 0) : 750);
}
const ICON = { first: 'M4 4h3v16H4zM20 4v16L8 12z', prev: 'M17 4v16L6 12z', play: 'M6 3v18l14-9z', pause: 'M5 4h5v16H5zM14 4h5v16h-5z', next: 'M7 4v16l11-8z', last: 'M17 4h3v16h-3zM4 4v16l12-8z' };
const repButtons = () => ['first', 'prev', 'play', 'next', 'last'].map(a => { const p = a === 'play' && rep.on ? 'pause' : a, at = rep.k, end = rep.frames.length - 1;
  return [a, L['r_' + p], a === 'play' ? '' : 'second', (a === 'first' || a === 'prev') && !at || (a === 'next' || a === 'last') && at === end, `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[p]}"/></svg>`]; });
function drawRep() {
  const { x, frames, words, k } = rep, f = frames[k], s = f.s, wi = words.findIndex(w => w.a <= k && k <= w.b), note = x.notes && x.notes[k];
  $('status').dataset.k = ''; $('status').innerHTML = say(f) + (s.ph === 'over' ? `<em>${esc(L.s_lose(who(s.w)))}</em>` : '') + (note ? `<em>${esc(note)}</em>` : '');
  const key = set.lang + words.length + x.names.join('~') + !!set.akk;
  if (rep.sheet !== key) {
    rep.sheet = key; $('sheet').scrollTop = 0; $('sheet').className = set.akk ? 'akk cu' : ''; $('rakk').textContent = L.r_akk; $('rakk').setAttribute('aria-pressed', !!set.akk); $('rgloss').hidden = !set.akk; rep.akk = set.akk ? Akk.sheet(x) : null;
    $('sheet').innerHTML = set.akk ? akkSheet(rep.akk) : Rec.rows(words).map((r, i) => `<div><b>${i + 1}</b>${r.map(c => `<span>${c.map(w => `<button data-k="${words.indexOf(w)}"${x.notes && x.notes[w.b] ? ' class="nt"' : ''}>${esc(w.txt)}</button>`).join('')}</span>`).join('')}</div>`).join('');
    [0, 1].forEach(t => { const el = $('rn' + t); el.placeholder = recName({ ...x, names: ['', ''] }, t); el.setAttribute('aria-label', L.r_name + L.col + [L.light, L.dark][t]); if (document.activeElement !== el) el.value = x.names[t]; });
  }
  const old = $('sheet').querySelector('[aria-current]'), now = wi < 0 ? null : $('sheet').querySelector(`[data-k="${wi}"]`);
  if (old !== now) { if (old) old.removeAttribute('aria-current'); if (now) now.setAttribute('aria-current', 'step'); }
  if (now) { const box = $('sheet'), y = now.closest('div').offsetTop; if (y < box.scrollTop + 4 || y > box.scrollTop + box.clientHeight - 60) box.scrollTop = y - box.clientHeight / 2; } else $('sheet').scrollTop = 0;
  const d = x.day ? new Date(Rec.ymd(x.day).join('-') + 'T12:00').toLocaleDateString(set.lang === 'zh' ? 'zh-CN' : set.lang, { dateStyle: 'medium' }) : '', ch = changes(x.g, x.o);
  $('rinfo').textContent = [d, L.r_at(wi + 1, words.length), ch.length ? L.o_btn + L.col + ch.join(' · ') : ''].filter(Boolean).join(' · ');
  $('rlink').hidden = Net.inClaude() || rep.x.r.length > 4000;
  if (rep.akk && (old !== now || !$('rgloss').innerHTML || !now)) { const w = now && words[wi]; if (w) { const q = Akk.word(w.txt, w.t); gloss(q[1], q[2]); } else gloss(...rep.akk.title.slice(1), L.ak_g[x.g]); }
}
/* the same record in cuneiform: heading, turns, and the notes at the end; a tap on a line tells what it says */
const akkLines = q => { const g = L.ak_g; return [[...q.title, g[rep.x.g]], [...q.side[0], g.light], [...q.side[1], g.dark], [...q.end, q.over ? g.done : g.not], [...q.seen, g.seen], ...(q.date ? [[...q.date, g.date(q.day.d, q.day.m, q.day.se)]] : []), ...(E.diff(rep.x.g, rep.x.o).length ? [[...q.iff, g.iff]] : [])]; };
function akkSheet(q) {
  const a = akkLines(q), b = (i, c) => `<button data-g="${i}">${esc(a[i][0])}</button>`, wide = a.length - 1, iff = a[wide][1] === 'šum₄-ma';
  return `<p class="top">${b(0)}${iff ? b(wide) : ''}</p><div><b></b><span>${b(1)}</span><span>${b(2)}</span></div>` + q.rows.map((r, i) => `<div><b>${Akk.num(i + 1)}</b>${r.map((c, t) => `<span>${c.map(w => `<button data-k="${q.words.indexOf(w)}"${rep.x.notes && rep.x.notes[w.b] ? ' class="nt"' : ''}>${esc(Akk.word(w.txt, t)[0])}</button>`).join('')}</span>`).join('')}</div>`).join('') +
    `<p class="end">${b(3)}</p><p>${b(4)}</p>${q.date ? `<p>${b(5)}</p>` : ''}`;
}
const gloss = (tl, akk, tr) => { $('rgloss').innerHTML = `<span class="tl">${mark(tl)}</span><i class="tl">${esc(akk)}</i>${tr ? ' ' + esc(tr) : ''}`; };
function drawTrace() { // where the last piece came from, and the numbers of all houses
  const f = rep.frames[rep.k], s = f.s, g = s.g, end = E.rules(s).end; let d = '';
  if (f.ev.k === 'mv') { const side = f.ev.t, at = p => P(...(p === 0 ? handSpot(g, side, f.ev.i) : house(g, side, p))), [x, y] = at(f.ev.from);
    d += `<circle cx="${x}" cy="${y}" r="38" fill="none" stroke="#ffe07a" stroke-width="5" stroke-dasharray="9 7"/>`; if (f.ev.to < end) { const [a, b] = at(f.ev.to); d += `<circle cx="${a}" cy="${b}" r="43" fill="none" stroke="#ffe07a" stroke-width="6"/>`; } }
  const sq = E.rules(s).sq; for (const t of [0, 1]) for (let p = 1; p < end; p++) { if (t && sq[0].includes(sq[1][p]) || sq[t].indexOf(sq[t][p]) < p) continue; // a square that is passed twice has two numbers
    const [x, y] = P(...house(g, t, p)), q = sq[t].indexOf(sq[t][p], p + 1); d += q > 0 ? `<text class="hn" style="text-anchor:end" x="${x + 42}" y="${y + 40}">${p}·${q}</text>` : `<text class="hn" x="${x + 31}" y="${y + 40}">${p}</text>`; }
  $('path').innerHTML += d;
}
/* the list */
function drawList() {
  $('recl').innerHTML = recs.map((q, i) => { let x, e; try { x = Rec.decode(q.c); x.names = q.n; x.mine = true; if (q.f) x.foe = q.f; const f = Rec.run(x).frames; e = f[f.length - 1].s; } catch (err) { return ''; }
    const d = new Date(Rec.ymd(x.day).join('-') + 'T12:00').toLocaleDateString(set.lang === 'zh' ? 'zh-CN' : set.lang, { dateStyle: 'medium' }), n = E.diff(x.g, x.o).length;
    return `<li><div><b>${esc(recName(x, 0))} ${Rec.result(e).join(' : ')} ${esc(recName(x, 1))}</b><small>${esc([d, x.g === 'ur' ? L.tab_ur : L.tab_bm, L.r_kind[x.kind], n ? L.o_btn + L.col + L.o_n(n) : ''].filter(Boolean).join(' · '))}</small></div><button data-r="${i}">${esc(L.r_replay)}</button><button data-x="${i}">${esc(L.r_del)}</button></li>`; }).join('') || `<li class="none">${esc(L.r_none)}</li>`;
}
$('recl').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.r) { const q = recs[+b.dataset.r], x = Rec.decode(q.c); x.names = q.n.slice(); openRec(x, +b.dataset.r); return; }
  if (b.dataset.sure) { recs.splice(+b.dataset.x, 1); storeRecs(); drawList(); return; }
  b.dataset.sure = 1; b.textContent = L.r_sure; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = L.r_del; } }, 3000);
});
$('fopenrec').addEventListener('submit', e => { e.preventDefault(); openText($('rpaste').value); if (rep) $('rpaste').value = ''; });
$('rpick').addEventListener('click', () => $('rinput').click());
$('rinput').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) openText(f.size < 5e5 ? await f.text() : ''); });
$('v-records').addEventListener('dragover', e => e.preventDefault());
$('v-records').addEventListener('drop', async e => { const f = e.dataTransfer.files[0]; if (!f) return; e.preventDefault(); openText(f.size < 5e5 ? await f.text() : ''); });
$('sheet').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.g) return gloss(...akkLines(rep.akk)[+b.dataset.g].slice(1)); if (b) { clearTimeout(repT); rep.on = false; repGo(rep.words[+b.dataset.k].b, true); } });
for (const t of [0, 1]) $('rn' + t).addEventListener('input', e => { if (!rep) return; rep.x.names[t] = e.target.value.trim().replace(/~/g, '-'); rep.sheet = set.lang + rep.words.length + rep.x.names.join('~') + !!set.akk; if (recs[rep.mine]) { recs[rep.mine].n = rep.x.names.slice(); storeRecs(); } render(); });
const named = x => ({ ...x, names: [x.names[0] || (x.mine && x.kind >= 1 && x.kind <= 3 ? book.name : ''), x.names[1]] }); // written out, a record carries the player's name; the opponent's comes from x.foe
const recText = () => { const c = document.querySelector('link[rel=canonical]'); return set.akk ? Akk.write(named(rep.x)) : Rec.write(named(rep.x), c ? c.href : ''); };
$('rakk').addEventListener('click', () => { set.akk = !set.akk; save(); if (set.akk) seal(['dubsar']); render(); });
$('rclay').addEventListener('click', async () => { const cv = $('ccan'); cv.setAttribute('aria-label', L.r_clay); $('cdlg').showModal(); $('cdlg').scrollTop = 0; await Clay.draw(cv, rep.x, changes(rep.x.g, rep.x.o).join(' · ')); });
$('cclose').addEventListener('click', () => $('cdlg').close());
$('csave').addEventListener('click', () => { // on black, like a museum photograph, and small enough to send
  const s = $('ccan'), t = document.createElement('canvas'), x = t.getContext('2d'); t.width = s.width; t.height = s.height; x.fillStyle = '#0c0a08'; x.fillRect(0, 0, t.width, t.height); x.drawImage(s, 0, 0); t.toBlob(b => { if (b) give(b, recFile('jpg')); }, 'image/jpeg', .9); });
$('rfile').addEventListener('click', () => {
  give(new Blob([recText()], { type: 'text/plain;charset=utf-8' }), recFile('txt'));
});
const recFile = ext => ['royal-game-of-ur', ...(rep.x.day ? [Rec.ymd(rep.x.day).join('-')] : []), Rec.result(rep.frames[rep.frames.length - 1].s).join('-'), ...(ext === 'txt' && set.akk ? ['akkadian'] : [])].join('_') + '.' + ext;
const give = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };
$('rtext').addEventListener('click', e => copy(recText(), e.currentTarget));
$('rlink').addEventListener('click', e => { const q = named(rep.x), n = [q.names[0], q.names[1] || (q.foe ? Foes.LATIN[q.foe] : '')].map(encodeURIComponent); /* a link has no place for the opponent but the name */ copy(home() + '#game-' + Rec.code(rep.x) + (n[0] || n[1] ? '~' + n.join('~') : ''), e.currentTarget); });
$('rback').addEventListener('click', () => { // to the game the record was opened from, or to the list
  const v = rep && rep.from || 'records'; if (v === 'records') rep = null; show(v); try { location.hash = { play: '#start', lobby: '#lobby', records: '#records' }[v]; } catch (e) { /* the view has changed anyway */ } });
$('rlist').addEventListener('click', () => { rep = null; show('records'); try { history.replaceState(null, '', '#records'); } catch (e) { /* fine */ } });

/* ---------- the assumptions: what is chosen, and the panel for choosing ---------- */
const changes = (g, o) => { const n = E.norm(g, o); return E.diff(g, n).map(k => L.opt[g][k][0] + L.col + L.opt[g][k][2 + E.OPTS[g][k].indexOf(n[k])][0]); };
const sumText = (g, o) => { const n = E.diff(g, o).length; return n ? L.o_n(n) : L.o_std; };
function mini(r) { // a route in small, for the side that sits below
  const f = E.ROUTES[r], c = [], sq = f.map(String), two = sq.some((q, i) => sq.indexOf(q) < i); for (let x = 0; x < 8; x++) for (let y = 0; y < 3; y++) if (y === 1 || x < 4 || x > 5) c.push(`<rect x="${x * 14 + .5}" y="${y * 14 + .5}" width="13" height="13" fill="${['0,0', '0,2', '3,1', '6,0', '6,2'].includes(x + ',' + y) ? '#c9553d' : '#d9c598'}"/>`);
  const q = f.map(([x, y], i) => { let sx = 0, sy = 0; if (two) for (const [a, b] of [[f[i - 1], f[i]], [f[i], f[i + 1]]]) if (a && b) { sx = sx || (a[1] - b[1]) * 3.1; sy = sy || (b[0] - a[0]) * 3.1; } return [x * 14 + 7 + sx, y * 14 + 7 + sy]; }), [a, b] = q.slice(-2), t = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
  return `<svg viewBox="0 0 112 42" aria-hidden="true">${c.join('')}<polyline points="${q.map(p => p.map(n => n.toFixed(1)).join()).join(' ')}" fill="none" stroke="#12245c" stroke-width="2" stroke-linejoin="round"/><circle cx="${q[0][0]}" cy="${q[0][1]}" r="2.9" fill="#12245c"/><path transform="translate(${b}) rotate(${t})" d="M-3-4L5 0L-3 4Z" fill="#12245c"/></svg>`;
}
let od = null; // the panel's draft: { g, o, was, mode }, mode = local | host | lobby | view
function openOpts(g, mode) {
  const o = E.norm(g, mode === 'lobby' ? set.opts[g] : (mode === 'local' ? G : netG()).s.o);
  od = { g, mode, o, was: JSON.stringify(o) }; drawOpts(); $('odlg').showModal(); $('odlg').scrollTop = 0;
}
function drawOpts(focus) {
  const { g, o, mode } = od, ro = mode === 'view', X = L.opt[g];
  $('otitle').textContent = L.o_h + L.col + (g === 'ur' ? L.tab_ur : L.tab_bm);
  $('olist').innerHTML = Object.keys(E.OPTS[g]).map(k => {
    const off = g === 'bm' && (o.dice === 'sum' && (k === 'oxno' || k === 'exit') || o.sw === 'before' && k === 'swpay'), why = off && k === 'exit' ? L.o_lock : X[k][1]; // some choices settle others
    return `<li class="${off ? 'off ' : ''}${o[k] !== E.OPTS[g][k][0] ? 'chg' : ''}"><fieldset${ro || off ? ' disabled' : ''}><legend>${esc(X[k][0])}</legend>${why ? `<p>${esc(why)}</p>` : ''}` +
      E.OPTS[g][k].map((v, i) => `<label${k === 'route' ? ' class="rt"' : ''}><input type="radio" name="o-${k}" value="${i}"${o[k] === v ? ' checked' : ''}><span>${esc(X[k][2 + i][0])}<small>${esc(X[k][2 + i][1])}</small></span>${k === 'route' ? mini(v) : ''}</label>`).join('') + '</fieldset></li>';
  }).join('');
  const n = E.diff(g, o).length;
  $('onote').textContent = ro ? L.o_view : n && mode === 'local' && set.mode === 'ai' ? L.o_ai : '';
  $('oreset').hidden = $('oapply').hidden = ro; $('oreset').disabled = !n;
  $('oapply').textContent = mode === 'lobby' ? L.o_use : mode === 'host' ? L.o_apply2 : L.o_apply; $('oapply').disabled = mode !== 'lobby' && JSON.stringify(o) === od.was;
  if (focus) { const el = $('olist').querySelector(`input[name="o-${focus}"]:checked`); if (el) el.focus(); }
}
$('olist').addEventListener('change', e => { const k = e.target.name.slice(2), g = od.g; od.o = E.norm(g, { ...od.o, [k]: E.OPTS[g][k][+e.target.value] }); drawOpts(k); });
$('oreset').addEventListener('click', () => { od.o = E.norm(od.g); drawOpts(); });
$('oclose').addEventListener('click', () => $('odlg').close());
$('oapply').addEventListener('click', () => {
  const { g, o, mode } = od; $('odlg').close(); set.opts[g] = o; store();
  if (mode === 'lobby') return drawLobby();
  if (mode === 'host' ? cx === 'net' && isHost : cx === 'local') newGame(g, o); // a change of assumptions is always a new game
});
$('obtn').addEventListener('click', () => openOpts(G.s.g, cx === 'net' ? (isHost ? 'host' : 'view') : 'local'));
$('oedit').addEventListener('click', () => openOpts(gpick, 'lobby'));

/* ---------- the tablet, the rules, the questions ---------- */
const mark = t => esc(t).replace(/\{([^}]+)\}/g, '<sup>$1</sup>').replace(/_([^_]+)_/g, '<i>$1</i>');
const glue = t => esc(t).replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+(?:⁻[⁰¹²³⁴⁵⁶⁷⁸⁹]+)?) ?/g, '<b class="ln">$1</b>\u00a0'); // keep a line number with the word it counts
const TAG = {
  T: '<rect x="3" y="1" width="14" height="18" rx="3" fill="#c9774a"/><path d="M6 6h8M6 10h8M6 14h5" stroke="#4a1f0c" stroke-width="1.8"/>',
  F: '<path d="M2 3h7l1 1l1-1h7v13h-7l-1 1l-1-1H2Z" fill="#f0dfba"/><path d="M10 4v12" stroke="#1c1714" stroke-width="1.4"/>',
  A: '<g transform="translate(10 10) scale(.22)">' + petals(['#ff8a6a', '#9db6ff'], '#112863') + '</g>',
  H: '<path d="M3 17l1-4L14 3l3 3L7 16Z" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/>'
};
function drawText() {
  const li = LANGS.indexOf(set.lang);
  document.documentElement.lang = set.lang === 'zh' ? 'zh-Hans' : set.lang; document.title = L.title;
  document.querySelectorAll('[data-i]').forEach(e => { e.textContent = L[e.dataset.i]; });
  document.querySelectorAll('#langs button,#glangs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === set.lang));
  drawRules(); Music.words(L.music);
  $('akey').innerHTML = L.ak_key.map(k => `<dt><span class="cu">${esc(k[0])}</span>${k[1] ? `<small>${esc(k[1])}</small>` : ''}</dt><dd>${esc(k[2]).replace(/[\u{12000}-\u{1254f}]+/gu, '<span class="cu">$&</span>')}</dd>`).join('');
  $('rkey').innerHTML = L.r_key.map(k => `<dt>${esc(k[0])}</dt><dd>${esc(k[1])}</dd>`).join('');
  $('facts').innerHTML = L.facts.map(f => `<dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd>`).join('');
  $('obv').innerHTML = OBV.map(o => `<li><b>${o[0]} · ${esc(o[3][li])}</b><div class="tl" lang="akk"><span>${esc(o[1])}</span><br><i>${esc(o[2])}</i></div>${esc(o[4][li])}</li>`).join('');
  $('rev').innerHTML = REV.map(s => `<article id="l-${s.id}"><h4>${esc(s.h[li])}</h4><ol class="tl" lang="akk">${s.tl.map((t, i) => `<li data-n="${s.from + i}">${mark(t)}</li>`).join('')}</ol><p class="tr">${glue(s.tr[li])}</p><p class="note">${mark(s.n[li])}</p></article>`).join('');
  $('qs').innerHTML = L.q.map(q => `<li><h3>${esc(q[0])}</h3><p>${esc(q[1])}</p><p>${esc(q[2])}</p></li>`).join('');
  $('src').innerHTML = SOURCES.map(s => `<li>${s[1] ? `<a href="${s[1]}" target="_blank" rel="noopener">${s[0]}</a>` : s[0]}</li>`).join('');
  $('pic1').querySelector('img').alt = L.cap_obv; $('pic2').querySelector('img').alt = L.cap_rev;
}
function drawRules() { $('rulelist').innerHTML = L['r_' + lg].map(r => `<li><span class="tag"><svg viewBox="0 0 20 20" aria-hidden="true">${TAG[r[0]]}</svg>${esc(L.src[r[0]])}</span><p>${esc(r[1])}</p></li>`).join(''); }
$('langs').addEventListener('click', e => { const l = e.target.dataset.l; if (!l) return; set.lang = l; L = T[l]; save(); drawText(); $('rooms').dataset.k = ''; if (rep) rep.sheet = ''; drawLobby(); drawNet(); if (!$('v-records').hidden) drawList(); render(); });
$('copyq').addEventListener('click', e => copy(T.en.q.map((q, i) => `${i + 1}. ${q[0]}. ${q[1]} ${q[2]}`).join('\n\n'), e.currentTarget));
for (const id of ['pic1', 'pic2']) $(id).addEventListener('click', () => { $('big').querySelector('img').src = $(id).querySelector('img').src; $('big').showModal(); });

/* ---------- start ---------- */
L = T[set.lang];
try { $('oname').value = localStorage.getItem(KEY + '-room') || ''; } catch (e) { /* fine */ }
drawText(); show('play'); follow();
/* The opening screen, for whoever comes to the game itself; a link to a record, a room, the lesson or the tablet goes straight there.
   Esc, like the first button, goes on to the game, but a key is no leave for the music to begin: that takes a click. */
{ const gate = $('gate'), into = (v, how) => { gate.close(); if (v === 'tutorial') { show(v); try { location.hash = '#tutorial'; } catch (e) { /* the view has changed anyway */ } } Music.enter(how); };
  $('gplay').addEventListener('click', () => into('play', $('gmus').checked)); $('gnew').addEventListener('click', () => into('tutorial', $('gmus').checked));
  $('glangs').addEventListener('click', e => { const b = e.target.dataset.l && $('langs').querySelector(`[data-l="${e.target.dataset.l}"]`); if (b) b.click(); });
  if ((!location.hash || location.hash === '#start') && gate.showModal) { $('gmus').checked = !Music.st.off; gate.showModal(); $('gplay').focus(); } }
let roQ = 0; // nothing is changed inside the observer's own call: what it changes would be observed again in the same frame, which browsers report as an error
const ro = new ResizeObserver(() => { cancelAnimationFrame(roQ); roQ = requestAnimationFrame(() => { if (G && !$('v-game').hidden && G.s.g + narrow(G.s.g, $('play').clientWidth) + E.rules(G.s).n !== drawn) render(); else fit(); }); }); ro.observe($('play'));
addEventListener('resize', fit);
}
