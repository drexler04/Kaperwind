// Szenarien (js/scenarios.js): Verzeichnis, Regeln, Bestenliste. Aufruf: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), code = [...read('index.html').matchAll(/<script src="([^"?]+)\?v=\d+"/g)].map(m => m[1]).filter(f => !/js\/(net|ui)/.test(f)).map(read).join('\n') + '\n' + read('tests/probe-szenarien.js');
function load() {
  const mem = {}, ctx = vm.createContext({ console, store: { get: (k, d) => mem[k] === undefined ? d : JSON.parse(mem[k]), set: (k, v) => { mem[k] = JSON.stringify(v); } } }); let s = 7; ctx.rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  vm.runInContext('Math.random = rand;' + code + ';globalThis.T = { SCENARIOS, LEVELS, MAPS, TYPES, WORKS, RULES, Scores, addScenario, newGame, saveGame, tick, build, spawn, finish, game: () => G };', ctx); return ctx.T;
}
const AIMS = ['hold', 'loot', 'twins', 'convoy', 'waves', 'boss', 'capital'], plain = v => JSON.parse(JSON.stringify(v));

for (const s of load().SCENARIOS) test('Szenario ' + s.name + ' ist vollständig', () => {
  const T = load(), M = T.MAPS[s.id]; assert.match(s.id, /^s-[a-z0-9-]+$/); for (const k of ['name', 'story', 'goal', 'tip', 'won']) assert.ok(s[k], k); assert.ok(s.time > 0); assert.ok(['together', 'versus'].includes(s.play));
  for (const k of s.ships || []) assert.ok(T.TYPES[k]); for (const k of s.works || []) assert.ok(T.WORKS[k]);
  for (let i = 1; i <= M.seats; i++) if (s.play === 'versus') assert.ok(M.isles.some(q => q.side === i && q.id), 'Hafen für Platz ' + i); if (s.play === 'together') { assert.ok(s.rule || AIMS.includes(s.aim.kind)); assert.ok(M.isles.some(q => q.side === 1) && M.isles.some(q => q.side === 3)); }
  for (const d of [0, 1, 2]) { T.newGame(d, null, null, { kind: s.id }); assert.equal(T.game().len, s.time); assert.equal(T.game().sc.id, s.id); }
});
test('Szenarien gehören nicht zur Kampagne, die Kampagne nicht zu den Szenarien', () => { const T = load(); assert.ok(!T.LEVELS.some(l => l.id.startsWith('s-'))); assert.equal(T.LEVELS.length, 18); T.newGame(1, null, null, { kind: 'k1' }); assert.equal(T.game().sc, null); assert.equal(T.MAPS.k1.level.id, 'k1'); });
const base = { id: 's-test', name: 'x', story: 'x', goal: 'x', tip: 'x', won: 'x', time: 100 };
test('gegeneinander: Startflotte, Gold, Bauliste, Ende und Zeit kommen aus dem Szenario', () => {
  const T = load(); let end = 0; T.addScenario({ ...base, play: 'versus', ships: ['sloop'], gold: 400, board: true, start: [['frigate', 1, 32, 45, 90], ['brig', 2, 45, 32]], end: () => end, map: { ...T.MAPS.duel, mirror: true } });
  T.newGame(1, null, null, { kind: 's-test', bots: [], board: false, trade: true }); const G = T.game(); assert.equal(G.lv, null); assert.deepEqual(plain(G.ships.map(s => [s.type, s.side])), [['frigate', 1], ['brig', 2]]); assert.ok(Math.abs(G.ships[0].a - Math.PI / 2) < 1e-9);
  assert.deepEqual([G.gold[1], G.gold[2], G.board, G.trade, G.t], [400, 400, true, false, 100]); assert.equal(T.build(1, 'brig'), 'no'); assert.equal(T.build(1, 'sloop'), 'ok');
  for (let i = 0; i < 1200; i++) T.tick(.05); assert.ok(!G.over && !G.hoard && !G.ships.some(s => !s.side), 'keine Schatzinsel, kein Handelsschiff'); end = 2; T.tick(.05); assert.deepEqual(plain(G.res), [2, 'goal']);
});
test('gegeneinander: Schatzinsel und Handelsschiffe lassen sich einschalten, sonst entscheidet die Zeit', () => {
  const T = load(); T.addScenario({ ...base, time: 200, play: 'versus', hoard: true, traders: true, map: { ...T.MAPS.duel, mirror: true } }); T.newGame(1, null, null, { kind: 's-test', bots: [] }); const G = T.game(); let trader = false;
  for (let i = 0; i < 2600; i++) { T.tick(.05); trader ||= G.ships.some(s => !s.side); } assert.ok(G.hoard && trader); while (!G.over) T.tick(.05); assert.equal(G.res[1], 'time');
});
test('gemeinsam: jedes Ziel der Kampagne funktioniert auch im Szenario', () => {
  const T = load(); for (const l of T.LEVELS) { const id = 's-' + l.id; T.addScenario({ ...l, id, play: 'together', map: T.MAPS[l.id], rule: undefined }); T.newGame(0, null, null, { kind: id, bots: [1, 2, 3, 4] }); for (let i = 0; i < 200; i++) T.tick(.05); const G = T.game(); assert.equal(G.lv.id, id); assert.equal(G.lv.rule, l.rule); const a = JSON.stringify(T.saveGame()); T.newGame(0, JSON.parse(a)); assert.equal(JSON.stringify(T.saveGame()), a); }
});
test('doppelte Kennungen fallen sofort auf', () => { const T = load(); assert.throws(() => T.addScenario({ ...base, id: 'duel', play: 'versus', map: T.MAPS.duel })); });
test('Bestenliste: schwerer schlägt schneller, schneller schlägt langsamer, Freunde zählen getrennt', () => {
  const { Scores: S } = load(), r = (t, d) => ({ t, d, sunk: 1 }); assert.equal(S.get('a'), null); assert.ok(S.add('a', false, r(100, 0))); assert.ok(!S.add('a', false, r(100, 0))); assert.ok(!S.add('a', false, r(120, 0))); assert.ok(S.add('a', false, r(90, 0))); assert.ok(S.add('a', false, r(300, 2))); assert.ok(!S.add('a', false, r(50, 1)));
  assert.ok(S.add('a', true, r(40, -1))); assert.deepEqual(plain(S.get('a')), r(300, 2)); assert.deepEqual(plain(S.get('a', true)), r(40, -1));
});
