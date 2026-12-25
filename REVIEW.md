# Code-Review – Stand Dezember 2026 (v88)

## Erledigt
- **Netzfehler** (Senderverzeichnis, Weltkarte, Jahresdaten, Historische Momente): Die App versucht es von selbst erneut.
- **Sicherheit:** Inhaltssicherheitsregel in `index.html` – es laufen nur die eigenen Skripte, auch wenn ein fremder Titel oder Sendername einmal nicht sauber maskiert wäre.
- **Bedienung:** Enter auf „Quelle“ folgt dem Link; Knöpfe melden ihren Wertebereich; Esc schließt auch das Etikett.
- **Einschlaftimer:** wird auch bei Sendern ohne Klangfilter leiser; neu „Sendungsende“.
- **Anzeige:** breite Bildschirme, 320-px-Handys, lesbare Titel, falsch einsortierte Jahre.
- **Wöchentliches Update:** schreibt nach `main` und übersteht gleichzeitige Änderungen.

## Offen
- Rund 140 Aufnahmen ohne Spieldauer (das wöchentliche Update versucht es erneut).
- Fenster (Menü, Senderliste, Info) setzen den Tastaturfokus nicht um.
- `app.js` ist mit über 1300 Zeilen groß; Ton, Skala und Listen ließen sich in eigene Dateien trennen.
- Der Wiederholungsweg des wöchentlichen Updates (paralleler Push) ist noch nie wirklich gelaufen.
