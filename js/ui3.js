// Anzeige und Bedienung für Handel und Abwracken: Routen, Goldschilder, Schiffsfenster, Warnung.
// Wird vor ui.js geladen, die Knöpfe verbindet darum ui.js
/* ---------- Auswahl ---------- */
let before = 'all'; // Gruppe, die vor dem Händler gewählt war
const single = () => { if (squad || sel.size !== 1) return null; const s = G.ships.find(s => sel.has(s.id)); return s && s.side === 1 && s.hp > 0 ? s : null; };
const trader = () => { const s = G.trade && single(); return s && isMerchant(s) ? s : null; };
function pickShip(s) { if (squad) before = squad; pick([s.id]); }
const pickBefore = () => pick(before !== 'all' && !inSquad(before).length ? 'all' : before);
// Ist ein Händler gewählt, setzt ein Tipp auf einen Hafen die Route. true = der Tipp ist erledigt
function tapTrader(sx, sy) {
  const s = trader(), p = portAt(sx, sy); if (!p || p === base(1)) return false; if (G.ships.some(o => { if (o.side !== 1 || o === s || o.hp <= 0) return false; const [x, y] = toScreen(o.x, o.y, .4); return Math.hypot(x - sx, y - sy) < 16; })) return false;
  if (Net.act('t', [s], p) !== 'ok') { say(p.side && G.out[p.side] ? 'Dieser Hafen ist gefallen' : 'Mit dem Feind kannst du nicht handeln'); return true; }
  mark(dockOf(p), '#ffd868'); sound('coin'); say('Neue Route: ' + p.name + ', ' + fare(1, p) + ' Gold je Fahrt'); pickBefore(); return true;
}

/* ---------- Karte ---------- */
function drawLanes(L, T) { // gestrichelte Routen der eigenen Händler, die des Partners blasser
  const seenLane = new Set(), me = trader(); wx.lineWidth = 2; wx.setLineDash([6, 7]);
  for (const s of G.ships) {
    if (!isMerchant(s) || s.hp <= 0 || !s.to || foe(s.side)) continue; const k = s.side + s.to, p = G.ports.find(p => p.id === s.to); if (seenLane.has(k) || !p) continue; seenLane.add(k);
    wx.globalAlpha = s.side !== 1 ? .35 : me && me.to === s.to ? 1 : .65; wx.strokeStyle = canTrade(s.side, p) ? '#ffd868' : '#ff7a5c'; wx.beginPath(); lane(s.side, p).pts.forEach((q, i) => wx[i ? 'lineTo' : 'moveTo'](isoX(q.x, q.y) - L, isoY(q.x, q.y) - T)); wx.stroke();
  }
  wx.setLineDash([]); wx.globalAlpha = 1;
}
function drawFares(g) { // Goldschild unter jedem Hafen, den der gewählte Händler anfahren darf
  const s = trader(); if (!s) return; g.font = '700 16px "Alegreya Sans",sans-serif';
  for (const p of G.ports) if (canTrade(1, p)) { const [x, y0] = toScreen(p.kx, p.ky, 2.3), y = y0 + 36, t = String(fare(1, p)), w = g.measureText(t).width + 34; g.fillStyle = '#2b170a'; g.fillRect(x - w / 2 - 2, y - 14, w + 4, 28); g.fillStyle = s.to === p.id ? '#fff3cf' : '#ffd868'; g.fillRect(x - w / 2, y - 12, w, 24); g.fillStyle = '#a8741c'; g.beginPath(); g.arc(x - w / 2 + 13, y, 7, 0, 7); g.fill(); g.fillStyle = '#ffe9a6'; g.beginPath(); g.arc(x - w / 2 + 13, y, 4, 0, 7); g.fill(); g.fillStyle = '#3a2413'; g.fillText(t, x + 9, y + 1); }
}

/* ---------- Schiffsfenster mit Abwracken ---------- */
let sure = 0; // bis wann der zweite Tipp auf „Abwracken“ gilt
function drawShip() {
  alarmCheck(); const s = mode === 'play' && !port ? single() : null, ok = s && TYPES[s.type].cost; $('ship').hidden = !ok; if (!ok) { sure = 0; return; }
  const p = G.ports.find(p => p.id === s.to), g = scrapGold(s), fight = s.calm < TRADE.peace || gripOf(s), asks = now < sure;
  $('shipN').textContent = TYPES[s.type].name; $('shipT').textContent = isMerchant(s) ? (p ? (s.load ? s.load + ' Gold an Bord' : 'nach ' + p.name) : 'ohne Route') : 'Gruppe ' + squadOf(s);
  $('shipX').className = fight ? 'no' : asks ? 'ask' : ''; $('shipX').textContent = asks ? 'Wirklich? ' + (g ? '+' + g + ' Gold' : 'Kein Gold') : fight ? 'Im Kampf gesperrt' : 'Abwracken ' + (g ? '+' + g : 'ohne Gold');
}
function shipButton() {
  const s = single(); if (!s || mode !== 'play') return; if (now >= sure) { if (s.calm < TRADE.peace || gripOf(s)) { say('Im Kampf kannst du kein Schiff abwracken'); return; } if (!scrapGold(s)) say('Gold gibt es nur im eigenen Hafen'); sure = now + 3; sound('tick'); drawShip(); return; }
  sure = 0; const g = scrapGold(s), name = TYPES[s.type].name, r = Net.act('x', s); if (r === 'ok') { sound(g ? 'coin' : 'tick'); say(name + ' abgewrackt' + (g ? ': +' + g + ' Gold' : '')); pickBefore(); } else say(r === 'fight' ? 'Im Kampf kannst du kein Schiff abwracken' : 'Dieses Schiff kannst du nicht abwracken');
}

/* ---------- Warnung bei Überfällen ---------- */
let hurt = new Map(), prey = null, preyT = 0, rang = -99, watched = null;
function alarmCheck() {
  if (watched !== G) { watched = G; hurt = new Map(); prey = null; }
  if (G.trade) for (const s of merchants(1)) { if (s.hp < (hurt.get(s.id) ?? s.hp) - .5) { prey = s; preyT = now + 6; if (now - rang > 9) { rang = now; sound('low'); } } hurt.set(s.id, s.hp); }
  $('bAlarm').hidden = mode !== 'play' || !prey || prey.hp <= 0 || prey.side !== 1 || now > preyT;
}
function alarmButton() { if (!prey) return; cam.free = true; cam.x = isoX(prey.x, prey.y); cam.y = isoY(prey.x, prey.y); clampCam(); sound('tick'); drawBar(); }
