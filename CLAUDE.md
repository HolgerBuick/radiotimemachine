# Radio-Zeitmaschine

- Entwickelt und veröffentlicht wird nur auf `main` (GitHub Pages). Keine weiteren Zweige.
- Code: `app.js`, `dial.js`, `player.js`, `ui.js` (in dieser Reihenfolge geladen), `globe.js`. Sperrliste für Inhalte: `tools/block.py`.
- Vor dem Push: `node tests/smoke.js` und `python3 tools/check_data.py`.
- Bei Änderungen an App-Dateien die Version erhöhen (`?v=` in `index.html`, `SHELL` in `sw.js`).
