// Mehrspieler für zwei bis fünf Handys. Das Handy, das eröffnet ("host"), rechnet das Spiel für alle;
// die Gäste schicken Befehle und zeigen an. Gesendet wird immer der ganze aktuelle Stand mit laufenden
// Nummern, verlorene Nachrichten schaden also nicht.
// Zwei Wege: im claude.ai-Artefakt der Raum der Plattform, auf eigener Webseite WebRTC über PeerJS.
const Net = (() => {
  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', KEYS = Object.keys(TYPES), GONE = 20000;
  const inArtifact = () => !!window.claude?.use || /(^|\.)claude(usercontent)?\.(ai|com)$/.test(location.hostname);
  const r2 = v => Math.round(v * 100) / 100, num = v => typeof v === 'number' && isFinite(v) ? v : 0, int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(num(v))));
  const pack = v => Array.isArray(v) ? v.map(pack) : r2(v), nums = v => Array.isArray(v) ? v.slice(0, 20).map(nums) : num(v); // Zusatzwerte der Levelregeln
  const nick = s => String(s ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 12), myName = () => nick($('nick').value) || 'Kapitän';
  const err = t => { $('fErr').textContent = t; if (t) $('fErr').scrollIntoView({ block: 'nearest' }); };
  let link = null, role = null, code = '', heard = 0, started = false, sendT = 0, beat = 0, attempt = 0, round = 0, sent = 0, events = [], evNo = 0;
  let members = new Map(), left = new Set(), lobby = 'duel', seatSel = 0, again = 0;                    // Gastgeber
  let me = 0, cmds = [], cmdNo = 0, seen = 0, ended = 0, lastBeat = 0, askedAgain = 0;  // Gast
  let until = 0, origin = 'title', duo = false; // Team: so lange suchen, wohin „Zurück“ führt, ob der Mitspieler in dieser Runde dabei war

  /* ---- Verbindung: send(stand, plätze) und receive(nachricht, absender bzw. mein Platz) ---- */
  const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
  async function openRoom(c, r) {
    const room = await timeout(Promise.resolve(window.claude?.use?.('room')), 15000).catch(() => null); if (!room) throw new Error('room');
    let ch; for (let i = 0; ; i++) { try { ch = await room.join('kw-' + c.toLowerCase()); break; } catch (e) { if (i > 3 || e?.code === 'not_permitted' || e?.code === 'not_granted') throw new Error('room'); await new Promise(z => setTimeout(z, 1200)); } }
    const last = new Map(); let hostId = null;
    const off = ch.onPeers(({ peers }) => {
      if (r === 'h') { for (const p of peers) if (!p.sameTab && p.presence.r === 'g' && p.presence.s && last.get(p.peer) !== p.presence.s) { last.set(p.peer, p.presence.s); receive(p.presence.s, p.peer); } return; }
      const p = peers.find(p => p.peer === hostId) || (hostId ? null : peers.find(p => !p.sameTab && p.presence.r === 'h')); if (!p) return; hostId = p.peer;
      const s = p.presence.s, my = peers.find(q => q.sameTab)?.peer, seat = p.presence.m?.[my]; if (!s || last.get('h') === s) return; last.set('h', s);
      if (s.bye) receive(s, 0); else if (seat) receive(s, seat); else if (s.free === 0) receive({ full: 1 }, 0);
    }, () => { heard = -1e9; if (!started) fail('net'); });
    ch.presence({ r }); return { send(s, seats) { ch.presence(seats ? { s, m: seats } : { s }).catch(() => {}); }, close() { off(); setTimeout(() => ch.leave().catch(() => {}), 250); } };
  }
  const script = src => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('lib')); document.head.append(s); });
  // Gast sucht den Gastgeber, bei einem Fehlschlag noch ein zweites Mal. Hat der Gastgeber geantwortet und es klappt trotzdem nicht,
  // kommen die Handys nicht direkt zueinander (Fehler 'direkt', etwa Gäste-WLAN oder VPN)
  async function reach(peer, id) {
    for (let i = 0; ; i++) {
      const k = peer.connect(id, { reliable: true }), found = () => !!k?.peerConnection?.remoteDescription; if (!k) throw new Error('dienst'); let hit = false;
      const look = setInterval(() => { if (!hit && found() && role === 'g' && id.endsWith(code.toLowerCase())) { hit = true; $('fText').textContent = 'Spiel gefunden. Verbinde die Handys …'; } }, 300);
      try { await timeout(new Promise((ok, no) => { k.on('open', ok); k.on('error', no); peer.on('error', no); }), 12000); return k; }
      catch (e) { hit ||= found(); try { k.close(); } catch {} if (i || peer.destroyed) throw hit ? new Error('direkt') : e.message === 'timeout' ? new Error('still') : e; await new Promise(z => setTimeout(z, 2000)); if (peer.destroyed) throw e; if (peer.disconnected) await new Promise(z => setTimeout(z, 2000)); }
      finally { clearInterval(look); }
    }
  }
  // Kommen die Handys nicht direkt zueinander, leitet ein Server die verschlüsselten Daten weiter (TURN). Open Relay ist kostenlos,
  // Adresse und Schlüssel sind dort für alle veröffentlicht: https://www.metered.ca/tools/openrelay/ . Der Zugang gilt einen Tag.
  const RELAY = { host: 'staticauth.openrelay.metered.ca', key: 'openrelayprojectsecret' };
  async function servers() {
    const stun = { urls: 'stun:stun.l.google.com:19302' }, R = window.KAPER_RELAY || RELAY;
    try {
      const E = new TextEncoder(), username = Math.floor(Date.now() / 1000) + 86400 + ':kaperwind', k = await crypto.subtle.importKey('raw', E.encode(R.key), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
      const credential = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, E.encode(username)))));
      return [stun, { urls: R.urls || ['turn:' + R.host + ':80', 'turn:' + R.host + ':443', 'turns:' + R.host + ':443?transport=tcp'], username, credential }];
    } catch { return [stun]; }
  }
  // Gastgeber: zeigt, dass gerade jemand beitritt, und ob es klappt
  function knock(k) {
    if (started) return; const n = attempt, tell = t => { if (n === attempt && !started) $('fHow').textContent = t; };
    tell('Jemand will beitreten. Verbinde die Handys …');
    const late = setTimeout(() => tell('Jemand wollte beitreten, aber die Handys kommen nicht zueinander. Lass das Spiel offen. Seid ihr im selben WLAN, soll dein Freund auf mobile Daten wechseln und noch einmal beitreten.'), 14000); k.on('open', () => { clearTimeout(late); tell(''); });
  }
  async function openPeer(c, r) {
    const [iceServers] = await Promise.all([servers(), script('js/lib/peerjs.min.js')]), opt = { config: { iceServers }, ...window.KAPER_PEER };
    const peer = r === 'h' ? new Peer('kaperwind-' + c.toLowerCase(), opt) : new Peer(opt), conns = new Map(); let shut = false;
    const use = k => { conns.set(k.peer, k); k.on('data', d => { if (r === 'h') receive(d, k.peer); else receive(d, num(d?.me)); }); k.on('close', () => { if (!shut && conns.get(k.peer) === k) { conns.delete(k.peer); receive({ bye: 2 }, k.peer); } }); };
    try {
      await timeout(new Promise((ok, no) => { peer.on('open', ok); peer.on('error', no); }), 15000).catch(e => { throw e.message === 'timeout' ? new Error('dienst') : e; });
      peer.on('disconnected', () => { if (!shut && !peer.destroyed) setTimeout(() => { try { if (!shut) peer.reconnect(); } catch {} }, 1500); });
      if (r === 'h') peer.on('connection', k => { knock(k); k.on('open', () => use(k)); });
      else use(await reach(peer, 'kaperwind-' + c.toLowerCase()));
    } catch (e) { shut = true; peer.destroy(); throw e; }
    return { send(s, seats) { for (const [id, k] of conns) { if (!k.open || k.bufferSize > 15) continue; if (!seats || s.bye) k.send(s); else if (seats[id]) k.send({ ...s, me: seats[id] }); else if (s.free === 0) k.send({ full: 1 }); } }, close() { shut = true; setTimeout(() => peer.destroy(), 250); } };
  }
  async function connect(r, c, k = played(), own = false) { // own: selbst gewählter Code, er wird nie still gegen einen anderen getauscht
    leave(); const id = ++attempt, team = Team.is(c); role = r; code = c; lobby = k; err('');
    $('fPick').hidden = true; $('fWait').hidden = false; for (const i of ['bInvite', 'seats', 'wDiff', 'wBoard', 'wTrade', 'bGo', 'fTeam', 'bNew']) $(i).hidden = true; $('fHow').textContent = $('fCode').textContent = $('fCode').className = ''; $('fText').textContent = r === 'h' ? 'Hafen wird vorbereitet …' : team ? 'Suche ' + mate(c) + ' …' : 'Suche das Spiel ' + c + ' …';
    try {
      const l = await (inArtifact() ? openRoom : openPeer)(c, r); if (id !== attempt) { l.close(); return; } link = l;
      if (r === 'h') { $('fText').textContent = pair() ? 'Warte auf deinen Freund. Dein Code:' : 'Gib den anderen diesen Code:'; $('fCode').textContent = c; $('bInvite').textContent = 'Einladung senden'; $('bInvite').hidden = inArtifact(); $('fHow').textContent = inArtifact() ? 'Die anderen öffnen dieselbe Seite, tippen auf „Mehrspieler“ und geben den Code ein. Lass das Spiel solange offen.' : 'Kehre nach dem Verschicken gleich hierher zurück. Das Spiel muss offen bleiben.'; if (team) waiting(); else if (MAPS[lobby].scenario) sceneWait(); showSeats(); }
      else setTimeout(() => { if (id === attempt && !heard) fail('none'); }, 15000);
      pulse();
    } catch (e) {
      if (id !== attempt) return; if (r === 'h' && e?.type === 'unavailable-id') { if (team) connect('g', c, k); else if (own) fail('taken'); else host(lobby); return; }
      // Der Platz des Teams war belegt, aber niemand antwortet: Der andere ist gerade gegangen, oder der Vermittler hält den Platz noch eine Weile frei
      if (team && r === 'g' && Date.now() < until && (e?.type === 'peer-unavailable' || e?.message === 'still')) { setTimeout(() => { if (id === attempt) connect('h', c, k); }, 1000); return; }
      fail(['room', 'dienst', 'direkt'].includes(e?.message) ? e.message : e?.type === 'peer-unavailable' || e?.message === 'still' ? 'none' : 'net');
    }
  }
  function fail(why) {
    if (started) return; leave(); $('fPick').hidden = false; $('fWait').hidden = true; if (Team.is(code)) { $('code').value = code; if (why === 'none') why = 'mate'; }
    err({ taken: 'Der Code ' + code + ' ist gerade belegt. Nimm einen anderen, oder warte eine Minute, falls es dein letztes Spiel war.', mate: 'Dein Freund ist gerade nicht erreichbar. Tippt beide noch einmal auf euren Link.', own: 'Euer Spiel ist auf diesem Handy schon in einem anderen Tab offen. Spiel dort weiter oder schließ ihn.', room: 'Hier klappt die Verbindung nicht. Ihr müsst alle bei Claude angemeldet sein und Zugriff auf diese Seite haben.', none: 'Unter diesem Code wartet gerade niemand. Prüfe den Code und ob das Spiel beim Freund noch offen ist.', full: 'Dieses Spiel ist voll oder läuft schon.', bye: 'Der Gastgeber hat das Spiel geschlossen.', dienst: 'Der Dienst, der die Handys verbindet, antwortet gerade nicht. Versucht es in ein paar Minuten noch einmal.', direkt: 'Spiel gefunden, aber die Handys kommen nicht zueinander. Seid ihr im selben WLAN, schaltet auf einem Handy das WLAN aus und nutzt dort mobile Daten.' }[why] || 'Keine Verbindung. Prüfe das Internet und versucht es noch einmal.');
  }
  function leave() {
    attempt++; if (link) { link.send({ bye: 1 }, role === 'h' ? {} : null); link.close(); } link = role = null; started = false; $('lost').hidden = true; HOOK.tell = HOOK.shot = null;
    heard = beat = sent = round = evNo = cmdNo = seen = ended = lastBeat = me = again = seatSel = askedAgain = 0; duo = false; events = []; cmds = []; members = new Map(); left = new Set();
  }
  const host = k => connect('h', Array.from({ length: 4 }, () => ABC[Math.random() * ABC.length | 0]).join(''), k);

  /* ---- Feste Teams (team.js): Wer zuerst da ist, eröffnet, der andere tritt bei ---- */
  const mate = c => Team.get(c)?.mate || 'deinen Freund', device = () => { let d = store.get('device', ''); if (typeof d !== 'string' || !d) store.set('device', d = Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(36)).join('')); return d; };
  const mine = () => { const c = store.get('crew', null); return c && Date.now() - c.at < 12e5 ? c.code : null; }; // eben noch als Gast dabei
  const tabs = window.BroadcastChannel ? new BroadcastChannel('kaperwind') : null;
  // Der Link öffnet oft einen neuen Tab: Ein alter Tab, der nur wartet, gibt den Platz frei
  if (tabs) tabs.onmessage = e => { if (role && !started && e.data?.join === code) { leave(); show('title'); } };
  function join(c, from = 'title') { audio(); origin = from; until = Date.now() + 12e4; show('friend'); tabs?.postMessage({ join: c }); connect(mine() === c ? 'g' : 'h', c, Team.state(c).lv || LEVELS[0].id); }
  // Aus der Kampagne: das letzte Team mit dem gewählten Level, fresh für ein neues Team
  function duoGame(lv, fresh) {
    if (inArtifact()) { audio(); show('friend'); host(lv); return; } const t = fresh ? null : Team.last(); let c = t?.code;
    if (c) Team.pick(c, lv, diff); else { c = Array.from(crypto.getRandomValues(new Uint32Array(8)), n => ABC[n % ABC.length]).join(''); Team.create(c, lv, diff, done(), stats()); } join(c, 'camp');
  }
  function sceneWait() { const s = MAPS[lobby].scenario; $('fTeam').hidden = false; $('fTeam').textContent = 'Szenario: ' + s.name + ' · ' + PLAYTEXT[s.play] + (s.play === 'together' ? ' · ' + GRADE[diff] : ''); }
  function waiting() {
    const s = Team.state(code), l = LEVELS.find(l => l.id === s.lv), b = s.best[s.lv], m = Team.get(code)?.mate; $('fText').textContent = 'Warte auf ' + mate(code) + '. Euer Code:'; $('fCode').textContent = code.slice(0, 4) + ' ' + code.slice(4); $('fCode').className = 'long';
    $('fTeam').hidden = !l; if (l) $('fTeam').textContent = 'Level ' + (LEVELS.indexOf(l) + 1) + ': ' + l.name + ' · ' + GRADE[s.d] + (b ? '. Euer bester Sieg: ' + clock(b.t) + ' auf ' + GRADE[b.d] : '');
    $('fHow').textContent = 'Der Link gilt dauerhaft. Tippt später beide darauf, geht es hier weiter. Lass das Spiel offen, bis dein Freund da ist.'; $('bInvite').textContent = m ? 'Link noch einmal senden' : 'Link senden'; $('bNew').hidden = !m;
  }

  /* ---- Lobby ---- */
  const pair = () => MAPS[lobby].seats === 2 || !!MAPS[lobby].level; // zwei Handys: sobald der andere da ist, geht es los
  // Mitspieler dürfen nach einem Abbruch wieder einsteigen, left = verlassene Plätze der laufenden Runde. Wer sechs Sekunden still war, macht seinen Platz frei
  const stale = m => started && performance.now() - m.heard > 6000;
  const seatsLeft = () => { const n = MAPS[lobby].seats, used = new Set([...members.values()].map(m => m.seat)); if (MAPS[lobby].level) return [...members.values()].some(m => !stale(m)) ? [] : [3]; if (started) return [...new Set([...left, ...[...members.values()].filter(stale).map(m => m.seat)])]; return Array.from({ length: n - 1 }, (_, i) => i + 2).filter(s => !used.has(s)); };
  const seatMap = () => Object.fromEntries([...members].map(([id, m]) => [id, m.seat]));
  const names = () => { const n = Array(MAPS[lobby].seats + 1).fill(''); n[1] = myName(); for (const m of members.values()) n[m.seat] = m.name; return n; };
  // Bis zum Start hält ein eigener Takt die Lobby aktuell
  function pulse() { if (!link || started) return; link.send(role === 'h' ? { lob: lobby, d: diff, bd: board ? 1 : 0, td: trade ? 1 : 0, nm: names(), free: seatsLeft().length, b: ++beat } : { hi: 1, name: myName(), b: ++sent, ...(Team.is(code) ? { tm: Team.state(code), dv: device() } : {}) }, role === 'h' ? seatMap() : null); if (role === 'g' && heard && performance.now() - heard > 25000) fail('bye'); }
  setInterval(pulse, 600);
  function showSeats(list = names(), mine = 1) {
    const n = MAPS[lobby] ? MAPS[lobby].seats : 0, team = (MAPS[lobby]?.mode || lobby) === 'team'; if (!n) return; $('wBoard').hidden = $('wTrade').hidden = role !== 'h' || !!MAPS[lobby].level || !!MAPS[lobby].scenario; $('seats').hidden = pair(); if (pair()) return; const rows = team ? [['Team 1', 1, 3], ['Team 2', 2, 4]] : [['', 1, 2, 3, 4, 5].slice(0, n + 1)];
    $('seats').replaceChildren(...rows.flatMap(([t, ...s]) => [...(t ? [Object.assign(document.createElement('b'), { textContent: t })] : []), ...s.map(k => {
      const li = document.createElement('li'), b = document.createElement('button'), i = document.createElement('i'), sp = document.createElement('span'), sm = document.createElement('small'), name = nick(list[k]);
      i.style.background = COL[k]; sp.textContent = k === mine ? name + ' (du)' : name || 'Computer'; sm.textContent = HOMES[k - 1]; b.className = (name ? '' : 'bot') + (seatSel === k ? ' on' : ''); b.type = 'button'; b.append(i, sp, sm); b.disabled = role !== 'h' || k === 1; b.onclick = () => swapSeats(k); li.append(b); return li;
    })]));
    if (role === 'h') { $('bGo').hidden = $('wDiff').hidden = false; $('bGo').disabled = !members.size; if (members.size) $('fHow').textContent = 'Tippe zwei Plätze an, um sie zu tauschen. Freie Plätze spielt der Computer.'; }
  }
  function swapSeats(k) { if (!seatSel) seatSel = k; else { const a = seatSel; for (const m of members.values()) m.seat = m.seat === a ? k : m.seat === k ? a : m.seat; seatSel = 0; } showSeats(); pulse(); }

  /* ---- Gastgeber ---- */
  function startRound(k = lobby) {
    lobby = k; const crewed = Team.is(code) && MAPS[k].level; duo = !!members.size; if (crewed && duo) Team.pick(code, k, Team.state(code).d, [...members.values()][0].name);
    round++; started = true; events = []; left = new Set(); const nm = names(), human = new Set([1, ...[...members.values()].map(m => m.seat)]);
    const text = MAPS[k].level || MAPS[k].scenario, fresh = text && (story() !== text || round === 1);
    begin(null, 'host', { kind: lobby, board, trade, diff: crewed ? Team.state(code).d : undefined, names: nm, bots: nm.map((_, i) => i).filter(i => i && !human.has(i)) });
    HOOK.tell = (side, t, s) => { if (!G.bot[side]) event('m', side, t, s || 0); }; HOOK.shot = (s, e, n) => event('s', s.id, e.id, n); if (fresh && members.size) { G.wait = { ready: [], t: 0 }; openBrief(); } else say((pair() && members.size ? 'Dein Freund ist da. Anker lichten!' : 'Anker lichten!') + extras());
  }
  const extras = () => G.board && G.trade ? ' Entern und Handel sind an' : G.board ? ' Entern ist an' : G.trade ? ' Handel ist an' : '';
  function event(...a) { events.push([++evNo, now, ...a]); }
  function snapshot() {
    events = events.filter(e => now - e[1] < (e[2] === 'm' ? 2.5 : 1.2)).slice(-40);
    const acks = Array(G.P + 1).fill(0); for (const m of members.values()) acks[m.seat] = m.ack; const guest = s => s !== 1 && !G.bot[s];
    const S = { n: round, md: G.map, ...(G.board ? { bd: 1, j: G.grips.map(g => [g.e.id, r2(g.t), ...g.by.map(s => s.id)]), js: G.ships.filter(s => s.safe > 0).map(s => s.id) } : {}), ...(G.trade ? { td: 1, mt: G.ships.filter(s => isMerchant(s) && s.hp > 0).map(s => [s.id, G.ports.findIndex(p => p.id === s.to), s.load || 0]) } : {}), cf: G.ships.filter(s => s.hp > 0 && guest(s.side) && s.calm < TRADE.peace).map(s => s.id), g: G.aim ? [G.aim.held, r2(G.aim.t), G.aim.foe, G.diff, G.aim.x ? pack(G.aim.x) : 0] : 0, b: ++beat, br: G.wait ? 1 : 0, free: G.over ? 0 : seatsLeft().length, nm: G.names, t: r2(G.t), y: sides().map(s => [Math.floor(G.gold[s]), r2(G.cool[s]), acks[s], Math.floor(G.pts[s]), G.sunk[s], G.razed[s], guest(s) ? G.queue[s].map(q => [KEYS.indexOf(q.type), r2(q.t)]) : 0]),
      s: G.ships.map(s => [s.id, KEYS.indexOf(s.type), s.side, r2(s.x), r2(s.y), r2(s.a % 6.283185), r2(s.v), Math.ceil(s.hp), guest(s.side) ? (s.prey ? 'e' + s.prey.id : s.target ? s.target.id : s.path.length ? 'm' : 0) : 0]),
      w: G.towers.map(t => Math.ceil(t.hp)), o: G.ports.map(p => [p.own, p.by || 0, r2(p.cap), p.m, p.w, p.k]), x: G.crates.map(c => [r2(c.x), r2(c.y), Math.ceil(c.t)]), h: G.hoard ? [r2(G.hoard.x), G.hoard.r, r2(G.hoard.cap), G.hoard.by] : 0, e: events.map(([n, , ...a]) => [n, ...a]), f: G.over ? G.res : 0 };
    while (S.e.length && new Blob([JSON.stringify(S)]).size > 3600) S.e.splice(0, 4); return S; // der Raum erlaubt 4 KiB
  }
  function receive(m, from) {
    if (!m || typeof m !== 'object' || !role) return; if (role === 'h') { fromGuest(m, from); return; }
    if (m.full || m.own) { fail(m.own ? 'own' : 'full'); return; }
    if (m.bye) { store.set('crew', null); if (!started) fail('bye'); else over(); return; }
    heard = performance.now(); if (m.tm && Team.is(code)) Team.absorb(code, m.tm); if (from) { if (m.n) fromHost(m, from); else if (m.lob && !started) { if (!MAPS[m.lob]) { $('fText').textContent = 'Dein Spiel ist veraltet. Bitte lade die Seite neu.'; return; } lobby = m.lob; $('fText').textContent = pair() ? 'Verbunden. Gleich geht es los.' : 'Du bist an Bord. Der Gastgeber startet die Runde.'; $('fHow').textContent = MAPS[m.lob].scenario ? 'Szenario: ' + MAPS[m.lob].scenario.name : MAPS[m.lob].level ? '' : (!pair() && GRADE[m.d] ? 'Computerstärke: ' + GRADE[m.d] + ' · ' : '') + 'Entern: ' + (m.bd ? 'an' : 'aus') + ' · Handel: ' + (m.td ? 'an' : 'aus'); showSeats(Array.isArray(m.nm) ? m.nm : [], from); } }
  }
  // Gegenüber ist weg: Runde beenden oder am Ende nur noch zum Hauptmenü
  function over() { const c = Team.is(code) ? code : null; gone(); if (c) { G.back = c; $('bAgain').textContent = 'Weiter mit ' + mate(c); $('bLeave').hidden = false; if (mode !== 'end') $('endP').textContent = mate(c).replace(/^d/, 'D').replace('Deinen', 'Dein') + ' ist weg. Ihr könnt dieses Level zusammen neu starten.'; } }
  function gone() { if (mode === 'end') { $('bAgain').disabled = false; $('bAgain').textContent = 'Zum Hauptmenü'; $('bLeave').hidden = true; $('endP').textContent = G.P > 2 ? 'Der Gastgeber hat das Spiel verlassen.' : 'Dein Freund hat das Spiel verlassen.'; leave(); } else { leave(); G.over = true; HOOK.won(G.P > 2 ? 0 : 1, 'left'); } }
  // back: die Verbindung ist nur abgerissen (Seite neu geladen), der andere kann zurückkommen. Im Duell wartet das Spiel dann
  function drop(id, m, back) { if (back && started && G.P === 2 && !G.over) { m.heard = -1e9; return; } members.delete(id); if (started) left.add(m.seat); if (!started) { showSeats(); pulse(); return; } if (G.P === 2) { over(); return; } if (!G.over && !G.out[m.seat]) { G.bot[m.seat] = true; tellAll(m.name + ' ist weg, der Computer übernimmt'); } }
  function fromGuest(m, id) {
    let g = members.get(id); if (m.bye) { if (g) drop(id, g, m.bye === 2); return; }
    if (!g && Team.is(code)) { if (m.dv && m.dv === device()) { link.send({ own: 1 }, null); return; } if (m.tm) Team.absorb(code, m.tm); if (!started) lobby = Team.state(code).lv || lobby; }
    if (!g) { const s = seatsLeft()[0]; if (!s || (started && G.over)) return; if (started) { left.delete(s); for (const [k, m] of members) if (m.seat === s) members.delete(k); } g = { seat: s, name: nick(m.name) || 'Kapitän', heard: 0, ack: 0, again: 0 }; members.set(id, g); g.heard = performance.now(); sound('bell'); if (started) { if (!G.out[s]) G.bot[s] = false; G.names[s] = g.name; if (Team.is(code) && G.lv && !duo) { duo = true; Team.pick(code, G.lv.id, G.diff, g.name); } tellAll(g.name + ' ist wieder an Bord'); return; } if (pair()) { startRound(); return; } showSeats(); pulse(); return; }
    g.heard = performance.now(); if (m.name) g.name = nick(m.name) || g.name; if (!started) return;
    if (G.bot[g.seat] && !G.out[g.seat]) { G.bot[g.seat] = false; tellAll(g.name + ' ist wieder da'); }
    g.again = num(m.a); if (Array.isArray(m.c)) for (const c of m.c.slice(0, 40)) { if (!Array.isArray(c) || c[0] !== g.ack + 1) continue; g.ack = c[0]; if (m.n === round) command(g.seat, c.slice(1)); }
    if (G.P === 2 && G.over && again === round && g.again === round) startRound();
  }
  // Befehle der Gäste prüfen, bevor sie gelten
  function command(side, [k, a, b, c]) {
    if (k === 'r') { if (G.wait) G.wait.ready[side] = true; return; }
    if (G.over || G.wait) return; const ships = ids => Array.isArray(ids) ? fleet(side).filter(s => ids.includes(s.id)) : [];
    if (k === 'm') { const s = ships(a); if (s.length) orderMove(s, Math.max(2, Math.min(N - 2, num(b))), Math.max(2, Math.min(N - 2, num(c)))); }
    else if (k === 'a') { const e = enemiesOf(side).find(e => e.id === b); if (e) orderAttack(ships(a), e); }
    else if (k === 'e') { const e = G.ships.find(e => e.id === b); if (e) orderBoard(ships(a), e); }
    else if (k === 'b' && KEYS[a]) build(side, KEYS[a]); else if (k === 'u') upgrade(side, G.ports[int(a, 0, G.ports.length - 1)], Object.keys(WORKS)[int(b, 0, 3)]); else if (k === 't') orderRoute(side, ships(a), G.ports[int(b, 0, G.ports.length - 1)]); else if (k === 'x') scrap(side, G.ships.find(s => s.id === a)); else if (k === 'f') broadside(side, fleet(side)); else if (k === 'q' && G.P === 2) finish(1, 'quit');
  }

  /* ---- Gast: Stand übernehmen und Seiten so tauschen, dass er selbst Seite 1 ist ---- */
  const flip = s => !s ? 0 : s === 5 && G.lv ? 5 : G.mode === 'team' ? ((s - 1) ^ (me - 1)) + 1 : s === me ? 1 : s === 1 ? me : s;
  function fromHost(m, seat) {
    if (!MAPS[m.md] || !Array.isArray(m.s) || !Array.isArray(m.y)) return;
    if (m.n !== round) {
      if (m.f) return; round = m.n; me = int(seat, 2, MAPS[m.md].seats); started = true; ended = 0; cmds = []; lastBeat = 0;
      const was = store.get('crew', null), B = was?.code === code && Array.isArray(was.grp) ? was.grp : []; store.set('crew', { code, at: Date.now(), grp: B }); // Gruppe B gilt nach dem Wiedereinstieg weiter
      const nm = Array.isArray(m.nm) ? m.nm.map(nick) : [], n = MAPS[m.md].seats, sw = s => (MAPS[m.md].mode || m.md) === 'team' ? ((s - 1) ^ (me - 1)) + 1 : s === me ? 1 : s === 1 ? me : s, tab = f => [0, ...Array.from({ length: n }, (_, i) => f(i + 1))];
      // Bei jedem gegen jeden behält jeder seine echte Farbe, damit man sich absprechen kann
      begin(null, 'guest', { kind: m.md, board: !!m.bd, trade: !!m.td, diff: Array.isArray(m.g) ? int(m.g[3], 0, 2) : undefined, names: tab(s => nm[sw(s)] || ''), look: tab(s => (MAPS[m.md].mode || m.md) === 'ffa' ? sw(s) : s) });
      G.ships = []; G.ports.forEach(p => { p.side = flip(p.side); p.own = flip(p.own); }); G.towers.forEach(t => { t.side = flip(t.side); t.home = flip(t.home); }); seen = 0; apply(m, true); for (const s of fleet(1)) if (B.includes(s.id)) s.grp = 'B'; pick('all'); const f = focus(); if (f) { cam.x = isoX(f.x, f.y); cam.y = isoY(f.x, f.y); }
      if (Team.is(code) && G.lv) { duo = true; Team.pick(code, G.lv.id, G.diff, nm[1]); }
      if (m.br && story()) { G.wait = { ready: [], t: 0 }; openBrief(); return; } say(G.mode === 'ffa' ? 'Anker lichten! Deine Farbe ist ' + COLNAME[me] : 'Verbunden. Anker lichten!' + extras()); return;
    }
    apply(m, false);
  }
  function apply(m, first) {
    if (num(m.b) <= lastBeat) return; lastBeat = num(m.b); if (!m.br && G.wait) launch(); const my = m.y[me - 1]; cmds = cmds.filter(c => c[0] > my[2]); const free = !cmds.length;
    G.t = num(m.t); if (G.aim && Array.isArray(m.g)) { G.aim.held = num(m.g[0]); G.aim.t = num(m.g[1]); G.aim.foe = num(m.g[2]); if (Array.isArray(m.g[4])) G.aim.x = nums(m.g[4]); } m.y.forEach((y, i) => { const s = flip(i + 1); G.gold[s] = num(y[0]); G.cool[s] = num(y[1]); G.pts[s] = num(y[3]); G.sunk[s] = num(y[4]); G.razed[s] = num(y[5]); });
    if (free && Array.isArray(my[6])) G.queue[1] = my[6].map(([i, t]) => ({ type: KEYS[i] || 'sloop', t: num(t), T: TYPES[KEYS[i] || 'sloop'].time }));
    if (Array.isArray(m.nm)) m.nm.forEach((v, i) => { if (i) G.names[flip(i)] = nick(v); });
    const ids = new Set(), fresh = [];
    for (const [id, ty, side, x, y, a, v, hp, o] of m.s) {
      ids.add(id); let s = G.ships.find(s => s.id === id);
      if (!s) { const type = KEYS[ty]; if (!type || hp <= 0 || !(side >= (type === 'trader' ? 0 : 1) && side <= G.P || type === 'convoy')) continue; s = { id, type, side: flip(side), x: num(x), y: num(y), a: num(a), v: 0, hp, max: type === 'queen' && G.lv?.boss ? G.lv.boss[G.diff] : TYPES[type].hp, path: [], target: null, sink: 0, ph: Math.random() * 6 }; G.ships.push(s); fresh.push(s); }
      if (s.hp > 0 && hp <= 0) { HOOK.sound('boom', s); for (let i = 0; i < 8; i++) smoke(s.x + rnd(-.4, .4), s.y + rnd(-.4, .4), rnd(.1, .8), i % 2 ? 'smoke' : 'fire', rnd(.6, 1.4)); }
      s.tx = num(x); s.ty = num(y); s.ta = num(a); s.v = num(v); s.hp = num(hp); s.o = o; if (G.board && s.side !== flip(side)) { s.side = flip(side); s.grp = G.grips.find(g => g.e === s)?.by[0]?.grp; s.target = s.prey = null; s.path = []; }
    }
    G.ships = G.ships.filter(s => ids.has(s.id) || (s.hp <= 0 && s.sink < 3)); if (!first) fresh.forEach(s => s.side === 1 && HOOK.born(s));
    m.w.forEach((h, i) => { const t = G.towers[i]; if (!t) return; if (t.hp > 0 && h <= 0 && !first) { HOOK.sound('boom', t, 1.4); for (let j = 0; j < 14; j++) smoke(t.x + rnd(-.5, .5), t.y + rnd(-.5, .5), rnd(0, 1.1), j % 3 ? 'smoke' : 'fire', rnd(.8, 2)); } if (free || !t.port || t.side !== 1) t.hp = num(h); });
    for (const s of sides()) G.out[s] = !alive(s);
    const find = id => G.ships.find(s => s.id === id && s.hp > 0) || G.towers.find(t => t.id === id && t.hp > 0) || null;
    if (free) for (const s of G.ships) if (s.side === 1) { const pr = G.board && typeof s.o === 'string' && s.o[0] === 'e' ? find(+s.o.slice(1)) : null; s.prey = pr; if (pr || s.o === 'm') s.target = null; else { s.target = s.o ? find(s.o) : null; s.path = []; } }
    if (G.board) { const ship = id => G.ships.find(s => s.id === id && s.hp > 0); G.grips = (Array.isArray(m.j) ? m.j : []).map(([e, t, ...by]) => ({ e: ship(e), t: num(t), by: by.map(ship).filter(Boolean) })).filter(g => g.e && g.by.length); for (const s of G.ships) s.safe = Array.isArray(m.js) && m.js.includes(s.id) ? 1 : 0; }
    m.o.forEach(([o, b, c, mk, yd, kai], i) => { const p = G.ports[i]; if (p) { p.own = flip(int(o, 0, G.P)); p.by = flip(int(b, 0, G.P)); p.cap = num(c); if (free) { p.m = int(mk, 0, 2); p.w = int(yd, 0, 1); p.k = int(kai, 0, 1); } for (const t of portTowers(p)) t.side = p.own; } });
    for (const s of G.ships) if (s.side === 1) s.calm = Array.isArray(m.cf) && m.cf.includes(s.id) ? 0 : 9;
    if (G.trade && Array.isArray(m.mt)) for (const [id, p, load] of m.mt) { const s = G.ships.find(s => s.id === id); if (s) { s.load = num(load); if (free || s.side !== 1) s.to = G.ports[p]?.id || null; } }
    G.hoard = Array.isArray(m.h) ? { x: num(m.h[0]), y: num(m.h[0]), r: num(m.h[1]), cap: num(m.h[2]), by: flip(int(m.h[3], 0, G.P)) } : null;
    G.crates = m.x.map(([x, y, t]) => ({ x: num(x), y: num(y), t: num(t) }));
    for (const [n, k, a, b, c] of m.e) { if (n <= seen) continue; seen = n; if (first) continue; if (k === 'm') { if (a === me) { say(String(b).slice(0, 90)); if (c) sound(String(c)); } } else if (k === 's') { const s = find(a), e = find(b); if (s && e) shoot(s, e, int(c, 1, 16)); } }
    if (m.f && !ended) { ended = 1; if (!G.lv) store.set('crew', null); G.over = true; HOOK.won(m.f[0] ? teamOf(flip(int(m.f[0], 1, G.P))) : 0, m.f[1]); }
  }

  // Beide sind bereit: Auftrag schließen, das Level beginnt
  function launch() { G.wait = null; if (mode === 'brief') show('play'); say('Anker lichten!'); }
  // Gewartet wird nur auf Mitspieler, die noch da sind, und höchstens 45 Sekunden, nachdem der erste bereit war
  function muster(dt) { const w = G.wait, open = sides().filter(s => !G.bot[s] && !w.ready[s]); if (w.ready.some(Boolean)) w.t += dt; if (!open.length || w.t > 45) launch(); }

  /* ---- je Bild ---- */
  function step(dt) {
    const t = performance.now(), old = role === 'g' ? t - heard : G.P === 2 ? t - [...members.values()][0]?.heard : 0, quiet = old > 3500 && mode !== 'end'; if ($('lost').hidden === quiet) { $('lost').hidden = !quiet; $('bRetry').hidden = role !== 'g'; }
    if (role === 'h') {
      if (G.P > 2 && !G.over) for (const m of members.values()) if (t - m.heard > GONE && !G.bot[m.seat] && !G.out[m.seat]) { G.bot[m.seat] = true; tellAll('Keine Verbindung zu ' + m.name + ', der Computer übernimmt'); }
      if (G.wait) muster(dt); else if (!quiet || G.over) tick(dt); if ((sendT -= dt) <= 0) { sendT = G.P > 2 ? .125 : .1; const S = snapshot(); if (Team.is(code) && (G.wait || beat % 20 === 0)) S.tm = Team.state(code); link?.send(S, seatMap()); } return;
    }
    if (!quiet && !G.over && !G.wait) { G.t = Math.max(0, G.t - dt); const q = G.queue[1][0]; if (q) q.t = Math.max(0, q.t - dt * (base(1).w ? 1.7 : 1)); G.cool[1] = Math.max(0, G.cool[1] - dt); }
    const k = 1 - Math.exp(-dt * 9);
    for (const s of G.ships) { if (s.hp <= 0) { s.sink += dt; continue; } if (!quiet) { s.tx += Math.cos(s.ta) * s.v * dt; s.ty += Math.sin(s.ta) * s.v * dt; } const far = Math.hypot(s.tx - s.x, s.ty - s.y) > 4; s.x += (s.tx - s.x) * (far ? 1 : k); s.y += (s.ty - s.y) * (far ? 1 : k); s.a += angDiff(s.ta, s.a) * k; shipFx(s, dt); }
    for (const w of G.towers) if (w.hp === 0 && Math.random() < dt * 1.5) smoke(w.x, w.y, .3, 'smoke', 1.8);
    for (const g of G.grips) boardFx(g, dt);
    stepFx(dt); if ((sendT -= dt) <= 0) { sendT = .1; link?.send({ n: round, b: ++sent, c: cmds, a: askedAgain }); }
  }
  const cmd = (...a) => { cmds.push([++cmdNo, ...a]); sendT = 0; };

  /* ---- Befehle aus der Bedienung, egal wer rechnet ---- */
  function act(k, a, b) {
    if (G.net !== 'guest') return k === 'm' ? orderMove(a, b.x, b.y) : k === 'a' ? orderAttack(a, b) : k === 'e' ? orderBoard(a, b) : k === 'b' ? build(1, a) : k === 'u' ? upgrade(1, a, b) : k === 't' ? orderRoute(1, a, b) : k === 'x' ? scrap(1, a) : k === 'f' ? broadside(1, fleet(1)) : k === 'r' ? G.wait && (G.wait.ready[1] = true) : null;
    if (cmds.length > 30) return 'cool'; // Verbindung hängt: nichts mehr anstauen
    if (k === 'm') { a.forEach(s => { s.target = s.prey = s.to = null; s.path = [b]; }); cmd('m', a.map(s => s.id), r2(b.x), r2(b.y)); }
    else if (k === 'a') { a.forEach(s => { s.target = b; s.prey = null; s.path = []; }); cmd('a', a.map(s => s.id), b.id); }
    else if (k === 'e') { const r = orderBoard(a, b); if (r === 'ok') cmd('e', a.map(s => s.id), b.id); return r; }
    else if (k === 'b') { const T = TYPES[a]; if (G.out[1]) return 'out'; if (G.gold[1] < T.cost) return 'gold'; if (a === 'merchant' && merchants(1).length + G.queue[1].filter(q => q.type === a).length >= TRADE.max) return 'many'; if (fleet(1).length + G.queue[1].length >= capOf(1)) return 'full'; G.gold[1] -= T.cost; G.queue[1].push({ type: a, t: T.time, T: T.time }); cmd('b', KEYS.indexOf(a)); return 'ok'; }
    else if (k === 'f') { if (G.cool[1] > 0) return 'cool'; if (!fleet(1).some(s => inRange(s, RANGE * 1.15))) return 'none'; G.cool[1] = 14; cmd('f'); return 'ok'; }
    else if (k === 'u') { const r = upgrade(1, a, b); if (r === 'ok') cmd('u', G.ports.indexOf(a), Object.keys(WORKS).indexOf(b)); return r; }
    else if (k === 't') { const r = orderRoute(1, a, b); if (r === 'ok') cmd('t', a.map(s => s.id), G.ports.indexOf(b)); return r; }
    else if (k === 'x') { const r = scrap(1, a); if (r === 'ok') cmd('x', a.id); return r; }
    else if (k === 'q' || k === 'r') cmd(k);
  }
  function rematch(k) { if (role === 'h' && G.P > 2) { startRound(k); return; } if (role === 'g') askedAgain = round; else { again = round; if ([...members.values()].some(m => m.again === round)) startRound(); } }

  /* ---- Einladen ---- */
  const url = () => location.href.split('#')[0] + '#kw-' + code.toLowerCase(), clean = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  function wire() {
    const open = () => { $('fPick').hidden = false; $('fWait').hidden = true; err(''); show('friend'); };
    $('nick').value = nick(store.get('name', '')); $('nick').onchange = () => store.set('name', nick($('nick').value));
    $('bFriend').onclick = () => { audio(); drop(); open(); }; $('bHost').onclick = () => { audio(); const c = clean($('code').value); $('code').blur(); if (!c) host(); else if (c.length === 4) connect('h', c, played(), true); else err('Zum Eröffnen braucht dein Code genau vier Zeichen. Leer gelassen, wählt das Spiel einen.'); }; $('kDuo').onclick = () => duoGame(campLv); $('bNew').onclick = () => { const l = Team.state(code).lv; leave(); duoGame(l || campLv, true); }; $('bTeam').onclick = () => { const t = Team.last(); if (t) join(t.code); }; $('bGo').onclick = () => { if (members.size) startRound(); };
    $('code').oninput = e => { e.target.value = clean(e.target.value); };
    $('fJoin').onsubmit = e => { e.preventDefault(); $('code').blur(); }; // Eingabetaste schließt nur die Tastatur, denn das Feld gilt für beide Knöpfe
    $('bJoin').onclick = () => { audio(); const c = clean($('code').value); $('code').blur(); if (Team.is(c)) join(c); else if (c.length !== 4) err(c ? 'Der Code hat vier oder acht Zeichen.' : 'Gib zuerst den Code deines Freundes ein.'); else connect('g', c); };
    $('bBack').onclick = () => { if (!$('fWait').hidden && Team.is(code)) { leave(); if (origin === 'camp') openCamp(); else show('title'); return; } const waiting = !$('fWait').hidden, camp = role === 'h' && MAPS[lobby].level && !MAPS[lobby].scenario; leave(); if (camp) show('camp'); else if (waiting) open(); else show('title'); };
    $('bRetry').onclick = () => { if (Team.is(code)) { join(code); return; } show('friend'); connect('g', code); };
    $('bLost').onclick = () => { store.set('crew', null); leave(); demo(); show('title'); };
    $('bInvite').onclick = async () => { const text = Team.is(code) ? 'Unsere Kampagne in Kaperwind. Heb den Link auf, damit geht es jedes Mal weiter:' : 'Komm zur Seeschlacht in Kaperwind! Code: ' + code; try { if (navigator.share) await navigator.share({ title: 'Kaperwind', text, url: url() }); else { await navigator.clipboard.writeText(url()); $('bInvite').textContent = 'Link kopiert'; } } catch (e) { if (e?.name !== 'AbortError') $('fHow').textContent = url(); } };
    // Einladung öffnen. Ist das Spiel im selben Tab schon offen, lädt der Browser für den Link nicht neu, er meldet nur popstate.
    // Der Vermerk inv verhindert, dass die Zurück-Geste eine alte Einladung noch einmal öffnet
    // Team-Links verbinden sofort. Nur wer neu ist, trägt vorher seinen Namen ein
    const enter = c => { if (Team.is(c) && !inArtifact() && (Team.get(c) || store.get('name', ''))) { join(c); return; } open(); $('code').value = c; if (Team.is(c)) err('Trag deinen Namen ein und tippe auf Beitreten.'); };
    const invited = () => {
      const h = /^#kw-([a-z0-9]{4}|[a-z0-9]{8})$/i.exec(location.hash), c = h && clean(h[1]); if (!h || history.state) return h; try { history.replaceState({ inv: 1 }, ''); } catch {}
      if (role && code === c) return h; if (!menu()) { keep(); leave(); demo(); } else leave(); enter(c); return h;
    };
    addEventListener('popstate', invited); const h = invited(); if (h && !$('code').value && !role) enter(clean(h[1]));
    const crew = store.get('crew', null); if (!h && crew?.code && Date.now() - crew.at < 12e5) if (Team.get(crew.code)) { if (performance.getEntriesByType('navigation')[0]?.type === 'reload') join(crew.code); } else { open(); $('code').value = clean(String(crew.code)); err('Dein Spiel läuft vielleicht noch. Tippe auf Beitreten, um wieder einzusteigen.'); }
    addEventListener('pagehide', () => link?.send({ bye: 2 }, role === 'h' ? {} : null));
  }
  return { get on() { return !!link; }, act, step, leave, rematch, wire, snapshot, join, won: (id, r) => { if (duo && Team.is(code)) Team.won(code, id, r); } };
})();
