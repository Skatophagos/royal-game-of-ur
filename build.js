/* Puts the page together.
   node build.js             index.html: everything in one file, for any web space or for opening from disk
   node build.js --artifact  dist/artifact/: separate files for a Claude artifact, which brings its own way of connecting players */
const fs = require('fs'), path = require('path');
process.chdir(__dirname);
const { T } = require('./src/i18n.js');
const read = f => fs.readFileSync(f, 'utf8'), b64 = f => fs.readFileSync(f).toString('base64');
const SCRIPTS = ['engine', 'record', 'akkad', 'clay', 'tablet', 'i18n', 'tutor', 'net', 'hymn', 'strings', 'music', 'names', 'foes', 'saga', 'ui'];
/* portraits of the opponents, if there are any: img/foes/<id>.webp (tools/portraits.py makes them from larger pictures) */
const PICS = fs.existsSync('img/foes') ? fs.readdirSync('img/foes').filter(f => /^[a-z-]+\.webp$/.test(f)).sort() : [];
const faces = inline => 'const PORTRAITS = ' + JSON.stringify(Object.fromEntries(PICS.map(f => [f.slice(0, -5), inline ? 'data:image/webp;base64,' + b64('img/foes/' + f) : 'foe-' + f]))) + ';\n';
const script = f => read(`src/${f}.js`).replace(/\nif \(typeof module[^\n]*\n/g, '\n'); // the last line is only for node
const swap = (s, from, to) => { if (s.split(from).length !== 2) throw new Error('expected once: ' + from); return s.replace(from, () => to); };

// English text goes into the page itself, so that it reads before the scripts run
const page = read('src/index.html').replace(/(<(\w+)[^>]*\sdata-i="(\w+)"[^>]*>)(<\/\2>)/g, (m, open, tag, key, close) => {
  if (!(key in T.en)) throw new Error('no text for ' + key);
  return open + T.en[key].replace(/&/g, '&amp;').replace(/</g, '&lt;') + close;
});

/* The workbench for the Hurrian hymn (workbench/hurrian-h6.html, the finished page of github.com/Skatophagos/Hurrian-6,
   copied without a change) runs in a frame inside the music panel. Here it gets what it needs for that: a door to its
   state (window.H6), a playhead that can follow the loop, this page's
   instrument in place of its own, and tabs that work without an address. Its looks stay as they are. */
function workbench() {
  let w = read('workbench/hurrian-h6.html');
  const put = (n, from, to) => { const k = w.split(from).length - 1; if (k !== n) throw new Error(`workbench: ${k} instead of ${n} times: ${from}`); w = w.split(from).join(to); };
  put(1, 'var L = null;', "var L = '{{LANG}}';");
  put(1, "  try { localStorage.setItem('h6-lang', L); } catch (e) {}\n  window", '  window');
  put(1, '</style>\n</head>', '.langbar,#soundBtn,#benchSnd{display:none}\n</style>\n</head>'); // it follows the language of the game, and the sound, the instrument and the pitch are chosen in the panel above it
  put(6, "'h6:' + k", "'ur-h6:' + k"); // its settings are kept apart from those of the workbench as a page of its own, which may live on the same site
  put(3, "location.hash = 'score'", "showTab('score')");
  put(3, 'function schedule(evs, t0, cfg, k) {', 'function schedule(evs, t0, cfg, k) {\n  if (window.H6.play) return window.H6.play(evs, t0, cfg, k);');
  put(3, 'if (!P || !AU.ctx) return;', 'if (!P || !AU.ctx && !P.beat) return;');
  put(3, 'const beat = P.t0 + (AU.ctx.currentTime - P.start) / P.spb;', 'const beat = P.beat ? P.beat() : window.H6.where(P);');
  put(3, "showTab(location.hash.slice(1) || 'score');\n})();", `showTab('score');
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (a) { e.preventDefault(); showTab(a.getAttribute('href').slice(1)); } });
window.H6 = { S, AU, kick, preset: applyPreset, tempo: v => { $('#bpm').value = v; $('#bpm').oninput(); }, stop: stopPlayback, button: updatePlayBtn, low: v => { if (SND.low !== v) { SND.low = v; renderBench(); } },
  vib: (s, ms, amp) => { if (s < 10 && s > 0) { pendingVis.push({ s, at: performance.now() + Math.max(0, ms), amp }); kick(); } },
  set: o => { stopPlayback(); S.preset = o.preset; S.cfg = cfgFull(o.cfg); S.bpm = o.bpm; S.line = o.line; S.sel = null; S.k = o.k; [LY.yL, LY.yR] = yokeEnds(S.cfg.dir); layoutLyre(); recompute(); renderBench(); renderView(S.tab); } };
})();`);
  return w;
}
const inPage = () => 'const H6PAGE = ' + JSON.stringify(workbench()).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--') + ';\n'; // one file: the workbench travels inside the page

if (process.argv.includes('--artifact')) {
  fs.rmSync('dist/artifact', { recursive: true, force: true }); fs.mkdirSync('dist/artifact', { recursive: true });
  fs.writeFileSync('dist/artifact/index.html', swap(page, '<!--SCRIPTS-->', SCRIPTS.map(f => `<script src="${f}.js"></script>`).join('\n')));
  for (const l of ['en', 'de', 'zh']) fs.writeFileSync(`dist/artifact/h6-${l}.html`, workbench().replace('{{LANG}}', l)); // there the workbench is a file of its own, in each of its three languages
  SCRIPTS.forEach(f => fs.writeFileSync(`dist/artifact/${f}.js`, (f === 'foes' ? faces(false) : '') + script(f)));
  for (const f of PICS) fs.copyFileSync('img/foes/' + f, 'dist/artifact/foe-' + f);
  for (const p of ['obv.jpg', 'rev.jpg']) fs.copyFileSync('img/' + p, 'dist/artifact/' + p);
  console.log('dist/artifact written');
} else {
  const url = 'https://koprophagos.neocities.org/royal-game-of-ur', card = 'https://raw.githubusercontent.com/Skatophagos/royal-game-of-ur/main/royal-game-of-ur-card.png';
  const about = 'Play the Royal Game of Ur against the computer, with a friend at the same screen or with someone online. A step-by-step lesson, the cuneiform rules tablet BM 33333B with transliteration and translation, and a sandbox for the assumptions behind the reconstruction. English, German, Chinese.';
  const head = `<meta name="description" content="${about}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="The Royal Game of Ur">
<meta property="og:description" content="${about}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${card}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The game board from Ur, twenty inlaid squares, in the middle of a game">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22%3E%3Crect width=%2232%22 height=%2232%22 rx=%226%22 fill=%22%231a3a8a%22/%3E%3Cg fill=%22%23f0dfba%22%3E%3Cellipse cx=%2216%22 cy=%2216%22 rx=%223.6%22 ry=%2213%22/%3E%3Cellipse cx=%2216%22 cy=%2216%22 rx=%2213%22 ry=%223.6%22/%3E%3Cellipse cx=%2216%22 cy=%2216%22 rx=%223.6%22 ry=%2213%22 transform=%22rotate(45 16 16)%22/%3E%3Cellipse cx=%2216%22 cy=%2216%22 rx=%223.6%22 ry=%2213%22 transform=%22rotate(-45 16 16)%22/%3E%3C/g%3E%3Ccircle cx=%2216%22 cy=%2216%22 r=%223.4%22 fill=%22%23c23f26%22/%3E%3C/svg%3E">`;
  const fonts = read('fonts/fonts.css').replace(/url\(([^)]+)\)/g, (m, f) => `url(data:font/woff2;base64,${b64('fonts/' + f)})`);
  const peer = read('node_modules/peerjs/dist/peerjs.min.js').replace(/\/\/# sourceMappingURL.*$/m, '').replace(/<\/script/g, '<\\/script');
  let h = page.replace(/<meta name="claude:search"[^>]*>/, () => head)
    .replace(/<link rel="preconnect"[^\n]*\n<link rel="stylesheet" href="https:\/\/fonts\.googleapis[^\n]*\n/, () => `<style>\n${fonts}</style>\n`);
  if (/googleapis|claude:search/.test(h) || !h.includes('og:image')) throw new Error('the head was not replaced');
  for (const p of ['obv.jpg', 'rev.jpg']) h = swap(h, `src="${p}"`, `src="data:image/jpeg;base64,${b64('img/' + p)}"`);
  h = swap(h, '<!--SCRIPTS-->', `<!-- PeerJS 1.5.5, MIT licence, https://peerjs.com -->\n<script>${peer}</script>\n<script>\n${inPage()}</script>\n` + SCRIPTS.map(f => `<script>\n${f === 'foes' ? faces(true) : ''}${script(f)}</script>`).join('\n'));
  fs.writeFileSync('index.html', h); fs.writeFileSync('windows/page.html', h); // the second copy is what windows/main.go puts into the program
  console.log(`index.html written, ${(Buffer.byteLength(h) / 1e6).toFixed(2)} MB`);
}
