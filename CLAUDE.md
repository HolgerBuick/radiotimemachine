# Radio-Zeitmaschine

- Entwickelt und veröffentlicht wird nur auf `main` (GitHub Pages). Keine weiteren Zweige.
- Dauerhafte Erlaubnis des Besitzers: immer direkt auf `main` committen und pushen, ohne Rückfrage, auch wenn eine Cloud-Sitzung einen `claude/…`-Zweig vorgibt. Diesen nicht verwenden und nicht hochschieben.
- Code: `app.js`, `dial.js`, `player.js`, `ui.js` (in dieser Reihenfolge geladen), `globe.js`. Sperrliste für Inhalte: `tools/block.py`.
- Vor dem Push: `node tests/smoke.js` und `python3 tools/check_data.py`.
- Bei Änderungen an App-Dateien die Version erhöhen (`?v=` in `index.html`, `SHELL` in `sw.js`).

## Gehört zum Baukasten
Auch **Neues** zählt: Neue Momente oder Sondersendungen, die zu einem Ereignis gehören, brauchen in ChronoGlobe das Feld `radio`, sonst findet der Baukasten sie nicht. Danach `python3 tests/bezuege.py` (dort; mit `--hier` schon vor dem Hochladen).
Alle Apps sind ein System (Zeichen, Knöpfe, Menü ⋯, „Als App installieren“, hell/dunkel): Sie sehen gleich aus und verhalten sich gleich, so auch der Lego-Knopf oben rechts (Klasse `bk-knopf`): dort `VERTRAG.md`, „Gemeinsame Bedienung“. Nicht nur hier ändern.

`HolgerBuick/baukasten` verbindet Radio, ChronoGlobe, Lern-App und HumanMed; Module sprechen nur mit ihm, nie miteinander. Architektur und Schnittstelle: dort `VERTRAG.md` (Regeln) und `UEBERGABE.md` (Gründe, Offenes); vor Änderungen am Zusammenspiel lesen.
Von hier nutzt er `#1930` und `#mauerfall` in der Adresse, die Meldung `gewaehlt` beim Drehen (`ui.js`) und die Kennungen in `moments.json` und `specials.json` (ChronoGlobe trägt sie im Feld `radio` seiner Ereignisse): nicht umbenennen, ohne dort mitzuändern. Nach Änderungen an Kennungen im Baukasten `python3 tests/bezuege.py`.
