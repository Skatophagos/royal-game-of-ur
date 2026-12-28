/* A game record as a clay tablet: drawn on a canvas, to look at and to save as a picture.
   Nothing is painted on. Whatever is written goes into a map of heights as a hollow, the clay gets its bumps, cracks and
   losses there too, and then light from the upper left falls on every point of it. The damage follows from the game, so
   the same game always gives the same tablet. No photograph is used. */
const Clay = (() => {
  const FONT = '"Noto Sans Cuneiform","Segoe UI Historic",sans-serif', LATIN = '"Gentium Book Plus",Georgia,serif';
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  /* smooth noise, several sizes laid over each other; values around one half */
  function cloud(w, h, cell, rnd, oct = 3) {
    const f = new Float32Array(w * h); let amp = 1, tot = 0;
    for (let o = 0; o < oct && cell >= 1; o++, cell /= 2, amp /= 2) {
      const gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2, g = new Float32Array(gw * gh); for (let i = 0; i < g.length; i++) g[i] = rnd();
      for (let y = 0; y < h; y++) { const fy = y / cell, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
        for (let x = 0; x < w; x++) { const fx = x / cell, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), i = y0 * gw + x0, a = g[i] + (g[i + 1] - g[i]) * sx, b = g[i + gw] + (g[i + gw + 1] - g[i + gw]) * sx; f[y * w + x] += (a + (b - a) * sy) * amp; } }
      tot += amp;
    }
    for (let i = 0; i < f.length; i++) f[i] /= tot; return f;
  }
  const sheet = (f, w, h, col) => { const c = canvas(w, h), x = c.getContext('2d'), d = x.createImageData(w, h), p = d.data; for (let i = 0; i < f.length; i++) { const q = col(f[i]); p[4 * i] = q[0]; p[4 * i + 1] = q[1]; p[4 * i + 2] = q[2]; p[4 * i + 3] = q[3]; } x.putImageData(d, 0, 0); return c; };
  function grain(rnd) { // a square of fine bumps that can be laid side by side
    const n = 192, a = new Float32Array(n * n), b = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rnd();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += a[(y + j + n) % n * n + (x + i + n) % n]; b[y * n + x] = s / 9; }
    return sheet(b, n, n, v => { const g = Math.max(0, Math.min(255, 128 + (v - .5) * 620)); return [g, g, g, 255]; });
  }

  async function draw(cv, x, changed) { // changed: the assumptions of this game that differ, in words
    const q = Akk.sheet(x), F = 31, LH = 50, M = 84, N = 92, col = x.g === 'bm' ? 590 : 492, B = N + 2 * col, GAP = 46, c = cv.getContext('2d', { willReadFrequently: true });
    const all = [q.title[0], q.seen[0], q.end[0], q.iff[0], q.date ? q.date[0] : '', ...q.words.map(w => Akk.word(w.txt, w.t)[0])].join('') + '𒑱', SIGN = `${F}px ${FONT}`;
    try { await Promise.all([document.fonts.load(SIGN, all), document.fonts.load(`italic 26px ${LATIN}`, 'Aā')]); } catch (e) { /* the system's own signs then */ }
    c.setTransform(1, 0, 0, 1, 0, 0); c.font = SIGN; const gap = 9, wide = t => t === '○' || t === '●' ? 25 : c.measureText(t).width, toks = s => s.split(' ').flatMap(t => /^[○●]./u.test(t) ? [t[0], t.slice(1)] : [t]);
    /* each cell: lines of words, and a word is never torn apart if it fits on a line */
    const cell = ws => { const L = [[]]; let at = 0; ws.forEach((w, i) => { const t = [...(i ? ['𒑱'] : []), ...toks(Akk.word(w.txt, w.t)[0])], n = t.reduce((s, k) => s + wide(k) + gap, 0); if (at && at + n > col - 26) { L.push([]); at = 0; if (i) t.shift(); } for (const k of t) { const m = wide(k) + gap; if (at + m + (k === Akk.W.GAZ ? 25 : 0) > col - 14) { L.push([]); at = 0; } L[L.length - 1].push([k, at]); at += m; } }); return L; };
    const rows = q.rows.map(r => r.map(cell)), high = r => Math.max(r[0].length, r[1].length) * LH, sum = rows.reduce((s, r) => s + high(r), 0);
    /* a long game goes into several columns side by side, as on a real tablet */
    const n = Math.max(1, Math.min(4, Math.round(Math.sqrt(sum / B / .95)))), blocks = Array.from({ length: n }, () => []); let part = 0, done = 0;
    rows.forEach((r, i) => { if (part < n - 1 && done + high(r) / 2 > sum * (part + 1) / n && blocks[part].length) part++; blocks[part].push([r, i]); done += high(r); });
    const deep = Math.max(...blocks.map(b => b.reduce((s, [r]) => s + high(r), 0))), W = 2 * M + n * B + (n - 1) * GAP, H = 84 + LH * (changed ? 2 : 1) + 20 + deep + 60 + LH * (q.date ? 2 : 1) + 62;

    /* ---------- what is written: only noted here, pressed in further down ---------- */
    const ops = [], press = (t, X, Y, font) => ops.push([t, X, Y, font || '']), line = (x0, y0, x1, y1) => ops.push(['', x0, y0, x1, y1]);
    const run = (s, X, Y) => { for (const t of toks(s)) { press(t, X, Y); X += wide(t) + gap; } return X; }, len = s => toks(s).reduce((n, t) => n + wide(t) + gap, -gap), mid = (s, Y) => run(s, (W - len(s)) / 2, Y);
    let y = 84; mid(q.title[0], y); y += LH;
    blocks.forEach((_, m) => [0, 1].forEach(t => { const X = run(q.side[t][0], M + m * (B + GAP) + N + t * col + 10, y) + 4, nm = m ? '' : x.names[t]; if (nm) press(nm.length > 24 ? nm.slice(0, 23) + '…' : nm, X, y, `italic 27px ${LATIN}`); }));
    if (changed) { y += LH; const X = run(q.iff[0], M + N + 10, y) + 4, f = `italic 22px ${LATIN}`; c.font = f; let s = changed; while (s && c.measureText(s).width > W - M - X) s = s.slice(0, -2); c.font = SIGN; press(s === changed ? s : s + '…', X, y, f); }
    y += 20; const y0 = y;
    blocks.forEach((rs, m) => { const X = M + m * (B + GAP), l = X - 14, r1 = X + B + 14, all = (h, d = 0) => line(l, h + d, r1, h + d); let v = y0 + 6; all(y0); all(v);
      for (const [r, i] of rs) { run(Akk.num(i + 1), X, v + 37); r.forEach((ls, t) => ls.forEach((w, j) => w.forEach(([k, at]) => press(k, X + N + t * col + 10 + at, v + 37 + j * LH)))); v += high(r); all(v); }
      line(X + N - 6, y0 + 6, X + N - 6, v); line(X + N + col - 6, y0 + 6, X + N + col - 6, v); all(v, 6); });
    y = y0 + deep + 12 + 48; mid(q.end[0], y); y += LH; mid(q.seen[0], y); if (q.date) { y += LH; mid(q.date[0], y); }

    /* ---------- the canvas, and chance that depends on the game alone ---------- */
    const PAD = 30, k = Math.min(2, Math.sqrt(8e6 / ((W + 2 * PAD) * (H + 2 * PAD)))), w = Math.round((W + 2 * PAD) * k), h = Math.round((H + 2 * PAD) * k), OFF = w + 400;
    cv.width = w; cv.height = h; const hm = canvas(w, h), hc = hm.getContext('2d', { willReadFrequently: true });
    const unit = t => t.setTransform(k, 0, 0, k, PAD * k, PAD * k), flat = t => t.setTransform(1, 0, 0, 1, 0, 0);
    let seed = 7; for (const ch of x.r.join()) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647; seed = seed || 1;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, among = (a, b) => a + rnd() * (b - a);

    /* ---------- the outline: a cushion with rough sides, chips, bites and broken corners ---------- */
    const R = 52, base = [];
    const side = (x0, y0, x1, y1, nx, ny) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 7); for (let i = 0; i < n; i++) { const u = i / n, b = 5 * Math.sin(Math.PI * u); base.push([x0 + (x1 - x0) * u + nx * b, y0 + (y1 - y0) * u + ny * b, nx, ny, nx ? 1 : 0]); } };
    const bend = (cx, cy, a0) => { for (let i = 0; i < 12; i++) { const a = a0 + Math.PI / 2 * i / 12; base.push([cx + R * Math.cos(a), cy + R * Math.sin(a), Math.cos(a), Math.sin(a), 2]); } };
    side(R, 0, W - R, 0, 0, -1); bend(W - R, R, -Math.PI / 2); side(W, R, W, H - R, 1, 0); bend(W - R, H - R, 0); side(W - R, H, R, H, 0, 1); bend(R, H - R, Math.PI / 2); side(0, H - R, 0, R, -1, 0); bend(R, R, Math.PI);
    const P = base.length, dent = new Float32Array(P); let wob = 0;
    for (let i = 0; i < P; i++) { wob = wob * .86 + (rnd() - .5) * .8; dent[i] = 1 + Math.abs(wob) * 1.5 + rnd() * .35; }
    for (let j = Math.round(P / 46 * among(.7, 1.3)); j > 0; j--) { const at = rnd() * P | 0, hw = among(2, 6), d = among(4, 13); for (let i = -6; i <= 6; i++) dent[(at + i + P) % P] += d * Math.pow(Math.max(0, 1 - Math.abs(i) / hw), .7) * among(.7, 1.1); } // chips
    for (let j = 1 + Math.round(P / 260); j > 0; j--) { const at = rnd() * P | 0, flank = base[at][4] === 1, hw = among(9, 20), d = flank ? among(18, 38) : among(8, 15); for (let i = -hw | 0; i <= hw; i++) { const p = (at + i + P) % P; if (base[p][4] === base[at][4]) dent[p] += d * Math.pow(Math.cos(i / hw * Math.PI / 2), 1.5) * among(.85, 1.1); } } // bites: more to lose at the sides, where the margin is wide
    const rim = base.map((b, i) => [b[0] - b[2] * dent[i], b[1] - b[3] * dent[i]]);
    const corners = [[0, 0, 1, 1], [W, 0, -1, 1], [W, H, -1, -1], [0, H, 1, -1]], lost = [2 + (rnd() < .5 ? 1 : 0)]; if (rnd() < .65) lost.push(rnd() < .5 ? 0 : 1); // a lower corner always, an upper one often
    for (const ci of lost) { const [cx, cy, sx, sy] = corners[ci], a = ci > 1 ? among(125, 200) : among(62, 100), jag = Array.from({ length: 40 }, () => 0); let v = 0; for (let i = 0; i < 40; i++) { v = v * .7 + (rnd() - .5) * 7; jag[i] = v; }
      for (const p of rim) { const u = ((p[0] - cx) * sx + (p[1] - cy) * sy) / Math.SQRT2, s = ((p[0] - cx) * sx - (p[1] - cy) * sy) / Math.SQRT2, cut = a / Math.SQRT2 + jag[Math.max(0, Math.min(39, Math.round(20 + s / a * 26)))]; if (u < cut) { p[0] += sx * (cut - u) / Math.SQRT2; p[1] += sy * (cut - u) / Math.SQRT2; } } }
    const edge = new Path2D(); rim.forEach((p, i) => i ? edge.lineTo(p[0], p[1]) : edge.moveTo(p[0], p[1])); edge.closePath();

    /* ---------- cracks and losses ---------- */
    const walk = (x0, y0, ang, far) => { const pts = [[x0, y0]]; let a = ang; for (let s = 0; s < far;) { const st = among(5, 17); a = ang + (a - ang) * .8 + (rnd() - .5) * .7; x0 += Math.cos(a) * st; y0 += Math.sin(a) * st; pts.push([x0, y0]); s += st; } return pts; };
    const blob = (cx, cy, r) => { const p = new Path2D(), n = 11 + (r / 3 | 0), rad = Array.from({ length: n }, () => r * among(.48, 1.25)); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, d = (rad[i] + rad[(i + 1) % n]) / 2; i ? p.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d * .82) : p.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d * .82); } p.closePath(); return p; };
    const [qx, qy, tx, ty] = corners[5 - lost[0]], a1 = among(95, 130), a2 = among(200, 320), main = walk(qx - tx * 6, qy + ty * a1, Math.atan2(-ty * a1, tx * a2), Math.hypot(a1, a2) + 16); // a piece that was joined on again, at the other lower corner, where nothing is written
    const cracks = [[main, among(1.6, 2.3)]], spalls = [];
    for (let j = 3 + Math.round(P / 110); j > 0; j--) { const i = rnd() * P | 0; cracks.push([walk(rim[i][0], rim[i][1], Math.atan2(-base[i][3], -base[i][2]) + among(-.6, .6), among(16, 52)), among(.7, 1)]); } // hairlines that end in the margin
    for (let j = 2 + Math.round(main.length / 12); j > 0; j--) { const p = main[rnd() * main.length | 0]; spalls.push(blob(p[0] + among(-3, 3), p[1] + among(-3, 3), among(4, 10))); }
    for (let j = 2 + Math.round(P / 120); j > 0; j--) { const i = rnd() * P | 0, d = among(0, 9); spalls.push(blob(rim[i][0] - base[i][2] * d, rim[i][1] - base[i][3] * d, among(9, 21))); }

    /* ---------- everything written, as a stencil ---------- */
    const write = ink => { unit(c); c.fillStyle = c.strokeStyle = ink; let font = '';
      for (const o of ops) {
        if (!o[0]) { c.globalAlpha = .62; c.lineWidth = 1.7; c.beginPath(); c.moveTo(o[1], o[2]); c.lineTo(o[3], o[4]); c.stroke(); continue; }
        const [s, X, Y, f] = o;
        if (s === '○' || s === '●') { c.globalAlpha = 1; c.beginPath(); c.arc(X + 11, Y - 11, s === '●' ? 10.5 : 9.6, 0, 7); if (s === '●') c.fill(); else { c.lineWidth = 3.4; c.stroke(); } continue; }
        c.globalAlpha = f ? .55 : 1; if (font !== (f || SIGN)) c.font = font = f || SIGN; c.fillText(s, X, Y); // names in our letters are only scratched in
      }
      c.globalAlpha = 1; };
    write('#000');

    /* ---------- the heights: 150 is the surface ---------- */
    const G = grain(rnd), far = t => { t.shadowOffsetX = OFF; }, near = t => { t.shadowColor = 'transparent'; t.shadowBlur = 0; t.shadowOffsetX = 0; };
    flat(hc); hc.fillStyle = '#000'; hc.fillRect(0, 0, w, h);
    unit(hc); hc.save(); hc.translate(-OFF / k, 0); hc.shadowColor = 'rgb(150,150,150)'; hc.shadowBlur = 36 * k; far(hc); hc.fill(edge); hc.restore(); near(hc); // only its shadow falls on the canvas: the cushion, lower towards its edges
    const lw = Math.ceil(w / 6), lh = Math.ceil(h / 6), lay = (f, a, amp) => { flat(hc); hc.globalAlpha = a; hc.imageSmoothingQuality = 'high'; hc.drawImage(sheet(f, lw, lh, v => { const g = 150 + (v - .5) * amp; return [g, g, g, 255]; }), 0, 0, w, h); hc.globalAlpha = 1; };
    lay(cloud(lw, lh, 130 * k / 6, rnd, 3), .5, 56); lay(cloud(lw, lh, 16 * k / 6, rnd, 2), .5, 30); // it was never quite even
    flat(hc); hc.shadowColor = 'rgba(0,0,0,.92)'; hc.shadowBlur = 3.3 * k; far(hc); hc.drawImage(cv, -OFF, 0); near(hc); // the stylus goes deepest where a wedge is broadest
    hc.globalAlpha = .6; hc.drawImage(cv, 0, 0); hc.globalAlpha = 1;
    unit(hc); const rough = (p, a) => { hc.save(); hc.clip(p); flat(hc); hc.globalAlpha = a; hc.fillStyle = hc.createPattern(G, 'repeat'); hc.fillRect(0, 0, w, h); hc.restore(); hc.globalAlpha = 1; unit(hc); };
    for (const p of spalls) { hc.globalAlpha = .86; hc.fillStyle = 'rgb(108,108,108)'; hc.fill(p); rough(p, .07); } // flaked off: the surface is gone
    hc.globalAlpha = .92; hc.strokeStyle = '#000'; hc.lineJoin = hc.lineCap = 'round';
    for (const [pts, wd] of cracks) for (let i = 1; i < pts.length; i++) { hc.lineWidth = wd * among(.45, 1.25); hc.beginPath(); hc.moveTo(pts[i - 1][0], pts[i - 1][1]); hc.lineTo(pts[i][0], pts[i][1]); hc.stroke(); }
    flat(hc); hc.globalAlpha = .05; hc.fillStyle = hc.createPattern(G, 'repeat'); hc.fillRect(0, 0, w, h); hc.globalAlpha = 1;

    /* ---------- the colour of the clay ---------- */
    const CLAY = '#b48e63'; flat(c); c.clearRect(0, 0, w, h); unit(c); c.save(); c.clip(edge); c.fillStyle = CLAY; c.fillRect(-PAD, -PAD, W + 2 * PAD, H + 2 * PAD);
    const sw = Math.ceil(w / 8), sh = Math.ceil(h / 8), mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 255], step = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const over = (f, col) => { c.globalCompositeOperation = 'multiply'; c.imageSmoothingQuality = 'high'; c.drawImage(sheet(f, sw, sh, col), -PAD, -PAD, W + 2 * PAD, H + 2 * PAD); c.globalCompositeOperation = 'source-over'; };
    over(cloud(sw, sh, 150 * k / 8, rnd, 4), v => mix([255, 253, 248], [188, 166, 146], step(v, .4, .74))); // darker where it lay in the ground
    over(cloud(sw, sh, 50 * k / 8, rnd, 3), v => mix([255, 250, 242], [226, 208, 190], step(v, .3, .7)));
    c.save(); c.translate(-OFF / k, 0); c.shadowColor = CLAY; c.shadowBlur = 70 * k; far(c); c.globalAlpha = .85; c.fillRect(M - 20, 40, W - 2 * M + 40, H - 80); c.restore(); near(c); c.globalAlpha = 1; // but hardly where the writing is
    c.restore(); c.save(); c.clip(edge); write('rgb(44,25,13)'); c.restore(); unit(c); c.save(); c.clip(edge); // what the wedges have gathered in two thousand years
    for (const p of spalls) { c.fillStyle = 'rgba(214,188,152,.4)'; c.fill(p); }
    c.restore();

    /* ---------- light from the upper left, point by point ---------- */
    flat(c); const AMB = .36, CZ = 17, LX = .612, LZ = .5, half = k * .5; let rs = seed | 1;
    for (let top = 0; top < h; top += 128) {
      const m = Math.min(128, h - top), a = Math.max(0, top - 1), b = Math.min(h, top + m + 1), hd = hc.getImageData(0, a, w, b - a).data, img = c.getImageData(0, top, w, m), d = img.data;
      for (let yy = 0; yy < m; yy++) { const r = (top + yy - a) * w, up = top + yy ? r - w : r, dn = top + yy + 1 < h ? r + w : r;
        for (let xx = 0; xx < w; xx++) { const i = (yy * w + xx) * 4; if (!d[i + 3]) continue;
          const hv = hd[(r + xx) * 4], dx = (hd[(r + (xx < w - 1 ? xx + 1 : xx)) * 4] - hd[(r + (xx ? xx - 1 : xx)) * 4]) * half, dy = (hd[(dn + xx) * 4] - hd[(up + xx) * 4]) * half;
          let s = ((dx + dy) * LX + CZ * LZ) / Math.sqrt(dx * dx + dy * dy + CZ * CZ) / LZ; s = AMB + (1 - AMB) * (s > 0 ? s : 0);
          rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5; // a little grain
          const f = s * (hv < 138 ? 1 - .32 * Math.min(1, (138 - hv) / 112) : 1) * (.965 + (rs >>> 0) / 4294967296 * .07); // what lies deep is dark
          d[i] *= f; d[i + 1] *= f; d[i + 2] *= f; } }
      c.putImageData(img, 0, top);
      if (top % 1024 === 896) await new Promise(ok => setTimeout(ok)); // the page stays awake meanwhile
    }
    unit(c); c.globalCompositeOperation = 'destination-over'; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 15 * k; c.shadowOffsetX = 4 * k; c.shadowOffsetY = 6 * k; c.fillStyle = '#000'; c.fill(edge); // the shadow it throws
    near(c); c.shadowOffsetY = 0; c.globalCompositeOperation = 'source-over'; flat(c); hm.width = hm.height = 0;
    return q;
  }
  return { draw };
})();
