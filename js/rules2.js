// Kampagne, Kapitel 2: je Level eine Regel. Aufgerufen wird sie aus chase() in game.js, nur auf dem Handy, das rechnet.
//   prep(l)      vor dem Start auf beiden Handys, z. B. Stärke der Bosse
//   start(a, l)  einmal zu Beginn einer neuen Runde
//   tick(dt, a, l)  je Schritt; true = gewonnen, Text = Grund der Niederlage
//   mate, foe    Gedanken der Computer: Mitspieler (sonst think) und Schwarze Flotte (sonst prowl)
//   text, marks, goal   Anzeige: Zielzeile, Kreise auf dem Meer, Pfeilziel. Sie laufen auch beim Mitspieler und
//                dürfen darum nur G und aus aim nur held, t, foe und x benutzen (x: Zahlen, werden übertragen)
Object.assign(TYPES, {
  brander: { name: 'Brander', hp: 80, sp: .8, turn: 1.4, balls: 0, cost: 0, time: 0 },
  king1: { name: 'Rotbart', hp: 850, sp: 1.9, turn: 1.7, balls: 5, cost: 0, time: 0 },
  king2: { name: 'Eisenauge', hp: 700, sp: 1.3, turn: 1.3, balls: 0, cost: 0, time: 0 }, // feuert selbst, siehe kings
  king3: { name: 'Morgan', hp: 1100, sp: 1.15, turn: 1, balls: 11, cost: 0, time: 0 },
  flag: { name: 'Flaggschiff', hp: 700, sp: 1.15, turn: 1, balls: 11, cost: 0, time: 0 },
});
const BIG = { L: 2.55, B: .72, D: .36, masts: [[.75, 1.7, 3], [.02, 2, 3], [-.7, 1.55, 3]], ports: 10 };
Object.assign(SHIPLOOK, { brander: SHIPLOOK.brig, king1: SHIPLOOK.frigate, king2: BIG, king3: BIG, flag: BIG });
const crew = t => G.ships.filter(s => s.hp > 0 && s.side && teamOf(s.side) === t), quay = p => ({ x: p.dx, y: p.dy });
// Festung des Levels. Über die Kennung, denn beim Mitspieler sind die Seiten vertauscht
const fort = () => G.ports.find(p => p.id === 'b2');
const closest = (list, at) => list.reduce((b, e) => !b || dist(e, at) < dist(b, at) ? e : b, null);
const teamPorts = () => G.ports.filter(p => p.own && teamOf(p.own) === 1), homes = () => teamPorts().filter(p => p.side && !G.out[p.side]);
const secs = t => Math.max(0, Math.ceil(t)), blast = (e, n = 10) => { for (let i = 0; i < n; i++) smoke(e.x + rnd(-.6, .6), e.y + rnd(-.6, .6), rnd(.1, 1), i % 2 ? 'smoke' : 'fire', rnd(.7, 1.8)); HOOK.sound('boom', e, 1.2); };
// Segelt hin, ohne den Kurs bei jedem Gedanken neu zu suchen
const goTo = (s, p, near = 2) => { s.target = null; if (dist(s, p) > near) { const e = s.path.at(-1); if (!e || dist(e, p) > 2.5) s.path = findPath(s, p); } else s.path = []; };
// Wie plunder(), nur dass Angreifer ohne Aufgabe die Spieler suchen. Wachen (post) kehren auf ihren Platz zurück
function prowl(side) {
  plunder(side);
  for (const s of fleet(side)) if (!s.target && !s.path.length) {
    if (s.post) { if (dist(s, s.post) > 4) s.path = findPath(s, s.post); continue; }
    const e = closest([...crew(1), ...G.towers.filter(t => t.hp > 0 && teamOf(t.side) === 1)], s); if (e) orderAttack([s], e);
  }
}
// Zählt Schiffe des Teams im Kreis h, Seiten ohne Doppelte
const inRing = (h, t) => crew(t).filter(s => dist(s, h) < h.r);

const RULES = {
  /* 9: angeschlagen nach Hause. held = angekommen */
  escape: {
    start(a, l) { [1, 3].forEach((side, i) => fleet(side).forEach((s, k) => { const p = nearestSea(l.from[i][0] + k * 1.6, l.from[i][1] - k * 1.6); Object.assign(s, { x: p.x, y: p.y, a: -2.36, hp: s.max * l.hurt[G.diff] }); })); },
    tick(dt, a, l) {
      for (const s of crew(1)) if (homes().some(p => dist(s, quay(p)) < 4)) { s.hp = 0; s.sink = 9; a.held++; tellAll('Ein Schiff ist in Sicherheit!', 'bell'); } else s.limp = .24 + .34 * s.hp / s.max; // je mehr Schaden, desto langsamer
      a.foe = crew(1).length; return a.held >= l.aim.need || (a.held + a.foe < l.aim.need && 'sunk');
    },
    mate(side) {
      for (const s of fleet(side)) {
        const spot = closest(G.ports.filter(p => !p.side && (!p.own || !foes(p.own, side))).map(quay), s); if (s.hp > s.max * .85) s.fix = false; else if (s.hp < s.max * .6 && spot && dist(s, spot) < 16 && dist(s, spot) < dist(s, quay(base(side)))) s.fix = true;
        const e = inRange(s, 5, q => !q.tower); if (s.fix && spot) { if (e) orderAttack([s], e); else goTo(s, spot); } else goTo(s, quay(base(side)));
      }
    },
    text: (a, l) => ['Im Hafen: ' + a.held + ' von ' + l.aim.need + ' · See: ' + a.foe, a.held / l.aim.need],
    goal: () => quay(base(1)),
  },
  /* 10: drei Leuchttürme im Nebel. held = Häfen in Teamhand, t = Sekunden mit allen dreien */
  fog: {
    tick(dt, a, l) { a.held = G.ports.filter(p => !p.side && p.own && teamOf(p.own) === 1).length; a.t = a.held >= l.aim.ports ? a.t + dt : 0; return a.t >= l.aim.secs; },
    text: (a, l) => [a.held < l.aim.ports ? 'Leuchttürme: ' + a.held + ' von ' + l.aim.ports : 'Haltet alle Leuchttürme: noch ' + secs(l.aim.secs - a.t) + ' s', (a.held + a.t / l.aim.secs) / (l.aim.ports + 1)],
    goal: () => closest(G.ports.filter(p => !p.side && (!p.own || foes(p.own, 1))).map(quay), fleet(1)[0]),
  },
  /* 11: Schatzsuche. x = offene Schätze [x, y, Fortschritt, Team], held und foe = gehoben */
  chests: {
    start(a) { a.x = []; a.n = 0; a.t = 0; }, // t = Pause bis zum nächsten Schatz
    tick(dt, a, l) {
      if (a.x.length < 2 && a.n > 1) a.t -= dt; while (a.x.length < 2 && (a.n < 2 || a.t <= 0)) { a.t = l.aim.rest; const p = nearestSea(...l.chests[a.n++ % l.chests.length]); a.x.push([p.x, p.y, 0, 0]); if (a.n > 2) for (let i = 0; i <= G.diff && crew(2).length < 9; i++) spawn(i ? 'sloop' : 'brig', 2 + i % 2 * 2, 70 + i, 70 - i); if (a.n > 2) tellAll('Ein neuer Schatz ist auf der Karte!', 'bell'); }
      for (const c of [...a.x]) {
        const h = { x: c[0], y: c[1], r: 3.2 }, us = inRing(h, 1), them = inRing(h, 2).length; if (us.length && them) continue; if (!us.length && !them) { c[2] = Math.max(0, c[2] - dt / l.aim.dig); continue; }
        const t = them ? 2 : 1; if (c[3] !== t) { c[3] = t; c[2] = 0; } if ((c[2] += dt / l.aim.dig) < 1) continue;
        a.x.splice(a.x.indexOf(c), 1); if (t === 1) { a.held++; G.gold[1] += 150; G.gold[3] += 150; tellAll('Schatz gehoben! +150 Gold für jeden', 'coin'); } else { a.foe++; tellAll('Die Piraten haben einen Schatz gehoben!', 'low'); }
      }
      return a.held >= l.aim.need || (a.foe >= l.aim.need && 'beaten');
    },
    mate(side) { think(side); const c = G.aim.x[side === 1 ? 0 : 1] || G.aim.x[0]; if (!c) return; const h = { x: c[0], y: c[1] }; fleet(side).filter(s => !s.fix).sort((a, b) => dist(a, h) - dist(b, h)).slice(0, 3).forEach(s => { if (!s.target || dist(s, s.target) > 6) goTo(s, h); }); },
    foe(side) { plunder(side); for (const s of fleet(side)) if (!s.target) { const h = closest(G.aim.x.map(c => ({ x: c[0], y: c[1] })), s); if (h) goTo(s, h); } },
    text: (a, l) => ['Schätze: ' + a.held + ' von ' + l.aim.need + ' · Piraten: ' + a.foe, a.held / l.aim.need],
    marks: a => (a.x || []).map(c => ({ x: c[0], y: c[1], r: 3.2, cap: c[2], team: c[3], label: 'Schatz', chest: true })),
    goal(a) { return closest((a.x || []).map(c => ({ x: c[0], y: c[1] })), fleet(1)[0]); },
  },
  /* 12: Treffen und Sperrfeste. t = Sekunden zusammen im Kreis, held = 1 nach dem Treffen */
  meet: {
    ring: () => ({ ...quay(fort()), r: 5 }),
    tick(dt, a, l) {
      const h = RULES.meet.ring(), here = [1, 3].map(k => fleet(k).some(s => dist(s, h) < h.r)); a.x = here.map(Number);
      if (!a.held) { a.t = here[0] && here[1] ? a.t + dt : Math.max(0, a.t - dt); if (a.t >= l.aim.secs) { a.held = 1; tellAll('Ihr habt euch gefunden! Jetzt fällt die Sperrfeste', 'bell'); } }
      return !!a.held && !alive(2);
    },
    mate(side) { think(side); const h = RULES.meet.ring(), f = fleet(side).filter(s => !s.fix), n = G.towers.filter(t => t.port === 'b2' && t.hp > 0).length; if (!G.aim.held && (f.length > 3 || !n)) f.sort((a, b) => b.hp - a.hp).slice(0, 2).forEach(s => goTo(s, h, 3)); else if (G.aim.held && n && f.length > 2) f.forEach(s => { if (!s.target) orderAttack([s], closest(G.towers.filter(t => t.port === 'b2' && t.hp > 0), s)); }); },
    text(a, l) { const T = G.towers.filter(t => t.port === 'b2' && t.hp > 0).length, both = a.x?.[0] && a.x?.[1]; return a.held ? ['Türme der Sperrfeste: noch ' + T, 1 - T / 3] : [both ? 'Bleibt zusammen: noch ' + secs(l.aim.secs - a.t) + ' s' : a.x?.[0] || a.x?.[1] ? 'Treffpunkt: einer von euch fehlt noch' : 'Trefft euch vor der Sperrfeste', a.t / l.aim.secs]; },
    marks: a => a.held ? [] : [{ ...RULES.meet.ring(), cap: 0, up: true, label: 'Treffpunkt' }],
    goal: a => a.held ? closest(G.towers.filter(t => t.port === 'b2' && t.hp > 0), fleet(1)[0]) : RULES.meet.ring(),
  },
  /* 13: Kerkerinsel. held = Gruppen in Sicherheit, foe = Gruppen im Kerker, t = Sekunden, die das Tor noch offen ist,
     x = [Fortschritt am Tor, Schiffe mit Gefangenen an Bord] */
  jail: {
    gate: () => ({ ...quay(fort()), r: 3.6 }),
    start(a, l) { a.foe = l.aim.need; a.x = [0]; },
    tick(dt, a, l) {
      const T = G.towers.filter(t => t.port === 'b2' && !t.slot), h = RULES.jail.gate(); a.t = T.some(t => t.hit > 0) || !T.some(t => t.hp > 0) ? 6 : Math.max(0, a.t - dt);
      for (const id of a.x.slice(1)) {
        const s = G.ships.find(s => s.id === id && s.hp > 0), done = s && teamPorts().some(p => dist(s, quay(p)) < 4); if (s && !done) continue;
        a.x.splice(a.x.indexOf(id, 1), 1); if (done) { a.held++; tellAll('Gefangene in Sicherheit!', 'bell'); } else { a.foe++; tellAll('Das Schiff mit den Gefangenen ist gesunken. Sie sitzen wieder im Kerker', 'low'); }
      }
      const s = inRing(h, 1).find(s => !a.x.includes(s.id, 1)); if (!s || !a.foe || a.t <= 0) a.x[0] = Math.max(0, a.x[0] - dt / l.aim.load);
      else if ((a.x[0] += dt / l.aim.load) >= 1) { a.x[0] = 0; a.foe--; a.x.push(s.id); tellAll('Gefangene an Bord! Bringt sie in einen Hafen', 'bell'); }
      return a.held >= l.aim.need;
    },
    mate(side) {
      think(side); const a = G.aim, h = RULES.jail.gate(), me = fleet(side), cargo = me.filter(s => a.x.includes(s.id, 1)); for (const s of cargo) { s.fix = false; goTo(s, quay(closest(teamPorts().map(p => ({ ...p, x: p.dx, y: p.dy })), s))); }
      const f = me.filter(s => !s.fix && !cargo.includes(s)), T = G.towers.filter(t => t.port === 'b2' && t.hp > 0), pal = side === 1 ? 3 : 1;
      // Seite 3 lenkt ab. Holt Seite 1 selbst als Computer ab, fährt nur ein Schiff ans Tor
      if (side === 1) { const s = f.sort((a, b) => dist(a, h) - dist(b, h))[0]; if (s && a.foe && me.length > 1 && fleet(pal).length > 1) goTo(s, h, 1.5); }
      else if (T.length && (f.length > 2 || (f.length && f.some(s => s.target?.tower)))) f.forEach(s => { if (!s.target || (!s.target.tower && dist(s, s.target) > 6)) orderAttack([s], closest(T, s)); });
    },
    text: (a, l) => [a.foe && a.t > 0 ? 'Tor offen! Befreit: ' + a.held + ' von ' + l.aim.need : (a.x?.length > 1 ? 'An Bord: ' + (a.x.length - 1) + ' · ' : a.foe ? 'Tor bewacht · ' : '') + 'Befreit: ' + a.held + ' von ' + l.aim.need, a.held / l.aim.need],
    marks: a => a.foe ? [{ ...RULES.jail.gate(), cap: a.x?.[0] || 0, team: 1, label: a.t > 0 ? 'Tor offen' : 'Tor bewacht' }] : [],
    goal(a) { const f = fleet(1); return f.some(s => a.x?.includes(s.id, 1)) || !a.foe ? quay(base(1)) : RULES.jail.gate(); },
    cargo: (s, a) => a.x?.includes(s.id, 1),
  },
  /* 14: fünf Fregatten. held und foe = Fregatten auf See */
  race: {
    tick(dt, a, l) {
      const n = t => crew(t).filter(s => s.type === 'frigate').length; a.held = n(1); a.foe = n(2); for (const s of [2, 4]) G.gold[s] -= income(s) * dt * (1 - l.purse[G.diff]);
      return a.held >= l.aim.need || (a.foe >= l.aim.need && 'beaten');
    },
    // Erst eine kleine Flotte, danach spart der Computer auf Fregatten
    save(side) { const n = fleet(side).filter(s => !s.hunt).length + G.queue[side].length; if (n >= 3) { if (n >= G.max) { const s = fleet(side).find(s => s.type === 'sloop'); if (s) s.target ||= inRange(s, 14); } if (level(base(side), 'market') < 2) upgrade(side, base(side), 'market'); else build(side, 'frigate'); const g = G.gold[side]; G.gold[side] = 0; think(side); G.gold[side] += g; } else think(side); },
    mate(side) { RULES.race.save(side); }, foe(side) { RULES.race.save(side); },
    text: (a, l) => ['Fregatten: ' + a.held + ' von ' + l.aim.need + ' · Feind: ' + a.foe, a.held / l.aim.need],
    goal: () => closest(G.ports.filter(p => !p.side && (!p.own || foes(p.own, 1))).map(quay), fleet(1)[0]) || closest(crew(2), fleet(1)[0]),
  },
  /* 15: Brander. held = losgeschickte Gruppen, foe = im Hafen explodiert, x = [Brander auf See], t = Zeit bis zur nächsten Gruppe */
  fire: {
    start(a, l) { a.t = l.fire.first; a.x = [0]; },
    tick(dt, a, l) {
      const F = l.fire, port = G.ports.find(p => p.id === l.town), to = quay(port);
      if (a.held < F.groups && (a.t -= dt) <= 0) { const size = F.size[G.diff], n = size[Math.min(a.held, size.length - 1)]; for (let i = 0; i < n; i++) { const [x, y] = F.from[(a.held + i) % F.from.length]; spawn('brander', 2 + i % 2 * 2, x + rnd(-2, 2), y + rnd(-2, 2)); } a.held++; a.t = F.gap[G.diff]; tellAll(n > 1 ? n + ' Brander treiben auf ' + port.name + ' zu!' : 'Ein Brander treibt auf ' + port.name + ' zu!', 'low'); }
      const B = crew(2).filter(s => s.type === 'brander'); a.x = [B.length];
      for (const s of B) {
        s.target = null; if (!s.path.length) s.path = findPath(s, to); const hit = crew(1).find(q => dist(q, s) < 1.2), in_ = dist(s, to) < 2.6; if (!hit && !in_) continue;
        s.hp = 0; blast(s, 14); if (in_) { a.foe++; tellAll(port.name + ' brennt! ' + a.foe + ' von ' + l.aim.limit, 'low'); portTowers(port).forEach(t => t.hp > 0 && damage(t, 90, s.side)); } if (hit) damage(hit, 55, s.side);
      }
      if (port.own && foes(port.own, 1)) return 'taken'; return a.foe >= l.aim.limit ? 'taken' : a.held >= F.groups && !B.length;
    },
    text: (a, l) => [(a.x?.[0] ? 'Brander: ' + a.x[0] : a.held < l.fire.groups ? 'Brander in ' + secs(a.t) + ' s' : 'Alle versenkt') + ' · Treffer: ' + a.foe + ' von ' + l.aim.limit, a.held / l.fire.groups],
    goal: () => { const h = quay(G.ports.find(p => p.id === G.lv.town)); return closest(crew(2).filter(s => s.type === 'brander'), h) || h; },
  },
  /* 16: Häfen halten, einer läuft über. x = [1 nach dem Verrat] */
  traitor: {
    start(a) { a.x = [0]; },
    tick(dt, a, l) {
      const V = l.traitor, p = G.ports.find(p => p.id === V.port); a.held = Math.min(l.aim.ports, G.ports.filter(p => !p.side && p.own && teamOf(p.own) === 1).length);
      a.t = a.held >= l.aim.ports ? a.t + dt : Math.max(0, a.t - dt * 2); if (!a.x[0]) G.gold[3] += 3 * dt; // Falk zahlt beiden Kapitänen
      if (!a.x[0] && (a.t >= V.at || G.len - G.t >= V.late)) {
        a.x = [1]; p.own = 2; p.cap = 0; for (const t of portTowers(p)) Object.assign(t, { side: 2, hp: t.max, grow: 0 }); V.crew[G.diff].forEach((type, i) => spawn(type, 2 + i % 2 * 2, p.dx + rnd(-1.5, 1.5), p.dy + rnd(-1.5, 1.5)));
        tellAll('Verrat! Falk hat sich an die Schwarze Flotte verkauft', 'low');
      }
      return a.t >= l.aim.secs;
    },
    text: (a, l) => [a.held < l.aim.ports ? (a.x?.[0] ? 'Verrat! Häfen: ' : 'Häfen: ') + a.held + ' von ' + l.aim.ports : 'Haltet die Häfen: noch ' + secs(l.aim.secs - a.t) + ' s', a.t / l.aim.secs],
    goal: () => closest(G.ports.filter(p => !p.side && (!p.own || foes(p.own, 1))).map(quay), fleet(1)[0]),
  },
  /* 17: drei Bosse. held = versenkt, t = Sekunden bis zum nächsten, foe = Begleiter von Morgan */
  kings: {
    prep(l) { l.kings.hp.forEach((h, i) => { TYPES['king' + (i + 1)].hp = h[G.diff]; }); },
    start(a, l) { a.t = l.kings.first; a.on = 0; },
    king: () => G.ships.find(s => s.hp > 0 && /^king/.test(s.type)),
    tick(dt, a, l) {
      const K = l.kings, k = RULES.kings.king();
      if (!k) {
        if (a.on) { a.on = 0; a.held++; a.foe = 0; if (a.held > 2) return true; a.t = K.gap; tellAll(TYPES['king' + a.held].name + ' ist versenkt! Der nächste kommt bald', 'bell'); }
        if ((a.t -= dt) <= 0) { a.t = 0; a.on = 1; spawn('king' + (a.held + 1), 2, ...K.from).a = -2.36; tellAll(['Rotbart ist da! Er rammt alles, was ihm im Weg ist', 'Eisenauge ist da! Rückt Eisenauge auf den Leib', 'Morgan ist da! Versenkt zuerst sein Geleit'][a.held], 'low'); } return false;
      }
      const e = closest(crew(1), k) || closest(G.towers.filter(t => t.hp > 0 && teamOf(t.side) === 1), k); if (!e) return false; const d = dist(k, e), way = p => { k.nav = (k.nav || 0) - dt; if (k.nav <= 0 || !k.path.length) { k.nav = .7; k.path = findPath(k, p); } };
      if (k.type === 'king1') { // stürmt los, rammt und dreht dann kurz ab
        k.ram = Math.max(0, (k.ram || 0) - dt); if (k.ram) { if (!k.target) orderAttack([k], e); } else { k.target = null; way(e); if (d < 1.5 && !e.tower) { damage(e, [40, 60, 70][G.diff], 2); blast(e, 6); k.ram = 6; } else if (e.tower && d < 4) k.ram = 6; }
      } else if (k.type === 'king2') { // hält Abstand und trifft weiter als alle anderen
        k.target = null; if (d > 8.5) way(e); else if (d < 5.5) { const w = Math.atan2(k.y - e.y, k.x - e.x); way(nearestSea(Math.max(4, Math.min(N - 4, k.x + Math.cos(w) * 6)), Math.max(4, Math.min(N - 4, k.y + Math.sin(w) * 6)))); } else k.path = [];
        if ((k.gun = (k.gun ?? 2) - dt) <= 0 && d < 9.5) { shoot(k, e, 8); k.gun = [5.5, 4.6, 4][G.diff]; }
      } else { // Morgan: solange das Geleit lebt, kommt nur die Hälfte des Schadens an
        const g = G.ships.filter(s => s.hp > 0 && s.escort); a.foe = g.length; if (g.length && k.was > k.hp) k.hp += (k.was - k.hp) / 2; k.was = k.hp;
        if ((k.call = (k.call ?? 1) - dt) <= 0) { k.call = K.call[G.diff]; for (let i = g.length; i < 2; i++) { const s = spawn('sloop', 2 + i * 2, k.x + rnd(-2, 2), k.y + rnd(-2, 2)); s.escort = 1; } } if (!k.target) orderAttack([k], e);
      }
      return false;
    },
    text(a) { const k = RULES.kings.king(), q = k ? k.hp / k.max : 1; return [k ? k.type === 'king3' && a.foe ? 'Morgan: ' + Math.ceil(q * 100) + ' % · Geleit: ' + a.foe : TYPES[k.type].name + ': ' + Math.ceil(q * 100) + ' %' : ['Rotbart', 'Eisenauge', 'Morgan'][Math.min(2, a.held)] + ' kommt in ' + secs(a.t) + ' s', (a.held + 1 - q) / 3]; },
    goal: () => RULES.kings.king(),
  },
  /* 18: drei Flotten. held = versenkte Flaggschiffe, t = Sekunden bis zur Ankunft bzw. zum Nachschub */
  armada: {
    prep(l) { TYPES.flag.hp = l.armada.hp[G.diff]; },
    start(a, l) { a.t = l.armada.first; a.on = 0; },
    fleetAt(i, n, l) { const [x, y] = l.armada.from[i]; for (let k = 0; k < n && crew(2).length < 18; k++) spawn(k % 3 === 2 ? 'brig' : 'sloop', 2 + (i + k) % 2 * 2, x + rnd(-3, 3), y + rnd(-3, 3)).no = i; },
    // Jede Flotte hat ihr eigenes Ziel: Heimathafen links, Heimathafen rechts, Hafenstadt. Ist es gefallen, sucht sie das nächste
    foe(side) {
      for (const s of fleet(side)) {
        if (s.target && !s.target.tower && dist(s, s.target) > 11) s.target = null; const e = inRange(s, 6.5, q => !q.tower); if (e && !s.target) { orderAttack([s], e); continue; } if (s.target) continue;
        const T = G.towers.filter(t => t.hp > 0 && teamOf(t.side) === 1), mine = T.filter(t => t.port === G.lv.armada.goals[s.no]), t = closest(mine.length ? mine : T, s) || closest(crew(1), s); if (t) orderAttack([s], t);
      }
    },
    tick(dt, a, l) {
      const A = l.armada, F = G.ships.filter(s => s.type === 'flag' && s.hp > 0); if (a.on) { if (3 - F.length > a.held) { a.held = 3 - F.length; if (a.held < 3) tellAll('Ein Flaggschiff ist versenkt! Diese Flotte bekommt keinen Nachschub mehr', 'bell'); } if (a.held > 2) return true; }
      if ((a.t -= dt) > 0) return false; a.t = A.every[G.diff];
      if (!a.on) { a.on = 1; A.from.forEach(([x, y], i) => { spawn('flag', 2 + i % 2 * 2, x, y).no = i; RULES.armada.fleetAt(i, A.size[G.diff], l); }); tellAll('Die Armada ist da! Drei Flotten greifen an', 'low'); } else { F.forEach(s => RULES.armada.fleetAt(s.no ?? 0, G.diff ? 3 : 2, l)); tellAll('Die Armada bekommt Nachschub', 'low'); }
      return false;
    },
    text: a => [G.ships.some(s => s.type === 'flag') || a.held ? 'Flaggschiffe versenkt: ' + a.held + ' von 3' : 'Die Armada kommt in ' + secs(a.t) + ' s', a.held / 3],
    goal: () => closest(crew(2).filter(s => s.type === 'flag'), fleet(1)[0]),
  },
};
for (const l of LEVELS) if (RULES[l.aim.kind]) l.rule = RULES[l.aim.kind];

/* Plünderer, nur auf Schwer: Sie fahren zum Hafen mit dem größten Markt, auch zum Heimathafen, und je vier Marktstufen des Teams
   kommt ein Schiff mehr. Ankern sie dort LOOT_T Sekunden ohne Gegenwehr, verliert er eine Marktstufe, ohne Markt LOOT_GOLD Gold. hunt im Level: first, every (Sekunden), min, max (Schiffe) */
const LOOT_T = 6, LOOT_GOLD = 150, riches = () => teamPorts().filter(p => !(p.side && G.out[p.side]));
const HUNT = {
  crew: (n, i) => n > 3 && i % 3 === 2 && G.lv.aim.kind !== 'race' ? 'frigate' : i % 2 ? 'sloop' : 'brig',
  tick(dt, a, l) {
    const H = l.hunt; if (!H || G.diff < 2) return; const h = a.hunt ||= { t: H.first, n: 0, cap: 0 }, band = G.ships.filter(s => s.hunt && s.hp > 0);
    if ((h.t -= dt) <= 0) {
      h.t = H.every; const M = riches().reduce((n, p) => n + p.m, 0), n = Math.min(H.max, H.min + (M >> 2), 14 - crew(2).length), [x, y] = H.from[h.n++ % H.from.length];
      if (n > 0 && !band.length && riches().length) { const p = HUNT.prey({ x, y }); HUNT.at = p.id; for (let i = 0; i < n; i++) spawn(HUNT.crew(n, i), 2 + i % 2 * 2, x + rnd(-2, 2), y + rnd(-2, 2)).hunt = 1; tellAll('Plünderer! Sie haben es auf ' + p.name + ' abgesehen', 'low'); }
    }
    const p = HUNT.at && riches().find(p => p.id === HUNT.at), here = p && band.some(s => dist(s, quay(p)) < 3.6) && !crew(1).some(s => dist(s, quay(p)) < 3.6);
    h.cap = here ? h.cap + dt / LOOT_T : Math.max(0, h.cap - dt / LOOT_T); if (h.cap >= 1) { h.cap = 0; blast(quay(p), 8); const had = p.m; if (had) p.m--; else G.gold[p.own] = Math.max(0, G.gold[p.own] - LOOT_GOLD); tellAll(p.name + ' wurde geplündert! ' + (had ? 'Der Markt verliert eine Stufe' : 'Es fehlen bis zu ' + LOOT_GOLD + ' Gold'), 'low'); }
    for (const s of band) HUNT.lead(s);
  },
  prey: s => riches().sort((a, b) => b.m - a.m || dist(quay(a), s) - dist(quay(b), s))[0],
  // Fährt zum Markt und lässt sich nur von Schiffen aufhalten, die nah sind. Hat das Team keinen Hafen mehr, kämpft es wie die anderen
  lead(s) {
    const p = riches().find(p => p.id === HUNT.at) || HUNT.prey(s); if (!p) { s.hunt = 0; return; } HUNT.at = p.id;
    const e = s.target?.hp > 0 && !s.target.tower && dist(s, s.target) < 4.5 ? s.target : inRange(s, 4, q => !q.tower); if (e) { if (s.target !== e) orderAttack([s], e); } else goTo(s, quay(p), 2);
  },
};

// Nach newGame() auf beiden Handys; fresh = neue Runde auf dem Handy, das rechnet
function ruleStart(fresh) { const l = G.lv, a = G.aim; HUNT.at = null; l.rule.prep?.(l); if (!fresh) return; for (const s of crew(2)) s.post = { x: s.x, y: s.y }; l.rule.start?.(a, l); }
function ruleTick(dt) {
  const l = G.lv, R = l.rule; G.brain ||= [];
  for (const s of sides()) if (G.bot[s]) { G.ai[s] = 9; /* tick() soll hier nicht selbst denken */ if ((G.brain[s] = (G.brain[s] ?? Math.random() * 1.6) - dt) <= 0) { G.brain[s] = 1.6; if (teamOf(s) === 1) (R.mate || think)(s); else (R.foe || prowl)(s); } }
  HUNT.tick(dt, G.aim, l); const end = R.tick(dt, G.aim, l); if (end === true) finish(1, 'goal'); else if (end) finish(2, end); else if ([1, 3].every(s => G.out[s])) finish(2, 'fallen'); else if (G.t <= 0) finish(2, 'late');
}
// Nebel: Sichtkreise des Teams. Gegner außerhalb werden weder gezeichnet noch antippbar
const sight = () => [...crew(1).map(s => ({ x: s.x, y: s.y, r: 9 })), ...G.ports.filter(p => p.own && teamOf(p.own) === 1).map(p => ({ x: p.x, y: p.y, r: p.side ? 13 : 19 }))];
const seen = e => !G.lv?.fog || (e.side && !foes(e.side, 1)) || sight().some(q => dist(q, e) < q.r);
