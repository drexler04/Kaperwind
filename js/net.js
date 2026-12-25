// Mehrspieler. Das Handy, das eröffnet ("host"), rechnet das Spiel; der Gast schickt Befehle und zeigt an.
// Beide senden nur "aktuellen Stand" mit laufenden Nummern, verlorene Nachrichten schaden also nicht.
// Zwei Wege: im claude.ai-Artefakt der Raum der Plattform, auf eigener Webseite WebRTC über PeerJS.
const Net = (() => {
  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', KEYS = Object.keys(TYPES);
  const inArtifact = () => !!window.claude?.use || /(^|\.)claude(usercontent)?\.(ai|com)$/.test(location.hostname);
  const r2 = v => Math.round(v * 100) / 100, num = v => typeof v === 'number' && isFinite(v) ? v : 0;
  let link = null, role = null, code = '', heard = 0, started = false, sendT = 0, beat = 0, attempt = 0;
  let round = 0, again = [0, 0], events = [], evNo = 0, cmds = [], cmdNo = 0, ack = 0, seen = 0, ended = 0;
  const $ = id => document.getElementById(id), err = t => { $('fErr').textContent = t; };

  /* ---- Verbindung ---- */
  const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
  async function openRoom(c, r) {
    const room = await timeout(Promise.resolve(window.claude?.use?.('room')), 15000).catch(() => null); if (!room) throw new Error('room');
    let ch; for (let i = 0; ; i++) { try { ch = await room.join('kw-' + c.toLowerCase()); break; } catch (e) { if (i > 3 || e?.code === 'not_permitted' || e?.code === 'not_granted') throw new Error('room'); await new Promise(z => setTimeout(z, 1200)); } }
    let mate = null; const me = {}; let last = null;
    const off = ch.onPeers(({ peers }) => {
      const want = r === 'h' ? 'g' : 'h', p = peers.find(p => p.peer === mate) || (mate ? null : peers.find(p => !p.sameTab && p.presence.r === want));
      if (!p) return; if (r === 'g' && p.presence.mate && !peers.some(q => q.sameTab && q.peer === p.presence.mate)) { if (!started) fail('full'); return; }
      if (mate !== p.peer) { mate = p.peer; if (r === 'h') { me.mate = mate; ch.presence({ mate }); } }
      const s = p.presence.s; if (s && s !== last) { last = s; receive(s); }
    }, () => fail('lost'));
    ch.presence({ r, s: { hi: 1 } }); return { send: s => { ch.presence({ s }).catch(() => {}); }, close() { off(); setTimeout(() => ch.leave().catch(() => {}), 250); } };
  }
  const script = src => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('lib')); document.head.append(s); });
  async function openPeer(c, r) {
    await script('js/lib/peerjs.min.js');
    const peer = r === 'h' ? new Peer('kaperwind-' + c.toLowerCase(), window.KAPER_PEER || {}) : new Peer(window.KAPER_PEER || {}); let conn = null, shut = false;
    const use = k => { conn = k; k.on('data', receive); k.on('close', () => { if (!shut && conn === k) { conn = null; receive({ bye: 1 }); } }); };
    try {
      await timeout(new Promise((ok, no) => { peer.on('open', ok); peer.on('error', no); }), 15000);
      peer.on('disconnected', () => { if (!shut && !peer.destroyed) setTimeout(() => { try { if (!shut) peer.reconnect(); } catch {} }, 1500); });
      if (r === 'h') peer.on('connection', k => { if (conn) { k.on('open', () => { k.send({ full: 1 }); setTimeout(() => k.close(), 500); }); return; } k.on('open', () => use(k)); });
      else { const k = peer.connect('kaperwind-' + c.toLowerCase(), { reliable: true }); await timeout(new Promise((ok, no) => { k.on('open', ok); k.on('error', no); peer.on('error', no); }), 20000); use(k); }
    } catch (e) { shut = true; peer.destroy(); throw e; }
    return { send: s => { if (conn?.open && conn.bufferSize < 20) conn.send(s); }, close() { shut = true; setTimeout(() => peer.destroy(), 250); } };
  }
  async function connect(r, c) {
    leave(); const id = ++attempt; role = r; code = c; err(''); reset();
    $('fPick').hidden = true; $('fWait').hidden = false; $('bInvite').hidden = true; $('fHow').textContent = ''; $('fCode').textContent = ''; $('fText').textContent = r === 'h' ? 'Hafen wird vorbereitet …' : 'Suche das Spiel ' + c + ' …';
    try {
      const l = await (inArtifact() ? openRoom : openPeer)(c, r); if (id !== attempt) { l.close(); return; } link = l;
      if (r === 'h') { $('fText').textContent = 'Warte auf deinen Freund. Dein Code:'; $('fCode').textContent = c; $('bInvite').hidden = inArtifact(); $('fHow').textContent = inArtifact() ? 'Dein Freund öffnet dieselbe Seite, tippt auf „Gegen einen Freund“ und gibt den Code ein. Lass das Spiel solange offen.' : 'Schick den Link und kehre danach gleich hierher zurück. Das Spiel muss offen bleiben.'; }
      else { link.send({ hi: 1 }); setTimeout(() => { if (id === attempt && !started) fail('none'); }, 15000); }
    } catch (e) {
      if (id !== attempt) return; if (r === 'h' && e?.type === 'unavailable-id') { host(); return; }
      fail(e?.message === 'room' ? 'room' : e?.type === 'peer-unavailable' ? 'none' : 'net');
    }
  }
  function fail(why) {
    if (started) { if (why === 'lost') heard = -1e9; return; } leave(); $('fPick').hidden = false; $('fWait').hidden = true;
    err({ room: 'Hier klappt die Verbindung nicht. Ihr müsst beide bei Claude angemeldet sein und Zugriff auf diese Seite haben.', none: 'Unter diesem Code wartet gerade niemand. Prüfe den Code und ob das Spiel beim Freund noch offen ist.', full: 'In diesem Spiel sind schon zwei Kapitäne.' }[why] || 'Keine Verbindung. Prüfe das Internet und versucht es im selben WLAN.');
  }
  function reset() { started = false; round = 0; again = [0, 0]; events = []; evNo = 0; cmds = []; cmdNo = 0; ack = 0; seen = 0; ended = 0; heard = 0; }
  function leave() { attempt++; if (link) { link.send({ bye: 1 }); link.close(); } link = null; role = null; started = false; $('lost').hidden = true; HOOK.tell = HOOK.shot = null; }
  const host = () => connect('h', Array.from({ length: 4 }, () => ABC[Math.random() * ABC.length | 0]).join(''));

  /* ---- Runde ---- */
  function startRound() { round++; started = true; events = []; ended = 0; begin(null, 'host'); HOOK.tell = (t, s) => event('m', t, s || 0); HOOK.shot = (s, e, n) => event('s', s.id, e.id, n); say('Dein Freund ist da. Anker lichten!'); }
  function event(...a) { events.push([++evNo, now, ...a]); }
  const other = s => s ? 3 - s : 0;

  function snapshot() {
    events = events.filter(e => now - e[1] < (e[2] === 'm' ? 3 : 1.3)).slice(-36);
    return { n: round, b: ++beat, k: ack, t: r2(G.t), g: Math.floor(G.gold[2]), c: r2(G.cool[2]), p: [Math.floor(G.pts[1]), Math.floor(G.pts[2])], u: [G.sunk[1], G.sunk[2]], q: G.queue[2].map(q => [KEYS.indexOf(q.type), r2(q.t)]),
      s: G.ships.map(s => [s.id, KEYS.indexOf(s.type), s.side, r2(s.x), r2(s.y), r2(s.a % 6.283185), r2(s.v), Math.ceil(s.hp), s.side === 2 ? (s.target ? s.target.id : s.path.length ? 'm' : 0) : 0]),
      w: G.towers.map(t => Math.ceil(t.hp)), o: G.ports.map(p => [p.own, p.by || 0, r2(p.cap)]), x: G.crates.map(c => [r2(c.x), r2(c.y), Math.ceil(c.t)]), e: events.map(([n, , ...a]) => [n, ...a]), f: G.over ? G.res : 0 };
  }
  function receive(m) {
    if (!m || typeof m !== 'object' || !role) return;
    if (m.full) { fail('full'); return; } if (m.bye) { if (started) { if (mode === 'end') { $('bAgain').disabled = false; $('bAgain').textContent = 'Zum Hauptmenü'; $('bLeave').hidden = true; $('endP').textContent = 'Dein Freund hat das Spiel verlassen.'; leave(); } else { leave(); G.over = true; HOOK.won(1, 'left'); } } return; }
    heard = performance.now(); if (role === 'h') fromGuest(m); else if (m.n) fromHost(m);
  }
  function fromGuest(m) {
    if (!started) { startRound(); return; } again[1] = num(m.a); if (Array.isArray(m.c)) for (const c of m.c.slice(0, 40)) { if (!Array.isArray(c) || c[0] !== ack + 1) continue; ack = c[0]; if (m.n === round) command(c.slice(1)); }
    if (G.over && again[0] === round && again[1] === round) startRound();
  }
  // Befehle des Gastes prüfen, bevor sie gelten
  function command([k, a, b, c]) {
    if (G.over) return; const ships = ids => Array.isArray(ids) ? fleet(2).filter(s => ids.includes(s.id)) : [];
    if (k === 'm') { const s = ships(a); if (s.length) orderMove(s, Math.max(2, Math.min(N - 2, num(b))), Math.max(2, Math.min(N - 2, num(c)))); }
    else if (k === 'a') { const e = enemiesOf(2).find(e => e.id === b); if (e) orderAttack(ships(a), e); }
    else if (k === 'b' && KEYS[a]) build(2, KEYS[a]); else if (k === 'f') broadside(2, fleet(2)); else if (k === 'q') finish(1, 'quit');
  }
  // Gast: Stand übernehmen, Seiten vertauschen, damit jeder sich selbst blau sieht
  function fromHost(m) {
    if (m.n !== round) { if (m.f) return; round = m.n; started = true; ended = 0; cmds = []; begin(null, 'guest'); G.ships = []; G.ports.forEach(p => { p.side = other(p.side); p.own = other(p.own); }); G.towers.forEach(t => { t.side = other(t.side); }); seen = 0; apply(m, true); pick(fleet(1).map(s => s.id)); const f = focus(); if (f) { cam.x = isoX(f.x, f.y); cam.y = isoY(f.x, f.y); } say('Verbunden. Anker lichten!'); return; }
    apply(m, false);
  }
  function apply(m, first) {
    if (num(m.b) <= beat && !first) return; beat = num(m.b); cmds = cmds.filter(c => c[0] > m.k); const free = !cmds.length;
    G.t = num(m.t); G.gold[1] = num(m.g); G.cool[1] = num(m.c); G.pts = [0, num(m.p[1]), num(m.p[0])]; G.sunk = [0, num(m.u[1]), num(m.u[0])]; if (free) G.queue[1] = m.q.map(([i, t]) => ({ type: KEYS[i] || 'sloop', t: num(t), T: TYPES[KEYS[i] || 'sloop'].time }));
    const ids = new Set(), fresh = [];
    for (const [id, ty, side, x, y, a, v, hp, o] of m.s) {
      ids.add(id); let s = G.ships.find(s => s.id === id);
      if (!s) { const type = KEYS[ty]; if (!type || hp <= 0) continue; s = { id, type, side: other(side), x: num(x), y: num(y), a: num(a), v: 0, hp, max: TYPES[type].hp, path: [], target: null, sink: 0, ph: Math.random() * 6 }; G.ships.push(s); fresh.push(s); }
      if (s.hp > 0 && hp <= 0) { HOOK.sound('boom', s); for (let i = 0; i < 8; i++) smoke(s.x + rnd(-.4, .4), s.y + rnd(-.4, .4), rnd(.1, .8), i % 2 ? 'smoke' : 'fire', rnd(.6, 1.4)); }
      s.tx = num(x); s.ty = num(y); s.ta = num(a); s.v = num(v); s.hp = num(hp); s.o = o;
    }
    G.ships = G.ships.filter(s => ids.has(s.id) || (s.hp <= 0 && s.sink < 3)); if (!first) fresh.forEach(s => s.side === 1 && HOOK.born(s));
    m.w.forEach((h, i) => { const t = G.towers[i]; if (!t) return; if (t.hp > 0 && h <= 0 && !first) { HOOK.sound('boom', t, 1.4); for (let j = 0; j < 14; j++) smoke(t.x + rnd(-.5, .5), t.y + rnd(-.5, .5), rnd(0, 1.1), j % 3 ? 'smoke' : 'fire', rnd(.8, 2)); } t.hp = num(h); });
    const find = id => G.ships.find(s => s.id === id && s.hp > 0) || G.towers.find(t => t.id === id && t.hp > 0) || null;
    if (free) for (const s of G.ships) if (s.side === 1) { if (s.o === 'm') s.target = null; else { s.target = s.o ? find(s.o) : null; s.path = []; } }
    m.o.forEach(([o, b, c], i) => { const p = G.ports[i]; if (p) { p.own = other(o); p.by = other(b); p.cap = num(c); } });
    G.crates = m.x.map(([x, y, t]) => ({ x: num(x), y: num(y), t: num(t) }));
    for (const [n, k, a, b, c] of m.e) { if (n <= seen) continue; seen = n; if (first) continue; if (k === 'm') { say(String(a).slice(0, 90)); if (b) sound(String(b)); } else if (k === 's') { const s = find(a), e = find(b); if (s && e) shoot(s, e, Math.max(1, Math.min(16, num(c)))); } }
    if (m.f && !ended) { ended = 1; G.over = true; HOOK.won(m.f[0] ? other(m.f[0]) : 0, m.f[1]); }
  }

  /* ---- je Bild ---- */
  function step(dt) {
    const quiet = performance.now() - heard > 3500 && mode !== 'end'; if ($('lost').hidden === quiet) $('lost').hidden = !quiet;
    if (role === 'h') { if (!quiet || G.over) tick(dt); if ((sendT -= dt) <= 0) { sendT = .1; link?.send(snapshot()); } return; }
    if (!quiet && !G.over) { G.t = Math.max(0, G.t - dt); const q = G.queue[1][0]; if (q) q.t = Math.max(0, q.t - dt); G.cool[1] = Math.max(0, G.cool[1] - dt); }
    const k = 1 - Math.exp(-dt * 9);
    for (const s of G.ships) { if (s.hp <= 0) { s.sink += dt; continue; } if (!quiet) { s.tx += Math.cos(s.ta) * s.v * dt; s.ty += Math.sin(s.ta) * s.v * dt; } const far = Math.hypot(s.tx - s.x, s.ty - s.y) > 4; s.x += (s.tx - s.x) * (far ? 1 : k); s.y += (s.ty - s.y) * (far ? 1 : k); s.a += angDiff(s.ta, s.a) * k; shipFx(s, dt); }
    for (const t of G.towers) if (t.hp <= 0 && Math.random() < dt * 1.5) smoke(t.x, t.y, .3, 'smoke', 1.8);
    stepFx(dt); if ((sendT -= dt) <= 0) { sendT = .1; link?.send({ n: round, b: ++sent, c: cmds, a: again[0] }); }
  }
  let sent = 0;
  const cmd = (...a) => { cmds.push([++cmdNo, ...a]); if (cmds.length > 30) cmds.shift(); sendT = 0; };

  /* ---- Befehle aus der Bedienung, egal wer rechnet ---- */
  function act(k, a, b) {
    if (G.net !== 'guest') return k === 'm' ? orderMove(a, b.x, b.y) : k === 'a' ? orderAttack(a, b) : k === 'b' ? build(1, a) : k === 'f' ? broadside(1, fleet(1)) : null;
    if (k === 'm') { a.forEach(s => { s.target = null; s.path = [b]; }); cmd('m', a.map(s => s.id), r2(b.x), r2(b.y)); }
    else if (k === 'a') { a.forEach(s => { s.target = b; s.path = []; }); cmd('a', a.map(s => s.id), b.id); }
    else if (k === 'b') { const T = TYPES[a]; if (G.gold[1] < T.cost) return 'gold'; if (fleet(1).length + G.queue[1].length >= MAXSHIPS) return 'full'; G.gold[1] -= T.cost; G.queue[1].push({ type: a, t: T.time, T: T.time }); cmd('b', KEYS.indexOf(a)); return 'ok'; }
    else if (k === 'f') { if (G.cool[1] > 0) return 'cool'; if (!fleet(1).some(s => inRange(s, RANGE * 1.15))) return 'none'; G.cool[1] = 14; cmd('f'); return 'ok'; }
    else if (k === 'q') cmd('q');
  }
  function rematch() { again[0] = round; if (role === 'h' && again[1] === round) startRound(); }

  /* ---- Einladen ---- */
  const url = () => location.href.split('#')[0] + '#kw-' + code.toLowerCase();
  const clean = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  function wire() {
    const open = () => { $('fPick').hidden = false; $('fWait').hidden = true; err(''); show('friend'); };
    $('bFriend').onclick = () => { audio(); open(); }; $('bHost').onclick = () => { audio(); host(); };
    $('code').oninput = e => { e.target.value = clean(e.target.value); };
    $('fJoin').onsubmit = e => { e.preventDefault(); audio(); const c = clean($('code').value); $('code').blur(); if (c.length < 4) err('Der Code hat vier Zeichen.'); else connect('g', c); };
    $('bBack').onclick = () => { const waiting = !$('fWait').hidden; leave(); if (waiting) open(); else show('title'); };
    $('bLost').onclick = () => { leave(); demo(); show('title'); };
    $('bInvite').onclick = async () => { const text = 'Komm zur Seeschlacht in Kaperwind! Code: ' + code; try { if (navigator.share) await navigator.share({ title: 'Kaperwind', text, url: url() }); else { await navigator.clipboard.writeText(url()); $('bInvite').textContent = 'Link kopiert'; } } catch (e) { if (e?.name !== 'AbortError') $('fHow').textContent = url(); } };
    const h = /^#kw-([a-z0-9]{4})$/i.exec(location.hash); if (h) { open(); $('code').value = clean(h[1]); }
    addEventListener('pagehide', () => link?.send({ bye: 1 }));
  }
  return { get on() { return !!link; }, act, step, leave, rematch, wire, snapshot };
})();
