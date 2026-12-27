// Kampagne: jedes Level hat eine eigene Karte, ein Ziel und einen Fahrplan für Überfälle.
// Gespielt wird immer im Team: Seite 1 (Gastgeber) und 3 (Mitspieler) gegen 2 und 4 (Schwarze Flotte).
// ships und works: was hier gebaut werden darf. time: Sekunden bis zur Niederlage.
// aim 'hold': das Team hält ports freie Häfen gleichzeitig, bis secs Sekunden voll sind.
// aim 'loot': das Team kapert need Handelsschiffe, bevor der Gegner so viele hat. trade: Abstand in Sekunden und Routen [von, nach].
// aim 'twins': die Festungen (Seite 2 und 4) müssen binnen secs[Schwierigkeit] Sekunden nacheinander fallen, sonst steht die erste wieder.
// fort: Stärke der Festungstürme je Schwierigkeit. won: Text nach dem Sieg. raids: ab first Sekunden alle every[Schwierigkeit] Sekunden ein Überfall von einem der Orte from; die Größen in size
// wiederholen sich ab dem letzten Eintrag. guards: Wachschiffe von Anfang an, [Typ, x, y, ab welcher Schwierigkeit].
const LEVELS = [
  { id: 'k1', name: 'Erste Fahrt', story: 'Die Schwarze Flotte plündert unsere Küste. Nehmt ihr die ersten beiden Häfen ab!', goal: 'Erobert zwei freie Häfen und haltet beide gleichzeitig eine Minute lang.', tip: 'Jeder nimmt einen Hafen.',
    time: 480, ships: ['sloop'], works: [], aim: { kind: 'hold', ports: 2, secs: 60 },
    guards: [['sloop', 22, 47], ['sloop', 46, 21], ['sloop', 23, 49, 1], ['sloop', 48, 21, 1], ['sloop', 21, 48, 2], ['sloop', 47, 19, 2]], won: 'Die Häfen gehören euch.', raids: { first: 25, every: [45, 34, 26], from: [[56, 47], [38, 57]], size: [[1, 1, 1, 2], [2, 2, 3], [3, 3, 4]], types: ['sloop'] },
    map: { n: 62, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 12, y: 34, r: 8, ang: 15, tow: [53, -30, 95] }, { id: 'b3', side: 3, x: 35, y: 12, r: 8, ang: 75, tow: [37, 120, -5] },
      { id: 'p0', side: 0, x: 29, y: 49, r: 6.4, ang: 205, name: 'Möwenbucht' }, { id: 'p1', side: 0, x: 50, y: 28, r: 6.8, ang: 240, name: 'Santa Rosa' },
      { x: 31, y: 32, r: 3.4 }, { x: 14, y: 14, r: 4.2 }, { x: 44, y: 44, r: 2.8 }, { x: 10, y: 54, r: 2.8 }, { x: 55, y: 9, r: 3 }, { x: 40, y: 36, r: 1.8 }] } },
  { id: 'k2', name: 'Reiche Beute', story: 'Auf zwei Routen fahren reich beladene Handelsschiffe. Die Schwarze Flotte ist auch hinter ihnen her.', goal: 'Kapert zusammen fünf Handelsschiffe, bevor die Schwarze Flotte fünf hat.', tip: 'Jeder bewacht eine Route.', won: 'Die Beute gehört euch.',
    time: 600, ships: ['sloop', 'brig'], works: ['market'], aim: { kind: 'loot', need: 5 }, trade: { first: 15, every: 24, routes: [[[5, 60], [66, 63]], [[60, 5], [63, 66]]] },
    guards: [['sloop', 48, 60], ['sloop', 60, 48], ['sloop', 50, 60, 1], ['sloop', 60, 50, 1], ['brig', 52, 58, 2], ['brig', 58, 52, 2]], raids: { first: 50, every: [60, 45, 32], from: [[44, 66], [66, 44]], size: [[1], [1, 2, 2], [2, 3, 3, 4]], types: ['sloop', 'brig'] },
    map: { n: 70, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 41, r: 8, ang: 30, tow: [68, -10, 110] }, { id: 'b3', side: 3, x: 40, y: 13, r: 8, ang: 60, tow: [22, 100, -20] },
      { id: 'p0', side: 0, x: 33, y: 51, r: 6.2, ang: 120, name: 'Kap Linden' }, { id: 'p1', side: 0, x: 52, y: 32, r: 6.4, ang: -20, name: 'Elsterhafen' }, { id: 'p2', side: 0, x: 24, y: 22, r: 6, ang: 45, name: 'San Telmo' },
      { x: 42, y: 42, r: 4 }, { x: 10, y: 14, r: 3 }, { x: 60, y: 57, r: 2 }, { x: 18, y: 64, r: 2 }, { x: 65, y: 20, r: 2.2 }, { x: 34, y: 34, r: 2 }] } },
  { id: 'k3', name: 'Die Zwillingstürme', story: 'Zwei Festungen sperren die Meerenge. Fällt nur eine, bauen die Piraten sie sofort wieder auf.', goal: 'Zerstört beide Festungen kurz nacheinander, sonst steht die erste wieder.', tip: 'Schießt beide sturmreif und sprecht den letzten Angriff ab.', won: 'Die Meerenge ist frei.',
    time: 600, ships: ['sloop', 'brig'], works: ['market', 'tower'], aim: { kind: 'twins', secs: [90, 60, 45] }, fort: [450, 600, 720],
    guards: [['sloop', 42, 47], ['sloop', 48, 42, 1]], raids: { first: 80, every: [90, 70, 55], from: [[68, 60], [60, 68]], size: [[1], [1, 2], [2, 2, 3]], types: ['sloop', 'sloop', 'brig'] },
    map: { n: 72, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 36, r: 8, ang: 20, tow: [58, -20, 100] }, { id: 'b3', side: 3, x: 37, y: 13, r: 8, ang: 70, tow: [32, 110, -10] },
      { id: 'b2', side: 2, x: 41, y: 60, r: 7, ang: 40, tow: [180, 235, 290], name: 'Westfeste' }, { id: 'b4', side: 4, x: 60, y: 41, r: 7, ang: 50, tow: [270, 215, 160], name: 'Ostfeste' },
      { id: 'p0', side: 0, x: 20, y: 57, r: 6, ang: -30, name: 'Port Albrecht' }, { id: 'p1', side: 0, x: 58, y: 19, r: 6, ang: 120, name: 'Santa Aurelia' },
      { x: 35, y: 36, r: 3.6 }, { x: 14, y: 14, r: 4 }, { x: 64, y: 64, r: 3 }, { x: 47, y: 30, r: 1.8 }, { x: 29, y: 47, r: 1.8 }] } },
];
for (const l of LEVELS) MAPS[l.id] = { ...l.map, level: l };
