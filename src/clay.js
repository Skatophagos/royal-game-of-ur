/* A game record as a clay tablet: drawn on a canvas, to look at and to save as a picture. */
const Clay = (() => {
  const FONT = '"Noto Sans Cuneiform","Segoe UI Historic",sans-serif', LATIN = '"Gentium Book Plus",Georgia,serif', INK = '#46200d', LIT = 'rgba(255,234,200,.62)';
  async function draw(cv, x, changed) { // changed: the assumptions of this game that differ, in words
    const q = Akk.sheet(x), F = 31, LH = 50, M = 84, N = 92, col = x.g === 'bm' ? 590 : 492, B = N + 2 * col, GAP = 46, c = cv.getContext('2d');
    const all = [q.title[0], q.seen[0], q.end[0], q.iff[0], q.date ? q.date[0] : '', ...q.words.map(w => Akk.word(w.txt, w.t)[0])].join('') + '𒑱';
    try { await Promise.all([document.fonts.load(`${F}px ${FONT}`, all), document.fonts.load(`italic 26px ${LATIN}`, 'Aā')]); } catch (e) { /* the system's own signs then */ }
    c.font = `${F}px ${FONT}`; const gap = 9, wide = t => t === '○' || t === '●' ? 25 : c.measureText(t).width, toks = s => s.split(' ').flatMap(t => /^[○●]./u.test(t) ? [t[0], t.slice(1)] : [t]);
    /* each cell: lines of words, and a word is never torn apart if it fits on a line */
    const cell = ws => { const L = [[]]; let at = 0; ws.forEach((w, i) => { const t = [...(i ? ['𒑱'] : []), ...toks(Akk.word(w.txt, w.t)[0])], n = t.reduce((s, k) => s + wide(k) + gap, 0); if (at && at + n > col - 26) { L.push([]); at = 0; if (i) t.shift(); } for (const k of t) { const m = wide(k) + gap; if (at + m + (k === Akk.W.GAZ ? 25 : 0) > col - 14) { L.push([]); at = 0; } L[L.length - 1].push([k, at]); at += m; } }); return L; };
    const rows = q.rows.map(r => r.map(cell)), high = r => Math.max(r[0].length, r[1].length) * LH, sum = rows.reduce((s, r) => s + high(r), 0);
    /* a long game goes into several columns side by side, as on a real tablet */
    const n = Math.max(1, Math.min(4, Math.round(Math.sqrt(sum / B / .95)))), blocks = Array.from({ length: n }, () => []); let part = 0, done = 0;
    rows.forEach((r, i) => { if (part < n - 1 && done + high(r) / 2 > sum * (part + 1) / n && blocks[part].length) part++; blocks[part].push([r, i]); done += high(r); });
    const deep = Math.max(...blocks.map(b => b.reduce((s, [r]) => s + high(r), 0))), W = 2 * M + n * B + (n - 1) * GAP, H = 84 + LH * (changed ? 2 : 1) + 20 + deep + 60 + LH * (q.date ? 2 : 1) + 62;
    const k = Math.min(2, Math.sqrt(14e6 / (W * H))); cv.width = Math.round(W * k); cv.height = Math.round(H * k); c.setTransform(k, 0, 0, k, 0, 0); c.font = `${F}px ${FONT}`; // a new size forgets the font
    /* the clay */
    let seed = x.r.length * 7919 + 13; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, b = 26;
    const edge = new Path2D(); edge.moveTo(70, 14); edge.bezierCurveTo(W * .3, 14 - 9, W * .7, 14 - 6, W - 70, 16); edge.quadraticCurveTo(W - 16, 20, W - 14, 74); edge.bezierCurveTo(W - 14 + 9, H * .3, W - 14 + 5, H * .7, W - 16, H - 72); edge.quadraticCurveTo(W - 20, H - 18, W - 74, H - 15); edge.bezierCurveTo(W * .7, H - 6, W * .3, H - 8, 72, H - 16); edge.quadraticCurveTo(18, H - 20, 15, H - 76); edge.bezierCurveTo(6, H * .7, 9, H * .3, 14, 72); edge.quadraticCurveTo(18, 18, 70, 14); edge.closePath();
    const g = c.createLinearGradient(0, 0, W * .7, H); g.addColorStop(0, '#d3a578'); g.addColorStop(.55, '#bd8a5a'); g.addColorStop(1, '#9d6a3e'); c.fillStyle = g; c.fill(edge); c.save(); c.clip(edge);
    for (let i = 0; i < W * H / 420; i++) { c.fillStyle = rnd() < .5 ? `rgba(70,30,8,${rnd() * .09})` : `rgba(255,236,205,${rnd() * .11})`; c.beginPath(); c.ellipse(rnd() * W, rnd() * H, .6 + rnd() * 3.4, .5 + rnd() * 1.6, rnd() * 3, 0, 7); c.fill(); }
    for (let i = b; i > 0; i -= 2) { c.strokeStyle = 'rgba(66,28,8,.045)'; c.lineWidth = i * 2.4; c.stroke(edge); } c.restore(); // rounded towards the edges
    /* ruled and pressed */
    const line = (x0, y0, x1, y1) => { for (const [d, s] of [[1.4, LIT], [0, 'rgba(70,32,13,.75)']]) { c.strokeStyle = s; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0 + d * (y0 !== y1), y0 + d * (y0 === y1)); c.lineTo(x1 + d * (y0 !== y1), y1 + d * (y0 === y1)); c.stroke(); } };
    const press = (t, X, Y) => {
      if (t === '○' || t === '●') { const r = 10.5, X0 = X + 11, Y0 = Y - 11; for (const [d, s] of [[1.5, LIT], [0, INK]]) { c.beginPath(); c.arc(X0 + d, Y0 + d, r, 0, 7); if (t === '●') { c.fillStyle = s; c.fill(); } else { c.strokeStyle = s; c.lineWidth = 3.4; c.stroke(); } } return; }
      c.fillStyle = LIT; c.fillText(t, X + 1.5, Y + 1.7); c.fillStyle = INK; c.fillText(t, X, Y); };
    const run = (s, X, Y) => { for (const t of toks(s)) { press(t, X, Y); X += wide(t) + gap; } return X; }, len = s => toks(s).reduce((n, t) => n + wide(t) + gap, -gap), mid = (s, Y) => run(s, (W - len(s)) / 2, Y);
    let y = 84; mid(q.title[0], y); y += LH;
    blocks.forEach((_, m) => [0, 1].forEach(t => { const X = run(q.side[t][0], M + m * (B + GAP) + N + t * col + 10, y) + 4, nm = m ? '' : x.names[t]; if (nm) { c.font = `italic 27px ${LATIN}`; press(nm.length > 24 ? nm.slice(0, 23) + '…' : nm, X, y); c.font = `${F}px ${FONT}`; } }));
    if (changed) { y += LH; const X = run(q.iff[0], M + N + 10, y) + 4, t = changed; c.font = `italic 22px ${LATIN}`; let s = t; while (c.measureText(s).width > W - M - X) s = s.slice(0, -2); press(s === t ? s : s + '…', X, y); c.font = `${F}px ${FONT}`; }
    y += 20; const y0 = y;
    blocks.forEach((rs, m) => { const X = M + m * (B + GAP), l = X - 14, r1 = X + B + 14, all = (h, d = 0) => line(l, h + d, r1, h + d); let v = y0 + 6; all(y0); all(v);
      for (const [r, i] of rs) { run(Akk.num(i + 1), X, v + 37); r.forEach((ls, t) => ls.forEach((w, j) => w.forEach(([k, at]) => press(k, X + N + t * col + 10 + at, v + 37 + j * LH)))); v += high(r); all(v); }
      line(X + N - 6, y0 + 6, X + N - 6, v); line(X + N + col - 6, y0 + 6, X + N + col - 6, v); all(v, 6); });
    y = y0 + deep;
    y += 12 + 48; mid(q.end[0], y); y += LH; mid(q.seen[0], y); if (q.date) { y += LH; mid(q.date[0], y); }
    return q;
  }
  return { draw };
})();
