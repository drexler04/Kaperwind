// Spielregeln: Schiffe, Kanonen, Häfen, Computergegner.
// Jeder Platz hat eine Seite 1 bis 5. Seite 1 ist immer, wer auf dieses Handy schaut.
const ROUND = 600, RANGE = 5.4, TRANGE = 6;
let ARC = .3; // Kanonen stehen seitlich: nur fast genau voraus und achtern bleibt ein toter Winkel
const TYPES = {
  sloop: { name: 'Schaluppe', hp: 75, sp: 1.9, turn: 2, balls: 3, cost: 150, time: 4 },
  brig: { name: 'Brigg', hp: 180, sp: 1.6, turn: 1.45, balls: 6, cost: 300, time: 6 },
  frigate: { name: 'Fregatte', hp: 370, sp: 1.35, turn: 1.1, balls: 11, cost: 550, time: 9 },
  // Handelsschiff: gehört niemandem (Seite 0), schießt nicht, wer es versenkt, bekommt die Ladung
  trader: { name: 'Handelsschiff', hp: 220, sp: .95, turn: .9, balls: 0, cost: 0, time: 0 },
  // Kampagne: eigenes Handelsschiff im Geleit. Es gehört Seite 5, die zum Team 1 zählt und von niemandem gelenkt wird
  convoy: { name: 'Handelsschiff', hp: 300, sp: .95, turn: .9, balls: 0, cost: 0, time: 0 },
  queen: { name: 'Rabenkönigin', hp: 2300, sp: 1.05, turn: .8, balls: 12, cost: 0, time: 0 },
};
SHIPLOOK.convoy = SHIPLOOK.trader;
// Ausbau der Häfen: Markt bringt Gold, Türme schützen, die Werft baut und repariert schneller
const LOOT = 180;
// Schatzinsel: einmal pro Runde nach HOARD_AT Sekunden. Wer dort HOARD_T Sekunden allein ankert, bekommt den Schatz
const HOARD_AT = 120, HOARD_T = 8, HOARD_GOLD = 600, HOARD_PTS = 100;
const WORKS = { market: { name: 'Markt', cost: [150, 300], gold: 2 }, tower: { name: 'Kanonenturm', cost: [250], hp: 400 }, yard: { name: 'Werft', cost: [200] } };
const DIFF = [{ inc: .7, aim: .75, gold: 100, group: 3 }, { inc: .85, aim: .9, gold: 150, group: 3 }, { inc: 1.15, aim: 1.05, gold: 250, group: 3 }];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), rnd = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => { let d = (a - b) % 6.283185; return d > 3.141593 ? d - 6.283185 : d < -3.141593 ? d + 6.283185 : d; };
let G = null, uid = 1;
const HOOK = { say() {}, sound() {}, won() {}, tell: null, shot: null }; // gefüllt von ui.js und net.js
// Meldung an eine Seite: beim Mehrspieler gehen die der anderen über HOOK.tell an ihr Handy
const tell = (side, text, snd) => { if (side === 1) { HOOK.say(text); if (snd) HOOK.sound(snd); } else HOOK.tell?.(side, text, snd); };
const tellAll = (text, snd) => { for (let s = 1; s <= G.P; s++) tell(s, text, snd); };

// Teams: im 2 gegen 2 spielen 1 und 3 gegen 2 und 4, sonst jeder für sich. Teamnummer = kleinste Seite darin
const teamOf = s => s === 5 && G.lv ? 1 : G.mode === 'team' && s > 2 ? s - 2 : s, foes = (a, b) => teamOf(a) !== teamOf(b);
const alive = side => G.towers.some(t => t.home === side && t.hp > 0), sides = () => Array.from({ length: G.P }, (_, i) => i + 1);
const teams = () => [...new Set(sides().map(teamOf))], teamPts = t => Math.floor(sides().reduce((a, s) => a + (teamOf(s) === t ? G.pts[s] : 0), 0));

// net: null = nur Computergegner, 'host' = rechnet für alle, 'guest' = zeigt nur an
// opt: kind = Karte und Modus, bots = Seiten des Computers, names = Spielernamen, board = Entern erlaubt, trade = Handel erlaubt (in der Kampagne legt es das Level fest)
function newGame(diff = 1, d, net = null, opt = {}) {
  const map = d?.mode || opt.kind || 'duel', mode = MAPS[map].mode || map, lv = MAPS[map].level || null, sc = MAPS[map].scenario || null, set = lv || sc; loadMap(map); const P = MAPS[map].seats, all = f => [0, ...Array.from({ length: P }, (_, i) => f(i + 1))], bots = opt.bots || (net ? [] : all(s => s).slice(2));
  // map = Karte, mode = Regeln, lv = Kampagnenlevel oder gemeinsames Szenario, sc = Szenario (scenarios.js). aim siehe chase()
  G = { net, map, mode, lv, sc, len: set?.time ?? ROUND, aim: lv ? { held: 0, t: 0, foe: 0, ...d?.aim } : null, route: d?.route ?? 0, raidT: d?.raidT ?? lv?.raids?.first ?? 0, raidN: d?.raidN ?? 0, P, max: P > 2 ? 6 : 8, t: d?.t ?? set?.time ?? ROUND, diff, bot: all(s => bots.includes(s)), names: all(s => opt.names?.[s] || (bots.includes(s) && !(lv && s % 2 === 0) ? 'Computer' : '')), look: all(s => lv && s === 4 ? 2 : s), gold: d?.gold ?? all(s => sc?.gold !== undefined ? sc.gold : bots.includes(s) ? DIFF[lv && s % 2 ? 1 : diff].gold : 200), pts: d?.pts ?? all(() => 0), sunk: d?.sunk ?? all(() => 0), razed: d?.razed ?? all(() => 0), out: all(() => false), queue: d?.queue?.map(q => q && q.map(o => ({ ...o }))) ?? all(() => []), cool: d?.cool ?? all(() => 0), ai: all(() => Math.random() * 1.6), whim: Array.from({ length: 25 }, () => Math.random() * 3), ships: [], balls: [], fx: [], crates: d?.crates ?? [], wake: [], over: false, hoard: d?.hoard ? { ...d.hoard } : null, hoardDone: d ? !!d.hoardDone : !!sc && !sc.hoard, crateT: 8, tradeT: d?.tradeT ?? lv?.trade?.first ?? 25, moved: !!d, board: set ? !!set.board : !!(d ? d.board : opt.board), trade: set ? !!set.goods : !!(d ? d.trade : opt.trade), grips: [] };
  G.ports = Object.values(TOWNS).map(T => { const [own, m, w, k = 0] = d?.ports?.[T.id] || [T.own ?? T.side, 0, 0]; return { ...T, own, m, w, k, cap: 0 }; }); // m = Marktstufe, w = Werft, k = Kai
  // hp -1 = freier Bauplatz, 0 = Ruine. home = zählt zum Überleben dieser Seite, slot = Hafen des Bauplatzes
  G.towers = TOWERS.map((o, i) => ({ id: -1 - i, o, x: o.x, y: o.y, side: o.slot ? G.ports.find(p => p.id === o.slot).own : o.side, home: o.side, slot: o.slot || null, port: o.port, grow: 0, max: o.slot ? WORKS.tower.hp : lv && o.side % 2 === 0 ? lv.fort[diff] : 620, hp: d?.towers?.[i] ?? (o.slot ? (lv && TOWNS[o.slot].own ? WORKS.tower.hp : -1) : lv && o.side % 2 === 0 ? lv.fort[diff] : 620), tower: true, re: Math.random() * 2, hit: 0 }));
  if (d) { for (const s of d.ships) Object.assign(spawn(s.type, s.side, s.x, s.y), { x: s.x, y: s.y, hp: s.hp, max: s.max || TYPES[s.type].hp, a: s.a, id: s.id || uid++ }, extra(s)); uid = Math.max(uid, ...G.ships.map(s => s.id + 1)); for (const s of sides()) G.out[s] = !alive(s); }
  else if (sc?.start) sc.start.forEach(([t, side, x, y, a = 0]) => { spawn(t, side, x, y).a = a * DEG; });
  // Auf gespiegelten Karten auch die Startplätze spiegeln
  else for (const side of sides()) { const p = base(side); if (!p) continue; const a = p.ang * DEG, c = Math.cos(a), n = Math.sin(a); ['brig', 'sloop'].forEach((t, i) => { const o = (i * 2 - 1) * (!lv && mode !== 'ffa' && side % 2 === 0 ? -1 : 1); spawn(t, side, p.dx + c * .6 - n * o, p.dy + n * .6 + c * o).a = a; }); }
  if (lv) { G.look[5] = 0; G.bot[5] = true; if (!d) G.raidT = lv.raids?.first ?? lv.waves?.first ?? 0; for (const s of sides()) G.out[s] = !alive(s); if (!d && net !== 'guest' && lv.boss) { const q = spawn('queen', 2, ...lv.lair); q.hp = q.max = lv.boss[diff]; (lv.escort?.[diff] || []).forEach((t, i) => { spawn(t, 2 + i % 2 * 2, lv.lair[0] + (i % 2 ? -2.5 : 2.5), lv.lair[1] + (i % 2 ? 2.5 : -2.5)).escort = 1; }); } if (!d && net !== 'guest') (lv.guards || []).forEach(([t, x, y, from = 0], i) => diff >= from && spawn(t, 2 + i % 2 * 2, x, y)); }
  if (lv?.rule) ruleStart(!d && net !== 'guest'); // Kapitel 2, siehe rules2.js
}
// Was sich Schiffe in Kapitel 2 merken (rules2.js): Wachposten, Geleit, Flotte und die Uhren der Bosse
const extra = s => Object.fromEntries(['post', 'escort', 'no', 'ram', 'gun', 'call', 'was', 'hunt', 'grp', 'to', 'load', 'from', 'flee', 'back'].filter(k => s[k] !== undefined).map(k => [k, s[k]]));
const saveGame = () => G && !G.over && !G.net ? { mode: G.map, board: G.board, trade: G.trade, queue: G.queue, cool: G.cool, crates: G.crates, aim: G.aim, route: G.route, tradeT: G.tradeT, raidT: G.raidT, raidN: G.raidN, hoard: G.hoard, hoardDone: G.hoardDone, t: G.t, diff: G.diff, gold: G.gold, pts: G.pts, sunk: G.sunk, razed: G.razed, ports: Object.fromEntries(G.ports.map(p => [p.id, [p.own, p.m, p.w, p.k]])), towers: G.towers.map(t => t.hp), ships: G.ships.filter(s => s.hp > 0).map(s => ({ id: s.id, type: s.type, side: s.side, x: s.x, y: s.y, a: s.a, hp: s.hp, max: s.max, ...extra(s) })) } : null;
const base = side => G.ports.find(p => p.side === side);
const fleet = side => G.ships.filter(s => s.side === side && s.hp > 0);
// In der Kampagne spielt ein Computer als Mitspieler immer auf Mittel, die Schwierigkeit gilt nur für den Gegner
const skill = side => G.lv && teamOf(side) === 1 ? 1 : G.diff;
const income = side => G.out[side] ? 0 : G.ports.reduce((a, p) => a + (p.own === side ? 3 + WORKS.market.gold * p.m : 0), 0) * (G.bot[side] ? DIFF[skill(side)].inc * (G.lv?.rivals && teamOf(side) === 2 ? G.lv.purse[G.diff] : 1) : 1);
function spawn(type, side, x, y) {
  const p = nearestSea(x, y), T = TYPES[type], s = { id: uid++, type, side, x: p.x, y: p.y, a: 0, v: 0, hp: T.hp, max: T.hp, re: Math.random() * 1.5, path: [], target: null, circ: Math.random() < .5 ? 1 : -1, repath: 0, calm: 9, hit: 0, sink: 0, ph: Math.random() * 6 };
  G.ships.push(s); return s;
}
// In der Kampagne sind nicht von Anfang an alle Schiffe und Ausbauten frei
const allowed = (what, k) => (G.lv || G.sc)?.[what]?.includes(k) ?? true;
function build(side, type) {
  const T = TYPES[type]; if (!T?.cost || !allowed('ships', type) || (type === 'merchant' && !G.trade)) return 'no'; if (G.out[side]) return 'out'; if (G.gold[side] < T.cost) return 'gold'; if (type === 'merchant' && merchants(side).length + G.queue[side].filter(q => q.type === type).length >= TRADE.max) return 'many'; if (fleet(side).filter(s => !s.hunt).length + G.queue[side].length >= (G.lv?.rivals && teamOf(side) === 2 ? G.lv.fleet[G.diff] : capOf(side))) return 'full';
  G.gold[side] -= T.cost; G.queue[side].push({ type, t: T.time, T: T.time }); return 'ok';
}
// Alle Türme eines Hafens: daheim die drei vom Start und zwei Bauplätze, sonst nur die Bauplätze
const portTowers = p => G.towers.filter(t => t.port === p.id), guarded = p => portTowers(p).some(t => t.hp > 0);
function level(p, what) { return what === 'market' ? p.m : what === 'yard' ? p.w : what === 'kai' ? p.k : portTowers(p).filter(t => t.hp > 0).length; }
// Höchststufe und Preis des nächsten Ausbaus. Jeder Turm kostet gleich viel, auch ein wieder aufgebauter
const maxLevel = (p, what) => what === 'tower' ? portTowers(p).length : WORKS[what].cost.length;
const price = (p, what) => { const n = level(p, what); return n >= maxLevel(p, what) ? undefined : WORKS[what].cost[what === 'tower' ? 0 : n]; };
function upgrade(side, p, what) {
  if (!p || p.own !== side || (p.side && G.out[side]) || !allowed('works', what) || (what === 'kai' && !G.trade)) return 'no'; const cost = price(p, what); if (cost === undefined) return 'max'; if (what === 'kai' && kais(side) >= TRADE.kais) return 'cap'; if (G.gold[side] < cost) return 'gold';
  G.gold[side] -= cost; if (what === 'market') p.m++; else if (what === 'yard') p.w = 1; else if (what === 'kai') p.k = 1; else { const t = portTowers(p).find(t => t.hp <= 0); t.side = side; t.hp = 40; t.grow = t.max - 40; t.re = 3; } return 'ok';
}
// Jeder gegen jeden: ab 70 % Restzeit werden die Türme morsch, am Ende halten sie nur ein Siebtel. So endet etwa jede zweite Partie vor Ablauf der Zeit
const decay = () => G.mode === 'ffa' ? Math.max(0, Math.min(1, (G.len * .7 - G.t) / (G.len * .5))) : 0;
// Handelsschiffe fahren quer übers Meer. Auf gespiegelten Karten entlang der Spiegelachse, damit keiner näher dran ist
function sendTrader() {
  const fwd = Math.random() < .5, a = Math.random() * 6.283, R = N / 2 - 4, c = N / 2;
  let from = G.mode === 'ffa' ? { x: c + Math.cos(a) * R, y: c + Math.sin(a) * R } : { x: 4, y: 4 }, to = G.mode === 'ffa' ? { x: c - Math.cos(a) * R, y: c - Math.sin(a) * R } : { x: N - 4, y: N - 4 };
  if (!fwd) [from, to] = [to, from];
  spawn('trader', 0, from.x, from.y).goal = nearestSea(to.x, to.y); tellAll('Ein Handelsschiff ist in Sicht!', 'bell');
}
function sail(s) { // Kurs halten; am Ziel verschwindet es
  if (s.path.length) return; if (!s.goal) s.goal = nearestSea(s.x > N / 2 ? 4 : N - 4, s.y > N / 2 ? 4 : N - 4);
  if (dist(s, s.goal) < 2.5) { s.hp = 0; s.sink = 9; } else s.path = findPath(s, s.goal);
}
// Auf gespiegelten Karten liegt der Schatz auf der Spiegelachse neben der Mittelinsel, zu fünft genau in der Mitte.
// Dort liegt Land, darum reicht da ein größerer Ankerkreis
function showHoard() {
  const c = N / 2; let x = c, r = 5.5; G.hoardDone = true;
  if (G.mode !== 'ffa') { const way = Math.random() < .5 ? 1 : -1; r = 3.4; for (let d = 0; d < 20; d += .5) if (coast(c + way * d, c + way * d) < -2.5) { x = c + way * d; break; } }
  G.hoard = { x, y: x, r, cap: 0, by: 0 }; tellAll('Die Schatzinsel ist aufgetaucht! Ankere dort, um den Schatz zu heben', 'bell');
}
function digHoard(dt) {
  const h = G.hoard, n = sides().map(k => [k, warships(k).filter(s => dist(s, h) < h.r).length]).filter(q => q[1]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  if (!n.length) { h.cap = Math.max(0, h.cap - dt / HOARD_T); return; } if (n.some(q => foes(q[0], n[0][0]))) return; // umkämpft: es geht nicht weiter
  const w = n.some(q => q[0] === h.by) ? h.by : n[0][0]; if (h.by !== w) { h.by = w; h.cap = 0; }
  if ((h.cap += dt / HOARD_T) < 1) return;
  G.hoard = null; G.gold[w] += HOARD_GOLD; G.pts[w] += HOARD_PTS;
  for (const s of sides()) if (s === w) tell(s, 'Schatz gehoben! +' + HOARD_GOLD + ' Gold', 'coin'); else tell(s, foes(s, w) ? 'Der Feind hat den Schatz gehoben' : 'Dein Team hat den Schatz gehoben', 'low');
}
/* Befehle */
function orderMove(ships, x, y) {
  const n = ships.length, a = n ? Math.atan2(y - ships[0].y, x - ships[0].x) + 1.5708 : 0;
  ships.forEach((s, i) => { const o = (i - (n - 1) / 2) * 1.35; s.target = s.prey = s.back = null; if (isMerchant(s)) s.to = s.flee = s.leg = null; s.path = findPath(s, { x: x + Math.cos(a) * o, y: y + Math.sin(a) * o }); });
}
function orderAttack(ships, e) { ships.forEach(s => { if (isMerchant(s)) return; s.target = e; s.prey = s.back = null; s.path = []; s.repath = 0; s.circ = Math.random() < .5 ? 1 : -1; }); }
const enemiesOf = side => [...G.ships.filter(s => s.hp > 0 && foes(s.side, side)), ...G.towers.filter(t => t.hp > 0 && foes(t.side, side))];
const inRange = (s, r, ok) => { let b = null, bd = r; for (const e of enemiesOf(s.side)) { if ((ok && !ok(e)) || (G.board && spared(e, s.side))) continue; const d = dist(s, e); if (d < bd) { bd = d; b = e; } } return b; };

function shoot(s, e, n) {
  const T = TYPES[s.type], L = s.tower ? .1 : SHIPLOOK[s.type].L * .3, aim = G.bot[s.side] ? DIFF[skill(s.side)].aim : 1; HOOK.shot?.(s, e, n);
  for (let i = 0; i < n; i++) {
    const k = n > 1 ? (i / (n - 1) - .5) * 2 * L : 0, x = s.x + (s.tower ? 0 : Math.cos(s.a) * k), y = s.y + (s.tower ? 0 : Math.sin(s.a) * k), d = Math.hypot(e.x - x, e.y - y), fly = .35 + d / 7, spread = (.1 + d * .085) / aim;
    const tx = e.x + (e.v ? Math.cos(e.a) * e.v * fly : 0) + rnd(-1, 1) * spread, ty = e.y + (e.v ? Math.sin(e.a) * e.v * fly : 0) + rnd(-1, 1) * spread;
    G.balls.push({ x0: x, y0: y, x1: tx, y1: ty, z0: s.tower ? 1.2 : .25, t: -Math.random() * .3, fly, side: s.side, e, fired: false, dmg: 5 });
  }
  s.calm = 0;
}
// Breitseite: sofortige Salve, doppelt nur gegen Schiffe, sonst fiele ein Turm auf einen Schlag
function broadside(side, ships) {
  if (G.cool[side] > 0) return 'cool'; let n = 0;
  for (const s of ships) { if (gripOf(s)) continue; const e = s.target && dist(s, s.target) < RANGE * 1.15 ? s.target : inRange(s, RANGE * 1.15); if (e) { shoot(s, e, TYPES[s.type].balls * (e.tower ? 1 : 2)); s.re = 2.9; n++; } }
  if (!n) return 'none'; G.cool[side] = 14; return 'ok';
}
// Kugeln reißen Mauern etwas schneller ein als Schiffsrümpfe
function damage(e, dmg, by) {
  if (e.hp <= 0) return; if (e.tower) dmg *= 1.3 * (1 + 6 * decay()); else if (G.board && weak(e)) dmg *= BOARD.tough; e.hp -= dmg; e.hit = .25; e.calm = 0;
  if (e.hp > 0) { if (isMerchant(e)) alarm(e); else if (!e.tower && e.side && e.type !== 'convoy' && !e.target && !e.prey && !e.path.length) { const f = inRange(e, RANGE * 1.3); if (f) e.target = f; } return; }
  e.hp = 0; e.grow = 0;
  if (!e.tower && !e.side) { // Handelsschiff gekapert
    if (G.aim) G.aim[teamOf(by) === 1 ? 'held' : 'foe']++; G.sunk[by]++; G.pts[by] += 50; G.gold[by] += LOOT; HOOK.sound('boom', e, 1); for (let i = 0; i < 8; i++) smoke(e.x + rnd(-.4, .4), e.y + rnd(-.4, .4), rnd(.1, .8), i % 2 ? 'smoke' : 'fire', rnd(.6, 1.4));
    for (const s of sides()) if (s === by) tell(s, 'Handelsschiff gekapert! +' + LOOT + ' Gold', 'coin'); else if (foes(s, by)) tell(s, 'Der Feind hat das Handelsschiff gekapert'); return;
  }
  if (e.type === 'convoy') { G.aim.foe++; HOOK.sound('boom', e, 1); for (let i = 0; i < 8; i++) smoke(e.x + rnd(-.4, .4), e.y + rnd(-.4, .4), rnd(.1, .8), i % 2 ? 'smoke' : 'fire', rnd(.6, 1.4)); tellAll('Ein Handelsschiff aus dem Geleit ist verloren!', 'low'); return; }
  if (e.tower) { G.pts[by] += e.slot ? 75 : 150; for (let i = 0; i < 14; i++) smoke(e.x + rnd(-.5, .5), e.y + rnd(-.5, .5), rnd(0, 1.1), i % 3 ? 'smoke' : 'fire', rnd(.8, 2)); HOOK.sound('boom', e, 1.4); G.razed[by]++; if (!e.home || alive(e.home)) { tell(by, 'Ein Turm von ' + (e.slot ? G.ports.find(p => p.id === e.slot) : base(e.side)).name + ' ist gefallen!'); tell(e.side, 'Der Feind hat einen deiner Türme zerstört!'); } else fall(e.side); }
  else { G.sunk[by]++; const c = TYPES[e.type].cost, loot = Math.round(c * .35 + (e.load || 0) / 2); G.pts[by] += Math.round(c / 3); G.gold[by] += loot; G.crates.push({ x: e.x, y: e.y, g: 50, t: 40 }); HOOK.sound('boom', e, 1); for (let i = 0; i < 8; i++) smoke(e.x + rnd(-.4, .4), e.y + rnd(-.4, .4), rnd(.1, .8), i % 2 ? 'smoke' : 'fire', rnd(.6, 1.4)); tell(by, TYPES[e.type].name + ' versenkt!' + (c ? ' +' + loot + ' Gold' : '')); tell(e.side, yourShip(e.type) + ' ist gesunken'); }
}
// Alle Türme weg: keine neuen Schiffe mehr. Ist das ganze Team gefallen, scheidet es aus
function fall(side) {
  if (G.lv && teamOf(side) === 2) { G.out[side] = true; return; } // Festungen verwaltet chase()
  G.out[side] = true; G.queue[side] = []; if (G.mode !== 'duel') tellAll(base(side).name + (G.names[side] ? ' (' + G.names[side] + ')' : '') + ' ist gefallen!', 'low');
  if (teams().filter(t => sides().some(s => teamOf(s) === t && !G.out[s])).length < 2) return;
  for (const s of sides()) if (teamOf(s) === teamOf(side) && !sides().some(o => teamOf(o) === teamOf(side) && !G.out[o])) { G.ships.forEach(k => { if (k.side === s) k.hp = 0; }); G.ports.forEach(p => { if (!p.side && p.own === s) { p.own = 0; portTowers(p).forEach(t => { if (t.hp > 0) t.hp = 0; }); } }); }
}
function smoke(x, y, z, k, life) { if (G.fx.length < 220) G.fx.push({ x, y, z, k, t: 0, life, vx: rnd(-.12, .28), vy: rnd(-.3, .05), vz: rnd(.15, .5) }); }

/* Bewegung */
function steer(s, a, want, dt) {
  const T = TYPES[s.type], d = angDiff(a, s.a), m = T.turn * dt; s.a += Math.max(-m, Math.min(m, d));
  const v = want * T.sp * (s.limp || (G.board && weak(s) ? BOARD.slow : 1)) * (Math.abs(d) > 1.1 ? .4 : Math.abs(d) > .5 ? .75 : 1); s.v += Math.max(-2.5 * dt, Math.min(1.6 * dt, v - s.v));
  const nx = s.x + Math.cos(s.a) * s.v * dt, ny = s.y + Math.sin(s.a) * s.v * dt;
  if (sailable(nx, ny)) { s.x = nx; s.y = ny; s.stuck = Math.max(0, (s.stuck || 0) - dt); return true; }
  const along = sailable(nx, s.y), across = sailable(s.x, ny); if (along && (!across || Math.random() < .5)) s.x = nx; else if (across) s.y = ny;
  s.v *= .9; s.stuck = (s.stuck || 0) + dt; if (s.stuck > .8) { s.off = offshore(s.x, s.y); s.circ *= -1; s.stuck = 0; } return false;
}
// An der Küste festgefahren: erst ins freie Wasser treiben, dann den Weg zum selben Ziel neu suchen
function castOff(s, dt) {
  const d = dist(s, s.off), k = Math.min(1, dt * 1.2 / (d || 1)); s.x += (s.off.x - s.x) * k; s.y += (s.off.y - s.y) * k; if (d > .1) return;
  s.off = null; if (s.path.length) s.path = findPath(s, s.path.at(-1));
}
function follow(s, dt) { const p = s.path[0], d = dist(s, p), last = s.path.length === 1; if (d < (last ? .35 : .8)) { s.path.shift(); return; } steer(s, Math.atan2(p.y - s.y, p.x - s.x), last ? Math.min(1, .3 + d * .5) : 1, dt); }
function moveShip(s, dt) {
  if (s.target && s.target.hp <= 0) { s.target = null; s.path = []; }
  if (G.board && boardMove(s, dt)) return;
  if (s.off) { castOff(s, dt); return; }
  if (s.target) {
    const e = s.target, d = dist(s, e), to = Math.atan2(e.y - s.y, e.x - s.x);
    if (d > RANGE * .88) { s.repath -= dt; if (s.repath <= 0 || !s.path.length) { s.path = findPath(s, e); s.repath = 1 + Math.random() * .5; } if (s.path.length) follow(s, dt); }
    else { // Breitseite zeigen und den Gegner umkreisen
      s.path = []; const bias = Math.max(-.7, Math.min(.7, (d - RANGE * .6) * .5)), go = c => to + c * (1.5708 - bias), ok = a => sailable(s.x + Math.cos(a) * 1.3, s.y + Math.sin(a) * 1.3);
      let a = go(s.circ); if (!ok(a)) { a = go(-s.circ); if (ok(a)) s.circ *= -1; else a = null; } if (a === null) steer(s, to + 1.5708, 0, dt); else steer(s, a, .6, dt);
    }
  } else if (s.path.length) follow(s, dt);
  else { const e = inRange(s, RANGE); if (e) { const to = Math.atan2(e.y - s.y, e.x - s.x), l = to + 1.5708, r = to - 1.5708; steer(s, Math.abs(angDiff(l, s.a)) < Math.abs(angDiff(r, s.a)) ? l : r, 0, dt); } else steer(s, s.a, 0, dt); }
}

function shipFx(s, dt) { // Kielwasser und Rauch
  if (s.v > .5 && (s.wk = (s.wk || 0) - dt) <= 0) { s.wk = .11; const L = SHIPLOOK[s.type].L * .4; G.wake.push({ x: s.x - Math.cos(s.a) * L, y: s.y - Math.sin(s.a) * L, t: 0, a: s.a }); }
  if ((s.hp < s.max * .4 || s.type === 'brander') && Math.random() < dt * (s.type === 'brander' ? 12 : 5)) smoke(s.x, s.y, .4, (s.hp < s.max * .2 || s.type === 'brander') && Math.random() < .5 ? 'fire' : 'smoke', 1.2);
}
function tick(dt) {
  if (G.over) { stepFx(dt); return; }
  G.t -= dt; G.odd = !G.odd; const turn = a => G.odd ? a : [...a].reverse(); // Reihenfolge abwechseln, sonst ist der erste Platz im Vorteil
  if (decay() > 0 && !G.rot) { G.rot = true; tellAll('Die Türme werden morsch und fallen jetzt schneller', 'low'); }
  if (G.lv) { raids(dt); chase(dt); if (G.over) return; }
  else if ((!G.sc || G.sc.traders) && !G.ships.some(s => !s.side && s.hp > 0) && (G.tradeT -= dt) <= 0) { G.tradeT = rnd(35, 55); sendTrader(); if (G.mode === 'ffa') sendTrader(); }
  for (const side of turn(sides())) {
    G.gold[side] += income(side) * dt; G.cool[side] = Math.max(0, G.cool[side] - dt); G.pts[side] += G.ports.filter(p => !p.side && p.own === side).length * dt;
    const q = G.queue[side][0]; if (q && (q.t -= dt * (base(side).w ? 1.7 : 1)) <= 0) { G.queue[side].shift(); const b = base(side), s = spawn(q.type, side, b.dx + rnd(-1, 1), b.dy + rnd(-1, 1)); tell(side, TYPES[q.type].name + ' ist vom Stapel gelaufen', 'bell'); if (side === 1) HOOK.born?.(s); }
  }
  for (const s of turn(G.ships)) {
    if (s.hp <= 0) { s.sink += dt; continue; } const T = TYPES[s.type];
    if (!s.side) { sail(s); if (s.hp <= 0) continue; }
    if (s.type === 'convoy') { s.goal ||= nearestSea(...G.lv.convoy.to); if (dist(s, s.goal) < 3) { s.hp = 0; s.sink = 9; G.aim.held++; tellAll('Ein Handelsschiff ist in Sicherheit!', 'bell'); continue; } if ((s.stall = (s.stall || 0) - dt) <= 0) { s.stall = 3; if (!s.path.length || (s.was && dist(s, s.was) < .8)) s.path = findPath(s, s.goal); s.was = { x: s.x, y: s.y }; } }
    if (isMerchant(s)) ply(s, dt); else if (s.back) guardPost(s);
    moveShip(s, dt); s.calm += dt; s.hit = Math.max(0, s.hit - dt); s.re -= dt;
    if (s.side && T.balls && s.re <= 0 && !(G.board && gripOf(s))) { const beam = e => Math.abs(Math.sin(Math.atan2(e.y - s.y, e.x - s.x) - s.a)) > ARC; let e = s.target && dist(s, s.target) < RANGE && beam(s.target) ? s.target : inRange(s, RANGE, beam); if (e) { shoot(s, e, T.balls); s.re = 3.5 + Math.random() * .5; } }
    shipFx(s, dt);
    if (s.side && s.calm > 3) for (const p of G.ports) if (p.own && !foes(p.own, s.side) && !(p.side && G.out[p.side]) && dist(s, { x: p.dx, y: p.dy }) < 4) s.hp = Math.min(s.max, s.hp + dt * (p.side ? 11 : 6) * (p.w ? 2 : 1) * (s.type === 'queen' ? 3 : 1));
    if (s.side && T.balls) for (const c of G.crates) if (dist(s, c) < .9) { c.t = 0; G.gold[s.side] += c.g; tell(s.side, 'Treibgut geborgen: +' + c.g + ' Gold', 'coin'); }
  }
  for (let i = 0; i < G.ships.length; i++) for (let j = i + 1; j < G.ships.length; j++) { const a = G.ships[i], b = G.ships[j], d = dist(a, b); if (d < 1.15 && a.type !== 'convoy' && b.type !== 'convoy' && a.hp > 0 && b.hp > 0 && !(G.grips.length && gripOf(a) && gripOf(a) === gripOf(b))) { const k = (1.15 - d) * dt * 1.8, u = d ? (a.x - b.x) / d : 1, v = d ? (a.y - b.y) / d : 0; if (sailable(a.x + u * k, a.y + v * k)) { a.x += u * k; a.y += v * k; } if (sailable(b.x - u * k, b.y - v * k)) { b.x -= u * k; b.y -= v * k; } } }
  if (G.board) boardTick(dt);
  G.ships = G.ships.filter(s => s.sink < 3);
  for (const t of turn(G.towers)) { t.hit = Math.max(0, t.hit - dt); if (t.hp <= 0) { if (t.hp === 0 && Math.random() < dt * 1.5) smoke(t.x, t.y, .3, 'smoke', 1.8); continue; } if (t.grow > 0) { const g = Math.min(t.grow, dt * 36); t.grow -= g; t.hp += g; if (t.grow > 0) continue; } t.re -= dt; if (t.re <= 0) { const e = inRange(t, TRANGE, q => q.side); if (e && !e.tower) { shoot(t, e, 4); t.re = 3.6; } else t.re = .4; } }
  for (const p of G.ports) {
    if (p.side) continue; const near = sides().filter(k => warships(k).some(s => dist(s, { x: p.dx, y: p.dy }) < 3.6)), one = near.length && near.every(k => !foes(k, near[0])), w = !one ? 0 : p.own && !foes(p.own, near[0]) ? p.own : near.includes(p.by) ? p.by : near[0];
    if (w && w !== p.own && guarded(p)) p.cap = 0; // erst müssen die Türme fallen
    else if (w && w !== p.own) { if (p.by !== w) { p.by = w; p.cap = 0; } p.cap += dt / 5; if (p.cap >= 1) { const old = p.own; p.own = w; p.cap = 0; G.pts[w] += 25; for (const k of sides()) if (k === w) tell(k, p.name + ' gehört dir: +3 Gold pro Sekunde', 'bell'); else if (foes(k, w) && (G.P === 2 || k === old)) tell(k, 'Der Feind hat ' + p.name + ' erobert!', 'low'); } } else if (!w || w === p.own) p.cap = Math.max(0, p.cap - dt / 8);
  }
  if (!G.lv && !G.hoardDone && G.len - G.t >= HOARD_AT) showHoard();
  if (G.hoard) digHoard(dt);
  if ((G.crateT -= dt) <= 0) { G.crateT = rnd(16, 28); if (G.crates.length < 3 + G.P) for (let i = 0; i < 30; i++) { const x = rnd(8, N - 8), y = rnd(8, N - 8); if (coast(x, y) < -2) { G.crates.push({ x, y, g: 60, t: 70 }); break; } } }
  for (const c of G.crates) c.t -= dt; G.crates = G.crates.filter(c => c.t > 0);
  for (const s of turn(sides())) if (G.bot[s] && (G.ai[s] -= dt) <= 0) { G.ai[s] = 1.6; if (G.lv && !G.lv.rivals && teamOf(s) === 2) plunder(s); else think(s); }
  stepFx(dt); if (G.lv) return; const won = G.sc?.end?.(); if (won) { finish(won, 'goal'); return; }
  const left = teams().filter(t => sides().some(s => teamOf(s) === t && !G.out[s]));
  if (left.length < 2) finish(left[0] || 0, 'towers'); else if (G.t <= 0) { const r = teams().sort((a, b) => teamPts(b) - teamPts(a)); finish(teamPts(r[0]) > teamPts(r[1]) ? r[0] : 0, 'time'); }
}
function finish(w, why) { G.over = true; G.res = [w, why]; G.t = Math.max(0, G.t); HOOK.won(w, why); }
function stepFx(dt) {
  for (const b of G.balls) {
    b.t += dt; if (b.t >= 0 && !b.fired) { b.fired = true; smoke(b.x0, b.y0, b.z0, 'flash', .16); smoke(b.x0, b.y0, b.z0, 'puff', rnd(.7, 1.3)); HOOK.sound('cannon', { x: b.x0, y: b.y0 }); }
    if (b.t < b.fly) continue; b.dead = true; let h = null, hd = 9;
    for (const e of enemiesOf(b.side)) { if (G.grips.length && gripped(e, b.side)) continue; const d = Math.hypot(e.x - b.x1, e.y - b.y1); if (d < (e.tower ? .75 : SHIPLOOK[e.type].L * .36) && d < hd) { h = e; hd = d; } }
    if (h) { if (!G.over && G.net !== 'guest') damage(h, b.dmg, b.side); const z = h.tower ? rnd(.3, 1) : rnd(.15, .6); smoke(b.x1, b.y1, z, 'flash', .14); for (let i = 0; i < 3; i++) smoke(b.x1, b.y1, z, 'chip', rnd(.4, .7)); HOOK.sound('hit', h); }
    else if (coast(b.x1, b.y1) < 0) { G.fx.push({ x: b.x1, y: b.y1, z: 0, k: 'splash', t: 0, life: .55, vx: 0, vy: 0, vz: 0 }); HOOK.sound('splash', { x: b.x1, y: b.y1 }); } else smoke(b.x1, b.y1, .1, 'smoke', .5);
  }
  G.balls = G.balls.filter(b => !b.dead);
  for (const f of G.fx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.k === 'chip') f.vz -= 4 * dt; } G.fx = G.fx.filter(f => f.t < f.life);
  for (const w of G.wake) w.t += dt; G.wake = G.wake.filter(w => w.t < 1.9);
}

/* Kampagne */
const raiders = () => G.ships.filter(s => s.hp > 0 && s.side && teamOf(s.side) === 2);
// Überfälle nach Fahrplan: abwechselnd aus verschiedenen Richtungen, nie mehr als acht Schiffe zugleich
function raids(dt) {
  const R = G.lv.raids; if (!R || (G.raidT -= dt) > 0) return; G.raidT = R.every[G.diff];
  const [x, y] = R.from[G.raidN % R.from.length], size = R.size[G.diff], n = Math.min(size[Math.min(G.raidN, size.length - 1)], 8 - raiders().length), side = 2 + G.raidN % 2 * 2; G.raidN++; if (n < 1) return;
  for (let i = 0; i < n; i++) spawn(R.types[(G.raidN + i) % R.types.length], side, x + (i % 2) * 1.5, y + (i >> 1) * 1.5 - i % 2);
  tellAll(n > 1 ? 'Die Schwarze Flotte greift an!' : 'Ein Pirat ist in Sicht!', 'low');
}
// Levelziel. aim: held = Häfen, Beute oder gefallene Festungen des Teams, foe = Beute des Gegners, t = Sekunden
function chase(dt) {
  if (G.lv.rule) { ruleTick(dt); return; } // Kapitel 2, siehe rules2.js
  const A = G.lv.aim, a = G.aim; let won = false;
  if (A.kind === 'hold') { // Sind zu wenige Häfen in Teamhand, läuft die Zeit doppelt so schnell zurück
    a.held = Math.min(A.ports, G.ports.filter(p => !p.side && p.own && teamOf(p.own) === 1).length);
    a.t = a.held >= A.ports ? a.t + dt : Math.max(0, a.t - dt * 2); won = a.t >= A.secs;
  } else if (A.kind === 'loot') {
    if ((G.tradeT -= dt) <= 0) { G.tradeT = G.lv.trade.every; const R = G.lv.trade.routes, [from, to] = R[G.route++ % R.length]; spawn('trader', 0, ...from).goal = nearestSea(...to); tellAll('Ein Handelsschiff ist in Sicht!', 'bell'); }
    won = a.held >= A.need; if (!won && a.foe >= A.need) { finish(2, 'beaten'); return; }
  } else if (A.kind === 'convoy') { // route zählt die Abfahrten
    const C = G.lv.convoy; if (G.route < C.at.length && G.len - G.t >= C.at[G.route]) { G.route++; spawn('convoy', 5, ...C.from).a = .785; tellAll('Handelsschiff ' + G.route + ' von ' + C.at.length + ' läuft aus. Gebt ihm Geleit!', 'bell'); }
    won = a.held >= A.need; a.t = G.route < C.at.length ? Math.max(0, C.at[G.route] - (G.len - G.t)) : 0; if (!won && a.foe > C.at.length - A.need) { finish(2, 'sunk'); return; }
  } else if (A.kind === 'waves') { // held = Nummer der Welle, t = Sekunden bis zur nächsten, foe = Feinde auf See
    const W = G.lv.waves, size = W.size[G.diff], left = raiders().length; if (a.held < size.length) {
      if (a.held && !left && G.raidT > W.gap) { G.raidT = W.gap; tellAll('Welle ' + a.held + ' ist abgewehrt! Repariert und baut', 'bell'); }
      if ((G.raidT -= dt) <= 0) { G.raidT = W.max; const n = size[a.held++]; for (let i = 0; i < n; i++) { const [x, y] = W.from[i % 2], k = i >> 1; spawn(a.held > 3 && i % 5 === 4 ? 'frigate' : a.held > 1 && i % 3 === 2 ? 'brig' : 'sloop', 2 + i % 2 * 2, x - k % 3 * 1.4, y - k % 3 * 1.4 + (k / 3 | 0) * 1.5); } tellAll('Welle ' + a.held + ' greift von zwei Seiten an!', 'low'); }
    }
    a.t = G.raidT; a.foe = raiders().length; won = (a.held >= size.length && !a.foe) || G.t <= 0; const own = G.ports.find(p => p.id === G.lv.town).own; if (!own || teamOf(own) !== 1) { finish(2, 'taken'); return; }
  } else if (A.kind === 'boss') { const q = G.ships.find(s => s.type === 'queen' && s.hp > 0); a.t = q ? q.hp : 0; won = !q;
  } else if (A.kind === 'capital') { a.held = G.towers.filter(t => t.port === A.port && t.hp > 0).length; won = !a.held;
  } else {
    const down = [2, 4].filter(s => !alive(s)); a.held = down.length; won = down.length > 1;
    if (down.length === 1 && a.t <= 0) { a.t = A.secs[G.diff]; tellAll(base(down[0]).name + ' ist gefallen! Jetzt schnell die andere', 'bell'); }
    else if (down.length === 1 && (a.t -= dt) <= 0) { a.t = 0; G.out[down[0]] = false; for (const t of G.towers) if (t.port === base(down[0]).id && !t.slot) { t.hp = 40; t.grow = t.max * .7; t.re = 3; } tellAll(base(down[0]).name + ' steht wieder', 'low'); }
  }
  if (won) finish(1, 'goal'); else if (sides().every(s => teamOf(s) !== 1 || G.out[s])) finish(2, 'fallen'); else if (G.t <= 0) finish(2, 'late');
}
// Die Rabenkönigin: jagt die Spieler und flieht angeschlagen in einen ihrer Häfen, solange sie noch einen hat
function reign(s) {
  const at = p => ({ x: p.dx, y: p.dy }), near = l => l.sort((a, b) => dist(s, a) - dist(s, b))[0], port = near(G.ports.filter(p => p.own && !foes(p.own, s.side)).map(at));
  if (port && s.hp < s.max * .4 && !s.fix) { s.fix = true; tellAll('Die Rabenkönigin flieht zum Reparieren in einen Hafen!', 'bell'); }
  if (s.fix && (!port || s.hp > s.max * .8)) s.fix = false;
  if (s.fix) { s.target = null; if (dist(s, port) > 2.5 && !s.path.length) s.path = findPath(s, port); return; }
  const prey = near(G.ships.filter(q => q.hp > 0 && q.side && foes(q.side, s.side))); if (prey && (dist(s, prey) < 12 || G.len - G.t > 60)) { if (s.target !== prey) orderAttack([s], prey); }
}
// Geleit der Rabenkönigin: bleibt bei ihr und greift an, was ihr zu nahe kommt. Ohne sie kämpft es wie die anderen
function guard(s) {
  const q = G.ships.find(q => q.type === 'queen' && q.hp > 0); if (!q) return false;
  if (s.target && dist(s.target, q) > 10) s.target = null; if (s.target) return true;
  const e = G.ships.filter(e => e.hp > 0 && e.side && foes(e.side, s.side) && dist(e, q) < 8).sort((a, b) => dist(s, a) - dist(s, b))[0];
  if (e) orderAttack([s], e); else if (dist(s, q) > 3.5) orderMove([s], q.x + rnd(-2, 2), q.y + rnd(-2, 2)); return true;
}
// Schiffe ohne Heimathafen: kämpfen, was nah ist, sonst den nächsten Hafen der Spieler zurückholen
function plunder(side) {
  for (const s of fleet(side)) {
    if (s.type === 'queen') { reign(s); continue; }
    if (s.escort && guard(s)) continue;
    if (s.target?.side && dist(s, s.target) > 11) s.target = null; if (s.target) continue;
    const e = inRange(s, 6.5, q => !q.tower); if (e) { orderAttack([s], e); continue; } const prey = (G.lv.trade || G.lv.convoy) && G.ships.filter(q => (!q.side || q.side === 5) && q.hp > 0).sort((a, b) => dist(s, a) - dist(s, b))[0]; if (prey) { orderAttack([s], prey); continue; } if (s.path.length) continue;
    if (G.lv.town) { const p = G.ports.find(p => p.id === G.lv.town), t = portTowers(p).filter(t => t.hp > 0).sort((a, b) => dist(s, a) - dist(s, b))[0]; if (t) orderAttack([s], t); else if (dist(s, { x: p.dx, y: p.dy }) > 2) orderMove([s], p.dx, p.dy); continue; }
    const at = p => ({ x: p.dx, y: p.dy }), p = G.ports.filter(p => !p.side && p.own && foes(p.own, side) && !guarded(p)).sort((a, b) => dist(s, at(a)) - dist(s, at(b)))[0];
    if (p && dist(s, at(p)) > 2) orderMove([s], p.dx, p.dy);
    const q = !p && G.lv.boss && G.ships.find(q => q.type === 'queen' && q.hp > 0); if (q && dist(s, q) > 5) orderMove([s], q.x + rnd(-3, 3), q.y + rnd(-3, 3)); // Begleitschutz
  }
}

/* Computergegner: kauft, erobert, verteidigt, greift gesammelt an */
function think(side) {
  const me = warships(side), foe = G.ships.filter(s => s.hp > 0 && s.side && foes(s.side, side)), D = DIFF[skill(side)], home = base(side), dock = { x: home.dx, y: home.dy };
  const has = t => me.filter(s => s.type === t).length, wish = !has('sloop') ? 'sloop' : has('brig') <= has('frigate') ? 'brig' : 'frigate', want = allowed('ships', wish) ? wish : (G.lv || G.sc).ships.at(-1);
  const saving = G.trade && tradeThink(side, me, foe.some(f => !isMerchant(f) && dist(f, dock) < 14));
  if (!saving && (G.trade ? fleet(side) : me).length + G.queue[side].length < capOf(side) - (G.P > 2 ? 0 : 1)) build(side, want);
  if (me.length >= 3 && skill(side) + Math.random() > .6) { // Häfen ausbauen, wenn genug Schiffe da sind
    const mine = G.ports.filter(p => p.own === side), p = mine[Math.random() * mine.length | 0], what = Math.random() < .6 ? 'market' : Math.random() < .7 ? 'tower' : 'yard'; if (p && Math.random() < .3) upgrade(side, p, what);
  }
  const threat = foe.filter(f => !isMerchant(f) && dist(f, dock) < 11).sort((a, b) => dist(a, dock) - dist(b, dock))[0];
  const ports = G.ports.filter(p => !p.side && (!p.own || foes(p.own, side)) && !guarded(p)), free = [];
  if (G.board) boardThink(side, me);
  for (const s of me) {
    if (G.board && (s.prey || gripOf(s))) continue;
    if (s.fix) { if (s.hp > s.max * .85 || G.out[side]) s.fix = false; else { if (dist(s, dock) > 2.5 && !s.path.length) orderMove([s], dock.x + rnd(-1, 1), dock.y + rnd(-1, 1)); continue; } }
    if (s.hp < s.max * .3 && me.length > 1 && skill(side) && !G.out[side]) { s.fix = true; orderMove([s], dock.x, dock.y); continue; }
    if (s.target && !s.target.tower && dist(s, s.target) > 13) s.target = null;
    const near = inRange(s, 6.5); if (near && !near.tower && !s.target) { orderAttack([s], near); continue; }
    if (!s.target) free.push(s);
  }
  if (threat) { free.filter(s => dist(s, dock) < 24).forEach(s => orderAttack([s], threat)); return; }
  // Kampagne: Geleit und Hafenstadt schützen, ein Schiff bleibt für freie Häfen übrig
  const port = G.lv?.town && G.ports.find(p => p.id === G.lv.town), ward = port ? { x: port.dx, y: port.dy } : G.lv?.convoy && G.ships.find(s => s.type === 'convoy' && s.hp > 0);
  if (ward) { const e = foe.filter(f => dist(f, ward) < 13).sort((a, b) => dist(a, ward) - dist(b, ward))[0]; free.splice(e ? 0 : 1).forEach(s => { if (e) orderAttack([s], e); else if (dist(s, ward) > 4 && (!port || !s.path.length)) orderMove([s], ward.x + rnd(-2, 2), ward.y + rnd(-2, 2)); }); }
  const hoard = G.hoard; // Schatzinsel: bis zu drei Schiffe fahren hin und bleiben
  if (hoard) free.slice().sort((a, b) => dist(a, hoard) - dist(b, hoard)).slice(0, 3).forEach(s => { s.goal = 'hoard'; if (dist(s, hoard) >= hoard.r * .8 && !s.path.length) orderMove([s], hoard.x, hoard.y); free.splice(free.indexOf(s), 1); });
  const prize = G.ships.find(s => !s.side && s.hp > 0); // Handelsschiff: bis zu zwei nahe Schiffe jagen es
  if (prize) free.filter(s => dist(s, prize) < (G.lv?.trade ? 45 : 16)).sort((a, b) => dist(a, prize) - dist(b, prize)).slice(0, 2).forEach(s => { s.goal = null; orderAttack([s], prize); free.splice(free.indexOf(s), 1); });
  if (G.trade) { const m = foe.filter(f => isMerchant(f) && free.some(s => dist(s, f) < 16)).sort((a, b) => dist(a, dock) - dist(b, dock))[0]; if (m) free.filter(s => dist(s, m) < 16).sort((a, b) => dist(a, m) - dist(b, m)).slice(0, 2).forEach(s => { s.goal = null; orderAttack([s], m); free.splice(free.indexOf(s), 1); }); } // Händler überfallen
  const far = p => dist({ x: p.dx, y: p.dy }, dock) + G.whim[(G.ports.indexOf(p) + side * 4) % 25]; if (G.P > 2) ports.sort((a, b) => far(a) - far(b)).splice(2); // auf großen Karten nur die nahen Häfen
  for (const p of ports) {
    const d = { x: p.dx, y: p.dy }; if (me.some(s => s.goal === p.id && (s.path.length || dist(s, d) < 3.4))) continue;
    free.sort((a, b) => dist(a, d) - dist(b, d)); const s = free.shift(); if (s) { s.goal = p.id; orderMove([s], d.x, d.y); }
  }
  const pool = free.filter(s => !s.path.length || !s.goal);
  const late = G.t < 90 || decay() > .3;
  if (pool.length >= D.group || (late && pool.length)) {
    const c = pool[0], towers = G.towers.filter(t => t.hp > 0 && foes(t.side, side)), t = [...foe.filter(f => !base(f.side) || dist(f, { x: base(f.side).dx, y: base(f.side).dy }) > 5 || pool.length > 3), ...(pool.length > 2 || late ? towers : [])].sort((a, b) => dist(a, c) - dist(b, c))[0];
    if (t) { pool.forEach(s => s.goal = null); orderAttack(pool, t); }
  }
  if (G.cool[side] <= 0 && skill(side)) { const r = me.filter(s => inRange(s, RANGE)); if (r.length > 1 || (r.length && Math.random() < .2)) broadside(side, r); }
}
