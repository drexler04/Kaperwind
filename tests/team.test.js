// Prüft den gemeinsamen Stand fester Teams (js/team.js) mit einem nachgebauten Speicher. Aufruf: node --test tests/
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), code = [...read('index.html').matchAll(/<script src="([^"?]+)\?v=\d+"/g)].map(m => m[1]).filter(f => !/js\/(net|ui)/.test(f)).map(read).join('\n');
const A = 'ABCDEFGH', plain = v => JSON.parse(JSON.stringify(v));
function phone() { const mem = {}, ctx = vm.createContext({ console, mem, store: { get: (k, d) => mem[k] === undefined ? d : JSON.parse(mem[k]), set: (k, v) => { mem[k] = JSON.stringify(v); } } }); vm.runInContext(code + '\n;globalThis.T = Team;', ctx); return { T: ctx.T, mem }; }

test('nach dem Sieg geht es auf beiden Handys beim nächsten Level weiter', () => {
  const a = phone().T, b = phone().T; a.create(A, 'k3', 1, ['k1', 'k2'], { k1: { t: 90, d: 0, sunk: 2 } }); b.absorb(A, a.state(A)); assert.deepEqual(plain(b.state(A)), plain(a.state(A)));
  a.won(A, 'k3', { t: 200, d: 1, sunk: 5 }); b.absorb(A, a.state(A)); const s = plain(b.state(A)); assert.equal(s.lv, 'k4'); assert.deepEqual(s.done, ['k1', 'k2', 'k3']); assert.equal(s.d, 1);
});
test('verschiedene Stände: alle Levels bleiben, der bessere Sieg gewinnt, das zuletzt gespielte Level zählt', () => {
  const T = phone().T, a = { done: ['k1', 'k2'], best: { k1: { t: 100, d: 1, sunk: 1 }, k2: { t: 50, d: 0, sunk: 1 } }, lv: 'k3', d: 1, lvAt: 1000 }, b = { done: ['k1', 'k4'], best: { k1: { t: 60, d: 0, sunk: 1 }, k2: { t: 40, d: 0, sunk: 1 } }, lv: 'k5', d: 2, lvAt: 2000 };
  for (const s of [T.merge(a, b), T.merge(b, a)].map(plain)) { assert.deepEqual(s.done, ['k1', 'k2', 'k4']); assert.equal(s.best.k1.t, 100); assert.equal(s.best.k2.t, 40); assert.equal(s.lv, 'k5'); assert.equal(s.d, 2); }
});
test('neues Handy bekommt den Stand, ein leerer Stand löscht nichts', () => {
  const T = phone().T, a = { done: ['k1'], best: {}, lv: 'k2', d: 0, lvAt: 5 }; assert.equal(T.merge(null, a).lv, 'k2'); assert.deepEqual(plain(T.merge(a, null)), plain(T.clean(a)));
});
test('kaputte Daten vom anderen Handy schaden nicht', () => {
  const T = phone().T; for (const x of [null, 5, 'x', [], { done: 7, best: [1], lv: {}, d: 'a', lvAt: NaN }, { done: ['__proto__', 'zz'], best: { __proto__: { t: 1 }, k1: 'x' }, lv: 'constructor' }]) { const s = plain(T.clean(x)); assert.deepEqual(s.done, []); assert.equal(s.lv, null); assert.equal(s.lvAt, 0); }
  assert.ok(T.clean({ lv: 'k1', lvAt: 9e15 }).lvAt <= Date.now(), 'vorgehende Uhr');
});
test('das letzte Level bleibt nach dem Sieg stehen', () => { const T = phone().T; T.create(A, 'k18', 0, [], {}); T.won(A, 'k18', { t: 1, d: 0, sunk: 0 }); assert.equal(T.state(A).lv, 'k18'); });
test('mehrere Teams bleiben getrennt, die ältesten fallen weg', () => {
  const { T } = phone(); T.create(A, 'k5', 0, [], {}); T.create('BBBBBBBB', 'k2', 0, [], {}); assert.equal(T.state(A).lv, 'k5'); assert.equal(T.state('BBBBBBBB').lv, 'k2');
  for (let i = 0; i < 20; i++) T.pick('TEAM' + (1000 + i), 'k1', 0, 'Max'); assert.ok(T.last()); assert.equal(Object.keys(JSON.parse(JSON.stringify(T.get('TEAM1019')))).length > 0, true);
});
test('Angebot auf der Startseite: neue Einladung verfällt nach drei Tagen, ein echtes Team nicht', () => {
  const { T, mem } = phone(); assert.equal(T.last(), null); T.create(A, 'k1', 0, [], {}); assert.equal(T.last().code, A); const old = m => { const t = JSON.parse(mem.teams); t[A].at -= 4 * 864e5; t[A].mate = m; mem.teams = JSON.stringify(t); };
  old(''); assert.equal(T.last(), null); old('Max'); assert.equal(T.last().mate, 'Max');
});
