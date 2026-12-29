// Menü, Auftrag und Bestenliste der Szenarien. Wird vor ui.js geladen, die Knöpfe verbindet ui.js
// Modus „Szenario“ (kind = 'scen') zeigt ein zweites Aufklappmenü. played() ist die Karte, die wirklich gespielt wird
let scene = null; const played = () => kind === 'scen' ? scene : kind, knownKind = k => k === 'scen' ? SCENARIOS.length > 0 : !!MAPS[k]?.seats && !MAPS[k].level && !MAPS[k].scenario;
const story = () => G.lv || G.sc; // Texte und Vorgaben der laufenden Runde, in der Kampagne wie im Szenario
const played4 = r => clock(r.t) + (r.d < 0 ? '' : ' · ' + GRADE[r.d]);
function sceneInfo(s) { const r = Scores.get(s.id), f = Scores.get(s.id, true); return PLAYTEXT[s.play] + (r ? ' · ✓ ' + played4(r) : f ? ' · ✓ ' + played4(f) : ''); }
function drawScenes() {
  const row = s => { const b = document.createElement('b'), i = document.createElement('small'), e = document.createElement('span'); b.textContent = s.name; i.textContent = sceneInfo(s); e.append(b, i); return e; };
  for (const box of document.querySelectorAll('.scene')) {
    const s = scenario(scene), [open, list] = box.querySelectorAll('.pickk,.kinds'); box.hidden = kind !== 'scen'; if (!s) continue;
    open.replaceChildren(row(s), document.createElement('i')); open.setAttribute('aria-label', 'Szenario: ' + s.name);
    list.replaceChildren(...SCENARIOS.map(q => { const b = document.createElement('button'); b.type = 'button'; b.className = q === s ? 'on' : ''; b.setAttribute('aria-pressed', q === s); b.append(row(q)); b.onclick = () => { setScene(q.id); open.focus({ preventScroll: true }); }; return b; }));
  }
  // Was erlaubt ist, legt das Szenario fest, darum verschwinden die Extras
  for (const e of document.querySelectorAll('.extras')) e.hidden = kind === 'scen'; for (const e of document.querySelectorAll('.scores')) e.hidden = kind !== 'scen';
}
function setScene(id) {
  scene = scenario(id)?.id || SCENARIOS[0]?.id || null; if (scene) store.set('scene', scene); drop(); drawScenes(); if (kind !== 'scen') return;
  const s = scenario(scene); $('about').textContent = s.goal; $('fDiff').hidden = s.play === 'versus' && MAPS[s.id].seats === 2; if (MAP !== scene) demo();
}

/* ---------- Bestenliste ---------- */
let scoresFrom = 'solo';
function openScores() { scoresFrom = mode; scoreTable($('scoreT')); show('scores'); $('scores').scrollTop = 0; }
function scoreTable(box) {
  const cell = (t, x) => { const e = document.createElement(t); e.textContent = x; return e; }, row = (n, r) => [cell('dt', n), cell('dd', r ? clock(r.t) : '–'), cell('dd', r ? r.d < 0 ? 'Freunde' : GRADE[r.d] : '–'), cell('dd', r ? r.sunk : '–')];
  box.replaceChildren(...['Szenario', 'Zeit', 'Stufe', 'Versenkt'].map((x, i) => cell(i ? 'dd' : 'dt', x)), ...SCENARIOS.flatMap(s => { const r = Scores.get(s.id), f = Scores.get(s.id, true); return [...(r || !f ? row(s.name, r) : []), ...(f ? row(s.name, f) : [])]; }));
}

/* ---------- Ende ---------- */
// Nach HOOK.won aus ui.js: Text zum Szenario und Eintrag in die Bestenliste. Aufgeben und Abbrechen zählen nicht
function sceneWon(w, why) {
  const s = G.sc, co = s.play === 'together', real = why !== 'left' && why !== 'quit'; if (!real) return;
  const own = w === 1 ? (co || why === 'goal') && s.won : s.lost?.[why]; if (own) $('endP').textContent = own; if (w !== 1) return;
  const friends = !co && !!G.net, r = { t: Math.round(G.len - G.t), d: friends ? -1 : G.diff, sunk: sides().filter(k => teamOf(k) === 1).reduce((n, k) => n + G.sunk[k], 0) };
  $('endP').textContent += (Scores.add(s.id, friends, r) ? ' Neue Bestleistung: ' : ' Deine Zeit: ') + played4(r) + '.'; drawScenes();
}
