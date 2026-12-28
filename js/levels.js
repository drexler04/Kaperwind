// Kampagne: jedes Level hat eine eigene Karte, ein Ziel und einen Fahrplan für Überfälle.
// Gespielt wird immer im Team: Seite 1 (Gastgeber) und 3 (Mitspieler) gegen 2 und 4 (Schwarze Flotte).
// ships und works: was hier gebaut werden darf. time: Sekunden bis zur Niederlage.
// aim 'hold': das Team hält ports freie Häfen gleichzeitig, bis secs Sekunden voll sind.
// aim 'loot': das Team kapert need Handelsschiffe, bevor der Gegner so viele hat. trade: Abstand in Sekunden und Routen [von, nach].
// aim 'twins': die Festungen (Seite 2 und 4) müssen binnen secs[Schwierigkeit] Sekunden nacheinander fallen, sonst steht die erste wieder.
// aim 'convoy': need von den Handelsschiffen in convoy.at (Abfahrt in Sekunden) erreichen das Ende der Route.
// aim 'waves': die Hafenstadt town übersteht alle Angriffswellen. from: zwei Orte, size: Schiffe je Welle, gap: Pause danach,
// max: spätestens dann kommt die nächste Welle, auch wenn noch Feinde da sind. own an einer Insel: gehört von Anfang an dieser Seite.
// aim 'boss': die Rabenkönigin versenken. boss: ihre Stärke je Schwierigkeit, lair: Startplatz, escort: ihr Geleit je Schwierigkeit. Sie repariert in Häfen der Seite 2.
// aim 'capital': alle Türme am Hafen port zerstören. rivals: Seite 2 und 4 sind Computerflotten mit Heimathafen,
// fleet: höchstens so viele Schiffe je Flotte, purse: Anteil am Einkommen, beides je Schwierigkeit.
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
  { id: 'k4', name: 'Das Geleit', story: 'Drei unserer Handelsschiffe müssen durch das Gebiet der Schwarzen Flotte. Sie lauert auf beiden Seiten.', goal: 'Bringt mindestens zwei von drei Handelsschiffen ans andere Ende der Karte.', tip: 'Einer schützt den Konvoi, der andere räumt den Weg frei.', won: 'Der Konvoi ist in Sicherheit.',
    time: 540, ships: ['sloop', 'brig'], works: ['market', 'tower', 'yard'], aim: { kind: 'convoy', need: 2 }, convoy: { at: [60, 165, 270], from: [27, 27], to: [71, 71] },
    guards: [['sloop', 42, 66], ['sloop', 66, 42], ['sloop', 58, 58, 1], ['brig', 60, 57, 2]], raids: { first: 75, every: [42, 32, 26], from: [[34, 70], [70, 34], [56, 71], [71, 56]], size: [[1, 2], [2, 3, 3, 4], [4, 4, 5, 6]], types: ['sloop', 'brig', 'sloop'] },
    map: { n: 76, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 33, r: 8, ang: 25, tow: [63, -15, 105] }, { id: 'b3', side: 3, x: 33, y: 13, r: 8, ang: 65, tow: [27, 105, -15] },
      { id: 'p0', side: 0, x: 31, y: 52, r: 6.2, ang: -35, name: 'Port Albrecht' }, { id: 'p1', side: 0, x: 53, y: 31, r: 6.4, ang: 125, name: 'San Telmo' },
      { x: 45, y: 39, r: 2.4 }, { x: 13, y: 13, r: 4 }, { x: 50, y: 58, r: 3.2 }, { x: 60, y: 49, r: 2.8 }, { x: 14, y: 62, r: 2.6 }, { x: 63, y: 15, r: 2.6 }] } },
  { id: 'k5', name: 'Sturmnacht', story: 'Die Schwarze Flotte schlägt zurück. Heute Nacht greift sie Königsbucht an, und zwar von zwei Seiten.', goal: 'Haltet die Hafenstadt Königsbucht gegen fünf Angriffswellen.', tip: 'Jeder deckt eine Seite.', won: 'Königsbucht hat die Nacht überstanden.',
    time: 600, ships: ['sloop', 'brig', 'frigate'], works: ['market', 'tower', 'yard'], aim: { kind: 'waves' }, town: 'p0', waves: { first: 45, gap: 22, max: 85, from: [[63, 33], [33, 63]], size: [[2, 3, 4, 5, 6], [2, 4, 6, 8, 10], [4, 7, 9, 12, 15]] },
    map: { n: 68, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 12, y: 37, r: 8, ang: 20, tow: [58, -20, 100] }, { id: 'b3', side: 3, x: 38, y: 12, r: 8, ang: 70, tow: [32, 110, -10] },
      { id: 'p0', side: 0, own: 1, x: 37, y: 37, r: 7, ang: 45, name: 'Königsbucht' }, { id: 'p1', side: 0, x: 15, y: 14, r: 5.6, ang: 45, name: 'Elsterhafen' },
      { x: 58, y: 58, r: 4 }, { x: 13, y: 60, r: 2.8 }, { x: 60, y: 13, r: 2.8 }, { x: 52, y: 47, r: 1.8 }, { x: 45, y: 53, r: 1.8 }] } },
  { id: 'k6', name: 'Die Blockade', story: 'Zwei feindliche Flotten schnüren den Handel ab. Brecht ihre Blockade, bevor die Vorräte ausgehen.', goal: 'Haltet drei Häfen gleichzeitig eine Minute lang.', tip: 'Einer hält, der andere springt ein, wo es brennt.', won: 'Die Blockade ist gebrochen.',
    time: 600, ships: ['sloop', 'brig', 'frigate'], works: ['market', 'tower', 'yard'], aim: { kind: 'hold', ports: 3, secs: 60 }, rivals: true, fleet: [4, 3, 4], purse: [1, .7, .5], fort: [500, 620, 700],
    map: { n: 78, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 33, r: 8, ang: 30, tow: [68, -10, 110] }, { id: 'b3', side: 3, x: 33, y: 13, r: 8, ang: 60, tow: [22, 100, -20] },
      { id: 'b2', side: 2, x: 45, y: 66, r: 7.4, ang: 230, tow: [268, 190, 310], name: 'Krähenhorst' }, { id: 'b4', side: 4, x: 66, y: 45, r: 7.4, ang: 220, tow: [182, 260, 140], name: 'Dohlenfels' },
      { id: 'p0', side: 0, x: 22, y: 55, r: 5.8, ang: 0, name: 'Port Albrecht' }, { id: 'p1', side: 0, x: 55, y: 22, r: 5.8, ang: 90, name: 'Santa Aurelia' }, { id: 'p2', side: 0, x: 40, y: 40, r: 5.8, ang: 225, name: 'San Telmo' }, { id: 'p3', side: 0, x: 63, y: 65, r: 5.2, ang: 225, name: 'Kap Linden' },
      { x: 14, y: 14, r: 4 }, { x: 28, y: 42, r: 1.8 }, { x: 43, y: 27, r: 1.8 }, { x: 10, y: 68, r: 2.4 }, { x: 68, y: 10, r: 2.4 }] } },
  { id: 'k7', name: 'Das Flaggschiff', story: 'Die Rabenkönigin ist ausgelaufen, das größte Kriegsschiff der Schwarzen Flotte. In zwei Häfen lässt sie sich flicken.', goal: 'Versenkt die Rabenkönigin.', tip: 'Einer erobert ihre Häfen, der andere hält sie im Kampf.', won: 'Die Rabenkönigin liegt auf dem Grund.',
    time: 600, ships: ['sloop', 'brig', 'frigate'], works: ['market', 'tower', 'yard'], aim: { kind: 'boss' }, boss: [1000, 1400, 2000], escort: [[], [], ['sloop', 'sloop']], lair: [56, 56],
    raids: { first: 60, every: [75, 60, 45], from: [[66, 58], [58, 66]], size: [[1], [1, 2], [2, 2, 3]], types: ['sloop', 'brig', 'sloop'] },
    map: { n: 72, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 35, r: 8, ang: 20, tow: [58, -20, 100] }, { id: 'b3', side: 3, x: 35, y: 13, r: 8, ang: 70, tow: [32, 110, -10] },
      { id: 'p0', side: 0, own: 2, x: 33, y: 58, r: 6.2, ang: -20, name: 'Rabennest' }, { id: 'p1', side: 0, own: 2, x: 58, y: 33, r: 6.2, ang: 110, name: 'Schwarzwasser' }, { id: 'p2', side: 0, x: 15, y: 14, r: 5.4, ang: 45, name: 'Elsterhafen' },
      { x: 38, y: 38, r: 3.6 }, { x: 13, y: 62, r: 2.8 }, { x: 62, y: 13, r: 2.8 }, { x: 49, y: 47, r: 1.8 }] } },
  { id: 'k8', name: 'Rabenklippe', story: 'Vor euch liegt die Hauptstadt der Schwarzen Flotte. Zwei Zufahrten führen zur Burg. Beendet es!', goal: 'Zerstört alle Türme der Hauptstadt Rabenklippe.', tip: 'Greift von beiden Seiten an, sonst wirft sich der Feind mit allem auf einen.', won: 'Rabenklippe ist gefallen.',
    time: 720, ships: ['sloop', 'brig', 'frigate'], works: ['market', 'tower', 'yard'], aim: { kind: 'capital', port: 'b2' }, rivals: true, fleet: [4, 5, 5], purse: [1, .9, .75], fort: [450, 560, 650],
    map: { n: 80, seats: 4, mode: 'team', isles: [
      { id: 'b1', side: 1, x: 13, y: 38, r: 8, ang: 25, tow: [63, -15, 105] }, { id: 'b3', side: 3, x: 38, y: 13, r: 8, ang: 65, tow: [27, 105, -15] },
      { id: 'b2', side: 2, x: 59, y: 59, r: 10, ang: 225, tow: [130, 160, 190, 260, 290, 320], name: 'Rabenklippe' }, { id: 'b4', side: 4, x: 70, y: 34, r: 5.6, ang: 160, tow: [120, 200], name: 'Krähenhorst' },
      { id: 'p0', side: 0, x: 24, y: 61, r: 6, ang: -30, name: 'Port Albrecht' }, { id: 'p1', side: 0, x: 57, y: 17, r: 5.6, ang: 130, name: 'San Telmo' }, { id: 'p2', side: 0, x: 17, y: 16, r: 5.6, ang: 45, name: 'Perlensand' },
      { x: 38, y: 38, r: 4.2 }, { x: 43, y: 68, r: 2.4 }, { x: 11, y: 72, r: 2.6 }, { x: 28, y: 48, r: 1.8 }] } },
];
for (const l of LEVELS) MAPS[l.id] = { ...l.map, level: l };
