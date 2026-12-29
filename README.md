# Kaperwind

Seeschlacht im Browser: Segelschiffe, Kanonen, zehn Minuten pro Runde. 1 gegen 1, 2 gegen 2 oder zu fünft jeder gegen jeden, gegen den Computer oder per Code mit Freunden.

Reines HTML, CSS und JavaScript ohne Build-Schritt. Zum Ausprobieren den Ordner mit einem beliebigen Webserver öffnen, z. B. `python3 -m http.server`.

Tests (Regeln, Karten, Wegfindung, Spielstand): `node --test tests/*.test.js`

Schwierigkeit messen (nachgestellter Spieler mit Markt-Strategie, Computer als Partner): `node tests/balance/messen.js 20 k12,k14`

- `js/gfx.js`: 3D-Modelle, die zu isometrischen Sprites gerendert werden
- `js/world.js`: Inseln, Boden, Wegfindung
- `js/levels.js`: Levels der Kampagne (Karte, Ziel, Überfälle)
- `js/levels2.js`, `js/rules2.js`, `js/ui2.js`: Kapitel 2 der Kampagne (Level 9 bis 18), Karten, Regeln und Anzeige
- `js/game.js`: Spielregeln und Computergegner
- `js/board.js`: Entern, zuschaltbar (`G.board`). In der Kampagne schaltet es ein Level mit `board: true` ein
- `js/trade.js`, `js/ui3.js`: Handel (Händler, Routen, Kai), zuschaltbar (`G.trade`), und Abwracken
- `js/scenarios.js`, `js/ui4.js`: Szenarien (Verzeichnis und Anleitung für neue, Auswahlmenü, persönliche Bestenliste)
- `js/team.js`: feste Teams der Kampagne zu zweit (Link mit acht Zeichen, gemeinsamer Stand auf beiden Handys)
- `js/net.js`: Mehrspieler (WebRTC über [PeerJS](https://peerjs.com), MIT-Lizenz)
- `js/ui.js`: Darstellung, Touch-Steuerung, Ton
