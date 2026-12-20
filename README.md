# Radio-Zeitmaschine
1. Aufnahmen holen (automatisch, nach Jahr/Kategorie sortiert):
   `python3 tools/fetch_archive.py --years 1933-1945 --per-category 5 --only-free`
2. App starten: `python3 -m http.server 8000` und `http://localhost:8000/` öffnen.

Quelle ist das Internet Archive (Suche per API). `--only-free` nimmt nur Public-Domain-/CC-Material;
`--no-download` legt nur den Katalog an und streamt direkt von archive.org.

## Veröffentlichen (GitHub Pages)
Settings → Pages → Source: *Deploy from a branch* → Branch `main`, Ordner `/ (root)`.
Die App ist eine PWA: im Browser installierbar ("App installieren" / "Zum Startbildschirm") und über den Teilen-Button weitergebbar.
