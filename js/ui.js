// Darstellung, Touch-Steuerung, Anzeige und Ton.
const $ = id => document.getElementById(id), world = $('world'), wx = world.getContext('2d', { alpha: false }), over = $('over'), ox2 = over.getContext('2d');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('kaperwind.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('kaperwind.' + k, JSON.stringify(v)); } catch {} } };
let VW = 0, VH = 0, DPR = 1, zoom = 1, mode = 'title', diff = store.get('diff', 0), mute = store.get('mute', false), kind = store.get('kind', 'duel'), board = store.get('board', false) === true, trade = store.get('trade', false) === true, now = 0; if (!knownKind(kind)) kind = 'duel';
const cam = { x: 0, y: 0, free: false }, sel = new Set();
// Gruppen: s.grp ist 'B' oder leer (Gruppe A), nur für die eigene Flotte auf diesem Handy. squad = gewählte Gruppe ('all', 'A', 'B'), sonst gilt sel
let squad = null, grouped = store.get('grouped', false);
// Händler (H) gehören zu keiner Gruppe, sonst holte jeder Befehl an „Alle“ sie von ihrer Route
const squadOf = s => isMerchant(s) ? 'H' : s.grp || 'A', inSquad = k => fleet(1).filter(s => squadOf(s) === k), picked = s => squad ? !isMerchant(s) && (squad === 'all' || squadOf(s) === squad) : sel.has(s.id);
const COL = ['#e9dcb8', '#2a66b8', '#b3301f', '#2c8a3c', '#d08f10', '#7a35a8'], LIGHT_COL = ['#fff3cf', '#6aa8f5', '#ff6a4f', '#6fd07c', '#ffd048', '#c78af0'], LIV = ['trade', 'own', 'pirate', 'green', 'gold', 'violet'], COLNAME = ['', 'Blau', 'Rot', 'Grün', 'Gold', 'Violett'];
const col = s => COL[s && G.look[s]], lcol = s => LIGHT_COL[s && G.look[s]], foe = s => foes(s, 1);
const menu = () => ['title', 'solo', 'help', 'friend', 'camp', 'stats', 'scores'].includes(mode); // Startbild und Menüs: keine Spielanzeige
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

function resize() { VW = innerWidth; VH = innerHeight; DPR = Math.min(2, devicePixelRatio || 1); over.width = VW * DPR; over.height = VH * DPR; setZoom(zoom); }
function setZoom(z) { zoom = Math.max(.5, Math.min(2.4, z)); const w = Math.ceil(VW / zoom), h = Math.ceil(VH / zoom); if (world.width !== w || world.height !== h) { world.width = w; world.height = h; wx.imageSmoothingEnabled = false; } KEEP = Math.max(220, Math.ceil(1.4 * (w / CH + 4) * (h / CH + 4))); }
const uiShift = () => mode === 'play' ? 45 / zoom : 0; // Kampfgeschehen etwas über die Leiste rücken
const toScreen = (x, y, z = 0) => [(isoX(x, y) - cam.x) * zoom + VW / 2, (isoY(x, y) - z * ZS - cam.y - uiShift()) * zoom + VH / 2];
const toIso = (sx, sy) => [(sx - VW / 2) / zoom + cam.x, (sy - VH / 2) / zoom + cam.y + uiShift()];
const isoToWorld = (u, v) => ({ x: (u / 32 + v / 16) / 2, y: (v / 16 - u / 32) / 2 });
function clampCam() { cam.y = Math.max(60, Math.min(N * 32 - 60, cam.y)); const w = Math.min(cam.y, N * 32 - cam.y) * 2 + 60; cam.x = Math.max(-w, Math.min(w, cam.x)); }

/* ---------- Welt zeichnen ---------- */
const PUFF = {}; // weiche Rauchkugeln in Pixeloptik
function puff(k, r) { r = Math.max(1, Math.round(r)); const key = k + r; if (PUFF[key]) return PUFF[key]; const c = mkCanvas(r * 2 + 2, r * 2 + 2), g = c.getContext('2d'), [a, b] = { smoke: ['#5b5650', '#37332f'], puff: ['#f3efe6', '#c6c0b4'], fire: ['#ffd45e', '#e2601f'], flash: ['#fff7cf', '#ffc048'] }[k]; for (let y = 0; y < r * 2 + 2; y++) for (let x = 0; x < r * 2 + 2; x++) { const d = Math.hypot(x - r - .5, y - r - .5) / r + (hash(x + r, y) - .5) * .22; if (d < 1) { g.fillStyle = (x - r) * .6 + (y - r) > r * .25 ? b : a; g.fillRect(x, y, 1, 1); } } return PUFF[key] = c; }
const GLINT = (() => { const c = mkCanvas(14, 5), g = c.getContext('2d'); g.fillStyle = '#d8f0f6'; [[0, 2], [1, 1], [2, 1], [3, 0], [4, 0], [5, 1], [6, 1], [7, 2], [8, 2], [9, 1], [10, 1], [11, 2]].forEach(([x, y]) => g.fillRect(x, y, 2, 1)); return c; })();
let GULLS = [];

function drawWorld() {
  const w = world.width, h = world.height, L = Math.round(cam.x - w / 2), T = Math.round(cam.y + uiShift() - h / 2);
  wx.globalAlpha = 1; let budget = 3;
  for (let b = Math.floor(T / CH); b <= (T + h) / CH; b++) for (let a = Math.floor(L / CH); a <= (L + w) / CH; a++) { let c = chunk(a, b); if (!c && budget-- > 0) c = makeChunk(a, b); if (c) wx.drawImage(c, a * CH - L, b * CH - T); else { wx.fillStyle = '#1b5080'; wx.fillRect(a * CH - L, b * CH - T, CH, CH); } }
  // Glitzern und Brandung, weit herausgezoomt nicht nötig
  const fine = zoom > .75;
  if (fine) for (let b = Math.floor(T / 46); b <= (T + h) / 46; b++) for (let a = Math.floor(L / 62); a <= (L + w) / 62; a++) { const p = hash(a, b), k = Math.sin(now * (.7 + p) + p * 40); if (k < .25) continue; const x = a * 62 + p * 50, y = b * 46 + hash(b, a) * 40, q = isoToWorld(x, y); if (coast(q.x, q.y) > -.7) continue; wx.globalAlpha = (k - .25) * .6; wx.drawImage(GLINT, x - L + Math.round(k * 3), y - T); }
  wx.fillStyle = '#f4fbf6'; if (fine) for (const s of SURF) { const x = s.sx - L, y = s.sy - T; if (x < 0 || y < 0 || x > w || y > h) continue; const k = Math.sin(now * 1.3 + s.p); if (k > 0) { wx.globalAlpha = k * .55; wx.fillRect(x - 5 * k, y, 10 * k, 1); wx.fillRect(x - 2, y + 1, 5, 1); } }
  for (const k of G.wake) { const x = isoX(k.x, k.y) - L, y = isoY(k.x, k.y) - T, f = 1 - k.t / 1.9, o = 3 + k.t * 6, nx = -Math.sin(k.a), ny = Math.cos(k.a), ux = isoX(nx, ny) / 45 * o, uy = isoY(nx, ny) / 45 * o; wx.globalAlpha = f * .6; for (const s of [-1, 1]) wx.fillRect(Math.round(x + ux * s) - 1, Math.round(y + uy * s), 3, 1); wx.globalAlpha = f * .28; wx.fillRect(Math.round(x) - 2, Math.round(y), 5, 2); }
  wx.globalAlpha = 1;
  if (!menu()) for (const s of G.ships) if (s.side === 1 && s.hp > 0 && picked(s)) { ring(s, L, T, '#ffe27a', 1); if (s.path.length && !s.target) { const p = s.path[s.path.length - 1]; const x = isoX(p.x, p.y) - L, y = isoY(p.x, p.y) - T; wx.strokeStyle = '#ffe27a'; wx.lineWidth = 1; wx.beginPath(); wx.ellipse(x, y, 6, 3, 0, 0, 7); wx.stroke(); } }
  // Reparaturkreis: nur an eigenen und verbündeten Häfen, wenn ein beschädigtes eigenes Schiff in der Nähe ist
  if (!menu()) { const hurt = G.ships.filter(s => s.side === 1 && s.hp > 0 && s.hp < s.max * .9); for (const p of G.ports) if (p.own && !foes(p.own, 1) && !(p.side && G.out[p.side]) && hurt.some(s => Math.hypot(s.x - p.dx, s.y - p.dy) < 13)) mend(p, L, T); }
  // Eroberungskreis: an Häfen, die man einnehmen kann, sobald ein eigenes Schiff in der Nähe ist
  if (!menu()) for (const p of G.ports) if (!p.side && (!p.own || foe(p.own)) && warships(1).some(s => Math.hypot(s.x - p.dx, s.y - p.dy) < 13)) seize(p, L, T);
  if (G.trade && !menu()) drawLanes(L, T);
  const tg = new Set(G.ships.filter(s => s.side === 1 && picked(s) && (s.target || s.prey)).map(s => s.prey || s.target)); for (const e of tg) if (seen(e) || e.tower) ring(e, L, T, '#ff5a3c', e.tower ? 1.3 : 1.05);
  // Objekte und Schiffe nach Tiefe
  const dyn = []; for (const s of G.ships) if (seen(s)) dyn.push({ d: isoY(s.x, s.y), s }); for (const h of G.lv?.rule?.marks?.(G.aim) || []) if (!menu()) dyn.push({ d: isoY(h.x, h.y), h }); for (const c of G.crates) dyn.push({ d: isoY(c.x, c.y), c }); if (G.hoard) dyn.push({ d: isoY(G.hoard.x, G.hoard.y), h: G.hoard }); dyn.sort((a, b) => a.d - b.d);
  let k = 0; const flush = d => { while (k < dyn.length && dyn[k].d < d) drawDyn(dyn[k++], L, T); };
  for (const o of OBJ) { const x = o.sx - L, y = o.sy - T; if (o.d > -1e5) flush(o.d); if (x < -110 || x > w + 110 || y < -70 || y > h + 130) continue; const t = o.n === 'tower' && G.towers.find(t => t.o === o); if (t && t.hp < 0) continue; const name = t && t.hp <= 0 ? 'ruin' : t && G.look[t.side] !== 2 ? 'tower' + G.look[t.side] : o.n; if (o.spn !== name) { o.spn = name; o.sp = buildSprite(name, o.yaw); } const sp = o.sp; wx.drawImage(sp.c, Math.round(x - sp.ox), Math.round(y - sp.oy)); }
  flush(1e9);
  for (const g of G.grips) for (const s of g.by) ropes(s, g.e, L, T);
  for (const b of G.balls) if (b.t >= 0) { const f = Math.min(1, b.t / b.fly), x = b.x0 + (b.x1 - b.x0) * f, y = b.y0 + (b.y1 - b.y0) * f, z = b.z0 * (1 - f) + Math.sin(f * 3.14) * b.fly * 1.1 + .1, X = Math.round(isoX(x, y) - L), Y = Math.round(isoY(x, y) - T); wx.globalAlpha = .3; wx.fillStyle = '#04182c'; wx.fillRect(X - 1, Y, 3, 1); wx.globalAlpha = 1; wx.fillStyle = '#15120f'; wx.fillRect(X - 1, Y - Math.round(z * ZS) - 1, 3, 3); wx.fillStyle = '#8d8578'; wx.fillRect(X - 1, Y - Math.round(z * ZS) - 1, 1, 1); }
  for (const f of G.fx) {
    const X = Math.round(isoX(f.x, f.y) - L), Y = Math.round(isoY(f.x, f.y) - T - f.z * ZS), q = f.t / f.life;
    if (f.k === 'splash') { wx.globalAlpha = 1 - q; wx.fillStyle = '#eef9ff'; const H = Math.round(Math.sin(q * 3.14) * 15); wx.fillRect(X - 1, Y - H, 3, H); wx.fillRect(X - 3, Y - H * .6, 1, H * .6); wx.fillRect(X + 3, Y - H * .6, 1, H * .6); const r = Math.round(3 + q * 8); wx.fillRect(X - r, Y, 3, 1); wx.fillRect(X + r - 2, Y, 3, 1); wx.fillRect(X - 2, Y + (r >> 1), 4, 1); }
    else if (f.k === 'chip') { wx.globalAlpha = 1; wx.fillStyle = '#8a5a30'; wx.fillRect(X + (f.vx * 60 * f.t | 0), Y, 2, 2); }
    else { const r = f.k === 'flash' ? 6 - q * 3 : f.k === 'fire' ? 5 * (1 - q) + 1 : 3 + q * (f.k === 'puff' ? 7 : 9), p = puff(f.k, r); wx.globalAlpha = f.k === 'flash' ? 1 : (1 - q) * .8; wx.drawImage(p, X - r, Y - r); }
  }
  if (G.lv?.fog && !menu()) drawFog(L, T, w, h);
  wx.globalAlpha = 1; wx.fillStyle = '#fbfaf4';
  if (!calm && fine) for (const g of GULLS) { const a = now * g.s + g.p, x = Math.round(isoX(g.c.x + Math.cos(a) * g.r, g.c.y + Math.sin(a) * g.r) - L), y = Math.round(isoY(g.c.x + Math.cos(a) * g.r, g.c.y + Math.sin(a) * g.r) - T - 70), u = Math.round(Math.sin(now * 7 + g.p) * 2); wx.fillRect(x - 1, y, 3, 2); wx.fillRect(x - 4, y - u, 3, 1); wx.fillRect(x + 2, y - u, 3, 1); }
}
function mend(p, L, T) { // Radius 4 wie in game.js
  const x = isoX(p.dx, p.dy) - L, y = isoY(p.dx, p.dy) - T; wx.beginPath(); wx.ellipse(x, y, 4 * 45, 4 * 22.5, 0, 0, 7); wx.fillStyle = 'rgba(127,208,92,.13)'; wx.fill(); wx.strokeStyle = '#9be676'; wx.lineWidth = 2; wx.setLineDash([7, 6]); wx.stroke(); wx.setLineDash([]);
  wx.fillStyle = '#d8ffc4'; wx.fillRect(x - 2, y - 8, 4, 14); wx.fillRect(x - 7, y - 3, 14, 4); // Kreuz am Ankerplatz
}
function seize(p, L, T) { // Radius 3,6 wie in game.js; rot, solange Türme den Hafen schützen
  const x = isoX(p.dx, p.dy) - L, y = isoY(p.dx, p.dy) - T, no = guarded(p), rim = a => { wx.beginPath(); wx.ellipse(x, y, 3.6 * 45, 3.6 * 22.5, 0, -Math.PI / 2, a - Math.PI / 2); };
  rim(Math.PI * 2); wx.fillStyle = no ? 'rgba(255,90,60,.12)' : 'rgba(255,255,255,.13)'; wx.fill(); wx.strokeStyle = no ? '#ff7a5c' : '#ffffff'; wx.lineWidth = 2; wx.setLineDash([7, 6]); wx.stroke(); wx.setLineDash([]);
  if (p.cap > 0 && p.by) { rim(Math.PI * 2 * Math.min(1, p.cap)); wx.strokeStyle = lcol(p.by); wx.lineWidth = 5; wx.stroke(); } // Fortschritt
  wx.fillStyle = no ? '#ff7a5c' : '#ffffff'; wx.fillRect(x - 5, y - 16, 2, 20); wx.beginPath(); wx.moveTo(x - 3, y - 16); wx.lineTo(x + 10, y - 11); wx.lineTo(x - 3, y - 6); wx.fill(); // Fahne am Ankerplatz
}
// Entern: Seile zwischen den Schiffen, Haken über angeschlagenen Gegnern. Die Farbe des Rands zeigt die Chance der gewählten Schiffe
function ropes(s, e, L, T) {
  const K = SHIPLOOK[s.type], n = [Math.cos(e.a), Math.sin(e.a)], x0 = s.x - e.x, y0 = s.y - e.y, off = K.L * .28; wx.lineWidth = 1;
  for (const o of [-off, 0, off]) { const ax = e.x + n[0] * o + x0 * .2, ay = e.y + n[1] * o + y0 * .2, bx = s.x + n[0] * o - x0 * .2, by = s.y + n[1] * o - y0 * .2, z = .42 * ZS; for (const [c, d] of [['#2b170a', 1], ['#e8cf96', 0]]) { wx.strokeStyle = c; wx.beginPath(); wx.moveTo(isoX(ax, ay) - L, isoY(ax, ay) - T - z + d); wx.lineTo(isoX(bx, by) - L, isoY(bx, by) - T - z + d); wx.stroke(); } }
}
const hookAt = e => { const [x, y] = toScreen(e.x, e.y, SHIPLOOK[e.type].masts[0][1] + .55); return [x, y - 26]; };
const hookable = e => boardable(e, 1) && seen(e) && !gripOf(e);
function drawHook(g, x, y, rim) {
  g.fillStyle = '#4d2c15'; g.strokeStyle = '#2b170a'; g.lineWidth = 7; g.beginPath(); g.arc(x, y, 17, 0, 7); g.stroke(); g.fill(); g.strokeStyle = rim; g.lineWidth = 3.5; g.stroke();
  g.strokeStyle = '#fff3cf'; g.lineWidth = 2.8; g.lineCap = 'round'; g.beginPath(); g.arc(x + 5, y - 9, 2.4, 0, 7); g.moveTo(x + 5, y - 6); g.lineTo(x + 5, y + 4); g.arc(x - .5, y + 4, 5.5, 0, Math.PI); g.lineTo(x - 6, y); g.moveTo(x - 9.5, y + 3); g.lineTo(x - 6, y - 1); g.lineTo(x - 2.5, y + 2.5); g.stroke(); g.lineCap = 'butt';
}
function drawBoard(g) {
  const mine = chosen();
  for (const e of G.ships) if (hookable(e)) { const [x, y] = hookAt(e), by = pickBoarders(mine, e), p = by.length ? boardOdds(by, e) : -1; drawHook(g, x, y, boardersOf(e, 1).some(s => s.side === 1) ? '#ffffff' : p < 0 ? '#d9aa4e' : p >= .7 ? '#7fd05c' : p >= .4 ? '#ffd048' : '#ff6a4f'); }
  for (const k of G.grips) if (seen(k.e)) { // Fortschritt des Enterkampfs in der Farbe des Angreifers
    const [x, y] = hookAt(k.e), w = 76; g.fillStyle = '#2b170a'; g.fillRect(x - w / 2 - 2, y - 10, w + 4, 20); g.fillStyle = '#6d5a45'; g.fillRect(x - w / 2, y - 8, w, 16); g.fillStyle = col(k.by[0].side); g.fillRect(x - w / 2, y - 8, w * Math.min(1, k.t), 16); g.fillStyle = '#fff6dc'; g.font = '700 14px "Alegreya Sans",sans-serif'; g.fillText('Entern', x, y + 1);
  }
}
function ring(e, L, T, c, k) { const r = (e.tower ? 27 : SHIPLOOK[e.type].L * 20) * k + (calm ? 0 : Math.sin(now * 5) * 1.2); wx.strokeStyle = c; wx.lineWidth = 2; wx.beginPath(); wx.ellipse(isoX(e.x, e.y) - L, isoY(e.x, e.y) - T, r, r / 2, 0, 0, 7); wx.stroke(); }
function drawDyn({ s, c, h }, L, T) {
  if (h) { const p = buildSprite('hoard'), x = isoX(h.x, h.y) - L, y = isoY(h.x, h.y) - T; wx.strokeStyle = '#ffd868'; wx.lineWidth = 2; wx.setLineDash([7, 6]); wx.beginPath(); wx.ellipse(x, y, h.r * 45, h.r * 22.5, 0, 0, 7); wx.stroke(); wx.setLineDash([]); if (!h.label || h.chest) wx.drawImage(p.c, Math.round(x - p.ox), Math.round(y - p.oy)); return; }
  if (c) { const p = buildSprite('crate'); if (c.t < 5 && Math.sin(now * 12) < 0) return; wx.drawImage(p.c, Math.round(isoX(c.x, c.y) - L - p.ox), Math.round(isoY(c.x, c.y) - T - p.oy + Math.sin(now * 2 + c.x) * 1.5)); return; }
  const p = shipSprite(s.type, LIV[G.look[s.side]], s.a), x = Math.round(isoX(s.x, s.y) - L - p.ox), y = Math.round(isoY(s.x, s.y) - T - p.oy + (calm ? 0 : Math.sin(now * 1.8 + s.ph)));
  if (s.hp <= 0) { const q = s.sink / 3, h = Math.max(0, Math.round((p.oy + 12) * (1 - q))); wx.globalAlpha = 1 - q * q; if (h > 0) wx.drawImage(p.c, 0, 0, p.c.width, Math.min(h, p.c.height), x, y + p.oy + 12 - h, p.c.width, Math.min(h, p.c.height)); wx.globalAlpha = 1; return; }
  wx.drawImage(p.c, x, y);
}

/* ---------- Beschriftung in voller Auflösung ---------- */
function drawOver() {
  const g = ox2; g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, VW, VH); if (menu()) return;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // Lebensbalken tragen die Farbe der Seite, damit Freund und eigene Schiffe nicht verwechselt werden
  const tag = (x, y, k) => { const b = k === 'B' || k === 'H!'; k = k[0]; g.fillStyle = b ? '#ffe38c' : '#1c0f07'; g.fillRect(x - 8, y - 8, 16, 16); g.fillStyle = b ? '#2b170a' : '#f0dfb4'; g.fillRect(x - 7, y - 7, 14, 14); g.font = '700 13px "Alegreya Sans",system-ui,sans-serif'; g.fillStyle = b ? '#ffe38c' : '#3a2413'; g.fillText(k, x, y + 1); }; // Gruppe
  const bar = (x, y, w, q, side) => { g.fillStyle = '#1c0f07'; g.fillRect(x - w / 2 - 1, y - 1, w + 2, 6); g.fillStyle = !side ? '#ffd868' : lcol(side); g.fillRect(x - w / 2, y, w * q, 4); };
  for (const p of G.ports) {
    const [x, y] = toScreen(p.kx, p.ky, 2.3); if (x < -90 || x > VW + 90 || y < -30 || y > VH + 30) continue; g.font = '700 15px "Alegreya Sans",sans-serif'; const down = p.side && G.out[p.side], label = p.side && G.names[p.side] || p.name, w = g.measureText(label).width + 34;
    g.fillStyle = '#2b170a'; g.fillRect(x - w / 2 - 2, y - 13, w + 4, 26); g.fillStyle = down ? '#5d554c' : col(p.own); g.fillRect(x - w / 2, y - 11, w, 22); if (p.cap > 0) { g.fillStyle = col(p.by); g.fillRect(x - w / 2, y - 11, w * Math.min(1, p.cap), 22); }
    g.fillStyle = p.own || p.cap > .5 ? '#fff6dc' : '#3a2413'; g.fillText(label, x + 9, y + 1); for (let i = 0; i < p.m; i++) { g.fillStyle = '#2b170a'; g.fillRect(x - p.m * 6 + i * 12, y + 12, 10, 8); g.fillStyle = '#ffd868'; g.fillRect(x - p.m * 6 + i * 12 + 2, y + 13, 6, 5); } g.fillStyle = p.own || p.cap > .5 ? '#fff6dc' : '#3a2413'; g.beginPath(); g.moveTo(x - w / 2 + 7, y + 7); g.lineTo(x - w / 2 + 7, y - 7); g.lineTo(x - w / 2 + 19, y - 3); g.lineTo(x - w / 2 + 9, y + 1); g.lineTo(x - w / 2 + 9, y + 7); g.fill();
  }
  if (G.hoard) { const h = G.hoard, [x, y] = toScreen(h.x, h.y, 2.1); g.font = '700 15px "Alegreya Sans",sans-serif'; const w = 78; g.fillStyle = '#2b170a'; g.fillRect(x - w / 2 - 2, y - 13, w + 4, 26); g.fillStyle = '#ffd868'; g.fillRect(x - w / 2, y - 11, w, 22); if (h.cap > 0) { g.fillStyle = col(h.by); g.fillRect(x - w / 2, y - 11, w * Math.min(1, h.cap), 22); } g.fillStyle = h.cap > .5 ? '#fff6dc' : '#3a2413'; g.fillText('Schatz', x, y + 1); }
  for (const t of G.towers) if (t.hp > 0 && (t.hp < t.max || foe(t.side))) { const [x, y] = toScreen(t.x, t.y, 2.2); bar(x, y, 44, t.hp / t.max, t.side); }
  for (const s of G.ships) if (s.hp > 0 && seen(s)) { const [x, y] = toScreen(s.x, s.y, SHIPLOOK[s.type].masts[0][1] + .55); const w = 22 + SHIPLOOK[s.type].L * 8; bar(x, y, w, s.hp / s.max, s.side); if (s.side === 1 && !menu()) tag(x - w / 2 - 10, y + 2, squadOf(s) + (s.load ? '!' : '')); if (!s.side || s.type === 'convoy') { g.fillStyle = '#ffd868'; g.strokeStyle = '#2b170a'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y - 11, 7, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(x, y - 11, 3, 0, 7); g.stroke(); } }
  if (G.board) drawBoard(g);
  if (G.trade) drawFares(g);
  if (G.lv?.rule) { drawRule(g); return; } // eigene Kreise und Pfeile, siehe ui2.js
  // Pfeil zum nächsten Ziel, wenn es außerhalb des Bildes liegt
  const f = fleet(1)[0]; if (f && mode === 'play') { const c = isoToWorld(cam.x, cam.y), list = [...G.ports.filter(p => !p.side && (!p.own || foe(p.own))).map(p => ({ x: p.kx, y: p.ky, c: col(p.own) })), ...G.towers.filter(t => foe(t.side) && t.hp > 0).map(t => ({ x: t.x, y: t.y, c: col(t.side) }))].sort((a, b) => dist(a, c) - dist(b, c)); const prey = G.ships.filter(s => s.hp > 0 && (G.lv?.boss ? s.type === 'queen' : G.lv?.waves ? foe(s.side) : !s.side || s.type === 'convoy')).sort((a, b) => dist(a, c) - dist(b, c))[0]; const t = G.hoard ? { x: G.hoard.x, y: G.hoard.y, c: '#ffd868' } : (G.lv?.trade || G.lv?.convoy || G.lv?.waves || G.lv?.boss) && prey ? { x: prey.x, y: prey.y, c: G.lv.waves || G.lv.boss ? col(prey.side) : '#ffd868' } : list[0]; if (t) { const [x, y] = toScreen(t.x, t.y), T = 150, B = VH - (VH < 520 ? 100 : 190), cx = VW / 2, cy = (T + B) / 2; if (x < 0 || x > VW || y < 50 || y > B + 20) { const dx = x - cx, dy = y - cy, k = Math.min((VW / 2 - 26) / Math.abs(dx || 1), ((B - T) / 2) / Math.abs(dy || 1)); g.save(); g.translate(cx + dx * k, cy + dy * k); g.rotate(Math.atan2(dy, dx)); g.beginPath(); g.moveTo(16, 0); g.lineTo(-9, 12); g.lineTo(-3, 0); g.lineTo(-9, -12); g.closePath(); g.fillStyle = t.c; g.strokeStyle = '#2b170a'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore(); } } }
  if (tapFx && now - tapFx.t < .5) { const [x, y] = toScreen(tapFx.x, tapFx.y), q = (now - tapFx.t) * 2; g.strokeStyle = tapFx.c; g.globalAlpha = 1 - q; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 10 + q * 22, 5 + q * 11, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
}
let tapFx = null;

/* ---------- Seekarte ---------- */
const map = $('map'), mx = map.getContext('2d'), mapBase = mkCanvas(240, 120);
function makeMapBase() { const g = mapBase.getContext('2d'), im = g.createImageData(240, 120); for (let j = 0; j < 120; j++) for (let i = 0; i < 240; i++) { const u = (i - 120) / 120 * N, v = j / 120 * 2 * N, x = (u + v) / 2, y = (v - u) / 2, o = (j * 240 + i) * 4, c = coast(x, y), inn = x > 0 && y > 0 && x < N && y < N; const q = !inn ? [14, 44, 74] : c > .8 ? [122, 152, 66] : c > 0 ? [228, 204, 146] : c > -1.5 ? [92, 176, 182] : [34, 96, 144]; im.data.set([...q, 255], o); } g.putImageData(im, 0, 0); }
const mp = (x, y) => [120 + (x - y) / N * 120, (x + y) / (2 * N) * 120];
function drawMap() {
  mx.drawImage(mapBase, 0, 0); const dot = (x, y, r, c) => { const [a, b] = mp(x, y); mx.fillStyle = '#1c0f07'; mx.fillRect(a - r - 1, b - r - 1, 2 * r + 2, 2 * r + 2); mx.fillStyle = c; mx.fillRect(a - r, b - r, 2 * r, 2 * r); };
  for (const p of G.ports) dot(p.kx, p.ky, 5, p.side && G.out[p.side] ? '#6d655c' : lcol(p.own)); for (const t of G.towers) if (t.hp > 0) dot(t.x, t.y, 3, lcol(t.side)); if (G.hoard) dot(G.hoard.x, G.hoard.y, 6, '#ffd868');
  for (const h of G.lv?.rule?.marks?.(G.aim) || []) dot(h.x, h.y, 6, '#ffd868');
  for (const s of G.ships) if (s.hp > 0 && seen(s)) { const [a, b] = mp(s.x, s.y); mx.beginPath(); mx.arc(a, b, 4, 0, 7); mx.fillStyle = s.side ? lcol(s.side) : '#ffd868'; mx.strokeStyle = '#1c0f07'; mx.lineWidth = 1.5; mx.fill(); mx.stroke(); }
  const w = VW / zoom / 32 / N * 120, h = VH / zoom / 16 / (2 * N) * 120; mx.strokeStyle = '#ffe9a6'; mx.lineWidth = 2; mx.strokeRect(120 + cam.x / 32 / N * 120 - w / 2, cam.y / 16 / (2 * N) * 120 - h / 2, w, h);
}
const mapGo = e => { const r = map.getBoundingClientRect(); cam.x = ((e.clientX - r.left) / r.width - .5) * 2 * N * 32; cam.y = (e.clientY - r.top) / r.height * N * 32; cam.free = true; clampCam(); };
map.onpointerdown = e => { map.setPointerCapture(e.pointerId); mapGo(e); }; map.onpointermove = e => { if (e.buttons) mapGo(e); };

/* ---------- Finger und Maus ---------- */
const ptr = new Map(); let moved = 0, pinch = 0;
world.addEventListener('pointerdown', e => { if (mode !== 'play') return; world.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; else { moved = 99; pinch = gap(); } });
world.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1];
  if (ptr.size === 1) { moved += Math.hypot(dx, dy); if (moved > 9) { cam.x -= dx / zoom; cam.y -= dy / zoom; cam.free = true; clampCam(); } p[0] = e.clientX; p[1] = e.clientY; }
  else { const m0 = mid(), a = toIso(...m0); p[0] = e.clientX; p[1] = e.clientY; const d = gap(); if (pinch > 0) setZoom(zoom * d / pinch); pinch = d; const b = toIso(...mid()); cam.x += a[0] - b[0]; cam.y += a[1] - b[1]; cam.free = true; clampCam(); }
});
const gap = () => { const [a, b] = [...ptr.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, mid = () => { const [a, b] = [...ptr.values()]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
const lift = e => { if (!ptr.delete(e.pointerId)) return; if (e.type === 'pointerup' && !ptr.size && moved < 10 && mode === 'play') tap(e.clientX, e.clientY); };
world.addEventListener('pointerup', lift); world.addEventListener('pointercancel', lift);
world.addEventListener('wheel', e => { e.preventDefault(); const a = toIso(e.clientX, e.clientY); setZoom(zoom * Math.exp(-e.deltaY * .0015)); const b = toIso(e.clientX, e.clientY); cam.x += a[0] - b[0]; cam.y += a[1] - b[1]; clampCam(); }, { passive: false });
for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, e => e.preventDefault());

function tap(sx, sy) {
  if (trader() && tapTrader(sx, sy)) return;
  const near = (e, z) => { const [x, y] = toScreen(e.x, e.y, z); return Math.hypot(x - sx, y - sy); };
  if (G.board && !trader()) { // Haken zuerst: Er liegt über dem Schiff, ein Tipp auf den Rumpf greift weiter an
    const e = G.ships.filter(hookable).map(e => { const [x, y] = hookAt(e); return [e, Math.hypot(x - sx, y - sy)]; }).filter(q => q[1] < 26).sort((a, b) => a[1] - b[1])[0]?.[0];
    if (e) { const by = chosen(); if (!by.length) { idle(); return; } const r = Net.act('e', by, e); if (r === 'ok') { mark(e, '#ffe27a'); G.moved = G.fought = G.boarded = true; sound('tick'); say('Klar zum Entern!'); } else if (r === 'full') say('Dort legen schon zwei Schiffe an'); return; }
  }
  let best = null, bd = Math.max(30, 30 * zoom); for (const s of G.ships) if (s.hp > 0 && seen(s) && (s.side === 1 || foe(s.side))) { const d = near(s, .4) - (s.side !== 1 ? 6 : 0); if (d < bd) { bd = d; best = s; } }
  for (const t of G.towers) if (foe(t.side) && t.hp > 0) { const d = near(t, .6); if (d < bd) { bd = d; best = t; } }
  if (best?.side === 1) { pickShip(best); sound('tick'); return; }
  if (best && trader()) { say('Händler haben keine Kanonen'); return; }
  const mine = chosen(); if (!mine.length && !G.ports.some(q => q.own === 1)) { idle(); return; }
  if (best && mine.length) { Net.act('a', mine, best); mark(best, '#ff5a3c'); G.moved = true; G.fought = true; sound('tick'); return; }
  let p = isoToWorld(...toIso(sx, sy)); const hit = portAt(sx, sy); if (hit) p = { x: hit.dx, y: hit.dy };
  if (hit && hit.own === 1 && !(hit.side && G.out[1])) { openPort(hit); sound('tick'); return; }
  if (port) { port = null; drawPort(); } if (!mine.length) { idle(); return; }
  p.x = Math.max(2, Math.min(N - 2, p.x)); p.y = Math.max(2, Math.min(N - 2, p.y)); p = nearestSea(p.x, p.y); Net.act('m', mine, p); mark(p, '#ffe27a'); G.moved = true; sound('tick');
}
const portAt = (sx, sy) => { let hit = null; for (const q of G.ports) { const [x, y] = toScreen(q.kx, q.ky, .5), [u, v] = toScreen(q.kx, q.ky, 2.3); if (Math.hypot(x - sx, y - sy) < 44 * Math.max(1, zoom) || (Math.abs(u - sx) < 62 && Math.abs(v - sy) < 20)) hit = q; } return hit; };
const mark = (p, c) => { tapFx = { x: p.x, y: p.y, c, t: now }; }, chosen = () => fleet(1).filter(picked);
function pick(k) { sel.clear(); squad = Array.isArray(k) ? null : k; if (!squad) k.forEach(i => sel.add(i)); drawBar(); }
const idle = () => say(squad === 'A' || squad === 'B' ? 'In Gruppe ' + squad + ' ist kein Schiff mehr' : 'Wähle zuerst ein Schiff aus');
// Tipp auf eine Schiffskarte: Das Schiff wechselt die Gruppe und behält seinen Befehl
function swapSquad(s) {
  s.grp = s.grp ? undefined : 'B'; if (!grouped) store.set('grouped', grouped = true); if ((squad === 'A' || squad === 'B') && !inSquad(squad).length) squad = 'all';
  say(TYPES[s.type].name + ' ist jetzt in Gruppe ' + squadOf(s)); sound('tick'); drawBar();
}
// Der Gast merkt sich Gruppe B für den Wiedereinstieg, die Runde selbst liegt beim Gastgeber
let squadKey = '';
function keepSquads() { if (G.net !== 'guest') return; const ids = inSquad('B').map(s => s.id), key = ids.join(); if (key === squadKey) return; squadKey = key; const c = store.get('crew', null); if (c) store.set('crew', { ...c, grp: ids }); }
function focus() { const m = chosen(), l = m.length ? m : fleet(1); if (!l.length) return null; return l.length > 1 && !l.every(s => dist(s, l[0]) < 9) ? l[0] : { x: l.reduce((a, s) => a + s.x, 0) / l.length, y: l.reduce((a, s) => a + s.y, 0) / l.length }; }

/* ---------- Leisten ---------- */
let cardKey = '';
// Levelziel unter der Kopfleiste, auf beiden Handys gleich
function drawAim() {
  const l = G.lv; $('aim').hidden = !l; $('ptA').hidden = $('ptB').hidden = !!l; document.body.classList.toggle('lv', !!l); if (!l) return; if (l.rule) { const [t, q] = l.rule.text(G.aim, l); $('aimT').textContent = t; $('aimP').style.width = Math.max(0, Math.min(100, q * 100)) + '%'; return; }
  const A = l.aim, a = G.aim, left = Math.max(0, Math.ceil(A.kind === 'hold' ? A.secs - a.t : a.t)); let text, q;
  if (A.kind === 'hold') { text = a.held < A.ports ? 'Häfen erobern: ' + a.held + ' von ' + A.ports : (A.ports === 2 ? 'Haltet beide Häfen: noch ' : 'Haltet die Häfen: noch ') + left + ' s'; q = a.t / A.secs; }
  else if (A.kind === 'loot') { text = 'Beute: ' + a.held + ' von ' + A.need + ' · Feind: ' + a.foe; q = a.held / A.need; }
  else if (A.kind === 'convoy') { text = 'In Sicherheit: ' + a.held + ' von ' + A.need + (a.foe ? ' · Verloren: ' + a.foe : left && !G.ships.some(s => s.type === 'convoy') ? ' · Abfahrt in ' + left + ' s' : ''); q = a.held / A.need; }
  else if (A.kind === 'waves') { const n = l.waves.size[0].length; text = a.foe ? 'Welle ' + a.held + ' von ' + n + ' · Feinde: ' + a.foe : 'Welle ' + Math.min(n, a.held + 1) + ' von ' + n + ' in ' + left + ' s'; q = (a.held - (a.foe ? 1 : 0)) / n; }
  else if (A.kind === 'boss') { const s = G.ships.find(s => s.type === 'queen' && s.hp > 0), p = s ? s.hp / s.max : 0; text = 'Rabenkönigin: ' + Math.ceil(p * 100) + ' %'; q = 1 - p; }
  else if (A.kind === 'capital') { const T = G.towers.filter(t => t.port === A.port), n = T.filter(t => t.hp > 0).length, S = T.filter(t => !t.slot); text = 'Türme von Rabenklippe: noch ' + n; q = n ? 1 - T.reduce((n, t) => n + Math.max(0, t.hp), 0) / S.reduce((n, t) => n + t.max, 0) : 1; }
  else { const up = [2, 4].filter(alive); text = up.length === 1 && a.t > 0 ? base(up[0]).name + ' zerstören: noch ' + left + ' s' : 'Festungen zerstört: ' + (2 - up.length) + ' von 2'; const T = G.towers.filter(t => t.home && foe(t.home) && !t.slot); q = 1 - T.reduce((n, t) => n + Math.max(0, t.hp), 0) / T.reduce((n, t) => n + t.max, 0); }
  $('aimT').textContent = text; $('aimP').style.width = Math.max(0, Math.min(100, q * 100)) + '%';
}
function shipIcon(c, type) { const p = shipSprite(type, LIV[G ? G.look[1] : 1], .15), g = c.getContext('2d'), k = type === 'frigate' ? 1.15 : type === 'brig' ? 1 : .8; c.width = 108; c.height = 96; g.imageSmoothingEnabled = false; g.drawImage(p.c, (54 * k - p.ox) / k, (38 + 48 * k - p.oy) / k, p.c.width / k, p.c.height / k); }
function drawBar() {
  const f = fleet(1), key = f.map(s => s.id).join(); keepSquads();
  if (key !== cardKey) { cardKey = key; $('cards').replaceChildren(...f.map(s => { const b = document.createElement('button'), c = document.createElement('canvas'); b.id = 's' + s.id; shipIcon(c, s.type); b.append(c, document.createElement('i'), document.createElement('b')); b.onclick = () => { const o = G.ships.find(o => o.id === s.id); if (!o || mode !== 'play') return; if (isMerchant(o)) { pickShip(o); cam.free = false; sound('tick'); } else swapSquad(o); }; return b; })); }
  for (const s of f) { const b = $('s' + s.id), q = s.hp / s.max; const k = squadOf(s), l = b.lastChild; l.classList.toggle('full', !!s.load); b.className = picked(s) ? 'on' : ''; if (l.textContent !== k) { l.textContent = l.className = k; b.setAttribute('aria-label', k === 'H' ? 'Händler, antippen zum Auswählen' : TYPES[s.type].name + ', Gruppe ' + k + ', antippen zum Wechseln'); } b.style.setProperty('--hp', q * 100 + '%'); b.style.setProperty('--c', lcol(1)); }
  drawShip(); $('bar').classList.toggle('trade', G.trade); $('works').classList.toggle('trade', G.trade); $('bAll').className = squad === 'all' ? 'on' : ''; for (const k of ['A', 'B']) { const b = $('g' + k), n = inSquad(k).length; b.className = 'grp' + (squad === k ? ' on' : '') + (n ? '' : ' no'); b.lastChild.textContent = n; b.setAttribute('aria-label', 'Gruppe ' + k + ', ' + n + (n === 1 ? ' Schiff' : ' Schiffe')); }
  for (const b of $('yard').children) { const t = b.dataset.t, q = G.queue[1], n = q.filter(x => x.type === t).length; b.hidden = !allowed('ships', t) || (t === 'merchant' && !G.trade); b.className = G.gold[1] < TYPES[t].cost ? 'no' : ''; b.querySelector('u').hidden = !n; b.querySelector('u').textContent = n; b.style.setProperty('--p', q[0]?.type === t ? (1 - q[0].t / q[0].T) * 100 + '%' : '0%'); }
  $('cool').style.setProperty('--h', G.cool[1] / 14 * 100 + '%'); $('gold').textContent = Math.floor(G.gold[1]); $('inc').textContent = '+' + income(1) + '/s'; const t = Math.ceil(G.t); $('time').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); const best = teams().filter(t => t !== 1).sort((a, b) => teamPts(b) - teamPts(a))[0]; $('ptA').textContent = teamPts(1); $('ptB').textContent = teamPts(best); $('ptA').style.color = lcol(1); $('ptB').style.color = lcol(best); drawAim();
  $('bHome').hidden = !cam.free; $('bPort').hidden = G.out[1]; drawPort();
  const own = G.ports.some(p => !p.side && p.own === 1), h = G.trade && trader() ? (trader().to ? '' : 'Tippe auf einen Hafen mit Goldschild. Dein Händler pendelt dann von selbst.') : G.trade && merchants(1).some(s => !s.to && !s.path.length) ? 'Tippe unten auf deinen Händler (H) und dann auf einen Zielhafen.' : G.board && !G.boarded && G.moved && G.ships.some(e => hookable(e) && fleet(1).some(s => dist(s, e) < 9)) ? 'Tippe auf den Enterhaken, um das Schiff zu kapern. Grün: gute Chancen.' : !G.moved ? 'Tippe aufs Meer: Deine Flotte segelt dorthin.' : !own && G.t > G.len - 100 && G.ports.some(p => !p.side && !p.own) ? 'Ankere vor einem freien Hafen, bis er deine Farbe hat.' : !G.built && G.gold[1] >= 150 && G.t > G.len - 150 && (!story()?.ships || story().ships.length) ? 'Du hast genug Gold: Baue unten ein neues Schiff.' : !G.works && G.gold[1] >= 150 && G.t < G.len - 70 && (!story()?.works || story().works.length) && !G.out[1] ? 'Tippe deinen Hafen an, um ihn auszubauen.' : !G.fought && G.t < G.len - 80 ? 'Tippe ein feindliches Schiff oder einen Turm an, um anzugreifen.' : !grouped && f.length > 2 && G.t > G.len - 240 ? 'Tippe unten auf ein Schiffsbild, um es in Gruppe B zu stecken.' : ''; $('hint').hidden = !h; if (h && $('hint').textContent !== h) $('hint').textContent = h;
}
$('yard').innerHTML = Object.entries(TYPES).filter(([, t]) => t.cost).map(([k, t]) => `<button id="b-${k}" data-t="${k}" aria-label="${t.name} bauen, ${t.cost} Gold"><em></em><canvas></canvas><u hidden></u><span>${t.name}</span><span><svg><use href="#i-gold"/></svg>${t.cost}</span></button>`).join('');
for (const b of $('yard').children) { shipIcon(b.querySelector('canvas'), b.dataset.t); b.onclick = () => { if (mode !== 'play') return; const r = Net.act('b', b.dataset.t); if (r === 'ok') { G.built = true; sound('coin'); } else say(r === 'gold' ? 'Dafür fehlt noch Gold' : r === 'out' ? 'Dein Hafen ist gefallen, neue Schiffe gibt es nicht mehr' : r === 'many' ? 'Mehr als ' + TRADE.max + ' Händler gibt es nicht' : 'Mehr als ' + capOf(1) + ' Schiffe kann dein Hafen nicht versorgen'); drawBar(); }; }
$('bAll').onclick = () => { pick('all'); sound('tick'); };
// Zweiter Tipp auf dieselbe Gruppe holt sie ins Bild
for (const k of ['A', 'B']) $('g' + k).onclick = () => { if (!inSquad(k).length) { say(k === 'B' ? 'Gruppe B ist leer. Tippe auf ein Schiffsbild' : 'Gruppe A ist leer'); return; } if (squad === k) cam.free = false; pick(k); sound('tick'); };
$('bFire').onclick = () => { if (mode !== 'play') return; const r = Net.act('f'); if (r === 'none') say('Kein Gegner in Reichweite'); else if (r === 'cool') say('Die Kanoniere laden noch nach'); else G.fought = true; };
$('bHome').onclick = () => { cam.free = false; };
// Hafen ausbauen: kleines Fenster über der Leiste, das Spiel läuft weiter
let port = null;
function openPort(p) { port = p; drawPort(); }
function drawPort() {
  if (port && (port.own !== 1 || (port.side && G.out[1]))) port = null; $('port').hidden = !port; if (!port) return;
  // Schneller gebaut wird nur mit der Werft im Heimathafen
  $('portN').textContent = port.name; $('yardT').textContent = port.side ? 'schneller bauen und reparieren' : 'schneller reparieren'; $('portG').textContent = '+' + (3 + WORKS.market.gold * port.m) + ' Gold/s';
  for (const b of $('works').children) { const k = b.dataset.w, W = WORKS[k], n = level(port, k); b.hidden = !allowed('works', k) || (k === 'kai' && !G.trade); const c = price(port, k), m = maxLevel(port, k); b.className = c === undefined ? 'max' : G.gold[1] < c ? 'no' : ''; b.querySelector('b').textContent = W.name + (m > 1 ? ' ' + n + '/' + m : ''); b.querySelector('em').textContent = c === undefined ? 'Fertig' : c + ' Gold'; }
}
for (const b of $('works').children) b.onclick = () => { if (!port || mode !== 'play') return; const k = b.dataset.w, r = Net.act('u', port, k); if (r === 'ok') { G.works = true; sound('coin'); say({ market: 'Der Markt wächst: +2 Gold pro Sekunde', tower: 'Ein neuer Turm wird gebaut', yard: port.side ? 'Die Werft baut und repariert jetzt schneller' : 'Die Werft repariert jetzt schneller', kai: 'Der Kai steht: Platz für ' + capOf(1) + ' Schiffe' }[k]); } else if (r === 'gold') say('Dafür fehlt noch Gold'); else if (r === 'cap') say('Mehr als ' + TRADE.kais + ' Kais bringen nichts'); else if (r === 'max') say('Das ist hier schon voll ausgebaut'); drawBar(); };
$('portX').onclick = () => { port = null; drawPort(); };
$('portGo').onclick = () => { const m = chosen(); if (!port) return; if (!m.length) { idle(); return; } const p = nearestSea(port.dx, port.dy); Net.act('m', m, p); mark(p, '#ffe27a'); G.moved = true; port = null; drawPort(); };
$('bPort').onclick = () => { const h = base(1); if (port === h) { port = null; drawPort(); return; } openPort(h); cam.free = true; cam.x = isoX(h.kx, h.ky); cam.y = isoY(h.kx, h.ky); drawBar(); };
$('shipX').onclick = shipButton; $('bAlarm').onclick = alarmButton; // siehe ui3.js
let toastT = 0; function say(t) { $('toast').textContent = t; $('toast').className = 'on'; toastT = now + 2.4; }

/* ---------- Ton ---------- */
let ac = null, noise, master, last = {};
function audio() { if (ac) { ac.resume?.(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } master = ac.createGain(); master.gain.value = mute ? 0 : .7; master.connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = .05; l.frequency.value = .13; lg.gain.value = .03; l.connect(lg).connect(g.gain); s.connect(f).connect(g).connect(master); s.start(); l.start(); }
function sound(k, at, vol = 1) {
  if (!ac || mute) return; const t = ac.currentTime; if (t - (last[k] ?? -1) < (k === 'cannon' ? .045 : .07)) return; last[k] = t;
  if (at) { const c = isoToWorld(cam.x, cam.y); vol *= Math.max(0, 1 - dist(c, at) / 22); if (vol < .04) return; }
  const nz = (f0, f1, len, g0, type = 'lowpass') => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(g0 * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + len); };
  const tone = (f0, f1, len, g0, type = 'sine', d = 0) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t + d); o.frequency.exponentialRampToValueAtTime(f1, t + d + len); g.gain.setValueAtTime(g0 * vol, t + d); g.gain.exponentialRampToValueAtTime(.001, t + d + len); o.connect(g).connect(master); o.start(t + d); o.stop(t + d + len); };
  ({ cannon() { nz(1500 + Math.random() * 500, 70, .55, .5); tone(110, 38, .3, .45); }, hit() { nz(2600, 300, .16, .3, 'bandpass'); }, splash() { nz(900, 2600, .3, .07, 'bandpass'); }, boom() { nz(1100, 40, 1.4, .9); tone(80, 28, .9, .7); }, coin() { tone(1250, 1250, .12, .1, 'triangle'); tone(1700, 1700, .25, .1, 'triangle', .08); }, bell() { tone(880, 875, 1.1, .16); tone(2210, 2200, .6, .05); tone(880, 875, 1.1, .14, 'sine', .28); }, clash() { nz(4200, 1500, .09, .12, 'bandpass'); tone(1900 + Math.random() * 900, 1500, .08, .03, 'triangle'); }, tick() { tone(520, 380, .06, .07, 'triangle'); }, low() { tone(180, 120, .7, .16, 'triangle'); }, win() { [392, 523, 659, 784].forEach((f, i) => tone(f, f, .55, .14, 'triangle', i * .17)); } })[k]?.();
}
HOOK.say = say; HOOK.sound = sound; HOOK.born = () => { if (!squad && !sel.size) squad = 'all'; }; // neue Schiffe kommen in Gruppe A
const who = t => G.mode === 'team' ? 'Das andere Team' : G.names[t] === 'Computer' || !G.names[t] ? base(t).name : G.names[t];
const AIMTEXT = { sunk: 'Zu viele Handelsschiffe sind verloren.', taken: 'Die Hafenstadt ist gefallen.', beaten: 'Die Schwarze Flotte hat mehr Beute gemacht.', fallen: 'Beide Heimathäfen sind gefallen.', late: 'Die Zeit ist um, das Ziel ist nicht erreicht.' };
HOOK.won = (w, why) => {
  if (!G.net) store.set('round', null);
  sound(w === 1 ? 'win' : 'low'); $('endT').textContent = w === 1 ? 'Sieg!' : w ? 'Niederlage' : why === 'left' ? 'Abgebrochen' : 'Unentschieden';
  if (w === 1 && G.lv && !G.sc && why === 'goal') campDone(G.lv.id, { t: Math.round(G.len - G.t), d: G.diff, sunk: G.sunk[1] + G.sunk[3] });
  $('endP').textContent = G.lv && why === 'goal' ? 'Level geschafft! ' + G.lv.won : G.lv && AIMTEXT[why] ? AIMTEXT[why] : why === 'left' ? (G.P > 2 ? 'Der Gastgeber hat das Spiel verlassen.' : 'Dein Freund hat das Spiel verlassen.') : why === 'quit' ? (w === 1 ? 'Dein Freund hat aufgegeben.' : 'Du hast die Runde aufgegeben.') : why === 'towers' ? G.P > 2 ? (w === 1 ? 'Alle Gegner sind gefallen, das Meer gehört ' + (G.mode === 'team' ? 'euch.' : 'dir.') : who(w) + ' beherrscht das Meer.') : (w === 1 ? base(2).name + ' ist gefallen, das Meer gehört dir.' : base(1).name + ' hat keine Türme mehr.') : w === 1 ? 'Die Zeit ist um, und ' + (G.mode === 'team' ? 'ihr habt' : 'du hast') + ' die meisten Punkte.' : w ? 'Die Zeit ist um, ' + (G.P > 2 ? who(w) : 'der Feind') + ' hat mehr Punkte.' : 'Die Zeit ist um, es steht unentschieden.';
  const P = k => G.ports.filter(p => !p.side && p.own === k).length, rows = [['Punkte', Math.floor(G.pts[1]), Math.floor(G.pts[2])], ['Schiffe versenkt', G.sunk[1], G.sunk[2]], ['Türme zerstört', G.razed[1], G.razed[2]], ['Häfen gehalten', P(1), P(2)]];
  $('endS').className = G.P > 2 ? 'many' : ''; if (G.P > 2) {
    const cell = (t, x, c) => { const e = document.createElement(t); e.textContent = x; if (c) e.style.color = c; return e; };
    $('endS').replaceChildren(cell('dt', ''), cell('dd', 'Punkte'), cell('dd', 'Schiffe'), cell('dd', 'Türme'), ...sides().filter(s => !G.lv || teamOf(s) === 1).sort((a, b) => (G.mode === 'team' ? teamPts(teamOf(b)) - teamPts(teamOf(a)) || teamOf(a) - teamOf(b) : 0) || G.pts[b] - G.pts[a]).flatMap(s => [cell('dt', s === 1 ? 'Du' : G.names[s] === 'Computer' || !G.names[s] ? base(s).name : G.names[s], COL[G.look[s]]), cell('dd', Math.floor(G.pts[s])), cell('dd', G.sunk[s]), cell('dd', G.razed[s])]));
  } else $('endS').innerHTML = '<dt></dt><dd class="h">Du</dd><dd class="h">Feind</dd>' + rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd><dd>${r[2]}</dd>`).join(''); if (w === 1 && G.lv && !G.sc && !nextLevel()) finale(); $('bAgain').textContent = why === 'left' ? 'Zum Hauptmenü' : G.net ? 'Revanche' : 'Noch eine Runde'; $('bAgain').disabled = G.net === 'guest' && G.P > 2 && why !== 'left'; if ($('bAgain').disabled) $('bAgain').textContent = 'Warte auf den Gastgeber …'; $('bLeave').hidden = (!G.net && !story()) || why === 'left'; if (G.lv && G.net !== 'guest' && why !== 'left') $('bAgain').textContent = w === 1 && nextLevel() ? 'Nächstes Level' : 'Noch einmal'; if (G.lv) G.won = w === 1; if (G.sc) { if (!G.net) $('bAgain').textContent = 'Noch einmal'; sceneWon(w, why); } const g = G; setTimeout(() => { if (G === g) show('end'); }, ['towers', 'time', 'goal', 'fallen', 'late', 'beaten', 'sunk', 'taken'].includes(why) ? 1500 : 0);
};

/* ---------- Ablauf ---------- */
function show(m) { mode = m; if (m === 'title') offer(); if (m === 'play' || (menu() && m !== 'title')) guard(); awake(); ptr.clear(); $('start').hidden = m !== 'title'; $('solo').hidden = m !== 'solo'; $('help').hidden = m !== 'help'; $('camp').hidden = m !== 'camp'; $('stats').hidden = m !== 'stats'; $('scores').hidden = m !== 'scores'; $('brief').hidden = m !== 'brief'; $('paused').hidden = m !== 'pause' && m !== 'menu'; $('friend').hidden = m !== 'friend'; $('end').hidden = m !== 'end'; for (const i of ['top', 'map', 'bar']) $(i).hidden = menu(); if (menu()) $('aim').hidden = true; if (m !== 'play') { port = null; $('port').hidden = $('bPort').hidden = true; $('hint').hidden = true; $('bHome').hidden = $('ship').hidden = $('bAlarm').hidden = true; } }
function begin(d, net = null, opt = { kind: played(), board, trade }) { newGame(d?.diff ?? opt.diff ?? diff, d, net, opt); if (opt.look && !G.lv) G.look = opt.look; cardKey = ''; for (const b of $('yard').children) shipIcon(b.querySelector('canvas'), b.dataset.t); pick('all'); cam.free = false; const f = focus(); if (f) { cam.x = isoX(f.x, f.y); cam.y = isoY(f.x, f.y); } setZoom(Math.min(VW, VH) < 560 ? 1 : 1.35); show('play'); drawBar(); }
// Laufende Runde gegen den Computer sichern: Nach Neuladen oder Absturz bietet die Startseite sie wieder an
const running = () => ['play', 'pause', 'brief'].includes(mode) && !G.net && !G.over;
function keep() { if (running()) store.set('round', { at: Date.now(), g: saveGame() }); }
const kept = () => { const r = store.get('round', null); return r?.g && MAPS[r.g.mode] && Date.now() - r.at < 2592e5 ? r.g : null; };
function offer() { $('campN').textContent = LEVELS.length + ' Levels, zu zweit oder allein'; const g = kept(); $('bResumeR').hidden = !g; if (g) $('bResumeR').textContent = 'Fortsetzen · ' + (MAPS[g.mode].level?.name || MAPS[g.mode].scenario?.name || { duel: '1 gegen 1', team: '2 gegen 2', ffa: 'Zu fünft' }[g.mode]);
  const t = Team.last(), l = t && Math.max(0, LEVELS.findIndex(l => l.id === t.lv)); $('bTeam').hidden = !t; if (t) $('bTeam').textContent = 'Weiter ' + (t.mate ? 'mit ' + t.mate : 'zu zweit') + ' · Level ' + (l + 1); }
$('bResumeR').onclick = () => { audio(); try { begin(kept()); $('bPause').click(); } catch { store.set('round', null); demo(); show('title'); } };
addEventListener('pagehide', keep);
// Zurück-Geste am Handy (Wischen vom Rand): öffnet im Spiel die Pause und führt in den Menüs eine Seite zurück, statt die Seite zu schließen.
// Im Warteraum passiert nichts, damit ein eröffnetes Spiel nicht aus Versehen endet
function guard() { try { if (!history.state?.kw) history.pushState({ kw: 1 }, ''); } catch {} }
addEventListener('popstate', () => { if (mode === 'play') $('bPause').click(); else if (mode === 'friend' && !$('fWait').hidden) guard(); else $({ solo: 'oBack', help: 'hBack', friend: 'bBack', camp: 'kBack', stats: 'sBack', scores: 'rBack' }[mode])?.click(); });
$('bSolo').onclick = () => { audio(); drop(); show('solo'); }; $('bHelp').onclick = () => show('help'); $('oBack').onclick = $('hBack').onclick = () => show('title');
$('bStart').onclick = () => { audio(); begin(); if (G.sc) openBrief(); }; const toTitle = () => { if (G.net === 'guest') store.set('crew', null); const l = G.lv && !G.sc && G.net !== 'guest', s = G.sc && !G.net; Net.leave(); demo(); if (l) openCamp(); else show(s && kind === 'scen' ? 'solo' : 'title'); }; $('bLeave').onclick = toTitle;
$('bAgain').onclick = () => { if (G.back) { Net.join(G.back); return; } const k = G.sc ? G.map : G.lv && (G.won && nextLevel()?.id || G.lv.id); if (Net.on && G.net === 'host' && G.P > 2) Net.rematch(k || undefined); else if (k && !G.net) { const next = k !== story().id; begin(null, null, { kind: k }); if (next) openBrief(); } else if (Net.on && G.net) { $('bAgain').textContent = 'Warte auf deinen Freund …'; $('bAgain').disabled = true; Net.rematch(); } else toTitle(); };
$('bPause').onclick = () => { if (mode === 'play' && !G.over) { $('pauseG').hidden = !story(); if (story()) $('pauseG').textContent = 'Auftrag: ' + story().goal; $('pauseT').textContent = G.net ? 'Kurs halten!' : 'Pause'; $('pauseP').hidden = !G.net; $('pauseP').textContent = G.P > 2 ? (G.net === 'host' ? 'Das Spiel läuft weiter. Gehst du, endet es für alle.' : 'Das Spiel läuft weiter. Gehst du, übernimmt der Computer deine Flotte.') : 'Gegen einen Freund läuft das Spiel weiter.'; show(G.net ? 'menu' : 'pause'); } }; $('bResume').onclick = () => { audio(); show('play'); }; $('bQuit').onclick = () => { if (G.net && G.P > 2) toTitle(); else if (G.net === 'guest') { Net.act('q'); show('play'); } else finish(2, 'quit'); };
$('bSound').onclick = () => { mute = !mute; store.set('mute', mute); if (!ac) audio(); if (master) master.gain.value = mute ? 0 : .7; snd(); }; const snd = () => $('uSound').setAttribute('href', mute ? '#i-mute' : '#i-sound'); snd();
const DIFFS = document.querySelectorAll('.diff button'), setDiff = d => { diff = d; store.set('diff', d); for (const b of DIFFS) { b.className = +b.dataset.d === d ? 'on' : ''; b.setAttribute('aria-pressed', +b.dataset.d === d); } }; for (const b of DIFFS) b.onclick = () => setDiff(+b.dataset.d); setDiff([0, 1, 2].includes(diff) ? diff : 0);
// Entern ist im normalen Spiel aus, bis man es einschaltet. Beim Fortsetzen gilt, womit die Runde begonnen hat
const BOARDS = document.querySelectorAll('.swt[data-s=board]'), setBoard = on => { board = on; store.set('board', on); for (const b of BOARDS) { b.setAttribute('aria-checked', on); b.querySelector('em').textContent = on ? 'An' : 'Aus'; b.querySelector('small').textContent = on ? 'Haken antippen zum Kapern' : 'Schiffe kapern'; } }; for (const b of BOARDS) b.onclick = () => setBoard(!board); setBoard(board);
// Handel genauso
const TRADES = document.querySelectorAll('.swt[data-s=trade]'), setTrade = on => { trade = on; store.set('trade', on); for (const b of TRADES) { b.setAttribute('aria-checked', on); b.querySelector('em').textContent = on ? 'An' : 'Aus'; } }; for (const b of TRADES) b.onclick = () => setTrade(!trade); setTrade(trade);
const setKind = k => { kind = k; store.set('kind', k); for (const b of document.querySelectorAll('.modes .kinds button')) { b.classList.toggle('on', b.dataset.k === k); b.setAttribute('aria-pressed', b.dataset.k === k); } drop(); for (const b of document.querySelectorAll('.modes .pickk')) { b.innerHTML = b.nextElementSibling.querySelector(`[data-k=${k}]`).innerHTML + '<i aria-hidden="true"></i>'; b.setAttribute('aria-label', 'Modus: ' + b.textContent); } $('about').textContent = { duel: 'Zerstöre alle Kanonentürme deines Gegners, bevor deine eigenen fallen.', team: 'Zwei Kapitäne gegen zwei. Ein Team verliert, wenn beide Häfen gefallen sind.', ffa: 'Fünf Kapitäne, jeder gegen jeden. Wer alle Türme daheim verliert, scheidet aus.', scen: '' }[k]; $('fDiff').hidden = k === 'duel'; if (k !== 'scen' && MAP !== k) demo(); setScene(scene ?? store.get('scene', '')); };
// Modus als Aufklappmenü: .pickk zeigt die Wahl, .kinds klappt darunter auf. Ohne Angabe schließt drop() alles
function drop(open) { for (const b of document.querySelectorAll('.pickk')) { const on = b === open; b.setAttribute('aria-expanded', on); b.nextElementSibling.hidden = !on; } }
for (const b of document.querySelectorAll('.pickk')) b.onclick = () => drop(b.getAttribute('aria-expanded') === 'true' ? null : b);
document.addEventListener('pointerdown', e => { if (!e.target.closest?.('.drop')) drop(); });
document.addEventListener('keydown', e => { const b = e.key === 'Escape' && document.querySelector('.pickk[aria-expanded=true]'); if (b) { drop(); b.focus(); } });
// Wimpel in den Spielerfarben zeigen den Modus auf einen Blick
const FLAGS = { duel: [[1], [2]], team: [[1, 1], [2, 2]], ffa: [[1, 2, 3, 4, 5]] };
for (const b of document.querySelectorAll('.modes .kinds button')) {
  b.hidden = !knownKind(b.dataset.k); if (b.dataset.k === 'scen') { b.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-map"/></svg>'); b.onclick = () => { setKind('scen'); b.closest('.drop').firstElementChild.focus({ preventScroll: true }); }; continue; }
  let x = 2, d = ''; for (const t of FLAGS[b.dataset.k]) { for (const c of t) { d += `<path d="M${x} 1v18" stroke="#8d682f" stroke-width="2"/><path d="M${x + 1} 2l12 4.5-12 4.5z" fill="${COL[c]}" stroke="#2b170a" stroke-width=".8"/>`; x += 17; } x += 12; }
  b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 ${x - 14} 20" aria-hidden="true">${d}</svg>`); b.onclick = () => { setKind(b.dataset.k); b.closest('.drop').firstElementChild.focus({ preventScroll: true }); };
}
for (const b of document.querySelectorAll('.scores')) b.onclick = () => { drop(); openScores(); }; $('rBack').onclick = () => show(scoresFrom);
/* ---------- Kampagne ---------- */
// Auftrag vor dem Level. Zu zweit geht es los, wenn beide bereit sind (G.wait, siehe net.js), solange steht das Spiel
function openBrief() {
  const l = story(); $('bfN').textContent = G.sc ? 'Szenario · ' + PLAYTEXT[l.play] : 'Level ' + (LEVELS.indexOf(l) + 1); $('bfT').textContent = l.name; $('bfS').textContent = l.story; $('bfG').textContent = l.goal; $('bfH').textContent = l.tip + (l.hunt && G.diff > 1 ? ' Vorsicht: Plünderer greifen eure Märkte an, auch im Heimathafen.' : '');
  $('bBrief').disabled = false; $('bBrief').textContent = "Los geht's"; show('brief');
}
$('bBrief').onclick = () => { audio(); if (!G.wait) { show('play'); return; } $('bBrief').disabled = true; $('bBrief').textContent = 'Warte auf Mitspieler …'; Net.act('r'); };
let campLv = LEVELS[0].id; const done = () => { const d = store.get('camp', []); return Array.isArray(d) ? d : []; };
const nextLevel = () => LEVELS[LEVELS.indexOf(G.lv) + 1], isOpen = i => !i || window.KAPER_ALL || done().includes(LEVELS[i - 1].id) || Team.opened(LEVELS[i - 1].id);
// stats: bester Sieg je Level, höhere Schwierigkeit zählt mehr als kürzere Zeit
const stats = () => { const s = store.get('campStats', {}); return s && typeof s === 'object' ? s : {}; }, clock = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'), GRADE = ['Leicht', 'Mittel', 'Schwer'];
function campDone(id, r) { Net.won(id, r); if (!done().includes(id)) store.set('camp', [...done(), id]); const s = stats(), o = s[id]; if (!o || r.d > o.d || (r.d === o.d && r.t < o.t)) store.set('campStats', { ...s, [id]: r }); }
// Kampagnenende: Gesamtauswertung statt der Tabelle des letzten Levels
function finale() {
  const cell = (t, x) => { const e = document.createElement(t); e.textContent = x; return e; }, s = stats(), all = LEVELS.map(l => s[l.id]).filter(Boolean);
  $('endT').textContent = 'Kampagne geschafft!'; $('endP').textContent = 'Rabenklippe ist gefallen, die Schwarze Flotte ist besiegt. Das Meer gehört euch, Kapitäne!'; $('endS').className = 'many camp';
  $('endS').replaceChildren(cell('dt', 'Level'), cell('dd', 'Zeit'), cell('dd', 'Stufe'), cell('dd', 'Versenkt'), ...LEVELS.flatMap((l, i) => { const r = s[l.id]; return [cell('dt', i + 1 + '. ' + l.name), cell('dd', r ? clock(r.t) : '–'), cell('dd', r ? GRADE[r.d] : '–'), cell('dd', r ? r.sunk : '–')]; }), cell('dt', 'Gesamt'), cell('dd', clock(all.reduce((a, r) => a + r.t, 0))), cell('dd', ''), cell('dd', all.reduce((a, r) => a + r.sunk, 0)));
}
function openCamp() { const i = LEVELS.findIndex((l, i) => isOpen(i) && !done().includes(l.id)); setLevel(LEVELS[i < 0 ? 0 : i].id); show('camp'); }
function setLevel(id) {
  campLv = id; const l = MAPS[id].level; $('kName').textContent = l.name; $('kStory').textContent = l.story; $('kGoal').textContent = l.goal; $('kTip').textContent = l.tip;
  $('levels').replaceChildren(...LEVELS.map((l, i) => { const b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.className = l.id === id ? 'on' : ''; b.disabled = !isOpen(i); b.setAttribute('aria-pressed', l.id === id); s.textContent = done().includes(l.id) ? stats()[l.id] ? '✓ ' + clock(stats()[l.id].t) : '✓' : b.disabled ? 'Gesperrt' : 'Offen'; b.setAttribute('aria-label', 'Level ' + (i + 1) + ', ' + l.name); b.append(i + 1, s); b.onclick = () => setLevel(l.id); return b; }));
}
// Die Nummer hinter ?v= in index.html steigt mit jedem Update und zeigt, welche Fassung wirklich geladen ist
$('ver').textContent = 'Version ' + (/[?&]v=(\d+)/.exec(document.querySelector('script[src*="js/ui.js"]')?.src)?.[1] || '?');
$('bCamp').onclick = () => { audio(); openCamp(); }; $('kBack').onclick = () => show('title'); $('kSolo').onclick = () => { audio(); begin(null, null, { kind: campLv }); };
let lock = null, beat = null, locking = false;
async function awake() { // Bildschirm anlassen, solange gespielt oder auf Freunde gewartet wird
  const want = ['play', 'menu', 'friend', 'brief'].includes(mode) && !document.hidden;
  if (!want) { lock?.release().catch(() => {}); lock = null; return; } if (lock || locking || !navigator.wakeLock) return; locking = true;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch {} locking = false;
}
function background(on) { // Gastgeber in einer anderen App: ein Worker taktet weiter, damit die anderen nicht stehen bleiben
  beat?.terminate(); beat = null; if (!on) return; let last = performance.now();
  try { beat = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)']))); beat.onmessage = () => { const t = performance.now(), dt = Math.min(1, (t - last) / 1000); last = t; if (Net.on && G.net === 'host') advance(dt, true); }; } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); background(document.hidden && Net.on && G.net === 'host'); awake(); if (document.hidden) {  if (mode === 'play' && !G.over && !G.net) show('pause'); ac?.suspend?.(); } else ac?.resume?.(); });
function demo() { newGame(1, null, null, { kind: played() }); sel.clear(); squad = null; const h = base(1); cam.x = isoX(h.x + 8, h.y - 3); cam.y = isoY(h.x + 8, h.y - 3) + 40; cam.free = false; setZoom(1); } // ruhige Kulisse hinter dem Startbild
HOOK.map = () => {
  GULLS = Array.from({ length: 7 }, (_, i) => ({ c: ISLES.filter(i => i.id)[i % ISLES.filter(i => i.id).length], r: 3 + hash(i, 3) * 6, p: hash(i, 9) * 6, s: .22 + hash(i, 4) * .15 })); makeMapBase();
};
let prev = 0, uiT = 0, keepT = 5;
// Boden einen Kachelrand um das Bild herum vormalen, damit beim Verschieben nichts aufblitzt
function prepaint() {
  const w = world.width, h = world.height, L = cam.x - w / 2, T = cam.y + uiShift() - h / 2, t0 = performance.now();
  for (let b = Math.floor(T / CH) - 1; b <= (T + h) / CH + 1; b++) for (let a = Math.floor(L / CH) - 1; a <= (L + w) / CH + 1; a++) { if (performance.now() - t0 > 4) return; if (!chunk(a, b)) makeChunk(a, b); }
}
// Auch auf langsamen Handys läuft das Spiel in echter Zeit: lange Bilder werden in kleine Schritte geteilt
function advance(dt, live) { const n = Math.ceil(dt / .05), h = dt / n; for (let i = 0; i < n; i++) if (Net.on && live && G.net) Net.step(h); else if (mode === 'play' || (mode === 'end' && G.fx.length)) tick(h); }
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(.25, (ms - prev) / 1000 || 0); prev = ms; now += dt;
  const live = mode === 'play' || mode === 'brief' || mode === 'menu' || mode === 'end'; advance(dt, live);
  if (mode === 'play' && !cam.free) { const f = focus(); if (f) { const k = 1 - Math.exp(-dt * 5); cam.x += (isoX(f.x, f.y) - cam.x) * k; cam.y += (isoY(f.x, f.y) - cam.y) * k; clampCam(); } }
  drawWorld(); drawOver(); if ((keepT -= dt) <= 0) { keepT = 5; if (mode === 'play') keep(); }
  if ((uiT -= dt) <= 0 && !menu()) { uiT = .12; drawMap(); if (mode === 'play' || mode === 'menu') drawBar(); if (now > toastT) $('toast').className = ''; }
  prepaint();
}
addEventListener('resize', resize); resize(); demo(); setKind(kind); show('title'); Net.wire();
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ g: mode === 'play' || mode === 'pause' ? saveGame() : null }));
const boot = d => { if (d?.g?.mode) { begin(d.g); show('pause'); } }; if (hot?.ready) hot.ready(boot); else boot(hot?.data);
requestAnimationFrame(frame);
