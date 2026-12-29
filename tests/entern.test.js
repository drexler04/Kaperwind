// Entern (js/board.js), zuschaltbar. Aufruf: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const code = [...read('index.html').matchAll(/<script src="([^"?]+)\?v=\d+"/g)].map(m => m[1]).filter(f => !/js\/(net|ui)/.test(f)).map(read).join('\n');
function load(luck = .5) { // luck: fester Wurf für den Ausgang des Kampfs
  const M = Object.create(Math); for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k]; M.random = () => luck;
  const ctx = vm.createContext({ console, Math: M }); vm.runInContext(code + '\n;globalThis.T = { newGame, saveGame, tick, spawn, dist, damage, orderAttack, orderBoard, orderMove, boardable, boardOdds, broadside, LEVELS, HOOK, game: () => G };', ctx); return ctx.T;
}
// Leeres Meer mit den genannten Schiffen: [Typ, Seite, x, y, Anteil Leben]
function sea(T, ships, opt = {}) {
  T.newGame(1, null, null, { kind: 'duel', bots: [], board: true, ...opt }); const G = T.game(); G.ships = []; G.tradeT = 999; G.crateT = 999; for (const t of G.towers) t.x = t.y = -99;
  return ships.map(([type, side, x, y, q = 1]) => { const s = T.spawn(type, side, x, y); s.hp = s.max * q; s.re = 99; return s; });
}
const run = (T, secs, stop = () => false) => { let t = 0; while (t < secs && !stop()) { T.tick(.05); t += .05; } return t; };

test('ohne Schalter gibt es kein Entern, auch nicht in alten Spielständen und in den Levels von Kapitel 1 und 2', () => {
  const T = load(); T.newGame(1); assert.equal(T.game().board, false); const [a, e] = sea(T, [['brig', 1, 25, 39], ['sloop', 2, 27, 41, .2]], { board: false }); assert.equal(T.orderBoard([a], e), 'no');
  const d = JSON.parse(JSON.stringify(T.saveGame())); delete d.board; T.newGame(1, d); assert.equal(T.game().board, false);
  for (const l of T.LEVELS) { T.newGame(1, null, null, { kind: l.id, board: true }); assert.equal(T.game().board, false, l.id); }
});
test('nur angeschlagene feindliche Kampfschiffe lassen sich entern', () => {
  const T = load(), [, e, own, trader, boss] = sea(T, [['brig', 1, 25, 39], ['brig', 2, 27, 41, .31], ['sloop', 1, 28, 44, .1], ['trader', 0, 30, 44, .1], ['queen', 2, 22, 44, .1]]);
  assert.equal(T.boardable(e, 1), false); e.hp = e.max * .29; assert.equal(T.boardable(e, 1), true); for (const s of [own, trader, boss]) assert.equal(T.boardable(s, 1), false); assert.equal(T.boardable(T.game().towers[3], 1), false);
});
test('gelungenes Entern: Das Schiff wechselt nach etwa fünf Sekunden die Seite', () => {
  const T = load(.1), [a, e] = sea(T, [['brig', 1, 25, 39], ['sloop', 2, 28, 42, .2]]), G = T.game(); assert.equal(T.orderBoard([a], e), 'ok'); run(T, 20, () => G.grips.length); assert.equal(G.grips.length, 1);
  T.orderMove([e], 40, 50); const at = { x: e.x, y: e.y }, t = run(T, 9, () => !G.grips.length); assert.ok(Math.abs(t - 5) < .2, 'Dauer ' + t); assert.ok(T.dist(e, at) < .3, 'liegt fest');
  assert.equal(e.side, 1); assert.ok(e.hp >= e.max * .15 && e.hp < e.max * .3); assert.equal(G.sunk[1], 1); assert.equal(a.prey, null); assert.equal(T.boardable(e, 2), false, 'kurz geschützt');
});
test('gescheitertes Entern kostet ein Viertel Leben und die Seile reißen', () => {
  const T = load(.99), [a, e] = sea(T, [['brig', 1, 25, 39], ['brig', 2, 27, 41, .2]]), G = T.game(); T.orderBoard([a], e); run(T, 20, () => G.grips.length); run(T, 9, () => !G.grips.length); assert.equal(e.side, 2); assert.ok(Math.abs(a.hp - a.max * .75) < 1); assert.equal(G.grips.length, 0);
});
test('zu zweit geht es doppelt so schnell, mehr als zwei legen nicht an', () => {
  const T = load(.1), [a, b, c, e] = sea(T, [['brig', 1, 26, 41], ['brig', 1, 28, 39], ['brig', 1, 22, 36], ['brig', 2, 28, 41, .2]]), G = T.game(); T.orderBoard([a, b, c], e); assert.deepEqual([a, b, c].map(s => s.prey === e), [true, true, false]);
  run(T, 20, () => G.grips[0]?.by.length === 2); const left = 1 - G.grips[0].t, t = run(T, 9, () => !G.grips.length); assert.ok(Math.abs(t - left * 2.5) < .2, 'Dauer ' + t); assert.equal(e.side, 1);
});
test('große Mannschaften gewinnen, kleine kaum', () => {
  const T = load(), [f, s, wf, ws] = sea(T, [['frigate', 1, 25, 39], ['sloop', 1, 27, 41], ['frigate', 2, 28, 44, .25], ['sloop', 2, 22, 44, .25]]);
  assert.ok(T.boardOdds([f], ws) > .95); assert.ok(T.boardOdds([s], wf) < .1); assert.ok(T.boardOdds([s], ws) > .7);
});
test('sinkt der Angreifer, ist das Opfer frei', () => {
  const T = load(.1), [a, e] = sea(T, [['brig', 1, 26, 40], ['sloop', 2, 27, 41, .2]]), G = T.game(); T.orderBoard([a], e); run(T, 20, () => G.grips.length); T.damage(a, 999, 2); T.tick(.05); assert.equal(G.grips.length, 0); assert.equal(e.side, 2); assert.equal(e.prey, null);
});
test('die eigene Flotte schießt nicht auf die Beute, und in Seilen feuert niemand', () => {
  const T = load(.1), [a, b, e] = sea(T, [['brig', 1, 26, 40], ['frigate', 1, 24, 42], ['brig', 2, 28, 42, .2]]), G = T.game(); T.orderAttack([a, b], e); T.orderBoard([a], e); assert.equal(b.target, null);
  const hp = e.hp; let shots = 0; T.HOOK.shot = s => { shots++; }; a.re = b.re = 0; run(T, 20, () => G.grips.length); e.re = a.re = 0; shots = 0; run(T, 3); assert.equal(shots, 0); assert.equal(e.hp, hp); assert.equal(T.broadside(1, [a, b]), 'none');
});
test('erholt sich das Ziel, wird aus dem Entern wieder ein Angriff', () => { const T = load(), [a, e] = sea(T, [['brig', 1, 22, 38], ['brig', 2, 30, 44, .2]]); T.orderBoard([a], e); e.hp = e.max; T.tick(.05); assert.equal(a.prey, null); assert.equal(a.target, e); });
for (const kind of ['duel', 'team', 'ffa']) test('Computerpartie mit Entern läuft sauber: ' + kind, () => {
  const ctx = vm.createContext({ console }); vm.runInContext(code + '\n;globalThis.T = { newGame, saveGame, tick, MAPS, game: () => G };', ctx); const T = ctx.T, P = T.MAPS[kind].seats; T.newGame(1, null, null, { kind, board: true, bots: Array.from({ length: P }, (_, i) => i + 1) }); const G = T.game(); let k = 0, n = 0;
  while (!G.over && k++ < 13000) { T.tick(.05); n = Math.max(n, G.grips.length); for (const g of G.grips) { assert.ok(g.by.length > 0 && g.by.length < 3); assert.ok(g.by.every(s => s.side !== g.e.side && Number.isFinite(s.x + s.y + s.a))); } if (k === 3000) { const d = JSON.stringify(T.saveGame()); assert.ok(JSON.parse(d).board); } }
  assert.ok(G.over); assert.ok(n > 0, 'es wurde geentert');
});
test('ein gekapertes Schiff kommt in die Gruppe des Enterers, Gruppen überstehen das Speichern', () => {
  for (const grp of ['B', undefined]) {
    const T = load(.01), [a, e] = sea(T, [['frigate', 1, 25, 39], ['sloop', 2, 27, 41, .2]]); a.grp = grp; e.grp = grp ? undefined : 'B'; assert.equal(T.orderBoard([a], e), 'ok'); run(T, 30, () => e.side === 1);
    assert.equal(e.side, 1); assert.equal(e.grp, grp); T.newGame(1, JSON.parse(JSON.stringify(T.saveGame()))); assert.deepEqual([...T.game().ships].map(s => s.grp), [grp, grp]);
  }
});
