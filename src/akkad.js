/* Game records in cuneiform. No DOM in this file.
   Every throw of an ordinary record (src/record.js) has exactly one form in signs, and the other way round:
     3:4-7      3 ○ TA 4 EN 7           ultu 4 adi 7        from 4 to 7
     2:0-2      2 ○ TA ŠU EN 2          ultu qāti adi 2     from the hand to 2
     2:2-4*     … EN 4 SÙR              tanpaḫu             a rosette
     3:4x7      … EN 7 GAZ ●            ṣalma idâk          kills a dark piece
     1:14-off   1 ○ TA 14 È             uṣṣi                goes out
     3:-        3 NU DU                 ul illak            does not go
     3>7: 2>0:  3 GU₄ 7, 2 GU₄ NU       alpu                the ox bone, and what it made of the throw, or no
     2+5:       2 Ù 5                   u                   and
   TA … EN is how the astronomers of the time write the path of moon and planets, SÙR and the bird names are the words of
   BM 33333B, and so are the date, "written and checked like its original" and šumma, "if". Signs: Oracc Global Sign List. */
const Akk = (() => {
  const R = typeof Rec !== 'undefined' ? Rec : require('./record.js');
  const ONE = ['', '𒁹', '𒈫', '𒐈', '𒐉', '𒐊', '𒐋', '𒐌', '𒐍', '𒐎'], TEN = ['', '𒌋', '𒎙', '𒌍', '𒐏', '𒐐'], NONE = '𒑊', PC = '○●', SEP = '𒑱';
  const W = { TA: '𒋫', EN: '𒂗', 'ŠU': '𒋗', 'È': '𒌓𒁺', 'SÙR': '𒄮', GAZ: '𒄤', NU: '𒉡', DU: '𒁺', 'GU₄': '𒄞', 'Ù': '𒅇' };
  const BIRD = { SIM: ['𒉆𒄷', 'SIM{mušen}', 'sinuntu'], UD: ['𒌓𒃲𒄷', 'U₄.GAL{mušen}', 'U₄.GAL'], UGA: ['𒌑𒉀𒂵𒄷', 'UGA{mušen}', 'āribu'], DAR: ['𒁯𒈗𒄷', 'DAR.LUGAL{mušen}', 'tarlugallu'], TE: ['𒀉𒄷', 'TE₈{mušen}', 'erû'] };
  const GAME = { ur: ['𒈨𒈜𒌈 𒃻 𒋀𒀕𒆠', 'me-lul-tu₄ šá URI₅{ki}', 'mēlultu ša Uri'], bm: ['𒆜𒆳 𒌨𒂠', 'ILLAT UR.GI₇', 'illat kalbī'] };
  const SIDE = [['○ 𒌓', '○ BABBAR', 'peṣû'], ['● 𒈪', '● GE₆', 'ṣalmu']], IF = ['𒌀𒈠', 'šum₄-ma', 'šumma'], DONE = ['𒀠𒌀', 'AL.TIL', 'qati'], NOT = ['𒉡 𒀠𒌀', 'NU AL.TIL', 'ul qati'];
  const SEEN = ['𒁶 𒌀𒋙 𒊬𒈠 𒅆𒋰', 'GIM SUMUN-šú SAR-ma IGI.TAB', 'kīma labīrišu šaṭir-ma bari'];
  const MON = { Nisan: ['𒁈', 'BÁR', 'Nisannu'], Iyar: ['𒄞', 'GU₄', 'Ayyāru'], Sivan: ['𒋞', 'SIG₄', 'Simānu'], Tamuz: ['𒋗', 'ŠU', 'Duʾūzu'], Av: ['𒉈', 'NE', 'Abu'], Elul: ['𒆥', 'KIN', 'Ulūlu'], Tishri: ['𒇯', 'DU₆', 'Tašrītu'],
    Heshvan: ['𒀳', 'APIN', 'Araḫsamnu'], Kislev: ['𒃶', 'GAN', 'Kislīmu'], Tevet: ['𒀊', 'AB', 'Ṭebētu'], Shevat: ['𒍩', 'ZÍZ', 'Šabāṭu'], Adar: ['𒊺', 'ŠE', 'Addaru'], 'Adar I': ['𒊺', 'ŠE', 'Addaru'], 'Adar II': ['𒋛𒀀', 'DIRI', 'Addaru II'] };

  /* ---------- numerals ---------- */
  function num(n) { if (!n) return NONE; const a = []; for (; n; n = Math.floor(n / 60)) a.unshift(n % 60 ? TEN[Math.floor(n % 60 / 10)] + ONE[n % 10] : NONE); while (a.length > 1 && a[a.length - 1] === NONE) a.pop(); return a.join(' '); } // like the scribes, no sign for an empty last place: 60 looks like 1
  const VAL = new Map([[NONE, 0], ...ONE.map((c, i) => [c, i]), ...TEN.map((c, i) => [c, i * 10])].filter(q => q[0]));
  const un = t => { const a = Array.from(t || ''); return a.length && a.every(c => VAL.has(c)) ? a.reduce((s, c) => s + VAL.get(c), 0) : NaN; };
  const big = n => [[Math.floor(n / 1000), '𒅆', 'LIM'], [Math.floor(n / 100) % 10, '𒈨', 'ME'], [n % 100, '', '']].filter(q => q[0]).map(q => [num(q[0]) + (q[1] && ' ' + q[1]), q[0] + (q[2] && ' ' + q[2])]);

  /* ---------- the date: Seleucid era, months by the Jewish calendar, which goes on using the Babylonian names ---------- */
  let cal = null; try { cal = new Intl.DateTimeFormat('en-u-ca-hebrew', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { /* no date then */ }
  function date(n) {
    if (!n || !cal) return null;
    const q = Object.fromEntries(cal.formatToParts(new Date(R.ymd(n).join('-') + 'T00:00Z')).map(p => [p.type, p.value])), m = MON[q.month], y = +(q.year || q.relatedYear), d = +q.day; if (!m || !y || !d) return null;
    const se = y - (['Nisan', 'Iyar', 'Sivan', 'Tamuz', 'Av', 'Elul'].includes(q.month) ? 3449 : 3450), b = big(se); // year 1 began in spring 311 BCE
    return { d, se, m: m[2], g: [`𒌗${m[0]} 𒌓 ${num(d)} 𒄰 𒈬 ${b.map(p => p[0]).join(' ')} 𒄰`, `ITI.${m[1]} U₄.${d}.KAM MU ${b.map(p => p[1]).join(' ')}.KAM`, `${m[2]} ${d}, ${se}`] };
  }

  /* ---------- one throw ---------- */
  const RE = /^(\d)(?:\+(\d))?(?:>(\d+))?:(?:-|([A-Z]+)?(\d+)([-x])(\d+|off)(\*)?)$/;
  function word(txt, t) { // [signs, transliteration, Akkadian]
    const m = RE.exec(txt), s = [], l = [], a = []; let head = m[1];
    const w = k => { s.push(W[k]); l.push(k); }, n = v => { s.push(num(+v)); l.push(v); };
    n(m[1]); if (m[2]) { w('Ù'); n(m[2]); head += ' u ' + m[2]; }
    if (m[3]) { w('GU₄'); if (m[3] === '0') { w('NU'); head += ', alpu ulla'; } else { n(m[3]); head += ', alpu ' + m[3]; } }
    if (!m[5]) { if (m[3] !== '0') { w('NU'); w('DU'); a.push('ul illak'); } }
    else {
      const b = BIRD[m[4]]; s.push(PC[t] + (b ? b[0] : '')); l.push(PC[t] + (b ? ' ' + b[1] : '')); if (b) a.push(b[2]);
      w('TA'); if (m[5] === '0') { w('ŠU'); a.push('ultu qāti'); } else { n(m[5]); a.push('ultu ' + m[5]); }
      if (m[7] === 'off') { w('È'); a.push('uṣṣi'); } else { w('EN'); n(m[7]); a.push('adi ' + m[7]); }
      if (m[8]) { w('SÙR'); a.push(', tanpaḫu'); }
      if (m[6] === 'x') { w('GAZ'); s.push(PC[1 - t]); l.push(PC[1 - t]); a.push(', ' + (t ? 'peṣâ' : 'ṣalma') + ' idâk'); }
    }
    return [s.join(' '), l.join(' '), head + (a.length ? ': ' + a.join(' ').replace(/ ,/g, ',') : '')];
  }
  function back(g) { // signs to an ordinary word; whatever cannot be read comes back as it is, and the reader of records points at it
    const k = g.trim().split(/\s+/), is = (i, w) => k[i] === W[w]; let i = 0, o = String(un(k[i++]));
    if (is(i, 'Ù')) { o += '+' + un(k[i + 1]); i += 2; }
    if (is(i, 'GU₄')) { o += '>' + (is(i + 1, 'NU') ? 0 : un(k[i + 1])); i += 2; }
    if (i === k.length || is(i, 'NU') && is(i + 1, 'DU')) return check(o + ':-');
    const p = k[i++] || '', b = Object.keys(BIRD).find(q => BIRD[q][0] === p.slice(1)) || ''; if (!PC.includes(p[0]) || p.length > 1 && !b || !is(i++, 'TA')) return g.replace(/\s+/g, '');
    const from = is(i, 'ŠU') ? 0 : un(k[i]); i++; let to; if (is(i, 'È')) { to = 'off'; i++; } else { to = is(i, 'EN') ? un(k[i + 1]) : NaN; i += 2; }
    const ros = is(i, 'SÙR') ? (i++, '*') : '', kill = is(i, 'GAZ'); return check(`${o}:${b}${from}${kill ? 'x' : '-'}${to}${ros}`);
    function check(w) { return RE.test(w) ? w : g.replace(/\s+/g, ''); }
  }

  /* ---------- a whole game ---------- */
  function sheet(x) {
    const { frames, words } = R.run(x), s = frames[frames.length - 1].s, res = R.result(s), over = s.ph === 'over', d = date(x.day);
    return { words, rows: R.rows(words), title: GAME[x.g], side: SIDE, iff: IF, seen: SEEN, date: d && d.g, day: d,
      end: [`○ ${num(res[0])} ● ${num(res[1])} ${(over ? DONE : NOT)[0]}`, `○ ${res[0]} ● ${res[1]} ${(over ? DONE : NOT)[1]}`, `peṣû ${res[0]}, ṣalmu ${res[1]}: ${(over ? DONE : NOT)[2]}`], over, res };
  }
  function write(x) {
    const q = sheet(x), note = k => x.notes && x.notes[k] ? ` {${x.notes[k].replace(/[{}]/g, ' ')}}` : '', t = R.write(x), ass = /^\[Assumptions "(.*)"\]$/m.exec(t)[1];
    return [q.title[0], ...[0, 1].map(k => SIDE[k][0] + ' ' + R.player(x, k)), ...(ass === 'default' ? [] : [IF[0] + ' ' + ass]), '', ...(note(0) ? [note(0).trim()] : []),
      ...q.rows.map((r, i) => [num(i + 1), ...r.map((c, k) => c.map(w => word(w.txt, k)[0] + note(w.b)).join(` ${SEP} `))].join(' | ').trimEnd()), '', q.end[0], SEEN[0], ...(q.date ? [q.date[0]] : [])].join('\n') + '\n';
  }
  function read(text) { // cuneiform to an ordinary record; null if there is none
    if (typeof text !== 'string' || !/^[𒁹𒈫𒐈-𒐎𒌋𒎙𒌍𒐏𒐐 ]+\|/mu.test(text)) return null;
    const notes = [], T = text.replace(/\{[^}]*\}/g, m => `\u0001${notes.push(m) - 1}\u0001`), put = t => t.replace(/\u0001(\d+)\u0001/g, (m, i) => ` ${notes[i]} `), out = [`[Board "${T.includes(GAME.bm[0].split(' ')[0]) ? 'Tablet' : 'Ur'}"]`], body = []; let i = 0;
    for (const l of T.split(/\r?\n/).map(q => q.trim())) {
      const side = SIDE.findIndex(q => l.startsWith(q[0] + ' ')), row = l.split('|');
      if (side >= 0) out.push(`[${['Light', 'Dark'][side]} "${l.slice(SIDE[side][0].length).trim()}"]`);
      else if (l.startsWith(IF[0] + ' ')) out.push(`[Assumptions "${l.slice(IF[0].length).trim()}"]`);
      else if (l.startsWith('𒌗')) { const y = /𒈬\s+(?:(\S+)\s+𒅆)?\s*(?:(\S+)\s+𒈨)?\s*(\S+)?\s*𒄰/u.exec(l), n = y && (un(y[1]) || 0) * 1000 + (un(y[2]) || 0) * 100 + (un(y[3]) || 0); if (n > 2300 && n < 2500) { const a = R.dayOf(n - 311, 3, 1); for (let k = Math.max(1, a); k < a + 430; k++) { const q = date(k); if (q && q.g[0] === l) { out.push(`[Date "${R.ymd(k).join('.')}"]`); break; } } } }
      else if (row.length > 1) { const cell = c => (c || '').split(SEP).map(w => { const a = w.split(/(\u0001\d+\u0001)/); return a.map(q => q[0] === '\u0001' ? q : q.trim() && back(q)).filter(Boolean).join(' '); }).filter(Boolean).join(' '); i++; body.push(put(`${i}. ${cell(row[1]) || (i === 1 ? '...' : '')} ${cell(row[2])}`)); }
      else if (l[0] === '\u0001') body.push(put(l));
    }
    return out.join('\n') + '\n\n' + body.join('\n') + '\n';
  }
  return { num, un, date, word, back, sheet, write, read, W, BIRD, GAME, SIDE, SEEN, DONE, NOT, MON };
})();
if (typeof module !== 'undefined') module.exports = Akk;
