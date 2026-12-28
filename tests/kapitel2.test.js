// Kapitel 2: Spielstand mitten im Level, mit Bossen, Gefangenen und Verrat. Aufruf: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const files = [...read('index.html').matchAll(/<script src="([^"?]+)\?/g)].map(m => m[1]).filter(f => !/js\/(net|ui)/.test(f));
function load() {
  const ctx = vm.createContext({ console }); let s = 11; ctx.rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  vm.runInContext('Math.random = rand;' + files.map(read).join('\n') + ';globalThis.T = { newGame, saveGame, tick, spawn, RULES, chapter: LEVELS.filter(l => l.chapter === 2), game: () => G };', ctx); return ctx.T;
}
const again = T => { const a = JSON.stringify(T.saveGame()); T.newGame(T.game().diff, JSON.parse(a), null, { bots: [1, 2, 3, 4] }); assert.equal(JSON.stringify(T.saveGame()), a); };

for (const l of load().chapter) test(l.name + ': alle 20 Sekunden gespeichert und geladen, trotzdem zu Ende gespielt', () => {
  const T = load(); T.newGame(0, null, null, { kind: l.id, bots: [1, 2, 3, 4] }); assert.ok(l.story && l.goal && l.tip && l.won);
  let k = 0; while (!T.game().over && k++ < 16000) { T.tick(.05); if (k % 400 === 0 && !T.game().over) again(T); }
  assert.ok(T.game().over); assert.deepEqual([...T.game().res], [1, 'goal']);
});
test('Bosse behalten nach dem Laden Lebenspunkte, Uhren und Geleit', () => {
  const T = load(); T.newGame(2, null, null, { kind: 'k17', bots: [2, 3, 4] }); const a = T.game().aim; Object.assign(a, { held: 2, t: 0, on: 0 }); for (let i = 0; i < 60; i++) T.tick(.05);
  const boss = T.RULES.kings.king(); assert.equal(boss.type, 'king3'); boss.hp -= 100; T.tick(.05); const hp = boss.hp, call = boss.call; again(T);
  const b = T.RULES.kings.king(); assert.equal(b.hp, hp); assert.equal(b.call, call); assert.ok(b.max > b.hp); assert.equal(T.game().ships.filter(s => s.escort).length, 2); T.tick(.05); assert.equal(T.game().aim.held, 2);
});
test('Wachen kennen nach dem Laden ihren Posten', () => { const T = load(); T.newGame(0, null, null, { kind: 'k10', bots: [2, 3, 4] }); const n = T.game().ships.filter(s => s.post).length; assert.ok(n > 1); again(T); assert.equal(T.game().ships.filter(s => s.post).length, n); });
