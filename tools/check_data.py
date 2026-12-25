#!/usr/bin/env python3
"""Prüft die erzeugten Daten, bevor sie veröffentlicht werden (bricht mit Fehler ab, statt einen kaputten Katalog hochzuladen)."""
import json, pathlib, re, sys
from block import blocked
VIDEO = re.compile(r"\.(mp4|m4v|ogv|webm|mpe?g|avi|mov|mkv|wmv|flv|3gp)(\?|#|$)", re.I)
ROOT = pathlib.Path(__file__).resolve().parent.parent
err, n = [], 0
for y in range(1900, 1991):
    f = ROOT / f"data/years/{y}.json"
    if not f.exists(): err.append(f"{y}: Datei fehlt"); continue
    seen = set()
    for k, l in json.loads(f.read_text()).items():
        if k not in ("politik", "nachrichten", "geschichte", "kultur"): err.append(f"{y}: unbekannte Kategorie {k}")
        for t in l:
            n += len(t.get("parts", [0]))
            if "parts" in t and (len(t["parts"]) < 2 or any(VIDEO.search(p[0]) or not p[1] or len(p) != len(t["parts"][0]) for p in t["parts"])): err.append(f"{y}: Folge fehlerhaft {t['id']}")
            if not t.get("id") or not t.get("title") or not str(t.get("url", "")).startswith("https://"): err.append(f"{y}: unvollständig {t.get('id')}")
            if VIDEO.search(t["url"]) or VIDEO.search(t.get("u2", "")): err.append(f"{y}: Video {t['id']}")
            if blocked(t): err.append(f"{y}: gesperrter Inhalt {t['id']}")
            if t.get("id") in seen: err.append(f"{y}: doppelt {t['id']}")
            seen.add(t.get("id"))
    if not seen: err.append(f"{y}: keine Aufnahmen")
C = [t for y in range(1900, 1991) for l in json.loads((ROOT / f"data/years/{y}.json").read_text()).values() for t in l if t.get("p") == "c"]
if len(C) < 400: err.append(f"Chronik: nur {len(C)} Einträge")
DE = sum(("de" in t) + sum(bool(p[3]) for p in t.get("parts", []) if len(p) > 3) for y in range(1900, 1991) for l in json.loads((ROOT / f"data/years/{y}.json").read_text()).values() for t in l)
if DE < 1000: err.append(f"nur {DE} Aufnahmen mit deutschem Kurztext")
idx = json.loads((ROOT / "data/index.json").read_text())["n"]
if idx != n: err.append(f"index.json nennt {idx}, gezählt {n}")
if len(sys.argv) > 1 and n < int(sys.argv[1]): err.append(f"nur {n} Aufnahmen, erwartet mindestens {sys.argv[1]}")
for f in ("specials.json", "moments.json", "world.json", "live.json", "data/search.json"): json.loads((ROOT / f).read_text())
S = json.loads((ROOT / "specials.json").read_text()); M = json.loads((ROOT / "moments.json").read_text())["moments"]
for g in [*S.values(), *M]:
    for t in g["tracks"]:
        if VIDEO.search(t["url"]) or VIDEO.search(t.get("u2", "")): err.append(f"Sonderprogramm: Video {t['id']}")
print("\n".join(err[:40]) or f"Daten in Ordnung: {n} Aufnahmen"); sys.exit(bool(err))
