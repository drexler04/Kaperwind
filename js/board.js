// Entern: angeschlagene Schiffe längsseits nehmen und kapern. Läuft nur, wenn G.board an ist; sonst rechnet das Spiel genau wie ohne diese Datei.
// Ein Kampf (G.grips) hat ein Opfer e und ein oder zwei Angreifer (by) desselben Teams, t läuft von 0 bis 1.
// s.prey = Schiff, das s entern soll. s.safe = Sekunden, in denen s nach einem Enterkampf nicht geentert werden kann.
const BOARD = { weak: .3, time: 5, reach: 1.9, hurt: .25, left: .15, safe: 8, slow: .7, tough: .4 }; // slow und tough: Angeschlagene Schiffe fahren langsamer und sinken nicht so schnell, sonst bliebe zum Antippen keine Zeit
const MEN = { sloop: 20, brig: 45, frigate: 90 }; // Mannschaft. Bosse und Handelsschiffe fehlen, sie lassen sich nicht entern
const weak = e => e.hp > 0 && !!MEN[e.type] && e.hp < e.max * BOARD.weak;
const gripOf = s => G.grips.find(g => g.e === s || g.by.includes(s));
const boardable = (e, side) => G.board && !e.tower && weak(e) && !(e.safe > 0) && foes(e.side, side) && !G.grips.some(g => g.by.includes(e) || (g.e === e && foes(g.by[0].side, side)));
// Kampfkraft: Verletzte Schiffe haben weniger Leute. Mit dem Verhältnis steigt die Chance steil an
const might = s => MEN[s.type] * (.5 + .5 * s.hp / s.max);
const boardOdds = (by, e) => { const a = by.reduce((n, s) => n + might(s), 0) ** 3; return a / (a + might(e) ** 3); };
const boardersOf = (e, side) => G.ships.filter(s => s.prey === e && s.hp > 0 && !foes(s.side, side));
// Höchstens zwei Schiffe je Team legen an, die nahen und großen zuerst
function pickBoarders(ships, e) {
  const free = ships.filter(s => s.hp > 0 && MEN[s.type] && TYPES[s.type].balls && !gripOf(s)), busy = free.length ? boardersOf(e, free[0].side).filter(s => !free.includes(s)).length : 2;
  return free.sort((a, b) => dist(a, e) - might(a) / 15 - dist(b, e) + might(b) / 15).slice(0, Math.max(0, 2 - busy));
}
function orderBoard(ships, e) {
  if (!ships.length || !boardable(e, ships[0].side)) return 'no'; const go = pickBoarders(ships, e); if (!go.length) return 'full';
  for (const s of fleet(ships[0].side)) if (s.target === e) { s.target = null; s.path = []; } // sonst versenken sie die Beute
  for (const s of ships) if (go.includes(s)) { s.prey = e; s.target = s.back = null; s.path = []; s.repath = 0; s.goal = null; } else if (s.prey === e && !gripOf(s)) s.prey = null;
  return 'ok';
}
// Das eigene Team schießt nicht von selbst auf ein Schiff, das gleich geentert wird
const spared = (e, side) => !e.tower && G.ships.some(s => s.prey === e && s.hp > 0 && !foes(s.side, side) && dist(s, e) < 9);
const gripped = (e, side) => G.grips.some(g => g.e === e && !foes(g.by[0].side, side));

// Bewegung eines Schiffs mit Enterbefehl oder in Seilen. true = moveShip() hat nichts mehr zu tun
function boardMove(s, dt) {
  if (gripOf(s)) { s.v = 0; s.off = null; return true; }
  const e = s.prey; if (!e) return false;
  if (e.hp <= 0 || !foes(e.side, s.side)) { s.prey = null; return false; }
  if (!boardable(e, s.side)) { s.prey = null; if (!(e.safe > 0) && !G.grips.some(g => g.e === e)) orderAttack([s], e); return false; } // hat sich erholt: wieder kämpfen
  if (s.off) { castOff(s, dt); return true; }
  const d = dist(s, e); if (d < BOARD.reach) { grapple(s, e); return true; }
  if (d < 3 && sailable((s.x + e.x) / 2, (s.y + e.y) / 2)) { s.path = []; steer(s, Math.atan2(e.y - s.y, e.x - s.x), 1, dt); return true; }
  s.repath -= dt; if (s.repath <= 0 || !s.path.length) { s.path = findPath(s, e); s.repath = .7; } if (s.path.length) follow(s, dt); return true;
}
function grapple(s, e) {
  let g = G.grips.find(g => g.e === e); if (g) { if (g.by.length > 1) { s.prey = null; return; } g.by.push(s); }
  else {
    g = { e, by: [s], t: 0 }; G.grips.push(g); e.target = e.prey = null; e.path = []; e.off = null;
    tell(s.side, 'Die Enterhaken sitzen! Haltet durch', 'bell'); tell(e.side, yourShip(e.type) + ' wird geentert! Versenke den Angreifer', 'low');
  }
  s.path = []; s.target = null; for (const k of G.ships) if (k.target === e && !foes(k.side, s.side)) { k.target = null; k.path = []; }
}
// Längsseits ziehen, je ein Angreifer auf jeder Seite
function berth(g, dt) {
  const e = g.e, nx = -Math.sin(e.a), ny = Math.cos(e.a); g.side ||= (g.by[0].x - e.x) * nx + (g.by[0].y - e.y) * ny < 0 ? -1 : 1;
  g.by.forEach((s, i) => {
    const o = (SHIPLOOK[s.type].B + SHIPLOOK[e.type].B) * .5 + .3, w = i ? -g.side : g.side, x = e.x + nx * o * w, y = e.y + ny * o * w, d = Math.hypot(x - s.x, y - s.y), k = Math.min(1, dt * 1.4 / (d || 1));
    if (sailable(s.x + (x - s.x) * k, s.y + (y - s.y) * k)) { s.x += (x - s.x) * k; s.y += (y - s.y) * k; }
    const a = Math.abs(angDiff(e.a, s.a)) < 1.5708 ? e.a : e.a + Math.PI, m = dt * 2; s.a += Math.max(-m, Math.min(m, angDiff(a, s.a)));
  });
}
function boardTick(dt) {
  for (const s of G.ships) if (s.safe > 0) s.safe -= dt;
  for (const g of [...G.grips]) {
    const first = g.by[0]; g.by = g.by.filter(s => s.hp > 0); if (g.by[0] !== first) g.side = -g.side;
    const all = [g.e, ...g.by]; if (g.e.hp <= 0 || !g.by.length) { G.grips.splice(G.grips.indexOf(g), 1); all.forEach(s => { s.prey = null; }); if (g.e.hp > 0) { g.e.safe = BOARD.safe; tell(g.e.side, 'Der Angreifer ist versenkt, ' + yourShip(g.e.type).replace('D', 'd') + ' ist frei', 'bell'); } continue; }
    berth(g, dt); all.forEach(s => { s.calm = 0; }); boardFx(g, dt); // im Kampf wird nicht repariert
    if ((g.t += dt / BOARD.time * g.by.length) < 1) continue;
    G.grips.splice(G.grips.indexOf(g), 1); const won = Math.random() < boardOdds(g.by, g.e); all.forEach(s => { s.prey = null; s.re = 1.5; }); if (won) capture(g.e, g.by[0]); else repel(g);
  }
}
function capture(e, by) {
  const side = by.side, old = e.side, name = TYPES[e.type].name; e.side = side; e.hp = Math.max(e.hp, e.max * BOARD.left); e.safe = BOARD.safe; e.grp = isMerchant(e) ? undefined : by.grp; e.path = []; for (const k of ['to', 'flee', 'back', 'leg', 'fix', 'goal', 'escort', 'post', 'hunt', 'no', 'target']) e[k] = null;
  for (const s of G.ships) { if (s.target === e && !foes(s.side, side)) { s.target = null; s.path = []; } if (s.prey === e && !foes(s.side, side)) s.prey = null; }
  G.sunk[side]++; G.pts[side] += Math.round(TYPES[e.type].cost / 3); // Punkte wie fürs Versenken, statt Gold gibt es das Schiff
  for (const s of sides()) if (s === side) tell(s, name + (isMerchant(e) ? ' gekapert! Gib ihm einen Zielhafen' : ' gekapert! Bring sie zum Reparieren in den Hafen'), 'coin'); else if (s === old) tell(s, yourShip(e.type) + ' wurde gekapert!', 'low'); else if (!foes(s, side)) tell(s, 'Dein Team hat ' + (isMerchant(e) ? 'einen ' : 'eine ') + name + ' gekapert', 'bell');
}
function repel(g) {
  g.e.safe = BOARD.safe; for (const s of g.by) { s.hp = Math.max(1, s.hp - s.max * BOARD.hurt); s.hit = .25; s.safe = 3; }
  for (const k of new Set(g.by.map(s => s.side))) tell(k, 'Entern gescheitert, die Seile sind gerissen', 'low'); tell(g.e.side, yourShip(g.e.type) + ' hat die Enterer abgewehrt', 'bell');
}
// Musketenrauch über den Decks, auf jedem Handy selbst gerechnet
function boardFx(g, dt) { if (Math.random() < dt * 9) { const s = g.by[Math.random() * g.by.length | 0], k = Math.random(); smoke(s.x + (g.e.x - s.x) * k + rnd(-.25, .25), s.y + (g.e.y - s.y) * k + rnd(-.25, .25), rnd(.3, .6), Math.random() < .5 ? 'flash' : 'puff', rnd(.15, .5)); HOOK.sound('clash', g.e); } }

// Computergegner: entert, wenn es sich lohnt, und hilft einem Partner, der schon angelegt hat
function boardThink(side, me) {
  const need = [.8, .7, .6][skill(side)];
  for (const s of me) {
    if (s.prey || s.fix || s.hp < s.max * .4 || gripOf(s)) continue;
    const e = G.ships.filter(e => dist(s, e) < 7 && boardable(e, side) && boardersOf(e, side).length < 2).sort((a, b) => dist(s, a) - dist(s, b))
      .find(e => { const pals = boardersOf(e, side), p = pals.length ? boardOdds(pals, e) : 0; return boardOdds([...pals, s], e) >= need && (!pals.length || p < .8 || pals.some(q => q.side !== side)); });
    if (e) orderBoard([s], e);
  }
}
