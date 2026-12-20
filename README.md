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
Von Hand: *Actions → Katalog aktualisieren → Run workflow*. Die App lädt den Katalog bei jedem Start neu und prüft
stündlich auf eine neue App-Version.

## Lokal starten
    python3 -m http.server 8000     # dann http://localhost:8000/

## Veröffentlichen (GitHub Pages)
Settings → Pages → *Deploy from a branch* → `main`, `/ (root)`. Teilen-Links haben die Form `…/#1963/politik`.

## Historische Momente
Das ☰-Menü unten links in der Leiste springt direkt zu einem historischen Moment (z. B. Mondlandung 1969, D-Day 1944, 11. September 2001).
Die Tondokumente stehen in `moments.json` (erzeugt mit `python3 tools/build_moments.py`, 9/11 aus `specials.json` / `tools/build_specials.py`).
Vor 1920 gibt es noch kein Radio: dort ist die Oberfläche ein Grammophon, und statt eines Senders wählt man eine Platte.
