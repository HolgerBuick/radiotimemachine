# Radio-Zeitmaschine

- Entwickelt und veröffentlicht wird nur auf `main` (GitHub Pages). Keine weiteren Zweige.
- Dauerhafte Erlaubnis des Besitzers: immer direkt auf `main` committen und pushen, ohne Rückfrage, auch wenn eine Cloud-Sitzung einen `claude/…`-Zweig vorgibt. Diesen nicht verwenden und nicht hochschieben.
- Code: `app.js`, `dial.js`, `player.js`, `ui.js` (in dieser Reihenfolge geladen), `globe.js`. Sperrliste für Inhalte: `tools/block.py`.
- Vor dem Push: `node tests/smoke.js` und `python3 tools/check_data.py`.
- Bei Änderungen an App-Dateien die Version erhöhen (`?v=` in `index.html`, `SHELL` in `sw.js`).
- `aussehen.js`, `menue.js`, `stand.js` werden nicht kopiert, sondern aus `/baukasten/` geladen (Tests: Ordner `../baukasten`). Was auf alle Geräte mitgeht, steht in `baukasten/stand.js` im Verzeichnis; jeden neuen `localStorage`-Schlüssel dort eintragen. Kommt etwas von außen, meldet das Fenster `hb-stand`: dann neu lesen.

## Gehört zur Konsole
**Vertrag** (Konsole, `VERTRAG.md`, „Die Konsole und ihre Apps“): Diese App läuft auch allein, wird aber zuerst für die Konsole entworfen und geprüft. Fertig ist sie erst, wenn sie dort läuft.
**Daten ergänzen** (Texte, Bilder, Videos, Ton, Modelle, Aufnahmen): erst `DATEN.md` in der Konsole (`HolgerBuick/baukasten`) lesen. Dort stehen die Schritte, was in den anderen Apps nachzuziehen ist, und was noch fehlt.
Auch **Neues** zählt: Neue Momente oder Sondersendungen, die zu einem Ereignis gehören, brauchen in ChronoGlobe das Feld `radio`, sonst findet die Konsole sie nicht. Danach `python3 tests/bezuege.py` (dort; mit `--hier` schon vor dem Hochladen).
Alle Apps sind ein System (Zeichen, Knöpfe, Menü ⋯, „Als App installieren“, hell/dunkel): Sie sehen gleich aus und verhalten sich gleich, so auch der Konsolen-Knopf oben rechts (Klasse `bk-knopf`): dort `VERTRAG.md`, „Gemeinsame Bedienung“. Nicht nur hier ändern.

`HolgerBuick/baukasten` verbindet die Apps (welche: dort `katalog.json`); Module sprechen nur mit ihr, nie miteinander. Architektur und Schnittstelle: dort `VERTRAG.md` (Regeln) und `UEBERGABE.md` (Gründe, Offenes); vor Änderungen am Zusammenspiel lesen.
Von hier nutzt sie `#1930` und `#mauerfall` in der Adresse, die Meldung `gewaehlt` beim Drehen (`ui.js`) und die Kennungen in `moments.json` und `specials.json` (ChronoGlobe trägt sie im Feld `radio` seiner Ereignisse): nicht umbenennen, ohne dort mitzuändern. Nach Änderungen an Kennungen in der Konsole `python3 tests/bezuege.py`.

## Suche
Die Lupe oben (`<hb-suche>` aus `/baukasten/menue.js`) und das Suchfeld der Konsole fragen beide `window.hbSuche` und finden dasselbe. Die Ereignisse dafür baut `python3 tools/build_ereignisse.py` (`ereignisse.json`) aus den Büchern in `colab-knowledge-graph/buecher`; dort werden andere Namen gepflegt, nicht hier. Regeln: in der Konsole `VERTRAG.md`, „Ein Suchfeld für alles“.
