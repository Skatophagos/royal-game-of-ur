/* Playing online: a lobby that lists rooms, and rooms for two with a pairing code and an optional password.
   Two carriers with the same interface:
   - Room (inside Claude): everyone who has the page open shares a "presence"; the lobby is simply the list
     of room cards people publish there
   - Mesh (any other site): direct browser-to-browser links through PeerJS. The first visitor takes a
     well-known name and keeps the list of rooms for the others; when that tab closes, another takes over.
   No server of our own in either case. A password only keeps strangers from sitting down: it is checked by the
   host as a salted hash, and is no protection for anything private. */
const Net = (() => {
  const LET = 'abcdefghjkmnpqrstuvwxyz23456789';
  const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => LET[b % LET.length]).join('');
  const inClaude = () => !!(window.claude && window.claude.use);
  const possible = () => inClaude() || !!window.Peer;
  const KEEP = () => window.UR_KEEP || 60000; // how long a seat waits for a player who dropped out
  const sha = async t => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), b => b.toString(16).padStart(2, '0')).join('');
  const myKey = code => { const k = 'ur-seat-' + code; try { let v = sessionStorage.getItem(k); if (!v) sessionStorage.setItem(k, v = rand(12)); return v; } catch (e) { return keys[code] = keys[code] || rand(12); } }, keys = {};
  const cardOk = c => c && typeof c === 'object' && /^[a-z0-9]{4}$/.test(c.code) && typeof c.name === 'string' && (c.g === 'ur' || c.g === 'bm');
  const card = c => ({ code: c.code, name: c.name.slice(0, 24), g: c.g, o: Engine.norm(c.g, c.o), lock: !!c.lock, full: !!c.full, t: +c.t || 0 }); // o: the assumptions the room plays by
  const tidy = a => { const m = new Map(); a.filter(cardOk).slice(0, 200).forEach(c => m.set(c.code, card(c))); return [...m.values()].sort((x, y) => x.full - y.full || y.t - x.t); };

  /* ---------- inside Claude ---------- */
  const Room = (() => {
    let room = null, asked = null, peers = [], me = {}, subs = new Set(), dead = false;
    const get = () => asked || (asked = Promise.race([window.claude.use('room'), new Promise(r => setTimeout(r, 12000, null))]).then(r => {
      room = r; if (!r) { asked = null; return null; }
      r.onPeers(c => { peers = c.peers; subs.forEach(f => f()); }, () => { dead = true; subs.forEach(f => f()); });
      return r;
    }));
    const put = patch => { me = { ...me, ...patch }; for (const k in me) if (me[k] == null) delete me[k]; if (room) room.presence({ ur: Object.keys(me).length ? me : null }).catch(() => {}); };
    const of = p => p && p.presence && p.presence.ur && typeof p.presence.ur === 'object' ? p.presence.ur : {};
    const myId = () => { const p = peers.find(x => x.sameTab); return p ? p.peer : ''; };
    return {
      async lobby({ rooms, status }) {
        status('try'); const r = await get(); if (!r) { status('none'); return { leave() {} }; }
        const f = () => dead ? status('none') : (status('on'), rooms(tidy(peers.map(p => of(p).r)), Math.max(1, peers.length)));
        subs.add(f); f(); return { leave() { subs.delete(f); } };
      },
      async host({ code, name, g, o, pass, status, data }) {
        if (!await get()) { status('none'); return null; }
        const salt = rand(10), r = { code, name, g, o, lock: !!pass, salt, full: false, t: Date.now(), guest: null, no: [] };
        let key = null, clock = 0, over = false; const busy = new Set();
        const show = () => put({ r: { ...r } });
        const f = async () => {
          if (over) return;
          const ask = peers.filter(p => !p.sameTab && of(p).j && of(p).j.code === code);
          if (r.guest) {
            const p = ask.find(x => x.peer === r.guest);
            if (p) { if (of(p).m) data(of(p).m); }
            else if (peers.some(x => x.peer === r.guest)) { r.guest = null; r.full = false; key = null; show(); status('wait'); } // got up and left
            else { r.guest = null; status('left'); show(); clearTimeout(clock); clock = setTimeout(() => { if (!r.guest && !over) { r.full = false; key = null; show(); status('wait'); } }, KEEP()); }
          }
          for (const p of ask) {
            const j = of(p).j, back = key && j.key === key, tag = p.peer + (j.proof || '');
            if (r.guest || busy.has(tag) || r.full && !back) continue;
            busy.add(tag);
            const good = back || !pass || j.proof === await sha([salt, code, pass, p.peer].join('|'));
            if (over || r.guest) return;
            if (!good) { r.no = [...r.no, tag.slice(0, 80)].slice(-6); show(); continue; }
            busy.delete(tag); clearTimeout(clock); r.guest = p.peer; r.full = true; key = String(j.key); show(); status('on', !back); if (of(p).m) data(of(p).m);
          }
        };
        subs.add(f); show(); status('wait'); f();
        return { send: m => put({ m }), card: c => { Object.assign(r, c); show(); }, close() { over = true; clearTimeout(clock); subs.delete(f); put({ r: null, m: null }); } };
      },
      async join({ code, pass, status, data }) {
        if (!await get()) { status('none'); return null; }
        let over = false, on = false, proof = null, t0 = Date.now(), tick = 0, asking = false, seat = ''; const key = myKey(code);
        const end = s => { if (over) return; over = true; clearInterval(tick); subs.delete(f); put({ j: null, m: null }); status(s); };
        const f = async () => {
          if (over) return;
          if (dead) return end('none');
          const id = myId(), h = peers.find(p => !p.sameTab && of(p).r && of(p).r.code === code), r = h && of(h).r, age = Date.now() - t0;
          if (!r) { if (seat && peers.some(p => p.peer === seat)) return end('gone'); if (on) { on = false; t0 = Date.now(); status('left'); } else if (age > 6000) end(proof === null && !asking ? 'nocode' : 'gone'); return; }
          if (r.guest === id && id) { if (!on) { on = true; seat = h.peer; status('on'); } if (of(h).m) data(of(h).m); return; }
          on = false;
          if (r.lock && !pass && !r.full) return end('needpw');
          if (!asking && id) { asking = true; proof = r.lock && pass ? await sha([r.salt, code, pass, id].join('|')) : ''; if (!over) put({ j: { code, key, proof } }); return; }
          if (proof && Array.isArray(r.no) && r.no.includes((id + proof).slice(0, 80))) return end('badpw');
          if (age > 4500) { if (r.full) end('full'); else if (r.lock && !proof) end('needpw'); else if (age > 12000) end('nocode'); }
        };
        subs.add(f); tick = setInterval(f, 500); f();
        return { send: m => { if (!over) put({ m }); }, card() {}, close() { if (!over) { over = true; clearInterval(tick); subs.delete(f); put({ j: null, m: null }); } } };
      }
    };
  })();

  /* ---------- everywhere else ---------- */
  const Mesh = (() => {
    const opts = () => window.UR_PEER || {}, rid = c => 'ur20sq2-' + c;
    const DOWN = ['network', 'server-error', 'socket-error', 'socket-closed', 'browser-incompatible'];
    const revive = (p, ok) => p.on('disconnected', () => setTimeout(() => { if (ok() && !p.destroyed && p.disconnected) p.reconnect(); }, 1500));
    const pulse = (list, lost) => setInterval(() => { for (const x of list()) { if (Date.now() - x.heard > 15000) lost(x); else if (x.c.open) x.c.send({ ping: 1 }); } }, 3000);
    const all = new Set(); addEventListener('pagehide', () => all.forEach(p => p.destroy()));
    /* Can this browser connect to another one at all? VPNs, company networks and strict privacy settings can rule it out; then not a
       single address turns up. Such a browser must not become the keeper of the lobby, because nobody could reach it. */
    let known = null;
    const able = () => known || (known = new Promise(ok => {
      let pc; const end = v => { if (pc) { pc.onicecandidate = null; pc.close(); pc = null; } ok(v); };
      try {
        pc = new RTCPeerConnection(opts().config || { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
        pc.onicecandidate = e => { if (e.candidate && e.candidate.candidate) end(true); else if (!e.candidate) end(false); };
        pc.createDataChannel('x'); pc.createOffer().then(o => pc && pc.setLocalDescription(o)).catch(() => end(false)); setTimeout(end, 5000, false);
      } catch (e) { end(false); }
    }));
    const mk = (...a) => { const p = new window.Peer(...a); all.add(p); p.on('close', () => all.delete(p)); return p; };

    let mine = null, repost = () => {}; // the card of the room this page hosts
    return {
      async lobby({ rooms, status }) {
        const LOB = 'ur20sq2-lobby'; // the same for every copy of the page, wherever it is hosted; raise the 2 here and in rid() when the messages change
        let on = true, lead = null, me = null, up = null, folk = new Set(), clock = 0, beat = 0, miss = 0;
        const again = ms => { clearTimeout(clock); if (on) clock = setTimeout(elect, ms); };
        const drop = () => { for (const p of [lead, me]) if (p) p.destroy(); lead = me = up = null; folk = new Set(); };
        const list = () => tidy([mine, ...[...folk].map(x => x.card)].filter(Boolean));
        const tell = () => { if (!lead) return; const r = list(), n = folk.size + 1; folk.forEach(x => { if (x.c.open) x.c.send({ rooms: r, n }); }); rooms(r, n); };
        repost = () => { if (lead) tell(); else if (up && up.c.open) up.c.send({ card: mine }); };
        function elect() { // try to become the one who keeps the list
          if (!on) return; drop(); status(miss > 1 ? 'fail' : 'try'); // after two failed attempts say so, and keep trying
          const p = mk(LOB, opts()); let ok = false;
          p.on('open', () => { if (ok) return; ok = true; miss = 0; lead = p; status('on'); tell(); });
          p.on('connection', c => { const x = { c, card: null, heard: Date.now() };
            c.on('open', () => { if (folk.size > 60) return c.close(); folk.add(x); tell(); });
            c.on('data', d => { x.heard = Date.now(); if (d && 'card' in d) { x.card = cardOk(d.card) ? card(d.card) : null; tell(); } });
            c.on('close', () => { if (folk.delete(x)) tell(); }); });
          p.on('error', e => { if (!on) return; if (e.type === 'unavailable-id') { p.destroy(); visit(); } else if (DOWN.includes(e.type) && !ok) { p.destroy(); status('fail'); again(6000); } });
          revive(p, () => on && lead === p);
        }
        function visit() { // somebody else keeps the list
          if (!on) return; const p = me = mk(opts()); let live = false;
          const lost = () => { if (me === p) { if (!live) miss++; p.destroy(); me = up = null; again(300 + Math.random() * 1500); } };
          setTimeout(() => { if (!live) lost(); }, 9000);
          p.on('open', () => { if (up) return; const c = p.connect(LOB, { reliable: true }); up = { c, heard: Date.now() };
            c.on('open', () => { live = true; miss = 0; up.heard = Date.now(); status('on'); c.send({ card: mine }); });
            c.on('data', d => { if (up) up.heard = Date.now(); if (d && Array.isArray(d.rooms)) rooms(tidy(d.rooms), +d.n || 1); });
            c.on('close', lost); });
          p.on('error', e => { if (e.type === 'peer-unavailable' || !live) lost(); });
        }
        beat = pulse(() => lead ? [...folk] : up && up.c.open ? [up] : [], x => { x.c.close(); if (folk.delete(x)) tell(); });
        status('try'); able().then(yes => { if (!on) return; if (yes) elect(); else status('blocked'); });
        return { leave() { on = false; clearTimeout(clock); clearInterval(beat); repost = () => {}; drop(); } };
      },
      async host({ code, name, g, o, pass, status, data }) {
        const p = mk(rid(code), opts()); let conn = null, last = null, key = null, clock = 0, over = false;
        const show = c => { mine = { ...mine, ...c }; repost(); };
        const left = x => { if (over || conn !== x) return; conn = null; x.c.close(); status('left'); clearTimeout(clock); clock = setTimeout(() => { if (!conn && !over) { key = null; show({ full: false }); status('wait'); } }, KEEP()); };
        const no = (c, why, ms = 0) => setTimeout(() => { if (c.open) c.send({ no: why }); setTimeout(() => c.close(), 500); }, ms);
        p.on('open', () => { if (mine) return repost(); mine = { code, name, g, o, lock: !!pass, full: false, t: Date.now() }; repost(); status('wait'); });
        p.on('connection', c => {
          const x = { c, heard: Date.now(), nonce: rand(16), key: '' };
          const seat = back => { const old = conn; conn = x; if (old && old !== x) old.c.close(); key = x.key; clearTimeout(clock); c.send({ ok: 1 }); show({ full: true }); status('on', !back); if (last) c.send({ m: last }); };
          c.on('data', async d => {
            x.heard = Date.now(); if (over || !d || d.ping) return;
            if (conn === x) { if (d.bye) { conn = null; key = null; x.c.close(); show({ full: false }); status('wait'); } else if (d.m) data(d.m); return; }
            if (d.hi) { x.key = String(d.key); if (key && x.key === key) seat(true); else if (key) no(c, 'full'); else if (pass) c.send({ ask: x.nonce }); else seat(false); }
            else if (d.proof) { const good = d.proof === await sha([x.nonce, code, pass, ''].join('|')); if (key) no(c, 'full'); else if (good) seat(false); else no(c, 'badpw', 700); }
          });
          c.on('close', () => left(x));
        });
        const beat = pulse(() => conn ? [conn] : [], left);
        revive(p, () => !over);
        p.on('error', e => { if (over) return; if (e.type === 'unavailable-id' && !mine) { close(); status('taken'); } else if (DOWN.includes(e.type) && !mine) { close(); status('fail'); } });
        const close = () => { over = true; clearTimeout(clock); clearInterval(beat); mine = null; repost(); if (conn && conn.c.open) conn.c.send({ no: 'gone' }); setTimeout(() => p.destroy(), 300); };
        return { send: m => { last = m; if (conn && conn.c.open) conn.c.send({ m }); }, card: show, close };
      },
      async join({ code, pass, status, data }) {
        const p = mk(opts()), key = myKey(code); let x = null, last = null, on = false, been = false, over = false, tries = 0, clock = 0;
        const close = () => { if (over) return; over = true; clearTimeout(clock); clearInterval(beat); if (on && x && x.c.open) x.c.send({ bye: 1 }); setTimeout(() => p.destroy(), 300); };
        const end = s => { if (!over) { close(); status(s); } };
        const retry = () => { if (over) return; if (!been) return end('nocode'); if (tries++ > 12) return end('gone'); clearTimeout(clock); clock = setTimeout(call, 2500); };
        const lost = y => { if (over || x !== y) return; x = null; y.c.close(); if (on) { on = false; status('left'); } retry(); };
        function call() {
          if (over || x && x.c.open) return;
          const c = p.connect(rid(code), { reliable: true }), y = x = { c, heard: Date.now() };
          c.on('open', () => { y.heard = Date.now(); c.send({ hi: 1, key }); });
          c.on('data', async d => {
            y.heard = Date.now(); if (over || x !== y || !d || d.ping) return;
            if (d.ok) { on = been = true; tries = 0; status('on'); if (last) c.send({ m: last }); }
            else if (d.ask) { if (!pass) end('needpw'); else c.send({ proof: await sha([d.ask, code, pass, ''].join('|')) }); }
            else if (d.no) end(['full', 'badpw', 'gone'].includes(d.no) ? d.no : 'nocode');
            else if (d.m && on) data(d.m);
          });
          c.on('close', () => lost(y));
        }
        const beat = pulse(() => x && x.c.open ? [x] : [], lost);
        p.on('open', () => { if (!x) call(); });
        revive(p, () => !over);
        p.on('error', e => { if (e.type === 'peer-unavailable') { x = null; retry(); } else if (!been && DOWN.includes(e.type)) end('fail'); });
        setTimeout(() => { if (!been && !over) end('nolink'); }, 15000); // the room answered the matching service, but no connection came about
        return { send: m => { last = m; if (on && x && x.c.open) x.c.send({ m }); }, card() {}, close };
      }
    };
  })();
  const via = () => inClaude() ? Room : Mesh;
  return { newCode: () => rand(4), possible, inClaude, lobby: o => via().lobby(o), host: o => via().host(o), join: o => via().join(o) };
})();
