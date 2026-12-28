// Kampagne, Kapitel 2: Level 9 bis 18. Aufbau der Einträge wie in levels.js.
// Jedes aim.kind hat hier eine eigene Regel in rules2.js. no: Nummer in der Levelauswahl, lost: Text je Niederlage.
// Drei Zahlen in Folge gelten immer für Leicht, Mittel, Schwer.
// hunt: Plünderer auf Schwer, siehe HUNT in rules2.js. Abgestimmt mit tests/balance/messen.js, Maßstab: etwa jede zweite Partie gewonnen wie in Level 7
const CHAPTER2 = [
  { id: 'k9', name: 'Die Flucht', story: 'Rabenklippe brennt, doch auf dem Heimweg seid ihr in einen Hinterhalt geraten. Eure Schiffe sind angeschlagen, und die Verfolger kommen näher.', goal: 'Bringt mindestens drei eurer vier Schiffe in einen Heimathafen.', tip: 'Beschädigte Schiffe sind langsam. Erobert unterwegs einen Hafen und repariert dort.', won: 'Ihr seid entkommen.', lost: { sunk: 'Zu viele Schiffe sind verloren.' },
    time: 480, ships: [], works: [], aim: { kind: 'escape', need: 3 }, from: [[84, 77], [77, 84]], hurt: [.8, .9, .9],
    guards: [['sloop', 36, 48], ['sloop', 48, 36], ['sloop', 58, 60, 1]], raids: { first: 40, every: [80, 70, 60], from: [[90, 70], [70, 90]], size: [[1], [1], [1]], types: ['sloop'] },
    map: { n: 96, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 36, r: 8, ang: 25, tow: [63, -15, 105] }, { id: 'b3', side: 3, x: 36, y: 13, r: 8, ang: 65, tow: [27, 105, -15] },
      { id: 'p0', side: 0, x: 48, y: 74, r: 5.6, ang: -20, name: 'Schmugglerbucht' }, { id: 'p1', side: 0, x: 74, y: 48, r: 5.6, ang: 110, name: 'Teufelskehle' },
      { x: 50, y: 50, r: 4.2 }, { x: 66, y: 66, r: 3 }, { x: 27, y: 60, r: 3 }, { x: 60, y: 27, r: 3 }, { x: 14, y: 14, r: 4 }, { x: 88, y: 88, r: 2 }] } },
  { id: 'k10', name: 'Nebelmeer', story: 'Dichter Nebel liegt über den Riffen. Nur wo eure Schiffe fahren, könnt ihr etwas erkennen. Irgendwo da draußen kreuzt der Feind.', goal: 'Erobert alle drei Leuchttürme und haltet sie gemeinsam 20 Sekunden lang.', tip: 'Jeder eroberte Leuchtturm vertreibt den Nebel ringsum.', won: 'Die Leuchtfeuer brennen, der Nebel lichtet sich.',
    time: 600, ships: ['sloop', 'brig'], works: ['market', 'tower', 'yard'], aim: { kind: 'fog', ports: 3, secs: 20 }, fog: true,
    guards: [['sloop', 26, 46], ['sloop', 46, 26], ['brig', 50, 50], ['sloop', 52, 49, 1], ['brig', 49, 53, 1], ['brig', 40, 56, 2], ['brig', 56, 40, 2]], raids: { first: 70, every: [75, 55, 44], from: [[70, 50], [50, 70]], size: [[1], [1, 2, 2], [2, 3, 3]], types: ['sloop', 'brig', 'sloop'] },
    hunt: { first: 75, every: 55, min: 5, max: 7, from: [[70, 50], [50, 70]] },
    map: { n: 76, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 34, r: 8, ang: 25, tow: [63, -15, 105] }, { id: 'b3', side: 3, x: 34, y: 13, r: 8, ang: 65, tow: [27, 105, -15] },
      { id: 'p0', side: 0, x: 30, y: 58, r: 5.6, ang: -30, name: 'Westfeuer' }, { id: 'p1', side: 0, x: 58, y: 30, r: 5.6, ang: 120, name: 'Ostfeuer' }, { id: 'p2', side: 0, own: 2, x: 60, y: 60, r: 6, ang: 225, name: 'Südfeuer' },
      { x: 38, y: 38, r: 2.6 }, { x: 28, y: 28, r: 1.8 }, { x: 45, y: 47, r: 1.8 }, { x: 47, y: 20, r: 2.2 }, { x: 20, y: 47, r: 2.2 }, { x: 14, y: 14, r: 4 }, { x: 14, y: 66, r: 2.4 }, { x: 66, y: 14, r: 2.4 }] } },
  { id: 'k11', name: 'Die Schatzkarte', story: 'Im Südfeuer lag eine alte Schatzkarte. Leider haben die Piraten eine Abschrift.', goal: 'Hebt vier Schätze, bevor die Piraten vier haben.', tip: 'Es sind immer zwei Schätze zu finden. Teilt euch auf und ankert im goldenen Kreis.', won: 'Vier Schatztruhen füllen eure Laderäume.', lost: { beaten: 'Die Piraten haben vier Schätze gehoben.' },
    time: 600, ships: ['sloop', 'brig', 'frigate'], works: ['market', 'yard'], aim: { kind: 'chests', need: 4, dig: 12, rest: 25 },
    chests: [[25, 46], [46, 25], [52, 60], [60, 52], [36, 40], [68, 34], [34, 68], [40, 36], [55, 55], [30, 30]],
    guards: [['sloop', 60, 62], ['sloop', 62, 60], ['brig', 56, 64, 1], ['brig', 64, 56, 2]], raids: { first: 35, every: [60, 45, 34], from: [[71, 52], [52, 71]], size: [[1, 1, 2], [2], [2, 3, 3, 4]], types: ['sloop', 'brig', 'sloop'] },
    hunt: { first: 42, every: 52, min: 4, max: 7, from: [[71, 52], [52, 71]] },
    map: { n: 76, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 32, r: 8, ang: 30, tow: [68, -10, 110] }, { id: 'b3', side: 3, x: 32, y: 13, r: 8, ang: 60, tow: [22, 100, -20] },
      { id: 'p0', side: 0, x: 21, y: 60, r: 5.8, ang: -30, name: 'Port Albrecht' }, { id: 'p1', side: 0, x: 60, y: 21, r: 5.8, ang: 120, name: 'Santa Aurelia' },
      { x: 44, y: 44, r: 3.4 }, { x: 43, y: 58, r: 2.6 }, { x: 58, y: 43, r: 2.6 }, { x: 64, y: 66, r: 3 }, { x: 14, y: 14, r: 4 }, { x: 38, y: 26, r: 1.6 }, { x: 26, y: 38, r: 1.6 }] } },
  { id: 'k12', name: 'Getrennte Wege', story: 'Ein Sturm hat euch auseinandergerissen. Zwischen euch liegt die Sperrfeste der Schwarzen Flotte.', goal: 'Trefft euch mit euren Flotten vor der Sperrfeste und zerstört ihre Türme.', tip: 'Kämpft euch zum Treffpunkt durch und wartet dort aufeinander.', won: 'Ihr habt euch gefunden, und die Sperrfeste liegt in Trümmern.',
    time: 600, ships: ['sloop', 'brig', 'frigate'], works: ['market', 'tower', 'yard'], aim: { kind: 'meet', secs: 10 }, fort: [420, 700, 720],
    guards: [['sloop', 24, 50], ['sloop', 50, 24], ['sloop', 22, 46, 1], ['sloop', 46, 22, 1], ['brig', 27, 45, 2], ['brig', 45, 27, 2]], raids: { first: 60, every: [70, 52, 40], from: [[34, 72], [72, 34]], size: [[1], [1, 2, 2], [3, 3, 4]], types: ['sloop', 'sloop', 'brig'] },
    hunt: { first: 90, every: 70, min: 4, max: 6, from: [[34, 72], [72, 34]] },
    map: { n: 78, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 14, y: 62, r: 8, ang: -40, tow: [0, -80, 40] }, { id: 'b3', side: 3, x: 62, y: 14, r: 8, ang: 130, tow: [90, 170, 50] },
      { id: 'b2', side: 2, x: 44, y: 44, r: 7.4, ang: 225, tow: [180, 270, 45], name: 'Sperrfeste' },
      { id: 'p0', side: 0, x: 14, y: 35, r: 5.6, ang: 10, name: 'Kap Linden' }, { id: 'p1', side: 0, x: 35, y: 14, r: 5.6, ang: 80, name: 'San Telmo' },
      { x: 17, y: 17, r: 4 }, { x: 32, y: 54, r: 2 }, { x: 54, y: 32, r: 2 }, { x: 62, y: 62, r: 4 }] } },
  { id: 'k13', name: 'Gefangenenbefreiung', story: 'Auf der Kerkerinsel sitzen eure Matrosen in Ketten. Das Tor auf der Rückseite wird nur dann nicht bewacht, wenn es vorne kracht.', goal: 'Befreit drei Gruppen Gefangene und bringt sie in einen eurer Häfen.', tip: 'Einer beschießt die Türme, der andere holt die Gefangenen am Tor ab. Bricht der Angriff ab, geht das Tor zu.', won: 'Alle Gefangenen sind frei.',
    time: 660, ships: ['sloop', 'brig', 'frigate'], works: ['market', 'tower', 'yard'], aim: { kind: 'jail', need: 3, load: 6 }, fort: [800, 950, 850],
    guards: [['sloop', 62, 66], ['sloop', 48, 38, 1], ['brig', 66, 62, 2]], raids: { first: 70, every: [80, 65, 70], from: [[72, 40], [40, 72]], size: [[1], [1, 2], [2, 2, 3]], types: ['sloop', 'sloop', 'brig'] },
    hunt: { first: 130, every: 100, min: 3, max: 4, from: [[72, 40], [40, 72]] },
    map: { n: 78, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 34, r: 8, ang: 25, tow: [63, -15, 105] }, { id: 'b3', side: 3, x: 34, y: 13, r: 8, ang: 65, tow: [27, 105, -15] },
      { id: 'b2', side: 2, x: 53, y: 53, r: 8, ang: 45, tow: [225, 180, 270], name: 'Kerkerinsel' },
      { id: 'p0', side: 0, x: 28, y: 60, r: 5.6, ang: -20, name: 'Port Albrecht' }, { id: 'p1', side: 0, x: 60, y: 28, r: 5.6, ang: 110, name: 'Elsterhafen' },
      { x: 35, y: 35, r: 3 }, { x: 14, y: 14, r: 4 }, { x: 14, y: 66, r: 2.4 }, { x: 66, y: 14, r: 2.4 }] } },
  { id: 'k14', name: 'Wettlauf der Werften', story: 'Die Schwarze Flotte rüstet auf. Wer zuerst fünf Fregatten auf See hat, beherrscht das Meer.', goal: 'Habt zusammen fünf Fregatten auf See, bevor der Feind fünf hat.', tip: 'Märkte und Werften zahlen sich aus. Jede versenkte Fregatte wirft den Feind zurück.', won: 'Eure Fregatten beherrschen das Meer.', lost: { beaten: 'Die Schwarze Flotte hatte zuerst fünf Fregatten.' },
    time: 600, ships: ['sloop', 'brig', 'frigate'], works: ['market', 'tower', 'yard'], aim: { kind: 'race', need: 5 }, purse: [.5, .66, .5], fort: [500, 620, 700],
    hunt: { first: 100, every: 80, min: 3, max: 4, from: [[38, 59], [59, 38]] },
    map: { n: 78, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 34, r: 8, ang: 25, tow: [63, -15, 105] }, { id: 'b3', side: 3, x: 34, y: 13, r: 8, ang: 65, tow: [27, 105, -15] },
      { id: 'b2', side: 2, x: 44, y: 65, r: 7.4, ang: 225, tow: [263, 187, 305], name: 'Krähenhorst' }, { id: 'b4', side: 4, x: 65, y: 44, r: 7.4, ang: 225, tow: [187, 263, 145], name: 'Dohlenfels' },
      { id: 'p0', side: 0, x: 21, y: 56, r: 5.6, ang: -10, name: 'Port Albrecht' }, { id: 'p1', side: 0, x: 56, y: 21, r: 5.6, ang: 100, name: 'Santa Aurelia' }, { id: 'p2', side: 0, x: 39, y: 39, r: 5.8, ang: 225, name: 'San Telmo' }, { id: 'p3', side: 0, x: 63, y: 65, r: 5, ang: 225, name: 'Kap Linden' },
      { x: 14, y: 14, r: 4 }, { x: 10, y: 69, r: 2.4 }, { x: 69, y: 10, r: 2.4 }] } },
  { id: 'k15', name: 'Brander', story: 'Der Feind schickt brennende Schiffe gegen Königsbucht. Was den Hafen erreicht, setzt ihn in Flammen.', goal: 'Versenkt die Brander. Höchstens zwei dürfen Königsbucht erreichen.', tip: 'Haltet Abstand: Wer einen Brander rammt, brennt selbst.', won: 'Königsbucht steht noch.', lost: { taken: 'Königsbucht steht in Flammen.' },
    time: 600, ships: ['sloop', 'brig', 'frigate'], works: ['market', 'tower', 'yard'], aim: { kind: 'fire', limit: 3 }, town: 'p0',
    fire: { first: 40, gap: [30, 27, 24], groups: 11, size: [[1, 1, 2, 2, 2, 3], [2, 2, 3, 3, 3, 4], [2, 3, 3, 4, 4, 5]], from: [[66, 38], [38, 66], [64, 64]] },
    raids: { first: 90, every: [80, 60, 48], from: [[66, 46], [46, 66]], size: [[1], [1, 2], [2, 2, 3]], types: ['sloop', 'brig'] },
    hunt: { first: 70, every: 55, min: 5, max: 7, from: [[66, 46], [46, 66]] },
    map: { n: 72, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 12, y: 38, r: 8, ang: 15, tow: [53, -25, 95] }, { id: 'b3', side: 3, x: 38, y: 12, r: 8, ang: 75, tow: [37, 115, -5] },
      { id: 'p0', side: 0, own: 1, x: 35, y: 35, r: 7, ang: 45, name: 'Königsbucht' }, { id: 'p1', side: 0, x: 15, y: 15, r: 5.6, ang: 45, name: 'Elsterhafen' },
      { x: 53, y: 53, r: 2.4 }, { x: 14, y: 62, r: 2.8 }, { x: 62, y: 14, r: 2.8 }, { x: 54, y: 34, r: 1.8 }, { x: 34, y: 54, r: 1.8 }] } },
  { id: 'k16', name: 'Der Verräter', story: 'Kapitän Falk hält mit seinem Hafen Falkenwacht zu euch. Doch in den Tavernen erzählt man sich, die Schwarze Flotte zahle ihm Gold.', goal: 'Haltet drei Häfen gleichzeitig eine Minute lang.', tip: 'Falkenwacht zählt mit, solange Falk euch treu bleibt.', won: 'Der Verrat hat Falk nichts genützt.',
    time: 660, ships: ['sloop', 'brig', 'frigate'], works: ['market', 'tower', 'yard'], aim: { kind: 'traitor', ports: 3, secs: 60 }, traitor: { port: 'p0', at: 20, late: 200, crew: [['sloop', 'sloop'], ['brig', 'brig', 'sloop'], ['brig', 'brig', 'sloop', 'sloop']] },
    guards: [['sloop', 30, 62], ['sloop', 62, 30], ['sloop', 32, 60, 1], ['sloop', 60, 32, 1], ['brig', 55, 53, 2]], raids: { first: 60, every: [65, 50, 38], from: [[70, 50], [50, 70]], size: [[1, 1, 2], [2, 3, 3, 4], [2, 3, 4]], types: ['sloop', 'brig', 'sloop'] },
    hunt: { first: 120, every: 95, min: 4, max: 5, from: [[70, 50], [50, 70]] },
    map: { n: 76, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 34, r: 8, ang: 25, tow: [63, -15, 105] }, { id: 'b3', side: 3, x: 34, y: 13, r: 8, ang: 65, tow: [27, 105, -15] },
      { id: 'p0', side: 0, own: 1, x: 41, y: 41, r: 6.6, ang: 225, name: 'Falkenwacht' }, { id: 'p1', side: 0, x: 24, y: 58, r: 5.8, ang: -20, name: 'Port Albrecht' }, { id: 'p2', side: 0, x: 58, y: 24, r: 5.8, ang: 110, name: 'San Telmo' },
      { x: 14, y: 14, r: 4 }, { x: 58, y: 58, r: 3 }, { x: 27, y: 41, r: 1.6 }, { x: 41, y: 27, r: 1.6 }] } },
  { id: 'k17', name: 'Die Piratenkönige', story: 'Falk hat geredet: Drei Piratenkönige führen die Reste der Schwarzen Flotte. Sie kommen einer nach dem anderen, um euch zu holen.', goal: 'Versenkt alle drei Piratenkönige.', tip: 'Rotbart rammt, Eisenauge schießt weit, und Morgan versteckt sich hinter seinem Geleit.', won: 'Die Piratenkönige sind Geschichte.',
    time: 720, ships: ['sloop', 'brig', 'frigate'], works: ['market', 'tower', 'yard'], aim: { kind: 'kings' }, kings: { first: 45, gap: 25, from: [62, 62], hp: [[600, 950, 1250], [500, 800, 1000], [800, 1250, 1600]], call: [40, 26, 18] },
    raids: { first: 95, every: [90, 75, 60], from: [[70, 48], [48, 70]], size: [[1], [1], [1, 2]], types: ['sloop', 'sloop', 'brig'] },
    hunt: { first: 130, every: 110, min: 2, max: 4, from: [[70, 48], [48, 70]] },
    map: { n: 76, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 34, r: 8, ang: 25, tow: [63, -15, 105] }, { id: 'b3', side: 3, x: 34, y: 13, r: 8, ang: 65, tow: [27, 105, -15] },
      { id: 'p0', side: 0, x: 26, y: 56, r: 5.8, ang: -20, name: 'Port Albrecht' }, { id: 'p1', side: 0, x: 56, y: 26, r: 5.8, ang: 110, name: 'Santa Aurelia' },
      { x: 40, y: 40, r: 3 }, { x: 53, y: 48, r: 1.8 }, { x: 48, y: 53, r: 1.8 }, { x: 14, y: 14, r: 4 }, { x: 13, y: 65, r: 2.4 }, { x: 65, y: 13, r: 2.4 }] } },
  { id: 'k18', name: 'Die letzte Armada', story: 'Am Horizont stehen Segel, so weit das Auge reicht. Drei Flotten laufen gleichzeitig auf euch zu. Danach ist es vorbei, so oder so.', goal: 'Versenkt die drei Flaggschiffe der Armada.', tip: 'Solange ein Flaggschiff fährt, bekommt seine Flotte Nachschub. Schlagt eine Flotte nach der anderen.', won: 'Die letzte Armada liegt auf dem Grund. Das Meer ist frei.',
    time: 780, ships: ['sloop', 'brig', 'frigate'], works: ['market', 'tower', 'yard'], aim: { kind: 'armada' }, armada: { first: 75, from: [[32, 74], [74, 32], [72, 72]], hp: [1000, 1600, 1600], size: [2, 4, 4], goals: ['b1', 'b3', 'p0'], every: [85, 70, 65] },
    hunt: { first: 100, every: 90, min: 3, max: 4, from: [[32, 74], [74, 32]] },
    map: { n: 82, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 40, r: 8, ang: 15, tow: [53, -25, 95] }, { id: 'b3', side: 3, x: 40, y: 13, r: 8, ang: 75, tow: [37, 115, -5] },
      { id: 'p0', side: 0, own: 1, x: 38, y: 38, r: 7, ang: 45, name: 'Königsbucht' }, { id: 'p1', side: 0, x: 16, y: 16, r: 5.6, ang: 45, name: 'Elsterhafen' }, { id: 'p2', side: 0, x: 20, y: 62, r: 5.6, ang: -30, name: 'Port Albrecht' }, { id: 'p3', side: 0, x: 62, y: 20, r: 5.6, ang: 120, name: 'Santa Aurelia' },
      { x: 58, y: 58, r: 3.2 }, { x: 44, y: 62, r: 2 }, { x: 62, y: 44, r: 2 }] } },
];
CHAPTER2.forEach((l, i) => { l.no = 9 + i; l.chapter = 2; LEVELS.push(l); MAPS[l.id] = { ...l.map, level: l }; });
