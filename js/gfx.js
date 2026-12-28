// Grafik: kleiner Software-Renderer, der 3D-Modelle zu isometrischen Sprites "vorrendert"
// (weiches Licht von links, Bodenschatten, grobes Farbraster wie Ende der 90er).
// Welt: 1 Einheit = 1 Kachel, x nach rechts unten, y nach links unten, z nach oben.
const ZS = 39.2;
const isoX = (x, y) => (x - y) * 32, isoY = (x, y) => (x + y) * 16;
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - .47);
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hex = s => [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16));

class Model {
  constructor() { this.t = []; }
  tri(a, b, c, col, tex = '', ua = [0, 0], ub = [0, 0], uc = [0, 0]) { this.t.push([a, b, c, col, tex, ua, ub, uc]); return this; }
  quad(a, b, c, d, col, tex = '', U = 1, V = 1) {
    this.tri(a, b, c, col, tex, [0, 0], [U, 0], [U, V]);
    return this.tri(a, c, d, col, tex, [0, 0], [U, V], [0, V]);
  }
  box(x, y, z, w, d, h, col, tex = '', top = col, ttex = tex) {
    const a = x - w / 2, b = x + w / 2, c = y - d / 2, e = y + d / 2, t = z + h;
    this.quad([b, e, z], [b, c, z], [b, c, t], [b, e, t], col, tex, d, h);
    this.quad([a, e, z], [b, e, z], [b, e, t], [a, e, t], col, tex, w, h);
    this.quad([a, c, z], [b, c, z], [b, c, t], [a, c, t], col, tex, w, h);
    this.quad([a, c, z], [a, e, z], [a, e, t], [a, c, t], col, tex, d, h);
    return this.quad([a, c, t], [b, c, t], [b, e, t], [a, e, t], top, ttex, w, d);
  }
  // Satteldach, First entlang x
  gable(x, y, z, w, d, h, col, wall, wtex = '') {
    const o = .06, a = x - w / 2, b = x + w / 2, c = y - d / 2, e = y + d / 2, t = z + h, l = Math.hypot(d / 2, h);
    this.quad([a - o, e + o, z - .04], [b + o, e + o, z - .04], [b + o, y, t], [a - o, y, t], col, 'tile', w, l);
    this.quad([a - o, c - o, z - .04], [b + o, c - o, z - .04], [b + o, y, t], [a - o, y, t], col, 'tile', w, l);
    this.tri([b, c, z], [b, e, z], [b, y, t - .03], wall, wtex, [0, 0], [d, 0], [d / 2, h]);
    return this.tri([a, c, z], [a, e, z], [a, y, t - .03], wall, wtex, [0, 0], [d, 0], [d / 2, h]);
  }
  cyl(x, y, z, r0, r1, h, col, tex = '', n = 10, cap = col) {
    for (let i = 0; i < n; i++) {
      const p = i / n * 6.2832, q = (i + 1) / n * 6.2832, A = [Math.cos(p), Math.sin(p)], B = [Math.cos(q), Math.sin(q)], s = 6.28 * r0 / n;
      const a = [x + A[0] * r0, y + A[1] * r0, z], b = [x + B[0] * r0, y + B[1] * r0, z], c = [x + B[0] * r1, y + B[1] * r1, z + h], d = [x + A[0] * r1, y + A[1] * r1, z + h];
      this.tri(a, b, c, col, tex, [i * s, 0], [(i + 1) * s, 0], [(i + 1) * s, h]);
      this.tri(a, c, d, col, tex, [i * s, 0], [(i + 1) * s, h], [i * s, h]);
      if (r1 > .001) this.tri(c, d, [x, y, z + h], cap);
    }
    return this;
  }
  rod(a, b, r, col) {
    this.quad([a[0] - r, a[1] + r, a[2]], [a[0] + r, a[1] - r, a[2]], [b[0] + r, b[1] - r, b[2]], [b[0] - r, b[1] + r, b[2]], col);
    return this.quad([a[0], a[1], a[2] - r], [a[0], a[1], a[2] + r], [b[0], b[1], b[2] + r], [b[0], b[1], b[2] - r], col);
  }
  blob(x, y, z, r, col, tex = 'leaf', sq = .85) {
    const n = 8, m = 5, P = (i, j) => { const a = i / n * 6.2832, b = j / m * Math.PI, k = r * (.9 + .2 * hash(i % n * 7 + x * 99, j * 3 + y * 77)); return [x + Math.cos(a) * Math.sin(b) * k, y + Math.sin(a) * Math.sin(b) * k, z + Math.cos(b) * k * sq]; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) this.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), col, tex, r, r);
    return this;
  }
}

// Oberflächen: Helligkeit je nach Material
function texture(t, u, v, X, Y) {
  const n = hash(X, Y);
  switch (t) {
    case 'plank': return ((v * 14) % 1 < .2 ? .74 : 1) * (.93 + .14 * hash(Math.floor(v * 14), Math.floor(u * 3 + Math.floor(v * 14) * .4)));
    case 'deck': return ((v * 13) % 1 < .2 ? .8 : 1) * (.95 + .1 * n);
    case 'tile': { const r = Math.floor(v * 13), f = v * 13 % 1; return (f < .28 ? .72 : 1) * (.86 + .26 * hash(r, Math.floor(u * 13 + (r & 1) * .5))); }
    case 'stone': { const r = Math.floor(v * 9), f = v * 9 % 1, g = (u * 6 + (r & 1) * .5) % 1; return (f < .18 || g < .12 ? .74 : 1) * (.88 + .22 * hash(r, Math.floor(u * 6 + (r & 1) * .5))); }
    case 'sail': return (((u * 5) % 1 < .12 ? .9 : 1) * (.9 + .12 * v)) * (.98 + .04 * n);
    case 'timber': return (v < .05 || Math.abs(v - .24) < .028 || (u + .02) % .24 < .05) ? .42 : .97 + .05 * n;
    case 'leaf': return .72 + .5 * n;
    case 'rock': return .8 + .35 * hash(X >> 1, Y >> 1) * .6 + .15 * n;
    default: return .96 + .08 * n;
  }
}

// Arbeitsspeicher fürs Rendern wird wiederverwendet, statt für jedes Bild gut 1,5 MB neu anzulegen
let _work = null;
function workspace(n) { if (!_work || _work.n < n) _work = { n, zb: new Float32Array(n), px: new Float32Array(n * 3), sh: new Uint8Array(n) }; _work.zb.fill(-1e9); _work.sh.fill(0); return _work; }
const LIGHT = (l => [-.22 / l, .62 / l, .78 / l])(Math.hypot(.22, .62, .78));
// Modell -> Sprite. ox/oy = Bildpunkt des Modell-Ursprungs.
function bake(model, W, H, ox, oy, yaw = 0, shadow = true) {
  const S = 2, w = W * S, h = H * S, { zb, px, sh } = workspace(w * h);
  const cs = Math.cos(yaw), sn = Math.sin(yaw), rot = p => [p[0] * cs - p[1] * sn, p[0] * sn + p[1] * cs, p[2]];
  const scr = p => [(ox + (p[0] - p[1]) * 32) * S, (oy + (p[0] + p[1]) * 16 - p[2] * ZS) * S, (p[0] + p[1]) * .612 + p[2] * .5];
  const raster = (A, B, C, f) => {
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(w - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
    const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(h - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
    const den = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]); if (Math.abs(den) < 1e-6) return;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x + .5, Y = y + .5, a = ((B[1] - C[1]) * (X - C[0]) + (C[0] - B[0]) * (Y - C[1])) / den, b = ((C[1] - A[1]) * (X - C[0]) + (A[0] - C[0]) * (Y - C[1])) / den, c = 1 - a - b;
      if (a >= -.001 && b >= -.001 && c >= -.001) f(x, y, a, b, c);
    }
  };
  for (const [a0, b0, c0, col, tex, ua, ub, uc] of model.t) {
    const a = rot(a0), b = rot(b0), c = rot(c0), A = scr(a), B = scr(b), C = scr(c);
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], g = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; const l = Math.hypot(...n) || 1;
    n = n.map(v => v / l); if (n[0] * .612 + n[1] * .612 + n[2] * .5 < 0) n = n.map(v => -v);
    const lit = .5 + .68 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
    raster(A, B, C, (x, y, i, j, k) => {
      const z = i * A[2] + j * B[2] + k * C[2], o = y * w + x; if (z <= zb[o]) return;
      zb[o] = z; const q = lit * texture(tex, i * ua[0] + j * ub[0] + k * uc[0], i * ua[1] + j * ub[1] + k * uc[1], x, y);
      px[o * 3] = col[0] * q; px[o * 3 + 1] = col[1] * q; px[o * 3 + 2] = col[2] * q;
    });
    if (shadow) { const g2 = p => scr([p[0] + p[2] * .42, p[1] - p[2] * .55, 0]); raster(g2(a), g2(b), g2(c), (x, y) => { sh[y * w + x] = 1; }); }
  }
  const cv = mkCanvas(W, H), cx = cv.getContext('2d'), im = cx.createImageData(W, H), d = im.data, cov = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, n = 0, s = 0;
    for (let k = 0; k < 4; k++) { const o = (y * S + (k >> 1)) * w + x * S + (k & 1); s += sh[o]; if (zb[o] > -1e8) { n++; r += px[o * 3]; g += px[o * 3 + 1]; b += px[o * 3 + 2]; } }
    const o = (y * W + x) * 4;
    if (n >= 2) { cov[y * W + x] = 1; const q = BAYER[(y & 3) * 4 + (x & 3)] * 9; d[o] = Math.round((r / n + q) / 9) * 9; d[o + 1] = Math.round((g / n + q) / 9) * 9; d[o + 2] = Math.round((b / n + q) / 9) * 9; d[o + 3] = 255; }
    else if (s >= 2) { d[o] = 8; d[o + 1] = 18; d[o + 2] = 30; d[o + 3] = 82; }
  }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { // dunkle Kontur
    const i = y * W + x; if (cov[i] && !(cov[i - 1] && cov[i + 1] && cov[i - W] && cov[i + W])) for (let k = 0; k < 3; k++) d[i * 4 + k] *= .72;
  }
  cx.putImageData(im, 0, 0);
  return { c: cv, ox, oy };
}
// Leeren Rand abschneiden: spart bei Schiffen den größten Teil des Speichers
function trim({ c, ox, oy }) {
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < x0) return { c, ox, oy }; const t = mkCanvas(x1 - x0 + 1, y1 - y0 + 1); t.getContext('2d').drawImage(c, -x0, -y0); c.width = c.height = 0; return { c: t, ox: ox - x0, oy: oy - y0 };
}

/* ---------- Schiffe ---------- */
const SHIPLOOK = {
  sloop: { L: 1.35, B: .42, D: .2, masts: [[.08, 1.25, 1]], ports: 3 },
  brig: { L: 1.75, B: .52, D: .25, masts: [[.36, 1.35, 2], [-.3, 1.5, 2]], ports: 5 },
  frigate: { L: 2.2, B: .6, D: .3, masts: [[.62, 1.5, 3], [0, 1.75, 3], [-.62, 1.4, 2]], ports: 8 },
  queen: { L: 2.65, B: .76, D: .38, masts: [[.8, 1.75, 3], [.05, 2.05, 3], [-.72, 1.6, 3]], ports: 10 },
  trader: { L: 1.7, B: .62, D: .28, masts: [[.34, 1.25, 2], [-.3, 1.35, 2]], ports: 0 },
};
const LIVERY = {
  own: { hull: '#8a5226', band: '#e2b04a', deck: '#c99a5e', sail: '#f5ecd2', flag: '#2458b8', mark: '#2458b8' },
  pirate: { hull: '#4a3026', band: '#8c2a20', deck: '#8d6a48', sail: '#b9a58c', flag: '#17120f', mark: '#1d1613' },
  green: { hull: '#7a5230', band: '#4f9a54', deck: '#c99a5e', sail: '#eef0d2', flag: '#2c8a3c', mark: '#2c8a3c' },
  gold: { hull: '#7d4f28', band: '#f0d060', deck: '#c99a5e', sail: '#fbf0c4', flag: '#d99a12', mark: '#d99a12' },
  violet: { hull: '#6a4434', band: '#9a62c0', deck: '#c99a5e', sail: '#f0e4ee', flag: '#7a35a8', mark: '#7a35a8' },
  trade: { hull: '#6f4a2c', band: '#3f7a52', deck: '#c99a5e', sail: '#efdfbc', flag: '#c23a2a', mark: null },
};
function shipModel(type, liv) {
  const K = SHIPLOOK[type], C = LIVERY[liv], { L, B, D } = K, m = new Model(), N = 12;
  const hull = hex(C.hull), low = hull.map(v => v * .62), band = hex(C.band), deck = hex(C.deck), sail = hex(C.sail), wood = [112, 74, 42], dark = [34, 24, 20];
  const hw = t => B / 2 * (t < .5 ? .8 + .4 * t : Math.pow(Math.max(0, 1 - Math.pow((t - .5) / .5, 2.4)), .6) + .02);
  const top = t => D * (1.08 + (t < .27 ? .62 : t < .33 ? .3 : 0) + .4 * t * t * t + (type !== 'sloop' && t > .82 ? .22 : 0));
  const xs = (t, k) => -L / 2 + t * L * (1 - .1 * (1 - k) * t);
  const pt = (t, s, z, k) => [xs(t, k), s * hw(t) * (.7 + .3 * k), z];
  for (let i = 0; i < N; i++) {
    const t = i / N, q = (i + 1) / N;
    for (const s of [-1, 1]) {
      const seg = (k0, k1, z0, z1, c, x) => m.quad(pt(t, s, z0(t), k0), pt(q, s, z0(q), k0), pt(q, s, z1(q), k1), pt(t, s, z1(t), k1), c, x, L / N, .16);
      seg(0, .55, () => 0, () => D * .45, low, 'plank');
      seg(.55, .9, () => D * .45, () => D * .74, hull, 'plank');
      seg(.9, 1, () => D * .74, () => D * .98, band, '');
      seg(1, 1, () => D * .98, top, hull, 'plank');
    }
    const dz = t < .27 ? D * 1.5 : D * .88, dq = q <= .27 ? D * 1.5 : D * .88;
    m.quad(pt(t, -1, dz, 1), pt(q, -1, dq, 1), pt(q, 1, dq, 1), pt(t, 1, dz, 1), deck, 'deck', L / N, B);
  }
  // Heck mit Fenstern
  const w0 = hw(0); m.quad([-L / 2, -w0 * .7, 0], [-L / 2, w0 * .7, 0], [-L / 2, w0, top(0)], [-L / 2, -w0, top(0)], hull, 'plank', B, D);
  for (let i = -1; i <= 1; i++) m.box(-L / 2 - .012, i * w0 * .55, D * .95, .02, w0 * .32, D * .38, [250, 206, 110]);
  m.box(-L / 2 - .02, 0, D * 1.42, .03, w0 * 1.9, .04, band);
  for (let i = 0; i < K.ports; i++) { const t = .2 + .56 * (i + .5) / K.ports; for (const s of [-1, 1]) { const y = s * (hw(t) + .006); m.box(xs(t, 1), y, D * .72, .055, .02, .06, dark); m.rod([xs(t, 1), y, D * .8], [xs(t, 1), y + s * .06, D * .8], .014, [60, 60, 66]); } }
  m.rod([L * .46, 0, D * 1.35], [L * .66, 0, D * 2.1], .02, wood);
  const H0 = K.masts[0][1];
  for (const [f, h, rows] of K.masts) {
    const x = f * L / 2; m.cyl(x, 0, D * .8, .028, .014, h - D * .8 + .12, wood, '', 6);
    for (const s of [-1, 1]) m.rod([x - .06, s * B * .48, D * 1.1], [x, 0, h * .84], .006, [70, 52, 38]);
    if (type === 'sloop') { // Gaffelsegel
      const g = 6; for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) { const P = (u, v) => [x - .03 - u * (.6 - .16 * v), .13 * Math.sin(u * 3.1) * Math.sin(v * 2.7 + .3) + .02, D * 1.75 + v * (h - D * 2 + u * .06 - .1)]; m.quad(P(i / g, j / g), P((i + 1) / g, j / g), P((i + 1) / g, (j + 1) / g), P(i / g, (j + 1) / g), sail, 'sail', .16, .16); }
      m.rod([x, 0, D * 1.7], [x - .64, .02, D * 1.75], .014, wood);
    }
    const z0 = D * 1.95, zz = h - z0, br = .3;
    const list = type === 'sloop' ? [[.62, h * .72, h * .98]] : Array.from({ length: rows }, (_, i) => [B * (1.65 - i * .36), z0 + zz * i / rows, z0 + zz * (i + .9) / rows]);
    list.forEach(([w, a, b], r) => {
      const n = 6, P = (u, v) => { const y = (u - .5) * w * (1 - .16 * v), bl = .17 * Math.sin(u * 3.14) * Math.sin(v * 2.5 + .5); return [x + .035 + bl * Math.cos(br) - y * Math.sin(br), y * Math.cos(br) + bl * Math.sin(br), a + v * (b - a)]; };
      const mk = C.mark && r === (rows > 1 ? 0 : 0) && f === K.masts[Math.min(1, K.masts.length - 1)][0];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const on = mk && (liv !== 'pirate' ? (i === 2 || i === 3 || j === 2 || j === 3) : (i > 1 && i < 4 && j > 1 && j < 5)); m.quad(P(i / n, j / n), P((i + 1) / n, j / n), P((i + 1) / n, (j + 1) / n), P(i / n, (j + 1) / n), on ? hex(C.mark) : sail, 'sail', w / n, 1 / n); }
      m.rod(P(0, 1), P(1, 1), .014, wood);
    });
    const fl = hex(C.flag); for (let i = 0; i < 3; i++) m.quad([x - i * .09, .02 * Math.sin(i * 2), h + .02], [x - (i + 1) * .09, .02 * Math.sin(i * 2 + 2), h + .02], [x - (i + 1) * .09, .02 * Math.sin(i * 2 + 2), h + .14], [x - i * .09, .02 * Math.sin(i * 2), h + .14], fl);
  }
  // Klüver
  const mx = K.masts[0][0] * L / 2, a = [L * .64, 0, D * 2.1], b = [mx + .04, 0, H0 * .85], c = [mx + .2, .1, D * 1.9], mid = [(a[0] + b[0] + c[0]) / 3, .1, (a[2] + b[2] + c[2]) / 3];
  m.tri(a, b, mid, sail, 'sail', [0, 0], [.1, 1], [.3, .4]).tri(b, c, mid, sail, 'sail', [0, 1], [.4, 0], [.3, .4]).tri(c, a, mid, sail, 'sail', [.4, 0], [0, 0], [.3, .4]);
  return m;
}
// Nur die zuletzt gebrauchten Schiffsbilder bleiben im Speicher, auch über viele Runden hinweg
const DIRS = 32, SHIPS_MAX = 320, _ships = new Map(), _models = {};
function shipSprite(type, liv, ang) {
  const k = ((Math.round(ang / 6.283185 * DIRS) % DIRS) + DIRS) % DIRS, key = type + liv + k;
  let p = _ships.get(key); if (p) { _ships.delete(key); _ships.set(key, p); return p; }
  p = trim(bake(_models[type + liv] || (_models[type + liv] = shipModel(type, liv)), 168, 150, 78, 104, k / DIRS * 6.283185)); _ships.set(key, p);
  if (_ships.size > SHIPS_MAX) { const [old, q] = _ships.entries().next().value; q.c.width = q.c.height = 0; _ships.delete(old); } return p;
}

/* ---------- Gebäude und Natur ---------- */
const ROOF = [[186, 78, 48], [170, 64, 42], [198, 96, 54]], PLASTER = [232, 214, 178];
const BUILD = {
  tent: () => { const m = new Model(), c = [222, 206, 170]; m.quad([-.3, .26, 0], [.3, .26, 0], [.3, 0, .46], [-.3, 0, .46], c, 'sail', .6, .5); m.quad([-.3, -.26, 0], [.3, -.26, 0], [.3, 0, .46], [-.3, 0, .46], c, 'sail', .6, .5); m.tri([.3, -.26, 0], [.3, .26, 0], [.3, 0, .46], [120, 92, 62]); return m.box(.55, .3, 0, .16, .16, .14, [140, 94, 52], 'plank'); },
  hut: () => new Model().box(0, 0, 0, .72, .58, .34, [150, 104, 62], 'plank').gable(0, 0, .34, .72, .58, .36, [196, 164, 92], [130, 90, 54], 'plank').box(.365, .05, 0, .02, .16, .25, [60, 40, 26]).box(-.1, .295, .12, .14, .02, .12, [60, 44, 34]),
  house0: () => house(0), house1: () => house(1), house2: () => house(2),
  manor: () => { const m = new Model().box(0, 0, 0, 1.15, .74, .74, PLASTER, 'timber').gable(0, 0, .74, 1.15, .74, .48, [96, 112, 132], PLASTER, 'timber'); for (let i = -1; i <= 1; i++) for (const z of [.12, .46]) m.box(i * .34, .375, z, .13, .02, .17, i || z > .2 ? [66, 84, 104] : [92, 52, 30]); m.box(.58, 0, .4, .02, .15, .17, [66, 84, 104]); return m.box(-.3, -.1, .95, .13, .13, .42, [150, 92, 72], 'stone'); },
  church: () => { const m = new Model().box(-.2, 0, 0, 1.25, .72, .62, [214, 204, 184], 'stone').gable(-.2, 0, .62, 1.25, .72, .55, ROOF[1], [214, 204, 184], 'stone').box(.6, 0, 0, .5, .5, 1.35, [214, 204, 184], 'stone'); m.cyl(.6, 0, 1.35, .37, .001, .95, [92, 110, 128], 'tile', 4); m.rod([.6, 0, 2.25], [.6, 0, 2.5], .018, [230, 190, 90]).rod([.55, .05, 2.4], [.65, -.05, 2.4], .018, [230, 190, 90]); for (let i = 0; i < 3; i++) m.box(-.62 + i * .38, .365, .2, .12, .02, .28, [70, 96, 120]); return m.box(.86, 0, 0, .02, .2, .34, [88, 54, 30]).box(.6, .26, .85, .15, .02, .22, [50, 42, 40]).box(.86, 0, .85, .02, .15, .22, [50, 42, 40]); },
  mill: () => { const m = new Model().cyl(0, 0, 0, .4, .27, 1.05, [226, 214, 188], 'stone', 12).cyl(0, 0, 1.05, .33, .02, .36, [124, 78, 50], 'tile', 12).box(.36, .1, 0, .04, .17, .28, [88, 54, 30]); const o = [.4, .05, 1.08]; m.rod([.1, 0, 1.08], o, .03, [90, 60, 36]); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .5, c = Math.cos(a), s = Math.sin(a), P = (r, w) => [o[0] + .02, o[1] + c * r - s * w, o[2] + s * r + c * w]; m.rod(o, P(.8, 0), .016, [90, 60, 36]); m.quad(P(.18, .02), P(.8, .02), P(.8, .19), P(.18, .19), [240, 228, 200], 'sail', .8, .2); } return m; },
  kontor: () => { const m = new Model().box(-.35, 0, 0, 1.1, 1.3, .52, [170, 118, 72], 'plank').box(-.35, 0, .52, 1.12, 1.32, .36, PLASTER, 'timber'); const g = new Model().gable(0, 0, .88, 1.32, 1.12, .6, ROOF[0], PLASTER, 'timber'); for (const t of g.t) { for (let i = 0; i < 3; i++) t[i] = [t[i][1] - .35, t[i][0], t[i][2]]; m.t.push(t); } m.box(.21, 0, 0, .02, .4, .4, [84, 52, 30], 'plank').box(.21, .42, .6, .02, .16, .18, [66, 84, 104]).box(.21, -.42, .6, .02, .16, .18, [66, 84, 104]); m.box(.45, .45, 0, .24, .24, .22, [160, 110, 62], 'plank').box(.48, .18, 0, .2, .2, .18, [176, 124, 72], 'plank').cyl(.5, -.45, 0, .1, .1, .24, [134, 84, 46], 'plank', 8); m.rod([-.35, 0, 1.45], [-.35, 0, 2.05], .018, [100, 70, 44]); return m; },
  pier: () => { const m = new Model().box(1, 0, .1, 2.3, .42, .07, [166, 122, 76], 'plank').box(1.95, 0, .1, .42, 1.3, .07, [166, 122, 76], 'plank'); for (const [x, y] of [[.3, .2], [1, .2], [1.75, .65], [2.15, .65], [2.15, -.65], [1.75, -.65], [.3, -.2], [1, -.2]]) m.cyl(x, y, 0, .035, .035, .28, [92, 62, 38], '', 6); m.box(2, .35, .17, .2, .2, .18, [150, 100, 56], 'plank').rod([1.95, -.4, .17], [1.95, -.4, .9], .025, [110, 76, 46]).rod([1.95, -.4, .88], [2.35, -.4, .98], .022, [110, 76, 46]); return m; },
  tower: () => { const st = [150, 142, 132], m = new Model().cyl(0, 0, 0, .56, .46, 1.0, st, 'stone', 14, [120, 100, 78]).cyl(0, 0, 1.0, .55, .55, .13, [168, 158, 146], 'stone', 14, [120, 100, 78]); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; m.box(Math.cos(a) * .48, Math.sin(a) * .48, 1.13, .14, .14, .13, [168, 158, 146], 'stone'); } for (const a of [.1, .8, 1.5, 2.2]) m.rod([Math.cos(a) * .25, Math.sin(a) * .25, 1.2], [Math.cos(a) * .72, Math.sin(a) * .72, 1.23], .045, [44, 44, 50]); m.rod([0, 0, 1.1], [0, 0, 2], .02, [80, 56, 38]); return m.quad([0, 0, 1.68], [-.38, .1, 1.64], [-.38, .1, 1.96], [0, 0, 1.98], [28, 22, 20]); },
  tower1: () => { const st = [196, 184, 160], m = new Model().cyl(0, 0, 0, .56, .46, 1.0, st, 'stone', 14, [120, 100, 78]).cyl(0, 0, 1.0, .55, .55, .13, [208, 196, 172], 'stone', 14, [120, 100, 78]); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; m.box(Math.cos(a) * .48, Math.sin(a) * .48, 1.13, .14, .14, .13, [208, 196, 172], 'stone'); } for (const a of [.1, .8, 1.5, 2.2]) m.rod([Math.cos(a) * .25, Math.sin(a) * .25, 1.2], [Math.cos(a) * .72, Math.sin(a) * .72, 1.23], .045, [44, 44, 50]); m.rod([0, 0, 1.1], [0, 0, 2], .02, [80, 56, 38]); return m.quad([0, 0, 1.68], [-.38, .1, 1.64], [-.38, .1, 1.96], [0, 0, 1.98], [42, 102, 184]); },
  tower3: () => { const st = [196, 184, 160], m = new Model().cyl(0, 0, 0, .56, .46, 1.0, st, 'stone', 14, [120, 100, 78]).cyl(0, 0, 1.0, .55, .55, .13, [208, 196, 172], 'stone', 14, [120, 100, 78]); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; m.box(Math.cos(a) * .48, Math.sin(a) * .48, 1.13, .14, .14, .13, [208, 196, 172], 'stone'); } for (const a of [.1, .8, 1.5, 2.2]) m.rod([Math.cos(a) * .25, Math.sin(a) * .25, 1.2], [Math.cos(a) * .72, Math.sin(a) * .72, 1.23], .045, [44, 44, 50]); m.rod([0, 0, 1.1], [0, 0, 2], .02, [80, 56, 38]); return m.quad([0, 0, 1.68], [-.38, .1, 1.64], [-.38, .1, 1.96], [0, 0, 1.98], [44, 138, 60]); },
  tower4: () => { const st = [196, 184, 160], m = new Model().cyl(0, 0, 0, .56, .46, 1.0, st, 'stone', 14, [120, 100, 78]).cyl(0, 0, 1.0, .55, .55, .13, [208, 196, 172], 'stone', 14, [120, 100, 78]); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; m.box(Math.cos(a) * .48, Math.sin(a) * .48, 1.13, .14, .14, .13, [208, 196, 172], 'stone'); } for (const a of [.1, .8, 1.5, 2.2]) m.rod([Math.cos(a) * .25, Math.sin(a) * .25, 1.2], [Math.cos(a) * .72, Math.sin(a) * .72, 1.23], .045, [44, 44, 50]); m.rod([0, 0, 1.1], [0, 0, 2], .02, [80, 56, 38]); return m.quad([0, 0, 1.68], [-.38, .1, 1.64], [-.38, .1, 1.96], [0, 0, 1.98], [226, 164, 26]); },
  tower5: () => { const st = [196, 184, 160], m = new Model().cyl(0, 0, 0, .56, .46, 1.0, st, 'stone', 14, [120, 100, 78]).cyl(0, 0, 1.0, .55, .55, .13, [208, 196, 172], 'stone', 14, [120, 100, 78]); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; m.box(Math.cos(a) * .48, Math.sin(a) * .48, 1.13, .14, .14, .13, [208, 196, 172], 'stone'); } for (const a of [.1, .8, 1.5, 2.2]) m.rod([Math.cos(a) * .25, Math.sin(a) * .25, 1.2], [Math.cos(a) * .72, Math.sin(a) * .72, 1.23], .045, [44, 44, 50]); m.rod([0, 0, 1.1], [0, 0, 2], .02, [80, 56, 38]); return m.quad([0, 0, 1.68], [-.38, .1, 1.64], [-.38, .1, 1.96], [0, 0, 1.98], [126, 56, 172]); },
  ruin: () => { const st = [112, 104, 98], m = new Model().cyl(0, 0, 0, .56, .53, .3, st, 'stone', 12, [52, 44, 40]); for (let i = 0; i < 7; i++) m.box(hash(i, 1) * 1.5 - .75, hash(i, 2) * 1.5 - .75, 0, .2, .17, .13, st, 'stone'); return m.box(-.3, -.2, .2, .3, .22, .4, st, 'stone'); },
  castle: () => { const s = [138, 128, 120], m = new Model().box(0, 0, 0, 1.9, 1.5, .85, s, 'stone', [118, 100, 80]).box(-.3, -.1, .85, .95, .8, .7, s, 'stone').gable(-.3, -.1, 1.55, .95, .8, .45, [84, 58, 52], s, 'stone'); for (const [x, y] of [[.95, .75], [-.95, .75], [.95, -.75], [-.95, -.75]]) m.cyl(x, y, 0, .3, .28, 1.2, s, 'stone', 10).cyl(x, y, 1.2, .36, .01, .5, [96, 50, 42], 'tile', 10); for (let i = 0; i < 5; i++) m.box(-.6 + i * .3, .72, .85, .14, .08, .12, s, 'stone'); m.box(.955, 0, 0, .02, .42, .52, [52, 34, 24], 'plank'); m.rod([-.3, -.1, 1.9], [-.3, -.1, 2.7], .022, [70, 50, 36]); return m.quad([-.3, -.1, 2.3], [-.8, .05, 2.25], [-.8, .05, 2.62], [-.3, -.1, 2.68], [24, 20, 20]); },
  palm0: () => palm(1), palm1: () => palm(2), palm2: () => palm(3),
  tree0: () => new Model().cyl(0, 0, 0, .05, .035, .3, [96, 66, 40], '', 6).blob(0, 0, .52, .29, [84, 128, 48]).blob(.13, .1, .42, .2, [94, 140, 52]).blob(-.12, .06, .62, .18, [100, 146, 58]),
  tree1: () => new Model().cyl(0, 0, 0, .045, .03, .25, [96, 66, 40], '', 6).blob(0, 0, .46, .25, [66, 112, 50]).blob(-.1, .12, .36, .17, [78, 124, 50]),
  bush: () => new Model().blob(0, 0, .1, .17, [92, 136, 54]).blob(.14, .06, .07, .11, [80, 122, 48]),
  mount0: () => mountain(3), mount1: () => mountain(8),
  rock: () => new Model().blob(0, 0, .08, .26, [140, 130, 120], 'rock', .7).blob(.24, .1, .04, .15, [128, 120, 110], 'rock', .8),
  hoard: () => { const m = new Model().cyl(0, 0, -.04, .95, .8, .12, [226, 200, 142], '', 14).box(-.05, .05, .08, .62, .44, .3, [150, 92, 46], 'plank').box(-.05, .05, .38, .66, .48, .1, [120, 72, 38], 'plank'); for (const x of [-.27, .17]) m.box(x, .05, .08, .07, .5, .42, [236, 190, 70]); m.box(.27, .05, .26, .03, .12, .14, [255, 220, 110]); for (let i = 0; i < 9; i++) m.box(hash(i, 5) * .7 - .1, .34 + hash(i, 6) * .3, .08, .1, .1, .05 + hash(i, 7) * .07, [255, 208, 72]); m.rod([-.55, -.35, .05], [-.62, -.4, 1.15], .03, [90, 60, 36]); return m.quad([-.62, -.4, .82], [-1.05, -.25, .8], [-1.05, -.25, 1.1], [-.62, -.4, 1.13], [200, 50, 36]); },
  crate: () => new Model().box(0, 0, -.02, .34, .3, .22, [176, 118, 60], 'plank').box(.02, .16, .02, .36, .02, .05, [226, 178, 80]).cyl(-.3, .16, -.03, .11, .11, .2, [146, 90, 48], 'plank', 8),
};
function house(i) { const w = [.78, .86, .7][i], d = [.6, .62, .66][i], h = [.44, .5, .62][i], m = new Model().box(0, 0, 0, w, d, h, PLASTER, 'timber').gable(0, 0, h, w, d, .42, ROOF[i], PLASTER, 'timber'); m.box(w / 2 + .005, .04, 0, .02, .15, .26, [88, 54, 30]).box(w / 2 + .005, -.18, .2, .02, .11, .12, [66, 84, 104]); for (const x of [-.2, .16]) m.box(x, d / 2 + .005, h * .45, .12, .02, .13, [66, 84, 104]); return m.box(-w * .25, -.08, h + .15, .1, .1, .36, [150, 92, 72], 'stone'); }
function palm(s) { const m = new Model(), r = rng(s * 91), h = .75 + r() * .4, lx = (r() - .5) * .5, ly = (r() - .5) * .5; let p = [0, 0, 0]; for (let i = 1; i <= 5; i++) { const t = i / 5, q = [lx * t * t, ly * t * t, h * t]; m.rod(p, q, .035 - .012 * t, [140, 104, 66]); p = q; } for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + r(), l = .42 + r() * .12, c = Math.cos(a), sn = Math.sin(a), col = i % 2 ? [92, 142, 52] : [70, 118, 46]; const P = (t, w) => [p[0] + c * l * t - sn * w, p[1] + sn * l * t + c * w, p[2] + .16 * Math.sin(t * 2.2) - .34 * t * t]; for (let k = 0; k < 3; k++) { const t = k / 3, q = (k + 1) / 3, w = [.02, .075, .06, .004]; m.quad(P(t, -w[k]), P(q, -w[k + 1]), P(q, w[k + 1]), P(t, w[k]), col, 'leaf', .2, .2); } } return m; }
function mountain(s) { const m = new Model(), n = 16, R = 1.7, z = (i, j) => { const x = (i / n * 2 - 1), y = (j / n * 2 - 1), d = Math.hypot(x, y); return Math.max(0, (1 - d) * (1.1 + 1.5 * vnoise(i * .42 + s * 31, j * .42 + s * 17)) * (.93 + .14 * hash(i + s, j)) - .02); }, P = (i, j) => [(i / n * 2 - 1) * R, (j / n * 2 - 1) * R, z(i, j)]; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1), h = (a[2] + b[2] + c[2] + d[2]) / 4; if (h < .03) continue; m.quad(a, b, c, d, h < .3 ? [122, 140, 72] : h < 1.25 ? [148, 134, 116] : [190, 182, 170], 'rock', .2, .2); } return m; }
const SIZE = { hoard: [130, 120, 62, 82], mount0: [170, 150, 78, 96], mount1: [170, 150, 78, 96], castle: [180, 190, 82, 122], church: [140, 160, 62, 118], kontor: [130, 130, 58, 88], pier: [190, 130, 95, 65], mill: [110, 120, 46, 82], tower: [124, 130, 48, 94], tower1: [124, 130, 48, 94], tower3: [124, 130, 48, 94], tower4: [124, 130, 48, 94], tower5: [124, 130, 48, 94] };
const _build = {};
function buildSprite(name, yaw = 0) { const k = name + yaw.toFixed(2); if (!_build[k]) { const [w, h, x, y] = SIZE[name] || [104, 96, 42, 64]; _build[k] = bake(BUILD[name](), w, h, x, y, yaw); } return _build[k]; }
