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
const raid = diff => { const T = load(); T.newGame(diff, null, null, { kind: 'k12', bots: [2, 4] }); const G = T.game(), home = G.ports.find(p => p.side === 1); home.m = 2; G.raidT = 999; G.ships = []; G.aim.hunt = { t: .1, n: 0, cap: 0 }; for (const t of G.towers) if (t.home === 1) t.hp = t.max = 1e5; return { T, G, home, band: () => G.ships.filter(s => s.hunt && s.hp > 0) }; };
test('Plünderer kommen nur auf Schwer', () => { for (const d of [0, 1, 2]) { const { T, band } = raid(d); T.tick(.2); assert.equal(band().length > 0, d === 2); } });
test('mehr Märkte locken mehr Plünderer an', () => { const n = m => { const { T, G, band } = raid(2); for (const p of G.ports) if (p.side % 2) p.m = m; T.tick(.2); return band().length; }; assert.ok(n(2) > n(0)); assert.ok(n(0) > 0, 'auch ohne Märkte'); });
test('Plünderer fahren in den Heimathafen und senken den Markt, ein Schiff im Hafen hält sie auf', () => {
  for (const defend of [false, true]) {
    const { T, G, home, band } = raid(2); T.tick(.2); for (const s of band()) s.hp = s.max = 1e5;
    if (defend) { const s = T.spawn('frigate', 1, home.dx, home.dy); s.hp = s.max = 1e6; }
    for (let i = 0; i < 2400 && home.m === 2 && !G.over; i++) { T.tick(.05); if (defend) { const s = G.ships.find(s => s.side === 1); s.target = null; s.path = []; } } assert.equal(home.m, defend ? 2 : 1);
  }
});
test('Plünderer bleiben nach dem Laden Plünderer', () => { const { T, band } = raid(2); T.tick(.2); const n = band().length; again(T); assert.equal(T.game().ships.filter(s => s.hunt).length, n); });
