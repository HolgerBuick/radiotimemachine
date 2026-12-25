# Code-Review – Stand Dezember 2026 (v89)

Geprüft: App (JavaScript, HTML, CSS, Service Worker), Python-Werkzeuge, Daten, GitHub-Abläufe.

## Erledigt
- **Inhalte:** Vier Aufnahmen rechtsextremer Selbstdarstellung entfernt; eine Sperrliste (`tools/block.py`) gilt für Update, Aufteilen und Datenprüfung. Falsch einsortierte Jahre, kaputte Zeichen, unlesbare Titel.
- **Robustheit:** Netzfehler heilen von selbst; wöchentliches Update schreibt nach `main` und übersteht gleichzeitige Änderungen; `build_moments.py` überschreibt nichts mehr versehentlich.
- **Sicherheit:** Inhaltssicherheitsregel – nur eigene Skripte.
- **Bedienung:** Tastaturfokus in Fenstern, Enter auf Links, Wertebereiche der Knöpfe, Einschlafen am Sendungsende.
- **Anzeige:** breite Bildschirme, 320-px-Handys.
- **Code:** `app.js` in vier Dateien geteilt, tote Stil-Regeln und toten Code entfernt.

## Offen
- Rund 140 Aufnahmen ohne Spieldauer (das wöchentliche Update versucht es erneut).
- Grenzfall zur Entscheidung: Hörbuch mit den Erinnerungen von Otto Skorzeny (1975) ist noch enthalten.
- `style.css` überschreibt manche Regeln mehrfach weiter unten; zusammenführen lohnt, braucht aber Sorgfalt.
- Der Wiederholungsweg des wöchentlichen Updates (paralleler Push) ist noch nie wirklich gelaufen.
