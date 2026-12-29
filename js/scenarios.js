// Szenarien: einzelne Gefechte zum Nachspielen, allein oder mit Freunden. Ein neues Szenario ist ein Aufruf von addScenario()
// ganz unten, Menü, Mehrspieler, Auftrag und Bestenliste kommen von selbst.
//   id       eindeutig, darf sich nie ändern (Bestenliste und Spielstände hängen daran), beginnt mit s-
//   name, story, goal, tip, won, lost   Texte. won nach dem Sieg, lost optional: { Grund: Text }
//   play     'together' = gemeinsam gegen den Computer, 'versus' = gegeneinander
//   time     Sekunden, map = Karte wie in world.js: n, isles, bei versus auch seats und mode ('duel', 'team', 'ffa').
//            Jeder Platz braucht eine Insel mit side. mirror: true nur, wenn die Karte an der Diagonale gespiegelt ist
//   ships, works   was gebaut werden darf, weggelassen = alles. board = Entern, goods = Handel
//   start    optional, Startflotten: [Typ, Seite, x, y, Winkel in Grad]. gold: optional, Startgold aller Spieler
// Nur together: Aufbau wie ein Level der Kampagne (Seite 1 und 3 gegen 2 und 4), also aim, raids, guards, fort usw. aus levels.js
//   und rules2.js. Für ein ganz neues Ziel nimmt rule eine eigene Regel wie in RULES auf.
// Nur versus: gewonnen wird wie im normalen Spiel über Türme oder Punkte. hoard = Schatzinsel und traders = Handelsschiffe sind aus,
//   bis man sie mit true einschaltet. end(): eigenes Ende, liefert die Nummer des Siegerteams oder 0, läuft nur beim Gastgeber
const SCENARIOS = [];
function addScenario(s) {
  if (MAPS[s.id]) throw new Error('Szenario doppelt: ' + s.id); const co = s.play === 'together'; if (co && !s.rule && RULES[s.aim.kind]) s.rule = RULES[s.aim.kind];
  SCENARIOS.push(s); MAPS[s.id] = co ? { ...s.map, seats: 4, mode: 'team', level: s, scenario: s } : { ...s.map, mode: s.map.mode || 'duel', level: null, scenario: s };
}
const scenario = id => SCENARIOS.find(s => s.id === id), PLAYTEXT = { together: 'Gemeinsam', versus: 'Gegeneinander' };

// Persönliche Bestenliste: ein Eintrag je Szenario, höhere Schwierigkeit zählt mehr als kürzere Zeit (wie in der Kampagne).
// Siege gegen Freunde stehen getrennt unter „id:f“, denn sie haben keine Schwierigkeit
const Scores = {
  all() { const s = store.get('scenarios', {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; },
  get(id, friends) { const r = this.all()[id + (friends ? ':f' : '')]; return r && [r.t, r.d, r.sunk].every(Number.isFinite) ? r : null; },
  // true = neue Bestleistung
  add(id, friends, r) { const o = this.get(id, friends); if (o && (o.d > r.d || (o.d === r.d && o.t <= r.t))) return false; store.set('scenarios', { ...this.all(), [id + (friends ? ':f' : '')]: r }); return true; },
};

/* Platzhalter zum Ausprobieren auf vorhandenen Karten. Sie fliegen raus, sobald das erste echte Szenario da ist */
addScenario({ id: 's-probe1', name: 'Probe: Gemeinsam', play: 'together', story: 'Ein Platzhalter, bis die echten Szenarien kommen. Zwei Kapitäne gegen die Schwarze Flotte.', goal: 'Haltet zwei freie Häfen gleichzeitig 30 Sekunden lang.', tip: 'Jeder nimmt einen Hafen.', won: 'Die Häfen gehören euch.',
  time: 420, ships: ['sloop', 'brig'], works: ['market'], aim: { kind: 'hold', ports: 2, secs: 30 }, guards: [['sloop', 22, 47], ['sloop', 46, 21], ['brig', 48, 21, 2]], raids: { first: 30, every: [50, 40, 30], from: [[56, 47], [38, 57]], size: [[1], [1, 2], [2, 3]], types: ['sloop'] }, map: MAPS.k1 });
addScenario({ id: 's-probe2', name: 'Probe: Gegeneinander', play: 'versus', story: 'Ein Platzhalter, bis die echten Szenarien kommen. Zwei gleich starke Flotten, neue Schiffe gibt es nicht.', goal: 'Versenke die ganze Flotte des Gegners.', tip: 'Halte deine Schiffe zusammen und repariere rechtzeitig im Hafen.', won: 'Die feindliche Flotte ist versenkt.', lost: { goal: 'Deine ganze Flotte ist versenkt.' },
  time: 420, ships: [], works: ['tower', 'yard'], gold: 300, start: [['frigate', 1, 28, 47, 0], ['brig', 1, 27, 45, 0], ['brig', 1, 27, 49, 0], ['frigate', 2, 47, 28, 90], ['brig', 2, 45, 27, 90], ['brig', 2, 49, 27, 90]],
  end: () => { const left = [1, 2].filter(s => warships(s).length); return left.length === 1 ? left[0] : 0; }, map: { ...MAPS.duel, mirror: true } });
