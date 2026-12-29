// Inselwelt: Küstenabstand als Höhenfeld, Bodenmalerei in Kacheln, Städte, Wegfindung.
const DEG = Math.PI / 180;
let N = 64, MAP = '', MIRROR = true; // Kartengröße in Kacheln, geladene Karte
const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (hash(i, j) * (1 - s) + hash(i + 1, j) * s) * (1 - t) + (hash(i, j + 1) * (1 - s) + hash(i + 1, j + 1) * s) * t; };
// side: 1 bis 5 = Heimathafen dieses Platzes, 0 = freier Hafen. tow = Winkel der Kanonentürme.
// Jede Karte ist gespiegelt oder gedreht aufgebaut, damit alle Plätze gleich weite Wege haben.
const mirror = L => L.flatMap(i => [i, { ...i, x: i.y, y: i.x }]);
const HOMES = ['Neuhaven', 'Rabenklippe', 'Sturmfels', 'Königsbucht', 'Perlensand'], HAVENS = ['Port Albrecht', 'Santa Aurelia', 'San Telmo', 'Kap Linden', 'Elsterhafen'];
const MAPS = {
  duel: { n: 64, seats: 2, isles: [
    { id: 'b1', side: 1, x: 15, y: 47, r: 8.6, ang: 0, tow: [38, -38, -80] }, { id: 'b2', side: 2, x: 47, y: 15, r: 8.6, ang: 90, tow: [52, 128, 170] },
    { id: 'p0', side: 0, x: 47, y: 47, r: 7.4, ang: 225 }, { id: 'p1', side: 0, x: 16, y: 16, r: 7.4, ang: 45 },
    { x: 32, y: 32, r: 3.8 }, { x: 32, y: 7, r: 2.7 }, { x: 7, y: 32, r: 2.7 }, { x: 57, y: 32, r: 3 }, { x: 32, y: 57, r: 3 }, { x: 42, y: 33, r: 1.9 }, { x: 33, y: 42, r: 1.9 }] },
  // Verbündete liegen nebeneinander: 1 und 3 gegen 2 und 4
  team: { n: 82, seats: 4, isles: [
    { id: 'b1', side: 1, x: 14, y: 48, r: 8, ang: 0, tow: [38, -38, -80] }, { id: 'b2', side: 2, x: 48, y: 14, r: 8, ang: 90, tow: [52, 128, 170] },
    { id: 'b3', side: 3, x: 34, y: 68, r: 8, ang: -60, tow: [-18, -102, -150] }, { id: 'b4', side: 4, x: 68, y: 34, r: 8, ang: 150, tow: [108, 192, 240] },
    { id: 'p0', side: 0, x: 41, y: 41, r: 6, ang: 45 }, { id: 'p1', side: 0, x: 17, y: 17, r: 6.6, ang: 45 }, { id: 'p2', side: 0, x: 65, y: 65, r: 6.6, ang: 225 },
    ...mirror([{ x: 31, y: 7, r: 2.6 }, { x: 74, y: 51, r: 2.7 }, { x: 54, y: 32, r: 2 }]), { x: 29, y: 29, r: 2.2 }] },
  ffa: { n: 98, seats: 5, isles: [0, 1, 2, 3, 4].flatMap(k => {
    const a = 135 + 72 * k, P = (d, r) => ({ x: 49 + Math.cos(d * DEG) * r, y: 49 + Math.sin(d * DEG) * r });
    return [{ id: 'b' + (k + 1), side: k + 1, ...P(a, 34), r: 7.6, rot: a, ang: a + 180, tow: [a + 222, a + 138, a + 268] }, { id: 'p' + k, side: 0, ...P(a + 36, 18.5), r: 5.6, rot: a, ang: a + 36 }, { ...P(a + 36, 41), r: 2.6, rot: a }];
  }).concat({ x: 49, y: 49, r: 3 }) },
};
let ISLES = [];
// > 0 Land, < 0 Wasser, ungefähr in Kacheln Abstand zur Küste
// Duell und 2 gegen 2 sind exakt gespiegelt, die Fünferkarte (rot) ist exakt gedreht: So ist kein Platz im Vorteil
function coastRaw(x, y) {
  let b = -20; if (MIRROR && x > y) [x, y] = [y, x];
  for (const i of ISLES) {
    const d = Math.hypot(x - i.x, y - i.y); if (d >= i.r + 14) continue; let u = x, v = y, o = i.x;
    if (MAP === 'ffa') { const c = Math.cos(-(i.rot || 0) * DEG), s = Math.sin(-(i.rot || 0) * DEG); u = 100 + (x - i.x) * c - (y - i.y) * s; v = 100 + (x - i.x) * s + (y - i.y) * c; o = i.r * 7; }
    b = Math.max(b, i.r - d + (vnoise(u * .28 + o, v * .28) - .5) * i.r * .62 + (vnoise(u * .9, v * .9 + 40) - .5) * 1.3);
  }
  return b;
}
const GR = 3; let GN = 0, FIELD;
function makeField() { GN = N * GR + 1; FIELD = new Float32Array(GN * GN); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) FIELD[j * GN + i] = coastRaw(i / GR, j / GR); }
function coast(x, y) { const m = GN - 1.01, X = Math.max(0, Math.min(m, x * GR)), Y = Math.max(0, Math.min(m, y * GR)), out = (Math.abs(X - x * GR) + Math.abs(Y - y * GR)) / GR, i = X | 0, j = Y | 0, u = X - i, v = Y - j, o = j * GN + i; return (FIELD[o] * (1 - u) + FIELD[o + 1] * u) * (1 - v) + (FIELD[o + GN] * (1 - u) + FIELD[o + GN + 1] * u) * v - out; }
const sailable = (x, y) => x > 1 && y > 1 && x < N - 1 && y < N - 1 && coast(x, y) < -.75;

/* Städte, Wege, Bewuchs */
let OBJ = [], ROADS = [], FIELDS = [], TOWNS = {}, TOWERS = [];
const add = (n, x, y, o = {}) => { const e = { n, x, y, yaw: 0, ...o }; OBJ.push(e); return e; };
// Von der Inselmitte nach außen: erste Stelle, an der der Küstenabstand unter want fällt
function shore(isl, deg, want) { const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG); let d = 2; while (d < isl.r + 9 && coast(isl.x + c * d, isl.y + s * d) > want) d += .1; return { x: isl.x + c * d, y: isl.y + s * d }; }
function settle() {
  const r = rng(1602), taken = []; OBJ = []; ROADS = []; FIELDS = []; TOWNS = {}; TOWERS = [];
  const free = (x, y, d) => taken.every(t => Math.hypot(t[0] - x, t[1] - y) > d + t[2]) && ROADS.every(q => segDist(x, y, q) > d * .5 + .28);
  for (const I of ISLES) {
    if (I.id) {
      const k = shore(I, I.ang, 1.0), w = shore(I, I.ang, -.1), dk = shore(I, I.ang, -2.8), c = Math.cos(I.ang * DEG), s = Math.sin(I.ang * DEG);
      TOWNS[I.id] = { ...I, kx: k.x, ky: k.y, dx: dk.x, dy: dk.y };
      ROADS.push([I.x, I.y, k.x, k.y]);
      add('kontor', k.x, k.y, { yaw: I.ang * DEG }); add('pier', w.x - c * .35, w.y - s * .35, { yaw: I.ang * DEG, flat: true }); taken.push([k.x, k.y, 1.25]);
      for (const a of I.tow || []) { const p = shore(I, a, .85); TOWERS.push(add('tower', p.x, p.y, { side: I.side, port: I.id })); taken.push([p.x, p.y, .9]); ROADS.push([I.x, I.y, p.x, p.y]); }
      // Zwei Bauplätze für Türme links und rechts vom Hafen
      for (const a of [-1, 1]) { const p = shore(I, I.ang + a * (I.side ? 17 : 27), .85); TOWERS.push(add('tower', p.x, p.y, { side: I.side, port: I.id, slot: I.id })); taken.push([p.x, p.y, .7]); }
      if (I.side === 2 || (I.side === 4 && MAPS[MAP].level)) { add('castle', I.x, I.y); taken.push([I.x, I.y, 1.6]); }
      else {
        ROADS.push([I.x - 3, I.y, I.x, I.y], [I.x, I.y - 3.4, I.x, I.y + 3.4]);
        const spots = []; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const x = I.x + i * 1.3 + .62, y = I.y + j * 1.3 + .62; if (coast(x, y) > 1.3) spots.push([x, y, Math.hypot(i + .5, j + .5) + r() * .4]); }
        spots.sort((a, b) => a[2] - b[2]); let n = 0;
        for (const [x, y] of spots) { if (!free(x, y, .42)) continue; if (n > (I.side ? 17 : 11)) break; const t = n === 0 ? 'church' : n === 7 ? 'mill' : n % 6 === 3 ? 'manor' : 'house' + (n % 3); add(t, x, y); taken.push([x, y, n ? .42 : .8]); n++; }
      }
      for (let i = 0; i < 60 && FIELDS.filter(f => f[4] === I.id).length < 3; i++) { const x = I.x + (r() - .5) * 13, y = I.y + (r() - .5) * 13; if ([[-1, -.8], [1, .8], [-1, .8], [1, -.8]].every(([a, b]) => coast(x + a, y + b) > 1.1) && free(x, y, 1.1)) { FIELDS.push([x, y, 1, .8, I.id, i]); taken.push([x, y, 1.05]); } }
    }
    if (I.r > 4) for (let i = 0, m = 0; i < 60 && m < (I.side === 2 ? 4 : I.id ? 2 : 1); i++) { const a = r() * 6.28, d = r() * I.r, x = I.x + Math.cos(a) * d, y = I.y + Math.sin(a) * d; if (coast(x, y) > 1.9 && free(x, y, 1.45)) { add('mount' + (i & 1), x, y); taken.push([x, y, 1.25]); m++; } }
    for (let i = 0; i < I.r * I.r * 2.3; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * I.r * 1.35, x = I.x + Math.cos(a) * d, y = I.y + Math.sin(a) * d, c = coast(x, y);
      if (c < .35 || !free(x, y, .16)) continue; taken.push([x, y, .13]);
      add(c < 1.4 ? (r() < .8 ? 'palm' + (r() * 3 | 0) : 'rock') : r() < .2 ? 'bush' : r() < .25 ? 'palm' + (r() * 3 | 0) : 'tree' + (r() * 2 | 0), x, y);
    }
  }
  for (const o of OBJ) { o.sx = isoX(o.x, o.y); o.sy = isoY(o.x, o.y); o.d = o.flat ? -1e6 : o.sy; }
  OBJ.sort((a, b) => a.d - b.d);
}
function segDist(x, y, [a, b, c, d]) { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); return Math.hypot(x - a - u * t, y - b - v * t); }

/* Boden: Kacheln, nach und nach gemalt (makeChunk), damit das Handy nicht ruckelt */
const CH = 128, _chunks = new Map();
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const DEEP = [22, 66, 112], SEA = [32, 92, 138], SHAL = [70, 160, 172], LAG = [140, 206, 190], SAND = [226, 200, 142], WET = [186, 160, 110], GRASS = [122, 152, 62], GRASS2 = [92, 128, 50], DIRT = [180, 146, 96];
// Nur die zuletzt gebrauchten Kacheln bleiben im Speicher, sonst wird dem Browser am Handy der Platz knapp
let KEEP = 220; // ui.js hebt das für große Bildschirme an
function chunk(cx, cy) { const k = cx * 1000 + cy, c = _chunks.get(k); if (c) { _chunks.delete(k); _chunks.set(k, c); } return c; }
function dropChunks(n) { for (const [k, c] of _chunks) { if (_chunks.size <= n) break; c.width = c.height = 0; _chunks.delete(k); } }
function makeChunk(cx, cy) {
  const mx = (cx + .5) * CH, my = (cy + .5) * CH, wx = (mx / 32 + my / 16) / 2, wy = (my / 16 - mx / 32) / 2;
  const roads = ROADS.filter(s => segDist(wx, wy, s) < 5), fields = FIELDS.filter(F => Math.hypot(F[0] - wx, F[1] - wy) < 6);
  const c = mkCanvas(CH, CH); const g = c.getContext('2d'), im = g.createImageData(CH, CH), d = im.data;
  for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
    const px = cx * CH + i, py = cy * CH + j, x = (px / 32 + py / 16) / 2, y = (py / 16 - px / 32) / 2, h = coast(x, y), n = hash(px, py), f = vnoise(x * .5 + 9, y * .5); let col;
    if (h < 0) {
      col = h < -4 ? mix(SEA, DEEP, Math.min(1, (-h - 4) / 5)) : h < -1.5 ? mix(SHAL, SEA, (-h - 1.5) / 2.5) : mix(LAG, SHAL, -h / 1.5);
      const w = vnoise(px * .06 + py * .02, py * .2) * .6 + vnoise(px * .15 + 50, py * .42) * .4; col = mix(col, w > .5 ? [120, 190, 210] : [8, 34, 70], Math.abs(w - .5) * .42 + (f - .5) * .08);
      if (h > -.2) col = mix(col, [240, 248, 240], .55 + n * .3);
    } else {
      const e = h + (vnoise(x * 2.2, y * 2.2) - .5) * .7;
      if (e < .12) col = WET; else if (e < .85) col = mix(SAND, [238, 216, 164], n); else {
        col = mix(GRASS, GRASS2, vnoise(x * .8, y * .8 + 7)); col = mix(col, [150, 164, 78], n * .3); if (e < 1.15 && n > (e - .85) * 3.3) col = SAND;
        let q = 9; for (const s of roads) q = Math.min(q, segDist(x, y, s)); q += (n - .5) * .12; if (q < .24) col = mix(DIRT, [160, 126, 80], n); else if (q < .32) col = mix(col, DIRT, .4);
        for (const F of fields) { const u = x - F[0], v = y - F[1]; if (Math.abs(u) < F[2] && Math.abs(v) < F[3]) { const row = ((F[5] & 1 ? u : v) * 5 + 50) % 1; col = Math.abs(u) > F[2] - .06 || Math.abs(v) > F[3] - .06 ? [112, 82, 50] : F[5] % 3 ? (row < .45 ? [126, 88, 52] : mix([200, 176, 70], [222, 200, 98], n)) : (row < .45 ? [118, 84, 50] : mix([88, 142, 56], [120, 168, 70], n)); } }
      }
      const sl = (coast(x - .3, y + .3) - coast(x + .3, y - .3)) * -.16 + (f - .5) * .16; col = col.map(v => v * (1 + Math.max(-.2, Math.min(.2, sl))));
    }
    const b = BAYER[(py & 3) * 4 + (px & 3)] * 7, o = (j * CH + i) * 4; d[o] = col[0] + b; d[o + 1] = col[1] + b; d[o + 2] = col[2] + b; d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); _chunks.set(cx * 1000 + cy, c); dropChunks(KEEP); return c;
}
let SURF = [];
function makeSurf() { SURF = []; for (let j = 0; j < N * 2; j++) for (let i = 0; i < N * 2; i++) { const x = i / 2 + hash(i, j) * .5, y = j / 2 + hash(j, i) * .5, c = coast(x, y); if (c < -.1 && c > -.55) SURF.push({ sx: isoX(x, y), sy: isoY(x, y), p: hash(i + 5, j) * 6.28 }); } }

/* Wegfindung: A* auf dem Kachelraster, danach geglättet */
let PASS, NEAR;
function makePass() { PASS = new Uint8Array(N * N); NEAR = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = coast(i + .5, j + .5); PASS[j * N + i] = i > 1 && j > 1 && i < N - 2 && j < N - 2 && c < -1.1 && [[0, .5], [1, .5], [.5, 0], [.5, 1]].every(([u, v]) => coast(i + u, j + v) < -.8) ? 1 : 0; NEAR[j * N + i] = c > -2.2 ? 1 : 0; } onlySea(); }
// Buchten ohne Zugang zum offenen Meer zählen als Land, sonst schickt ein Tipp dorthin die Schiffe an die Küste
function onlySea() {
  const seen = new Uint8Array(N * N); let sea = [];
  for (let s = 0; s < N * N; s++) { if (!PASS[s] || seen[s]) continue; const part = [s]; seen[s] = 1; for (let i = 0; i < part.length; i++) for (const d of [1, -1, N, -N]) { const o = part[i] + d; if (PASS[o] && !seen[o]) { seen[o] = 1; part.push(o); } } if (part.length > sea.length) sea = part; }
  PASS.fill(0); for (const c of sea) PASS[c] = 1;
}
// Mitte der nächsten freien Kachel: anders als nearestSea() immer mit Abstand zur Küste
function offshore(x, y) { const p = nearestSea(x, y); return { x: (p.x | 0) + .5, y: (p.y | 0) + .5 }; }
function nearestSea(x, y) { const i = Math.max(0, Math.min(N - 1, x | 0)), j = Math.max(0, Math.min(N - 1, y | 0)); if (PASS[j * N + i]) return { x, y }; let b = null, bd = 1e9; for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) if (PASS[v * N + u]) { const d = (u + .5 - x) ** 2 + (v + .5 - y) ** 2; if (d < bd) { bd = d; b = { x: u + .5, y: v + .5 }; } } return b; }
function clear(a, b) { const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d * 6); for (let i = 1; i <= n; i++) if (!sailable(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n)) return false; return true; }
// Auf gespiegelten Karten wird immer in derselben Hälfte gesucht, damit beide Teams gleiche Wege bekommen
function findPath(a, b) { const m = p => ({ x: p.y, y: p.x }); return MIRROR && a.x > a.y ? searchPath(m(a), m(b)).map(m) : searchPath(a, b); }
function searchPath(a, b) {
  b = nearestSea(b.x, b.y); if (clear(a, b)) return [b]; const s0 = nearestSea(a.x, a.y), S = (s0.y | 0) * N + (s0.x | 0), T = (b.y | 0) * N + (b.x | 0);
  const g = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), done = new Uint8Array(N * N), heap = [[0, S]]; g[S] = 0;
  const push = e => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return t; };
  while (heap.length) {
    const c = pop()[1]; if (c === T) break; if (done[c]) continue; done[c] = 1; const cx = c % N, cy = c / N | 0;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const o = c + v * N + u; if (!PASS[o] || done[o] || (u && v && (!PASS[c + u] || !PASS[c + v * N]))) continue; const w = g[c] + (u && v ? 1.414 : 1) * (NEAR[o] ? 1.7 : 1); if (w < g[o]) { g[o] = w; from[o] = c; push([w + Math.hypot(cx + u - T % N, cy + v - (T / N | 0)), o]); } }
  }
  if (from[T] < 0) return [b]; const p = [b]; for (let c = from[T]; c >= 0 && c !== S; c = from[c]) p.unshift({ x: c % N + .5, y: (c / N | 0) + .5 });
  const out = []; let cur = a, i = 0; while (i < p.length) { let k = i; while (k + 1 < p.length && clear(cur, p[k + 1])) k++; out.push(p[k]); cur = p[k]; i = k + 1; } return out;
}

/* Karte wechseln */
function loadMap(kind) {
  if (MAP === kind) return; MAP = kind; const M = MAPS[kind]; N = M.n; MIRROR = M.scenario ? !!M.mirror : kind !== 'ffa' && !M.level; let p = 0;
  ISLES = M.isles.map(i => i.id ? { ...i, name: i.name || (i.side ? HOMES[i.side - 1] : HAVENS[p++]) } : i);
  makeField(); settle(); makeSurf(); makePass(); dropChunks(0); HOOK.map?.();
}
