#!/usr/bin/env python3
"""Zerlegt catalog.json in kleine Dateien, damit die App nur lädt, was sie gerade braucht.

  data/years/1962.json   alle Aufnahmen eines Jahres (Kategorie → Liste)
  data/days/12-23.json   Aufnahmen, die an diesem Kalendertag entstanden („Heute vor … Jahren“)
  data/index.json        Anzahl und Stand

catalog.json bleibt die Quelle; nach jeder Änderung daran dieses Skript ausführen.
"""
import json, os, re, shutil
from datetime import date, timedelta
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data")
ISO = re.compile(r"(?<!\d)(19\d\d)[-_. ]?(0[1-9]|1[0-2])[-_. ]?(0[1-9]|[12]\d|3[01])(?!\d)")
US = re.compile(r"(?<!\d)(0?[1-9]|1[0-2])[-/.](0?[1-9]|[12]\d|3[01])[-/.](?:19)?(\d\d)(?!\d)")

def day_of(title, y):
    """Datum im Titel – nur wenn das Jahr zum Katalogjahr passt."""
    m = ISO.search(title); p = (int(m[1]), int(m[2]), int(m[3])) if m else None
    if not p:
        m = US.search(title); p = (1900 + int(m[3]), int(m[1]), int(m[2])) if m else None
    try: return date(*p) if p and p[0] == y else None
    except ValueError: return None

def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f: json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))

def main():
    cat = json.load(open(os.path.join(ROOT, "catalog.json"), encoding="utf-8"))
    for d in ("years", "days"): shutil.rmtree(os.path.join(OUT, d), ignore_errors=True)
    n, days = 0, {}
    for y in sorted(k for k in cat if k.isdigit()):
        seen, out = set(), {}
        for k, l in cat[y].items():
            out[k] = []
            for t in l:
                if t["id"] in seen: continue   # dieselbe Datei nicht zweimal im selben Jahr
                seen.add(t["id"]); n += 1; out[k].append(t); d = day_of(t["title"], int(y))
                if d: days.setdefault(d.strftime("%m-%d"), {})[t["id"]] = {**t, "station": y, "date": d.isoformat()}
        dump(os.path.join(OUT, "years", y + ".json"), out)
    d0 = date(2024, 1, 1)
    for i in range(366):
        d = d0 + timedelta(i); got = dict(days.get(d.strftime("%m-%d"), {}))
        for w in (1, 2, 3, 4, 5):   # ruhige Tage: Nachbartage dazu, bis mindestens 6 Aufnahmen da sind
            if len(got) >= 6: break
            for s in (-w, w): got.update(days.get((d + timedelta(s)).strftime("%m-%d"), {}))
        dump(os.path.join(OUT, "days", d.strftime("%m-%d") + ".json"), sorted(got.values(), key=lambda t: t["date"]))
    dump(os.path.join(OUT, "index.json"), {"n": n, "updated": (cat.get("_meta") or {}).get("updated")})
    print(n, "Aufnahmen,", sum(map(len, days.values())), "mit Tagesdatum")

if __name__ == "__main__": main()
