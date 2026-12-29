// Handel, Kai und Abwracken (js/trade.js). Aufruf: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const code = [...read('index.html').matchAll(/<script src="([^"?]+)\?v=\d+"/g)].map(m => m[1]).filter(f => !/js\/(net|ui)/.test(f)).map(read).join('\n');
function load() { const ctx = vm.createContext({ console }); vm.runInContext(code + '\n;globalThis.T = { newGame, saveGame, tick, spawn, dist, damage, build, upgrade, orderMove, orderAttack, orderRoute, orderBoard, scrap, capOf, fare, dockOf, base, merchants, LEVELS, MAPS, HOOK, game: () => G };', ctx); return ctx.T; }
// Ruhige See ohne Computer, Türme und Treibgut
function sea(kind = 'duel', opt = {}) { const T = load(); T.newGame(1, null, null, { kind, bots: [], trade: true, ...opt }); const G = T.game(); G.ships = []; G.tradeT = G.crateT = 9999; G.hoardDone = true; for (const t of G.towers) t.x = t.y = -99; return { T, G, port: id => G.ports.find(p => p.id === id) }; }
const put = (T, type, side, p) => { const s = T.spawn(type, side, p.dx, p.dy); s.re = 99; return s; };
const run = (T, secs, stop = () => false) => { let t = 0; while (t < secs && !stop()) { T.tick(.05); t += .05; } return t; };

test('ohne Schalter und in der Kampagne gibt es weder Händler noch Kai', () => {
  const T = load(), no = () => { const G = T.game(); G.gold[1] = 9999; assert.equal(T.build(1, 'merchant'), 'no'); assert.equal(T.upgrade(1, T.base(1), 'kai'), 'no'); assert.equal(T.capOf(1), G.max); };
  T.newGame(1); no(); for (const l of T.LEVELS) { T.newGame(1, null, null, { kind: l.id, trade: true }); no(); }
});
test('ein Händler pendelt und bringt bei jeder Rückkehr Gold, weiter bringt mehr', () => {
  const { T, G, port } = sea(), s = put(T, 'merchant', 1, T.base(1)); assert.equal(T.orderRoute(1, [s], port('p0')), 'ok'); const f = T.fare(1, port('p0')), paid = []; T.HOOK.say = t => { const m = /zurück: \+(\d+)/.exec(t); if (m) paid.push(+m[1]); };
  run(T, 80); assert.deepEqual(paid, [f, f]); assert.ok(T.fare(1, port('p1')) > f); assert.equal(port('p0').own, 0, 'ein Händler erobert nichts'); port('p0').m = 2; assert.equal(T.fare(1, port('p0')), f + 20);
});
test('beide Seiten haben gleich lohnende Ziele', () => { for (const [kind, a, b] of [['duel', 1, 2], ['team', 1, 2], ['team', 3, 4]]) { const { T, G } = sea(kind), v = s => G.ports.filter(p => !p.side).map(p => T.fare(s, p)).sort().join(); assert.equal(v(a), v(b)); } });
test('mit dem Feind und dem eigenen Heimathafen wird nicht gehandelt', () => { const { T, G, port } = sea(), s = put(T, 'merchant', 1, T.base(1)); for (const p of [T.base(1), T.base(2)]) assert.equal(T.orderRoute(1, [s], p), 'no'); port('p0').own = 2; assert.equal(T.orderRoute(1, [s], port('p0')), 'no'); });
test('der Partner bekommt die Hälfte dazu', () => { const { T, G } = sea('team'), s = put(T, 'merchant', 1, T.base(1)), f = T.fare(1, T.base(3)); T.orderRoute(1, [s], T.base(3)); run(T, 60, () => s.load); const g = [G.gold[1], G.gold[3]], t = run(T, 60, () => !s.load); assert.ok(Math.abs(G.gold[1] - g[0] - t * 3 - f) < 1); assert.ok(Math.abs(G.gold[3] - g[1] - t * 3 - Math.round(f / 2)) < 1); });
test('ist der Zielhafen verloren, wartet der Händler daheim und fährt später weiter', () => {
  const { T, G, port } = sea(), s = put(T, 'merchant', 1, T.base(1)); T.orderRoute(1, [s], port('p0')); run(T, 8); port('p0').own = 2; run(T, 40); assert.ok(T.dist(s, T.dockOf(T.base(1))) < 3); port('p0').own = 1; run(T, 40, () => s.load); assert.ok(s.load);
});
test('wartende Kriegsschiffe verteidigen den Händler und fahren zurück, Schiffe mit Befehl nicht', () => {
  const { T, G } = sea(), s = T.spawn('merchant', 1, 25, 39), a = T.spawn('frigate', 1, 19, 37.5), b = T.spawn('brig', 1, 25, 33), e = T.spawn('sloop', 2, 28, 41); s.to = 'p0'; const home = { x: a.x, y: a.y }; T.orderMove([b], 40, 24); T.damage(s, 5, 2);
  assert.equal(a.target, e); assert.equal(b.target, null); assert.ok(s.flee, 'der Händler flieht'); run(T, 60, () => e.hp <= 0); assert.ok(e.hp <= 0); run(T, 40, () => !a.back && !a.path.length); assert.ok(T.dist(a, home) < 1.5, 'wieder am alten Platz');
});
test('ein neuer Befehl geht vor dem alten Platz', () => { const { T } = sea(), s = T.spawn('merchant', 1, 25, 39), a = T.spawn('frigate', 1, 23, 37.5), e = T.spawn('brig', 2, 28, 41); T.damage(s, 5, 2); assert.ok(a.back); T.orderMove([a], 40, 24); assert.equal(a.back, null); });
test('versenkt: Der Angreifer bekommt Beute und die halbe Ladung', () => { const { T, G } = sea(), s = T.spawn('merchant', 1, 25, 39); s.load = 100; const g = G.gold[2]; T.damage(s, 999, 2); assert.equal(Math.round(G.gold[2] - g), 88 + 50); });
test('höchstens drei Händler, sie zählen zur Flotte und kämpfen nicht', () => {
  const { T, G } = sea(); G.gold[1] = 9999; for (let i = 0; i < 3; i++) assert.equal(T.build(1, 'merchant'), 'ok'); assert.equal(T.build(1, 'merchant'), 'many'); for (let i = 0; i < 5; i++) assert.equal(T.build(1, 'sloop'), 'ok'); assert.equal(T.build(1, 'sloop'), 'full');
  const s = put(T, 'merchant', 1, T.base(1)), e = T.spawn('sloop', 2, 28, 41); T.orderAttack([s], e); assert.equal(s.target, null);
});
test('jeder Kai bringt einen Platz, höchstens zwei, und wechselt mit dem Hafen den Besitzer', () => {
  const { T, G, port } = sea(); G.gold[1] = 9999; port('p0').own = port('p1').own = 1; assert.equal(T.upgrade(1, T.base(1), 'kai'), 'ok'); assert.equal(T.upgrade(1, T.base(1), 'kai'), 'max'); assert.equal(T.capOf(1), 9); assert.equal(T.upgrade(1, port('p0'), 'kai'), 'ok'); assert.equal(T.capOf(1), 10); assert.equal(T.upgrade(1, port('p1'), 'kai'), 'cap');
  port('p0').own = 2; assert.equal(T.capOf(1), 9); assert.equal(T.capOf(2), 9);
});
test('Abwracken: halber Preis im Hafen, nichts auf See, gesperrt im Kampf, auch ohne Handel und in der Kampagne', () => {
  for (const opt of [{}, { trade: false }, { kind: 'k3' }]) {
    const { T, G } = sea(opt.kind || 'duel', opt), a = put(T, 'brig', 1, T.base(1)), b = T.spawn('frigate', 1, 32, 26), c = put(T, 'sloop', 1, T.base(1)), g = G.gold[1]; a.calm = 1; assert.equal(T.scrap(1, a), 'fight'); a.calm = 9; assert.equal(T.scrap(2, a), 'no');
    assert.equal(T.scrap(1, a), 'ok'); assert.equal(G.gold[1] - g, 150); assert.equal(T.scrap(1, a), 'no'); assert.equal(T.scrap(1, b), 'ok'); assert.equal(G.gold[1] - g, 150); T.tick(.05); assert.deepEqual([...G.ships].filter(s => s.side === 1), [c]); assert.equal(G.sunk[2], 0);
  }
});
test('Handel übersteht Speichern und Laden, alte Stände laufen ohne Handel weiter', () => {
  const { T, port } = sea(), s = put(T, 'merchant', 1, T.base(1)); T.orderRoute(1, [s], port('p0')); run(T, 60, () => s.load); T.base(1).k = 1; const a = JSON.parse(JSON.stringify(T.saveGame())); T.newGame(1, a); const m = T.merchants(1)[0]; assert.equal(m.to, 'p0'); assert.ok(m.load); assert.equal(T.capOf(1), 9); T.game().towers.forEach(t => { t.x = t.y = -99; }); run(T, 40, () => !m.load); assert.equal(m.load, 0);
  delete a.trade; for (const k in a.ports) a.ports[k].length = 3; a.ships = []; T.newGame(1, a); assert.equal(T.game().trade, false); T.tick(.05);
});
test('ein gekaperter Händler wartet beim neuen Besitzer auf eine Route', () => {
  const { T, G } = sea('duel', { board: true }), a = T.spawn('frigate', 1, 25, 39), e = T.spawn('merchant', 2, 27, 41); e.hp = e.max * .2; e.to = 'p0'; a.grp = 'B'; a.re = 99; assert.equal(T.orderBoard([a], e), 'ok'); run(T, 60, () => e.side === 1 || (!a.prey && T.orderBoard([a], e) && false)); assert.equal(e.side, 1); assert.equal(e.to, null); assert.equal(e.grp, undefined); run(T, 1); assert.equal(T.orderRoute(1, [e], G.ports.find(p => p.id === 'p1')), 'ok');
});
for (const kind of ['duel', 'team', 'ffa']) for (const board of [false, true]) test('Computerpartie mit Handel läuft sauber: ' + kind + (board ? ' mit Entern' : ''), () => {
  const T = load(), P = T.MAPS[kind].seats; T.newGame(2, null, null, { kind, board, trade: true, bots: Array.from({ length: P }, (_, i) => i + 1) }); const G = T.game(); let k = 0, trips = 0; T.HOOK.tell = (s, t) => { trips += /zurück: \+/.test(t); }; T.HOOK.say = t => { trips += /zurück: \+/.test(t); };
  while (!G.over && k++ < 13000) { T.tick(.05); if (k % 50) continue; for (const s of G.ships) { assert.ok(Number.isFinite(s.x + s.y + s.a + s.hp)); if (s.type !== 'merchant' || s.hp <= 0) continue; const p = s.path.length && s.at && T.dist(s, s.at) < .05; s.still = p ? (s.still || 0) + 1 : 0; assert.ok(s.still < 10, 'Händler hängt fest'); s.at = { x: s.x, y: s.y }; } }
  assert.ok(G.over); if (kind === 'ffa') assert.ok(trips > 5, 'Fahrten ' + trips);
});
