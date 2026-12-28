// Prüft Regeln, Karten, Wegfindung und Spielstand ohne Browser. Aufruf: node --test tests/
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html'), scripts = [...html.matchAll(/<script src="([^"?]+)\?v=(\d+)"/g)].map(m => m[1]);

// Alles bis auf Anzeige und Netz, die einen Browser brauchen. Fester Zufall, damit Fehler wiederholbar sind
function load(seed = 1) {
  const code = scripts.filter(f => !/js\/(net|ui)/.test(f)).map(read).join('\n'), M = Object.create(Math); for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k];
  let s = seed; M.random = () => { s = (s + 0x6D2B79F5) | 0; let t = M.imul(s ^ (s >>> 15), 1 | s); t = (t + M.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ctx = vm.createContext({ Math: M, console });
  vm.runInContext(code + '\n;globalThis.T = { MAPS, LEVELS, TYPES, newGame, saveGame, tick, build, spawn, findPath, nearestSea, moveShip, dist, coast, game: () => G, N: () => N, PASS: () => PASS };', ctx);
  return ctx.T;
}
const seats = n => Array.from({ length: n }, (_, i) => i + 1), KINDS = Object.keys(load().MAPS);

test('alle Dateien tragen dieselbe Versionsnummer', () => {
  const v = [...html.matchAll(/\?v=(\d+)/g)].map(m => m[1]); assert.ok(v.length > 5); assert.equal(new Set(v).size, 1);
});
test('alle Skripte sind lesbar', () => { for (const f of scripts) new vm.Script(read(f), { filename: f }); });

for (const kind of KINDS) test('Karte ' + kind + ': Schiffe erreichen jedes Ziel', () => {
  const T = load(7); T.newGame(1, null, null, { kind, bots: [] }); const G = T.game(), n = T.N(), r = () => 3 + Math.abs(Math.sin(++i * 12.9898) * 43758.5453 % 1) * (n - 6); let i = 0;
  for (let k = 0; k < 120; k++) {
    G.ships = []; const a = T.nearestSea(r(), r()), b = T.nearestSea(r(), r()), s = T.spawn('brig', 1, a.x, a.y); s.a = i; s.path = T.findPath(s, b); let z = 0; while (s.path.length && z++ < 4000) T.moveShip(s, .05);
    assert.equal(s.path.length, 0, `Schiff hängt bei ${s.x.toFixed(1)}/${s.y.toFixed(1)} auf dem Weg nach ${b.x.toFixed(1)}/${b.y.toFixed(1)}`); assert.ok(T.dist(s, b) < 1);
  }
});

for (const kind of KINDS) test('Karte ' + kind + ': Computerpartie läuft sauber zu Ende', () => {
  const T = load(3), P = T.MAPS[kind].seats; T.newGame(1, null, null, { kind, bots: seats(P) }); const G = T.game(); let k = 0;
  while (!G.over && k++ < 16000) { T.tick(.05); if (k % 100) continue; for (const s of G.ships) { assert.ok(Number.isFinite(s.x + s.y + s.a + s.hp)); if (s.hp > 0 && s.path.length && s.at && T.dist(s, s.at) < .05) { s.still = (s.still || 0) + 1; assert.ok(s.still < 5, s.type + ' hängt fest'); } else s.still = 0; s.at = { x: s.x, y: s.y }; } }
  assert.ok(G.over && G.res);
});

for (const kind of KINDS) test('Karte ' + kind + ': Spielstand übersteht Speichern und Laden', () => {
  const T = load(5), P = T.MAPS[kind].seats; T.newGame(0, null, null, { kind, bots: seats(P).slice(1) }); for (let i = 0; i < 1200; i++) T.tick(.05); T.game().gold[1] = 1000; T.build(1, 'sloop');
  const a = JSON.stringify(T.saveGame()); T.newGame(0, JSON.parse(a)); assert.equal(JSON.stringify(T.saveGame()), a); for (let i = 0; i < 200; i++) T.tick(.05); assert.equal(T.game().queue[1].length, 0, 'gekauftes Schiff wird fertig');
});
