// Kampagne: jedes Level hat eine eigene Karte, ein Ziel und einen Fahrplan für Überfälle.
// Gespielt wird immer im Team: Seite 1 (Gastgeber) und 3 (Mitspieler) gegen 2 und 4 (Schwarze Flotte).
// ships und works: was hier gebaut werden darf. time: Sekunden bis zur Niederlage.
// aim 'hold': das Team hält ports freie Häfen gleichzeitig, bis secs Sekunden voll sind.
// raids: ab first Sekunden alle every[Schwierigkeit] Sekunden ein Überfall von einem der Orte from; die Größen in size
// wiederholen sich ab dem letzten Eintrag. guards: Wachschiffe von Anfang an, [Typ, x, y, ab welcher Schwierigkeit].
const LEVELS = [
  { id: 'k1', name: 'Erste Fahrt', story: 'Die Schwarze Flotte plündert unsere Küste. Nehmt ihr die ersten beiden Häfen ab!', goal: 'Erobert zwei freie Häfen und haltet beide gleichzeitig eine Minute lang.', tip: 'Jeder nimmt einen Hafen.',
    time: 480, ships: ['sloop'], works: [], aim: { kind: 'hold', ports: 2, secs: 60 },
    guards: [['sloop', 22, 47], ['sloop', 46, 21], ['sloop', 23, 49, 1], ['sloop', 48, 21, 1], ['sloop', 21, 48, 2], ['sloop', 47, 19, 2]], raids: { first: 25, every: [45, 34, 26], from: [[56, 47], [38, 57]], size: [[1, 1, 1, 2], [2, 2, 3], [3, 3, 4]], type: 'sloop' },
    map: { n: 62, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 12, y: 34, r: 8, ang: 15, tow: [53, -30, 95] }, { id: 'b3', side: 3, x: 35, y: 12, r: 8, ang: 75, tow: [37, 120, -5] },
      { id: 'p0', side: 0, x: 29, y: 49, r: 6.4, ang: 205, name: 'Möwenbucht' }, { id: 'p1', side: 0, x: 50, y: 28, r: 6.8, ang: 240, name: 'Santa Rosa' },
      { x: 31, y: 32, r: 3.4 }, { x: 14, y: 14, r: 4.2 }, { x: 44, y: 44, r: 2.8 }, { x: 10, y: 54, r: 2.8 }, { x: 55, y: 9, r: 3 }, { x: 40, y: 36, r: 1.8 }] } },
];
for (const l of LEVELS) MAPS[l.id] = { ...l.map, level: l };
