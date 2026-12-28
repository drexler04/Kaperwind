// Nachgestellter menschlicher Spieler für Seite 1: baut früh Märkte aus, kauft dann Fregatten, hält die Flotte zusammen,
// bündelt das Feuer und nutzt jede Breitseite. Wird in denselben Kontext wie das Spiel geladen (siehe messen.js).
// style.eco: Marktstufen, die vor der großen Flotte kommen (0 = ohne Märkte). style.towers: sichert Märkte mit Türmen
const PLAYER = {
  t: 0, style: { eco: 6, towers: 0 },
  step(dt) {
    const c = quay(base(1)), me = fleet(1);
    if (G.cool[1] <= 0) { const r = me.filter(s => inRange(s, RANGE, e => !e.tower)); if (r.length && (r.length >= Math.min(2, me.length))) broadside(1, r); else if (!r.length && me.some(s => s.target?.tower && dist(s, s.target) < RANGE)) broadside(1, me); }
    if ((this.t -= dt) > 0) return; this.t = .8; if (G.out[1]) return; // so oft greift ein Mensch höchstens ein
    this.buy(me);
    const act = me.filter(s => { if (s.hp < s.max * .3 && me.length > 1) s.fix = true; if (s.hp > s.max * .9) s.fix = false; if (s.fix) { const h = closest(homes().concat(G.ports.filter(p => p.own === 1)).map(quay), s) || c; goTo(s, h, 2); } return !s.fix; });
    if (act.length) (this[G.lv.aim.kind] || this.roam).call(this, act);
  },
  buy(me) {
    const mine = G.ports.filter(p => p.own === 1), lv = mine.reduce((n, p) => n + p.m, 0), n = me.length + G.queue[1].length;
    const inDanger = me.length < 2 || crew(2).some(e => mine.some(p => dist(e, quay(p)) < 12)) && me.length < 3;
    if (!inDanger && lv < this.style.eco && allowed('works', 'market')) { const p = mine.filter(p => p.m < 2).sort((a, b) => a.m - b.m)[0]; if (p) { if (upgrade(1, p, 'market') === 'ok') return; if (n >= 3 || lv < 2) return; } }
    if (this.style.towers && lv > 1) { const p = mine.find(p => p.m && !p.side && level(p, 'tower') < this.style.towers); if (p && upgrade(1, p, 'tower') !== 'no') return; }
    if (n >= G.max) { if (G.gold[1] > 700) for (const p of mine) { if (upgrade(1, p, 'yard') === 'ok' || upgrade(1, p, 'tower') === 'ok') return; } return; }
    const S = G.lv.ships, best = S.at(-1); if (!best) return; if (G.gold[1] >= TYPES[best].cost) build(1, best); else if (inDanger) build(1, G.gold[1] >= 300 && S.includes('brig') ? 'brig' : 'sloop');
  },
  // Gruppe g: erst was nahe ist gemeinsam angreifen, sonst zum Ziel fahren
  go(g, at, near = 2.5, r = 7.5) { if (!g.length) return; const lead = closest(g, at), e = closest(crew(2).filter(e => g.some(s => dist(s, e) < r)), lead); g.forEach((s, i) => { if (e) { if (s.target !== e && (!s.target || s.target.tower || dist(s, s.target) > RANGE)) orderAttack([s], e); } else goTo(s, { x: at.x + (i % 3 - 1) * .9, y: at.y + (i / 3 | 0) * .9 }, near); }); },
  siege(g, T) { const e = closest(crew(2).filter(e => g.some(s => dist(s, e) < 6.5)), g[0]) || closest(T, g[0]); if (e) g.forEach(s => { if (s.target !== e) orderAttack([s], e); }); },
  strong: g => g.reduce((n, s) => n + s.hp, 0),
  // Häfen: einnehmen, was fehlt, sonst dem nächsten Feind nahe den eigenen Häfen entgegen
  roam(g) {
    const open = G.ports.filter(p => !p.side && (!p.own || foes(p.own, 1))), p = open.sort((a, b) => dist(quay(a), g[0]) + (guarded(a) ? 40 : 0) - dist(quay(b), g[0]) - (guarded(b) ? 40 : 0))[0];
    const mine = teamPorts().filter(p => !p.side).map(quay), thr = closest(crew(2).filter(e => mine.some(q => dist(e, q) < 14)), g[0]);
    if (thr && (!p || g.length < 5)) { this.siegeShip(g, thr); return; }
    if (p && guarded(p) && this.strong(g) < 900) return this.go(g, mine[0] || quay(base(1)));
    if (p && guarded(p)) return this.siege(g, portTowers(p).filter(t => t.hp > 0)); if (p) return this.go(g, quay(p));
    this.go(g, mine.length ? { x: mine.reduce((a, q) => a + q.x, 0) / mine.length, y: mine.reduce((a, q) => a + q.y, 0) / mine.length } : quay(base(1)), 5, 10);
  },
  siegeShip(g, e) { g.forEach(s => { if (!s.target || s.target.tower || (s.target !== e && dist(s, s.target) > RANGE)) orderAttack([s], e); }); },
  fog(g) { this.roam(g); }, traitor(g) { this.roam(g); },
  escape() { RULES.escape.mate(1); },
  chests(g) { const free = G.ports.find(p => !p.own); const c = closest(G.aim.x.map(c => ({ x: c[0], y: c[1] })), g[0]); if (free && g.length > 2 && G.len - G.t < 90) { this.go(g.slice(0, 1), quay(free)); g = g.slice(1); } if (c) this.go(g, c, 1.5, 6); },
  meet(g) { const T = G.towers.filter(t => t.port === 'b2' && t.hp > 0), early = G.ports.find(p => !p.side && !p.own && dist(quay(p), quay(base(1))) < 32); if (early && this.strong(g) < 1100) return this.go(g, quay(early)); if (this.strong(g) < 900) return this.go(g, quay(base(1))); if (T.length) return this.siege(g, T); if (!G.aim.held) return this.go(g, RULES.meet.ring()); this.roam(g); },
  jail(g) {
    const a = G.aim, h = RULES.jail.gate(), cargo = g.filter(s => a.x.includes(s.id, 1)), rest = g.filter(s => !cargo.includes(s)), T = G.towers.filter(t => t.port === 'b2' && t.hp > 0);
    cargo.forEach(s => goTo(s, quay(closest(teamPorts().map(p => ({ ...p, x: p.dx, y: p.dy })), s)))); if (!rest.length) return;
    if (this.strong(rest) < 900 && !cargo.length && T.length) return this.roam(rest);
    if (T.length) { if (a.t > 0 && a.foe && rest.length > 1) { goTo(rest[0], h, 1.5); this.siege(rest.slice(1), T); } else this.siege(rest, T); } else if (a.foe) { goTo(rest[0], h, 1.5); if (rest.length > 1) this.go(rest.slice(1), h); } else this.go(rest, quay(base(1)));
  },
  race(g) { const F = crew(2).filter(s => s.type === 'frigate'); if (F.length > 2 && this.strong(g) > 900) return this.siegeShip(g, closest(F, g[0])); this.roam(g); },
  fire(g) { const h = quay(G.ports.find(p => p.id === G.lv.town)), B = crew(2).filter(s => s.type === 'brander').sort((a, b) => dist(a, h) - dist(b, h)); if (B.length) g.forEach((s, i) => { const e = B[i % Math.min(B.length, 3)]; if (!s.target || s.target.type !== 'brander') orderAttack([s], e); }); else this.go(g, { x: h.x + 4, y: h.y + 4 }, 3, 9); },
  kings(g) { const k = RULES.kings.king(); if (k && (this.strong(g) > 700 || dist(k, g[0]) < 14)) { const e = k.type === 'king3' ? closest(crew(2).filter(s => s.escort), g[0]) || k : k; this.siegeShip(g, e); } else this.roam(g); },
  boss(g) { const q = G.ships.find(s => s.type === 'queen' && s.hp > 0), own = G.ports.find(p => p.own === 2); if (q && (this.strong(g) > 900 || dist(q, g[0]) < 10)) this.siegeShip(g, q); else this.roam(g); },
  armada(g) { const F = crew(2).filter(s => s.type === 'flag'), e = closest(crew(2).filter(e => dist(e, g[0]) < 9 || teamPorts().some(p => dist(e, quay(p)) < 9)), g[0]); if (e) return this.siegeShip(g, e); if (F.length && this.strong(g) > 1100) return this.siegeShip(g, closest(F, g[0])); this.roam(g); },
};
