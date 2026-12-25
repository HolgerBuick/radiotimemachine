# Radio-Zeitmaschine

Web-App (PWA): ein Radio für jedes Jahr 1900–1990, mit Skin der jeweiligen Epoche. Am Knopf „Zeitmaschine“ das Jahr
drehen, mit „Sender“ abstimmen. Die Aufnahmen (Reden, Nachrichten, Zeitgeschichte) werden gestreamt und gleichzeitig im
Browser gespeichert.

## Katalog
`catalog.json` enthält nur **Links** (Jahr → Sender → Aufnahmen). Gebaut und erweitert von `tools/update_catalog.py`:

    python3 tools/update_catalog.py --years 1900-1990 --per-category 6          # alle Quellen
    python3 tools/update_catalog.py --years 1933 --sources archive,loc --only-free

Quellen: Internet Archive (inkl. deutschsprachiger Suche), Library of Congress, Wikimedia Commons.
Jede Aufnahme trägt ihre Lizenzangabe; ohne `--only-free` werden auch lizenzunklare Aufnahmen aufgenommen
(in der App als „Lizenz unklar“ markiert).

### Automatisches Update
`.github/workflows/update-catalog.yml` ergänzt den Katalog jeden Montag um neue Aufnahmen und committet ihn.
Von Hand: *Actions → Katalog aktualisieren → Run workflow*. Die App prüft
stündlich auf eine neue Version.

### Aufbau
`app.js` (Zustand, Sender) · `dial.js` (Knöpfe, Skala, Grammophon) · `player.js` (Ton und Empfang) · `ui.js` (Menüs, Listen, Start) · `globe.js` (Weltempfänger). Die ersten vier teilen sich die globalen Namen; die Reihenfolge in `index.html` zählt.
Was nie in die App kommt, steht in `tools/block.py`.

## Kleine Dateien für die App
Die App lädt nicht `catalog.json` (7 MB), sondern nur das eingestellte Jahr aus `data/years/`. „Heute vor … Jahren“ kommt aus `data/days/`.
Deutsche Wortaufnahmen (1945–1990) ergänzt `tools/add_german.py`. Die Suche nutzt `data/search.json`; Sprache, Urheber und Beschreibung holt `tools/fill_info.py` aus dem Internet Archive. Deutsche Schellackplatten für 1900–1930 ergänzt `tools/add_records.py`.
Aufnahmen, die im Archiv unter einem falschen Jahr stehen, korrigiert die Liste `YEAR` in `tools/split_catalog.py`.
Die Dateien erzeugt `python3 tools/split_catalog.py` aus `catalog.json`; nach jeder Änderung am Katalog ausführen (das wöchentliche Update macht es selbst).

## Zweige
Entwickelt und veröffentlicht wird nur auf `main`.

## Lokal starten
    python3 -m http.server 8000     # dann http://localhost:8000/

## Veröffentlichen (GitHub Pages)
Settings → Pages → *Deploy from a branch* → `main`, `/ (root)`. Teilen-Links haben die Form `…/#1963/politik`.

## Historische Momente
Das ☰-Menü unten links in der Leiste springt direkt zu einem historischen Moment (z. B. Mondlandung 1969, D-Day 1944, 11. September 2001).
Die Tondokumente stehen in `moments.json` (Grundstock aus `python3 tools/build_moments.py --neu`, ersetzt die Datei komplett; danach ergänzt, 9/11 aus `specials.json` / `tools/build_specials.py`; die Momente nach 1990 sind von Hand ausgewählt, siehe `tools/add_modern.py`).

Titel der Nachrichtensammlung verbessert `tools/fix_titles.py` nach der Liste `tools/newsbox_titel.txt`. Mehrteilige Aufnahmen tragen im Katalog `parts` (`[Datei, Sekunden, eigener Titel?]`); die App spielt die Teile auf einem Sender der Reihe nach. Werkzeuge: `tools/add_parts.py` (weitere Teile schon vorhandener Hörspiele und Vorträge), `tools/add_newsbox.py` (Nachrichtensammlung 1920–1976, braucht einmalig eine deutsche Wortliste), `tools/add_tapes.py` (Mitschnitte 1987–1990). Danach `resolve_direct.py`, `add_events.py` (deutsche Aufnahmen für die Historischen Momente) und `split_catalog.py`.

Deutsche Kurztexte zu wichtigen Reden und Ereignissen stehen in `tools/kurztexte.txt` (`Datum | Titelmuster | Text`, der erste Treffer gilt). `split_catalog.py` trägt sie als `de` ein; `python3 tools/kurztexte.py` zeigt alle Zuordnungen zum Gegenlesen.
Vor 1920 gibt es noch kein Radio: dort ist die Oberfläche ein Grammophon, und statt eines Senders wählt man eine Platte.

## Tests

`node tests/smoke.js` startet die App in Chromium (Playwright) mit künstlichem Ton und prüft Epochen, Sendeuhr, Spulen, Abrisse, Links,
Suche, Weltempfänger und Offline-Betrieb; läuft auch bei jedem Push (`.github/workflows/test.yml`). `python3 tools/check_data.py` prüft die Daten.

`python3 tools/check_alive.py` findet gesperrte oder gelöschte Archiv-Aufnahmen, setzt wenn möglich eine freie Fassung aus demselben Eintrag ein und markiert den Rest mit `gone` (wird nicht angezeigt, bleibt aber in `catalog.json`).
