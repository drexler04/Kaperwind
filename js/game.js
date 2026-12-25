// Spielregeln: Schiffe, Kanonen, Häfen, Computergegner. Seite 1 = Spieler, 2 = Computer.
const ROUND = 300, RANGE = 5.4, TRANGE = 6, MAXSHIPS = 8;
const TYPES = {
  sloop: { name: 'Schaluppe', hp: 85, sp: 2.7, turn: 2.6, balls: 3, cost: 150, time: 4 },
  brig: { name: 'Brigg', hp: 165, sp: 2.25, turn: 1.9, balls: 5, cost: 300, time: 6 },
  frigate: { name: 'Fregatte', hp: 300, sp: 1.9, turn: 1.4, balls: 8, cost: 550, time: 9 },
};
const DIFF = [{ inc: .7, aim: .75, gold: 100, group: 3 }, { inc: .85, aim: .9, gold: 150, group: 3 }, { inc: 1.15, aim: 1.05, gold: 250, group: 3 }];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), rnd = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => { let d = (a - b) % 6.283185; return d > 3.141593 ? d - 6.283185 : d < -3.141593 ? d + 6.283185 : d; };
let G = null, uid = 1;
const HOOK = { say() {}, sound() {}, won() {}, tell: null, shot: null }; // gefüllt von ui.js und net.js
// Meldung an eine Seite: beim Mehrspieler gehen die der Seite 2 an das andere Handy
const tell = (side, text, snd) => { if (side === 1) { HOOK.say(text); if (snd) HOOK.sound(snd); } else HOOK.tell?.(text, snd); };
const both = (by, won, lost, a = '', b = '') => { tell(by, won, a); tell(3 - by, lost, b); };

// net: null = gegen den Computer, 'host' = rechnet für beide, 'guest' = zeigt nur an
function newGame(diff = 1, d, net = null) {
  G = { net, t: d?.t ?? ROUND, diff, gold: [0, d?.gold ?? 200, d?.foe ?? (net ? 200 : DIFF[diff].gold)], pts: d?.pts ?? [0, 0, 0], sunk: d?.sunk ?? [0, 0, 0], queue: [0, [], []], cool: [0, 0, 0], ships: [], balls: [], fx: [], crates: [], wake: [], over: false, ai: 0, crateT: 8, moved: !!d };
  G.ports = Object.values(TOWNS).map(T => ({ ...T, own: d?.ports?.[T.id] ?? T.side, cap: 0 }));
  G.towers = TOWERS.map((o, i) => ({ id: -1 - i, o, x: o.x, y: o.y, side: o.side, max: 620, hp: d?.towers?.[i] ?? 620, tower: true, re: Math.random() * 2, hit: 0 }));
  if (d) for (const s of d.ships) Object.assign(spawn(s.type, s.side, s.x, s.y), { hp: s.hp, a: s.a });
  else for (const side of [1, 2]) { const p = base(side); ['brig', 'sloop'].forEach((t, i) => spawn(t, side, p.dx + (side === 1 ? .6 : i * 2 - 1), p.dy + (side === 1 ? i * 2 - 1 : .6))); }
}
const saveGame = () => G && !G.over && !G.net ? { t: G.t, diff: G.diff, gold: G.gold[1], foe: G.gold[2], pts: G.pts, sunk: G.sunk, ports: Object.fromEntries(G.ports.map(p => [p.id, p.own])), towers: G.towers.map(t => t.hp), ships: G.ships.filter(s => s.hp > 0).map(({ type, side, x, y, a, hp }) => ({ type, side, x, y, a, hp })) } : null;
const base = side => G.ports.find(p => p.side === side);
const fleet = side => G.ships.filter(s => s.side === side && s.hp > 0);
const income = side => (3 + 3 * G.ports.filter(p => !p.side && p.own === side).length) * (side === 2 && !G.net ? DIFF[G.diff].inc : 1);
function spawn(type, side, x, y) {
  const p = nearestSea(x, y), T = TYPES[type], s = { id: uid++, type, side, x: p.x, y: p.y, a: side === 1 ? -.6 : 2.4, v: 0, hp: T.hp, max: T.hp, re: Math.random() * 1.5, path: [], target: null, circ: 1, repath: 0, calm: 9, hit: 0, sink: 0, ph: Math.random() * 6 };
  G.ships.push(s); return s;
}
function build(side, type) {
  const T = TYPES[type]; if (G.gold[side] < T.cost) return 'gold'; if (fleet(side).length + G.queue[side].length >= MAXSHIPS) return 'full';
  G.gold[side] -= T.cost; G.queue[side].push({ type, t: T.time, T: T.time }); return 'ok';
}
/* Befehle */
function orderMove(ships, x, y) {
  const n = ships.length, a = n ? Math.atan2(y - ships[0].y, x - ships[0].x) + 1.5708 : 0;
  ships.forEach((s, i) => { const o = (i - (n - 1) / 2) * 1.35; s.target = null; s.path = findPath(s, { x: x + Math.cos(a) * o, y: y + Math.sin(a) * o }); });
}
function orderAttack(ships, e) { ships.forEach((s, i) => { s.target = e; s.path = []; s.repath = 0; s.circ = i & 1 ? 1 : -1; }); }
const enemiesOf = side => [...G.ships.filter(s => s.side !== side && s.hp > 0), ...G.towers.filter(t => t.side !== side && t.hp > 0)];
const inRange = (s, r) => { let b = null, bd = r; for (const e of enemiesOf(s.side)) { const d = dist(s, e); if (d < bd) { bd = d; b = e; } } return b; };

function shoot(s, e, n) {
  const T = TYPES[s.type], L = s.tower ? .1 : SHIPLOOK[s.type].L * .3, aim = s.side === 2 && !G.net ? DIFF[G.diff].aim : 1; HOOK.shot?.(s, e, n);
  for (let i = 0; i < n; i++) {
    const k = n > 1 ? (i / (n - 1) - .5) * 2 * L : 0, x = s.x + (s.tower ? 0 : Math.cos(s.a) * k), y = s.y + (s.tower ? 0 : Math.sin(s.a) * k), d = Math.hypot(e.x - x, e.y - y), fly = .25 + d / 9, spread = (.1 + d * .085) / aim;
    const tx = e.x + (e.v ? Math.cos(e.a) * e.v * fly : 0) + rnd(-1, 1) * spread, ty = e.y + (e.v ? Math.sin(e.a) * e.v * fly : 0) + rnd(-1, 1) * spread;
    G.balls.push({ x0: x, y0: y, x1: tx, y1: ty, z0: s.tower ? 1.2 : .25, t: -Math.random() * .3, fly, side: s.side, e, fired: false, dmg: 5 });
  }
  s.calm = 0;
}
function broadside(side, ships) {
  if (G.cool[side] > 0) return 'cool'; let n = 0;
  for (const s of ships) { const e = s.target && dist(s, s.target) < RANGE * 1.15 ? s.target : inRange(s, RANGE * 1.15); if (e) { shoot(s, e, TYPES[s.type].balls * 2); s.re = 2.2; n++; } }
  if (!n) return 'none'; G.cool[side] = 14; return 'ok';
}
function damage(e, dmg, by) {
  if (e.hp <= 0) return; e.hp -= dmg; e.hit = .25; e.calm = 0;
  if (e.hp > 0) { if (!e.tower && !e.target && !e.path.length) { const f = inRange(e, RANGE * 1.3); if (f) e.target = f; } return; }
  e.hp = 0;
  if (e.tower) { G.pts[by] += 150; for (let i = 0; i < 14; i++) smoke(e.x + rnd(-.5, .5), e.y + rnd(-.5, .5), rnd(0, 1.1), i % 3 ? 'smoke' : 'fire', rnd(.8, 2)); HOOK.sound('boom', e, 1.4); both(by, 'Ein Turm von ' + base(3 - by).name + ' ist gefallen!', 'Der Feind hat einen deiner Türme zerstört!'); }
  else { G.sunk[by]++; const c = TYPES[e.type].cost; G.pts[by] += Math.round(c / 3); G.gold[by] += Math.round(c * .35); G.crates.push({ x: e.x, y: e.y, g: 50, t: 40 }); HOOK.sound('boom', e, 1); for (let i = 0; i < 8; i++) smoke(e.x + rnd(-.4, .4), e.y + rnd(-.4, .4), rnd(.1, .8), i % 2 ? 'smoke' : 'fire', rnd(.6, 1.4)); both(by, TYPES[e.type].name + ' versenkt! +' + Math.round(c * .35) + ' Gold', 'Deine ' + TYPES[e.type].name + ' ist gesunken'); }
}
function smoke(x, y, z, k, life) { if (G.fx.length < 220) G.fx.push({ x, y, z, k, t: 0, life, vx: rnd(-.12, .28), vy: rnd(-.3, .05), vz: rnd(.15, .5) }); }

/* Bewegung */
function steer(s, a, want, dt) {
  const T = TYPES[s.type], d = angDiff(a, s.a), m = T.turn * dt; s.a += Math.max(-m, Math.min(m, d));
  const v = want * T.sp * (Math.abs(d) > 1.1 ? .4 : Math.abs(d) > .5 ? .75 : 1); s.v += Math.max(-2.5 * dt, Math.min(1.6 * dt, v - s.v));
  const nx = s.x + Math.cos(s.a) * s.v * dt, ny = s.y + Math.sin(s.a) * s.v * dt;
  if (sailable(nx, ny)) { s.x = nx; s.y = ny; s.stuck = 0; return true; }
  if (sailable(nx, s.y)) s.x = nx; else if (sailable(s.x, ny)) s.y = ny;
  s.v *= .9; s.stuck = (s.stuck || 0) + dt; if (s.stuck > .8) { const p = nearestSea(s.x, s.y); s.x += (p.x - s.x) * dt * 2; s.y += (p.y - s.y) * dt * 2; s.circ *= -1; s.stuck = 0; } return false;
}
function follow(s, dt) { const p = s.path[0], d = dist(s, p), last = s.path.length === 1; if (d < (last ? .35 : .8)) { s.path.shift(); return; } steer(s, Math.atan2(p.y - s.y, p.x - s.x), last ? Math.min(1, .3 + d * .5) : 1, dt); }
function moveShip(s, dt) {
  if (s.target && s.target.hp <= 0) { s.target = null; s.path = []; }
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
  if (s.hp < s.max * .4 && Math.random() < dt * 5) smoke(s.x, s.y, .4, s.hp < s.max * .2 && Math.random() < .5 ? 'fire' : 'smoke', 1.2);
}
function tick(dt) {
  if (G.over) { stepFx(dt); return; }
  G.t -= dt;
  for (const side of [1, 2]) {
    G.gold[side] += income(side) * dt; G.cool[side] = Math.max(0, G.cool[side] - dt); G.pts[side] += G.ports.filter(p => !p.side && p.own === side).length * dt;
    const q = G.queue[side][0]; if (q && (q.t -= dt) <= 0) { G.queue[side].shift(); const b = base(side), s = spawn(q.type, side, b.dx + rnd(-1, 1), b.dy + rnd(-1, 1)); tell(side, TYPES[q.type].name + ' ist vom Stapel gelaufen', 'bell'); if (side === 1) HOOK.born?.(s); }
  }
  for (const s of G.ships) {
    if (s.hp <= 0) { s.sink += dt; continue; } const T = TYPES[s.type];
    moveShip(s, dt); s.calm += dt; s.hit = Math.max(0, s.hit - dt); s.re -= dt;
    if (s.re <= 0) { let e = s.target && dist(s, s.target) < RANGE ? s.target : inRange(s, RANGE); if (e && Math.abs(Math.sin(Math.atan2(e.y - s.y, e.x - s.x) - s.a)) > .62) { shoot(s, e, T.balls); s.re = 2.6 + Math.random() * .4; } }
    shipFx(s, dt);
    if (s.calm > 3) for (const p of G.ports) if (p.own === s.side && dist(s, { x: p.dx, y: p.dy }) < 4) s.hp = Math.min(s.max, s.hp + dt * (p.side ? 11 : 6));
    for (const c of G.crates) if (dist(s, c) < .9) { c.t = 0; G.gold[s.side] += c.g; tell(s.side, 'Treibgut geborgen: +' + c.g + ' Gold', 'coin'); }
  }
  for (let i = 0; i < G.ships.length; i++) for (let j = i + 1; j < G.ships.length; j++) { const a = G.ships[i], b = G.ships[j], d = dist(a, b); if (d < 1.15 && a.hp > 0 && b.hp > 0) { const k = (1.15 - d) * dt * 1.8, u = d ? (a.x - b.x) / d : 1, v = d ? (a.y - b.y) / d : 0; if (sailable(a.x + u * k, a.y + v * k)) { a.x += u * k; a.y += v * k; } if (sailable(b.x - u * k, b.y - v * k)) { b.x -= u * k; b.y -= v * k; } } }
  G.ships = G.ships.filter(s => s.sink < 3);
  for (const t of G.towers) { t.hit = Math.max(0, t.hit - dt); if (t.hp <= 0) { if (Math.random() < dt * 1.5) smoke(t.x, t.y, .3, 'smoke', 1.8); continue; } t.re -= dt; if (t.re <= 0) { const e = inRange(t, TRANGE); if (e && !e.tower) { shoot(t, e, 4); t.re = 2.8; } else t.re = .4; } }
  for (const p of G.ports) {
    if (p.side) continue; const near = [0, 1, 2].map(k => k && fleet(k).some(s => dist(s, { x: p.dx, y: p.dy }) < 3.6)), w = near[1] && !near[2] ? 1 : near[2] && !near[1] ? 2 : 0;
    if (w && w !== p.own) { if (p.by !== w) { p.by = w; p.cap = 0; } p.cap += dt / 5; if (p.cap >= 1) { p.own = w; p.cap = 0; G.pts[w] += 25; both(w, p.name + ' gehört dir: +3 Gold pro Sekunde', 'Der Feind hat ' + p.name + ' erobert!', 'bell', 'low'); } } else if (!w || w === p.own) p.cap = Math.max(0, p.cap - dt / 8);
  }
  if ((G.crateT -= dt) <= 0) { G.crateT = rnd(16, 28); if (G.crates.length < 5) for (let i = 0; i < 30; i++) { const x = rnd(8, N - 8), y = rnd(8, N - 8); if (coast(x, y) < -2) { G.crates.push({ x, y, g: 60, t: 70 }); break; } } }
  for (const c of G.crates) c.t -= dt; G.crates = G.crates.filter(c => c.t > 0);
  if (!G.net && (G.ai -= dt) <= 0) { G.ai = 1.6; think(); }
  stepFx(dt);
  const dead = k => G.towers.every(t => t.side !== k || t.hp <= 0);
  if (dead(2)) finish(1, 'towers'); else if (dead(1)) finish(2, 'towers'); else if (G.t <= 0) { const a = Math.floor(G.pts[1]), b = Math.floor(G.pts[2]); finish(a > b ? 1 : b > a ? 2 : 0, 'time'); }
}
function finish(w, why) { G.over = true; G.res = [w, why]; G.t = Math.max(0, G.t); HOOK.won(w, why); }
function stepFx(dt) {
  for (const b of G.balls) {
    b.t += dt; if (b.t >= 0 && !b.fired) { b.fired = true; smoke(b.x0, b.y0, b.z0, 'flash', .16); smoke(b.x0, b.y0, b.z0, 'puff', rnd(.7, 1.3)); HOOK.sound('cannon', { x: b.x0, y: b.y0 }); }
    if (b.t < b.fly) continue; b.dead = true; let h = null, hd = 9;
    for (const e of enemiesOf(b.side)) { const d = Math.hypot(e.x - b.x1, e.y - b.y1); if (d < (e.tower ? .75 : SHIPLOOK[e.type].L * .36) && d < hd) { h = e; hd = d; } }
    if (h) { if (!G.over && G.net !== 'guest') damage(h, b.dmg, b.side); const z = h.tower ? rnd(.3, 1) : rnd(.15, .6); smoke(b.x1, b.y1, z, 'flash', .14); for (let i = 0; i < 3; i++) smoke(b.x1, b.y1, z, 'chip', rnd(.4, .7)); HOOK.sound('hit', h); }
    else if (coast(b.x1, b.y1) < 0) { G.fx.push({ x: b.x1, y: b.y1, z: 0, k: 'splash', t: 0, life: .55, vx: 0, vy: 0, vz: 0 }); HOOK.sound('splash', { x: b.x1, y: b.y1 }); } else smoke(b.x1, b.y1, .1, 'smoke', .5);
  }
  G.balls = G.balls.filter(b => !b.dead);
  for (const f of G.fx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.k === 'chip') f.vz -= 4 * dt; } G.fx = G.fx.filter(f => f.t < f.life);
  for (const w of G.wake) w.t += dt; G.wake = G.wake.filter(w => w.t < 1.9);
}

/* Computergegner: kauft, erobert, verteidigt, greift gesammelt an */
function think() {
  const me = fleet(2), foe = fleet(1), D = DIFF[G.diff], home = base(2), dock = { x: home.dx, y: home.dy };
  const has = t => me.filter(s => s.type === t).length, want = !has('sloop') ? 'sloop' : has('brig') <= has('frigate') ? 'brig' : 'frigate';
  if (me.length + G.queue[2].length < MAXSHIPS - 1) build(2, want);
  const threat = foe.filter(f => dist(f, dock) < 11).sort((a, b) => dist(a, dock) - dist(b, dock))[0];
  const ports = G.ports.filter(p => !p.side && p.own !== 2), free = [];
  for (const s of me) {
    if (s.fix) { if (s.hp > s.max * .85) s.fix = false; else { if (dist(s, dock) > 2.5 && !s.path.length) orderMove([s], dock.x + rnd(-1, 1), dock.y + rnd(-1, 1)); continue; } }
    if (s.hp < s.max * .3 && me.length > 1 && G.diff) { s.fix = true; orderMove([s], dock.x, dock.y); continue; }
    if (s.target && !s.target.tower && dist(s, s.target) > 13) s.target = null;
    const near = inRange(s, 6.5); if (near && !near.tower && !s.target) { orderAttack([s], near); continue; }
    if (!s.target) free.push(s);
  }
  if (threat) { free.filter(s => dist(s, dock) < 24).forEach(s => orderAttack([s], threat)); return; }
  for (const p of ports) {
    const d = { x: p.dx, y: p.dy }; if (me.some(s => s.goal === p.id && (s.path.length || dist(s, d) < 3.4))) continue;
    free.sort((a, b) => dist(a, d) - dist(b, d)); const s = free.shift(); if (s) { s.goal = p.id; orderMove([s], d.x, d.y); }
  }
  const pool = free.filter(s => !s.path.length || !s.goal);
  if (pool.length >= D.group || (G.t < 90 && pool.length)) {
    const c = pool[0], towers = G.towers.filter(t => t.side === 1 && t.hp > 0), t = [...foe.filter(f => dist(f, { x: base(1).dx, y: base(1).dy }) > 5 || pool.length > 3), ...(pool.length > 2 || G.t < 90 ? towers : [])].sort((a, b) => dist(a, c) - dist(b, c))[0];
    if (t) { pool.forEach(s => s.goal = null); orderAttack(pool, t); }
  }
  if (G.cool[2] <= 0 && G.diff) { const r = me.filter(s => inRange(s, RANGE)); if (r.length > 1 || (r.length && Math.random() < .2)) broadside(2, r); }
}
