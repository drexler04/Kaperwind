// Handel: Händler pendeln zwischen Heimathafen und Zielhafen, der Kai schafft Platz für mehr Schiffe. Läuft nur, wenn G.trade an ist;
// sonst rechnet das Spiel genau wie ohne diese Datei. Abwracken (scrap) gibt es immer.
// Händler: s.to = Zielhafen, s.load = Gold an Bord (dann geht es heim), s.flee = Hafen, zu dem er gerade flieht.
// Kriegsschiffe: s.back = Platz, an den sie nach dem Verteidigen eines Händlers zurückfahren.
const TRADE = { max: 3, kais: 2, reach: 1.4, help: 8, leash: 13, rest: 6, peace: 5 };
TYPES.merchant = { name: 'Händler', hp: 220, sp: 1.2, turn: 1.1, balls: 0, cost: 250, time: 6 };
SHIPLOOK.merchant = SHIPLOOK.trader; MEN.merchant = 8;
WORKS.kai = { name: 'Kai', cost: [500] };
const isMerchant = s => s.type === 'merchant', merchants = side => fleet(side).filter(isMerchant);
const warships = side => G.trade ? fleet(side).filter(s => !isMerchant(s)) : fleet(side);
const dockOf = p => ({ x: p.dx, y: p.dy }), yourShip = type => type === 'merchant' ? 'Dein Händler' : 'Deine ' + TYPES[type].name;
// Plätze in der Flotte: jeder Kai in einem eigenen Hafen bringt einen, höchstens zwei zählen
const kais = side => G.ports.filter(p => p.own === side && p.k).length, capOf = side => G.max + Math.min(TRADE.kais, G.trade ? kais(side) : 0);
const canTrade = (side, p) => !!p && p !== base(side) && !(p.side && G.out[p.side]) && (p.own ? !foes(p.own, side) : !p.side);
// Weg vom Heimathafen zum Ziel, einmal je Karte gesucht. Weite Fahrten bringen überproportional viel
const _lanes = new Map();
function lane(side, p) {
  const h = base(side), k = MAP + h.id + p.id; if (_lanes.has(k)) return _lanes.get(k); const pts = [dockOf(h), ...findPath(dockOf(h), dockOf(p))];
  const l = { pts, len: pts.reduce((n, q, i) => i ? n + dist(q, pts[i - 1]) : 0, 0) }; _lanes.set(k, l); return l;
}
const fare = (side, p) => { const L = lane(side, p).len; return Math.round((3 * L + L * L / 20) / 10) * 10 + 10 * p.m; };
function orderRoute(side, ships, p) {
  if (!G.trade || G.out[side] || !canTrade(side, p)) return 'no'; const m = ships.filter(s => isMerchant(s) && s.side === side && s.hp > 0); if (!m.length) return 'no';
  for (const s of m) { s.to = p.id; s.flee = s.leg = null; s.path = []; } return 'ok';
}
// Ein Schritt eines Händlers: Wohin als Nächstes? Gefahren wird danach wie sonst auch in moveShip()
function ply(s, dt) {
  const side = s.side, home = base(side), at = p => dist(s, dockOf(p)) < TRADE.reach; if (G.grips.length && gripOf(s)) return;
  if (G.out[side]) { if (s.to) { s.to = s.leg = s.flee = null; s.path = []; tell(side, 'Dein Heimathafen ist gefallen, der Handel endet', 'low'); } s.load = 0; return; }
  if (s.load && at(home)) {
    const g = s.load, p = G.ports.find(p => p.id === s.from), pal = p && p.own && p.own !== side && !foes(p.own, side) ? p.own : 0; s.load = 0; s.from = null; G.gold[side] += g; tell(side, 'Dein Händler ist zurück: +' + g + ' Gold', 'coin');
    if (pal) { const h = Math.round(g / 2); G.gold[pal] += h; tell(pal, 'Handel mit deinem Partner: +' + h + ' Gold', 'coin'); }
  }
  if (s.flee) { // bleibt im sicheren Hafen, bis Ruhe ist und das Gröbste repariert wurde
    const p = G.ports.find(p => p.id === s.flee), ok = p && p.own && !foes(p.own, side) && !(p.side && G.out[p.side]);
    if (ok && (s.calm < TRADE.rest || (s.hp < s.max * .6 && dist(s, dockOf(p)) < 4))) { head(s, p, dt); return; } s.flee = s.leg = null; s.path = [];
  }
  if (!s.to) return; const p = G.ports.find(p => p.id === s.to), open = canTrade(side, p);
  if (!open && !s.shut) { s.shut = 1; tell(side, p.name + ' ist verloren, dein Händler wartet daheim', 'low'); } if (open) s.shut = 0;
  if (open && !s.load && at(p)) { s.load = fare(side, p); s.from = p.id; }
  head(s, s.load || !open ? home : p, dt);
}
// Kurs auf einen Hafen halten. Kommt er drei Sekunden lang nicht voran, sucht er den Weg neu
function head(s, p, dt) {
  if (s.leg !== p.id) { s.leg = p.id; s.path = []; s.stall = 3; s.was = null; } const d = dockOf(p); if (dist(s, d) < TRADE.reach) { s.path = []; return; }
  if ((s.stall -= dt) <= 0) { s.stall = 3; if (s.was && dist(s, s.was) < .8) s.path = []; s.was = { x: s.x, y: s.y }; } if (!s.path.length) s.path = findPath(s, d);
}
// Ein Händler wurde getroffen: Er flieht, und wartende Kriegsschiffe in der Nähe greifen den Angreifer an
function alarm(e) {
  if (gripOf(e)) return; if (e.flee) { const p = G.ports.find(p => p.id === e.flee); if (!p || !p.own || foes(p.own, e.side)) e.flee = null; }
  if (!e.flee && e.to) { const safe = p => dist(e, dockOf(p)) + (guarded(p) ? 0 : 12), p = G.ports.filter(p => p.own && !foes(p.own, e.side) && !(p.side && G.out[p.side])).sort((a, b) => safe(a) - safe(b))[0]; if (p) { e.flee = p.id; e.leg = null; } }
  const f = G.ships.filter(f => f.hp > 0 && f.side && TYPES[f.type].balls && foes(f.side, e.side) && dist(f, e) < RANGE * 1.3).sort((a, b) => (b.target === e) - (a.target === e) || dist(a, e) - dist(b, e))[0]; if (!f) return; // Türme: nur fliehen
  for (const k of fleet(e.side)) if (TYPES[k.type].balls && !k.target && !k.path.length && !k.prey && !k.fix && k.hp > k.max * .35 && !gripOf(k) && dist(k, e) < TRADE.help) { k.back ||= { x: k.x, y: k.y }; k.target = f; k.repath = 0; }
}
// Nach dem Verteidigen zurück an den alten Platz, auch wenn der Angreifer zu weit wegfährt
function guardPost(s) {
  if (s.target && s.target.hp > 0) { if (dist(s, s.back) < TRADE.leash) return; s.target = null; } s.target = null; s.path = dist(s, s.back) > 1 ? findPath(s, s.back) : []; s.back = null;
}

/* Abwracken */
const scrapPort = s => G.ports.find(p => p.own === s.side && !(p.side && G.out[p.side]) && dist(s, dockOf(p)) < 4), scrapGold = s => scrapPort(s) ? Math.round(TYPES[s.type].cost / 2) : 0;
function scrap(side, s) {
  if (!s || s.side !== side || s.hp <= 0 || s.hunt || !TYPES[s.type].cost || G.lv?.rule?.cargo?.(s, G.aim)) return 'no'; if (s.calm < TRADE.peace || gripOf(s)) return 'fight';
  const g = scrapGold(s); G.gold[side] += g; s.hp = 0; s.sink = 9; s.path = []; s.target = s.prey = null; return 'ok';
}

/* Computergegner */
// true = spart gerade auf einen Händler und kauft kein Kriegsschiff
function tradeThink(side, me, busy) {
  const M = merchants(side), n = G.queue[side].filter(q => q.type === 'merchant').length, foe = G.ships.filter(f => f.hp > 0 && f.side && foes(f.side, side) && TYPES[f.type].balls);
  const good = G.ports.filter(p => canTrade(side, p) && !foe.some(f => dist(f, dockOf(p)) < 9)).sort((a, b) => fare(side, b) / lane(side, b).len * (b.own ? 1 : .7) - fare(side, a) / lane(side, a).len * (a.own ? 1 : .7))[0];
  for (const s of M) if (good && !s.load && (!s.to || !canTrade(side, G.ports.find(p => p.id === s.to)))) orderRoute(side, [s], good);
  if (skill(side)) for (const s of M) if (s.calm < 3) { const f = foe.filter(f => dist(f, s) < 8).sort((a, b) => dist(a, s) - dist(b, s))[0]; if (f) me.filter(k => !k.target && !k.fix && !k.prey && dist(k, s) < 16).slice(0, 2).forEach(k => { orderAttack([k], f); k.goal = null; }); }
  if (fleet(side).length + G.queue[side].length >= capOf(side) - 1 && G.gold[side] >= 700) { const p = G.ports.find(p => p.own === side && !p.k); if (p) upgrade(side, p, 'kai'); }
  if (busy || !good || me.length < 3 || M.length + n >= (skill(side) ? 2 : 1) || G.t < 150) return false; build(side, 'merchant'); return true;
}
