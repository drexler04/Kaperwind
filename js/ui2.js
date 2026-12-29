// Anzeige für Kapitel 2: Nebel, Zielkreise, Pfeil, Kapitelauswahl und Abschluss je Kapitel.
const fogC = mkCanvas(1, 1);
// Der Nebel wird klein gemalt und groß darübergelegt, das kostet auf dem Handy fast nichts
function drawFog(L, T, w, h) {
  const k = 8, W = Math.ceil(w / k) + 1, H = Math.ceil(h / k) + 1, g = fogC.getContext('2d'); if (fogC.width !== W || fogC.height !== H) { fogC.width = W; fogC.height = H; }
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(186,200,208,.88)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-out';
  for (const q of sight()) { const R = q.r * 45 / k; g.save(); g.translate((isoX(q.x, q.y) - L) / k, (isoY(q.x, q.y) - T) / k); g.scale(1, .5); const f = g.createRadialGradient(0, 0, R * .6, 0, 0, R); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(-R, -R, 2 * R, 2 * R); g.restore(); }
  wx.globalAlpha = 1; wx.imageSmoothingEnabled = true; wx.drawImage(fogC, 0, 0, W * k, H * k); wx.imageSmoothingEnabled = false;
}
function drawRule(g) {
  const R = G.lv.rule, a = G.aim, tint = t => t === 2 ? COL[2] : COL[1];
  for (const h of R.marks?.(a) || []) { let [x, y] = toScreen(h.x, h.y, h.chest ? 2.1 : 0); if (!h.chest) y += h.r * 22.5 * zoom * (h.up ? -1 : 1); // am unteren Rand des Kreises, sonst verdeckt es Schiffe und Hafennamen
    g.font = '700 15px "Alegreya Sans",sans-serif'; const w = g.measureText(h.label).width + 22; g.fillStyle = '#2b170a'; g.fillRect(x - w / 2 - 2, y - 13, w + 4, 26); g.fillStyle = '#ffd868'; g.fillRect(x - w / 2, y - 11, w, 22); if (h.cap > 0) { g.fillStyle = tint(h.team); g.fillRect(x - w / 2, y - 11, w * Math.min(1, h.cap), 22); } g.fillStyle = h.cap > .5 ? '#fff6dc' : '#3a2413'; g.fillText(h.label, x, y + 1); }
  // Schiffe mit Gefangenen an Bord tragen eine Fahne
  if (R.cargo) for (const s of G.ships) if (s.hp > 0 && R.cargo(s, a)) { const [x, y] = toScreen(s.x, s.y, SHIPLOOK[s.type].masts[0][1] + .55); g.fillStyle = '#ffd868'; g.strokeStyle = '#2b170a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - 7, y - 4); g.lineTo(x - 7, y - 22); g.lineTo(x + 9, y - 16); g.lineTo(x - 7, y - 11); g.fill(); g.stroke(); }
  const t = mode === 'play' && fleet(1).length ? R.goal?.(a) : null;
  if (t) {
    const [x, y] = toScreen(t.x, t.y), A = 150, B = VH - (VH < 520 ? 100 : 190), cx = VW / 2, cy = (A + B) / 2;
    if (x < 0 || x > VW || y < 50 || y > B + 20) { const dx = x - cx, dy = y - cy, k = Math.min((VW / 2 - 26) / Math.abs(dx || 1), ((B - A) / 2) / Math.abs(dy || 1)); g.save(); g.translate(cx + dx * k, cy + dy * k); g.rotate(Math.atan2(dy, dx)); g.beginPath(); g.moveTo(16, 0); g.lineTo(-9, 12); g.lineTo(-3, 0); g.lineTo(-9, -12); g.closePath(); g.fillStyle = t.side && foe(t.side) ? col(t.side) : '#ffd868'; g.strokeStyle = '#2b170a'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore(); }
  }
  if (tapFx && now - tapFx.t < .5) { const [x, y] = toScreen(tapFx.x, tapFx.y), q = (now - tapFx.t) * 2; g.strokeStyle = tapFx.c; g.globalAlpha = 1 - q; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 10 + q * 22, 5 + q * 11, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
}

/* ---------- Kapitelauswahl ---------- */
// setLevel() aus ui.js baut die Liste aller Levels. Danach bleibt nur das gewählte Kapitel stehen.
// Kapitel 2 hängt am letzten Level davor, egal wie viele Levels Kapitel 1 gerade hat
const chapterOf = l => l.chapter || 1, chapter = c => LEVELS.filter(l => chapterOf(l) === c);
const unlocked = l => window.KAPER_ALL || done().includes(l.id) || isOpen(LEVELS.indexOf(l));
const best = () => { const s = store.get('campStats', {}); return s && typeof s === 'object' ? s : {}; }, mmss = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
const setLevel1 = setLevel;
setLevel = id => {
  setLevel1(id); const l = MAPS[id].level, c = chapterOf(l), box = $('levels'), title = $('kName'); if (title) title.hidden = c === 2;
  for (const b of $('chapters').children) { const on = +b.dataset.c === c; b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', on); }
  [...box.children].forEach((b, i) => { b.hidden = chapterOf(LEVELS[i]) !== c; }); const open = c === 1 || unlocked(l); $('kDuo').disabled = $('kSolo').disabled = !open; if (c === 1) return;
  const name = document.createElement('h3'); name.textContent = l.name;
  box.replaceChildren(...chapter(2).map(q => { const b = document.createElement('button'), s = document.createElement('small'), ok = done().includes(q.id); b.type = 'button'; b.className = q.id === id ? 'on' : ''; b.disabled = !unlocked(q); b.setAttribute('aria-pressed', q.id === id); b.setAttribute('aria-label', 'Level ' + q.no + ', ' + q.name); s.textContent = ok ? (best()[q.id] ? '✓ ' + mmss(best()[q.id].t) : '✓') : unlocked(q) ? 'Offen' : 'Gesperrt'; b.append(q.no, s); b.onclick = () => setLevel(q.id); return b; }), name);
  $('kTip').textContent = open ? l.tip : 'Noch gesperrt: Schafft zuerst das Level davor.';
};
for (const b of $('chapters').children) b.onclick = () => { const L = chapter(+b.dataset.c); setLevel((L.find(l => unlocked(l) && !done().includes(l.id)) || L[0]).id); };

/* ---------- Übersicht: bester Sieg je Level ---------- */
function chapterTable(box, c) {
  const cell = (t, x) => { const e = document.createElement(t); e.textContent = x; return e; }, L = chapter(c), S = best(), all = L.map(l => S[l.id]).filter(Boolean), sum = k => all.reduce((a, r) => a + r[k], 0);
  // Ein Haken ohne Werte: geschafft, bevor das Spiel Zeit und Stufe gespeichert hat
  const row = q => { const r = S[q.id]; return [cell('dt', (q.no || LEVELS.indexOf(q) + 1) + '. ' + q.name), cell('dd', r ? mmss(r.t) : done().includes(q.id) ? '✓' : '–'), cell('dd', r ? GRADE[r.d] : '–'), cell('dd', r ? r.sunk : '–')]; };
  box.replaceChildren(...['Level', 'Zeit', 'Stufe', 'Versenkt'].map((x, i) => cell(i ? 'dd' : 'dt', x)), ...L.flatMap(row), cell('dt', 'Gesamt'), cell('dd', all.length ? mmss(sum('t')) : '–'), cell('dd', ''), cell('dd', all.length ? sum('sunk') : '–'));
}
$('kStats').onclick = () => { for (const c of [1, 2]) chapterTable($('stats' + c), c); show('stats'); $('stats').scrollTop = 0; };
$('sBack').onclick = () => show('camp');

/* ---------- Ende eines Levels ---------- */
const END = { 1: 'Rabenklippe ist gefallen. Doch die Reste der Schwarzen Flotte sammeln sich, und der Heimweg ist weit. In Kapitel 2 geht es weiter.', 2: 'Die Armada ist besiegt, das Meer ist endgültig frei. Danke fürs Mitsegeln, Kapitäne!' };
const won1 = HOOK.won;
HOOK.won = (w, why) => {
  won1(w, why); const l = G.lv; if (!l) return; if (l.lost?.[why] && w !== 1) $('endP').textContent = l.lost[why]; if (w !== 1 || why !== 'goal' || G.sc) return;
  // Bestzeit merken: höhere Schwierigkeit zählt mehr als kürzere Zeit
  const r = { t: Math.round(G.len - G.t), d: G.diff, sunk: G.sunk[1] + G.sunk[3] }, s = best(), o = s[l.id]; if (!o || r.d > o.d || (r.d === o.d && r.t < o.t)) store.set('campStats', { ...s, [l.id]: r });
  const c = chapterOf(l), L = chapter(c); if (l !== L.at(-1) || (c === 1 && l.id !== 'k8')) return;
  $('endT').textContent = 'Kapitel ' + c + ' geschafft!'; $('endP').textContent = END[c]; $('endS').className = 'many camp'; chapterTable($('endS'), c);
};
