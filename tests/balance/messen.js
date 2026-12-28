// Misst, wie oft der nachgestellte Spieler (spieler.js) mit einem Computer als Partner gewinnt.
// Aufruf: node tests/balance/messen.js [Partien] [Levels, z. B. k9,k14] [Schwierigkeit 0-2] [Marktstufen zuerst] [Türme je Hafen]
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), os = require('node:os');
const read = f => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');
function game(kind, diff, style, seed) {
  let s = seed * 7919 + 1; const ctx = vm.createContext({ console, rand: () => (s = (s * 16807) % 2147483647) / 2147483647 });
  const files = [...read('index.html').matchAll(/<script src="([^"?]+)\?/g)].map(m => m[1]).filter(f => !/js\/(net|ui)/.test(f));
  vm.runInContext('Math.random = rand;' + files.map(read).join('\n') + read('tests/balance/spieler.js') + ';globalThis.run = (kind, diff, style) => { PLAYER.style = style; newGame(diff, null, null, { kind, bots: [2, 3, 4] }); let low = 0; while (!G.over) { PLAYER.step(.05); tick(.05); G.fx = []; G.wake = []; } return { win: G.res[0] === 1, why: G.res[1], t: G.len - G.t, lost: G.sunk[2] + G.sunk[4], m: G.ports.filter(p => p.own === 1).reduce((n, p) => n + p.m, 0) }; };', ctx);
  return ctx.run(kind, diff, style);
}
if (!isMainThread) { parentPort.on('message', j => parentPort.postMessage({ j, r: game(j.kind, j.diff, j.style, j.seed) })); }
else {
  const [n = 20, lv, diff = 2, eco = 6, towers = 0] = process.argv.slice(2), kinds = lv && lv !== 'alle' ? lv.split(',') : Array.from({ length: 10 }, (_, i) => 'k' + (9 + i)), jobs = [], res = {};
  for (const kind of kinds) for (let seed = 1; seed <= +n; seed++) jobs.push({ kind, diff: +diff, style: { eco: +eco, towers: +towers }, seed });
  let open = jobs.length; const mmss = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  for (let i = 0; i < os.cpus().length; i++) { const w = new Worker(__filename), next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else w.terminate(); }; w.on('error', e => { console.error(e); process.exit(1); });
    w.on('message', ({ j, r }) => { (res[j.kind] ||= []).push(r); if (!--open) for (const k of kinds) { const R = res[k], W = R.filter(r => r.win).map(r => r.t).sort((a, b) => a - b), why = {}; R.filter(r => !r.win).forEach(r => why[r.why] = (why[r.why] || 0) + 1); console.log(k.padEnd(4), 'Siege ' + W.length + '/' + R.length, W.length ? 'Zeit ' + mmss(W[0]) + ' / ' + mmss(W[W.length >> 1]) + ' / ' + mmss(W.at(-1)) : '', 'eigene Verluste ' + (R.reduce((a, r) => a + r.lost, 0) / R.length).toFixed(1), JSON.stringify(why)); } next(); }); next(); }
}
