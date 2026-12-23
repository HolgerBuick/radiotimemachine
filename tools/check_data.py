#!/usr/bin/env python3
"""Prüft die erzeugten Daten, bevor sie veröffentlicht werden (bricht mit Fehler ab, statt einen kaputten Katalog hochzuladen)."""
import json, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
err, n = [], 0
for y in range(1900, 1991):
    f = ROOT / f"data/years/{y}.json"
    if not f.exists(): err.append(f"{y}: Datei fehlt"); continue
    seen = set()
    for k, l in json.loads(f.read_text()).items():
        if k not in ("politik", "nachrichten", "geschichte", "kultur"): err.append(f"{y}: unbekannte Kategorie {k}")
        for t in l:
            n += 1
            if not t.get("id") or not t.get("title") or not str(t.get("url", "")).startswith("https://"): err.append(f"{y}: unvollständig {t.get('id')}")
            if t.get("id") in seen: err.append(f"{y}: doppelt {t['id']}")
            seen.add(t.get("id"))
    if not seen: err.append(f"{y}: keine Aufnahmen")
idx = json.loads((ROOT / "data/index.json").read_text())["n"]
if idx != n: err.append(f"index.json nennt {idx}, gezählt {n}")
if len(sys.argv) > 1 and n < int(sys.argv[1]): err.append(f"nur {n} Aufnahmen, erwartet mindestens {sys.argv[1]}")
for f in ("specials.json", "moments.json", "world.json", "live.json", "data/search.json"): json.loads((ROOT / f).read_text())
print("\n".join(err[:40]) or f"Daten in Ordnung: {n} Aufnahmen"); sys.exit(bool(err))
