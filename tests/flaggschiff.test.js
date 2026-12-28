// Level 7: das Geleit der Rabenkönigin. Aufruf: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const scripts = [...read('index.html').matchAll(/<script src="([^"?]+)\?v=\d+"/g)].map(m => m[1]).filter(f => !/js\/(net|ui)/.test(f));
function load() {
  const ctx = vm.createContext({ console }); vm.runInContext(scripts.map(read).join('\n') + '\n;globalThis.T = { newGame, saveGame, tick, dist, orderMove, orderAttack, game: () => G };', ctx); return ctx.T;
}
const escort = G => G.ships.filter(s => s.escort && s.hp > 0), queen = G => G.ships.find(s => s.type === 'queen');
const start = diff => { const T = load(); T.newGame(diff, null, null, { kind: 'k7', bots: [2, 3, 4] }); return T; };

test('nur auf Schwer hat die Rabenkönigin ein Geleit und mehr Stärke', () => {
  assert.deepEqual([0, 1, 2].map(d => escort(start(d).game()).length), [0, 0, 2]);
  assert.deepEqual([0, 1, 2].map(d => queen(start(d).game()).hp), [1000, 1400, 2000]);
});
test('das Geleit folgt der Rabenkönigin', () => {
  const T = start(2), G = T.game(), q = queen(G); G.ships = G.ships.filter(s => s.side % 2 === 0); G.bot = G.bot.map((b, i) => b && i % 2 === 0); G.raidT = 999;
  T.orderMove([q], 40, 50); for (let i = 0; i < 600; i++) T.tick(.05);
  assert.ok(T.dist(q, { x: 56, y: 56 }) > 8, 'sie ist gefahren'); for (const s of escort(G)) assert.ok(T.dist(s, q) < 8, 'Abstand ' + T.dist(s, q));
});
test('das Geleit greift an, wer der Rabenkönigin zu nahe kommt', () => {
  const T = start(2), G = T.game(), q = queen(G), me = G.ships.find(s => s.side === 1); me.x = q.x - 5; me.y = q.y - 2; me.hp = me.max = 9999;
  for (let i = 0; i < 60; i++) T.tick(.05); for (const s of escort(G)) assert.equal(s.target?.id, me.id);
});
test('Speichern und Laden behält das Geleit', () => {
  const T = start(2), d = JSON.parse(JSON.stringify(T.saveGame())); T.newGame(2, d); assert.equal(escort(T.game()).length, 2); assert.equal(queen(T.game()).max, 2000);
});
