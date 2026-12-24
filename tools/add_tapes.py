#!/usr/bin/env python3
"""Privatmitschnitte deutscher Nachrichtensendungen 1987–1990 (archive.org, „german public radio“): jede Bandseite wird ein eigener Eintrag im Katalog.
  python3 tools/add_tapes.py      danach resolve_direct.py und split_catalog.py"""
import argparse, json, os, re, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fill_durations import fetch, secs, ROOT
OK = {12: "02-04", 13: "", 19: "", 28: "", 43: "", 45: "", 65: "10-03"}   # Tippfehler in den Dateinamen: falsches Datum berichtigen oder weglassen
def side(s): m = re.search(r"\b([ABab])x?(?:\s*cut|\s*sturm|\s*\d)?$", s); return f", Seite {m[1].upper()}" if m else ""
def einheit(n):
    m = re.match(r"1[89]90 (\w+?)(?: (\d\d)-(\d\d))?(?= |$)", n); b = m[1]; md = (m[2] or "") + "-" + (m[3] or "") if m[2] else ""
    if b.isdigit(): md = OK.get(int(b), md); b = f", Band {int(b)}"
    else: b = ""
    extra = "Tag der Deutschen Einheit" if "Tag der deutschen" in n else "Saarland-Wahl" if "saar" in n else "Gorbatschow stimmt der Einheit zu" if "Gorbi sagt" in n else "Währungsunion" if "Stunde Null" in n else "NATO-Gipfel" if "nato" in n else ""
    return "1990", "Der Weg zur Deutschen Einheit" + (f": {extra}" if extra else "") + b + (", Seite A" if "halt's Maul a" in n else side(n)) + (f" · {md[3:]}.{md[:2]}.1990" if md else "")
def mauer(n):
    if "Caucescous" in n: return "1989", "Das Ende der Ceaușescus: Nachrichten aus Rumänien" + side(n)
    if "Mein 11" in n: return "1989", "Fall der Mauer: 11. November 1989" + side(n)
    m = re.match(r"1989-(\d\d) Fall der Mauer (\d\d) (?:([abx1])\b)?(.*)", n); d = re.search(r"(\d\d)-(1[12])", m[4]); s = {"a": "A", "1": "A", "b": "B", "x": "C"}.get(m[3], "")
    return "1989", f"Fall der Mauer: {'November' if m[1] == '11' else 'Dezember'} 1989, Band {int(m[2])}" + (f", Seite {s}" if s else "") + (f" · {d[1]}.{d[2]}.1989" if d else "")
def china(n):
    m = re.match(r"(\d\d)", n); return "1989", f"China im Wandel{': Das Massaker vom 4. Juni' if 'Bloody' in n else ''}, Band {int(m[1])}" + (re.search(r"\b([ABab])\b", n[2:]) and f", Seite {re.search(r'\b([ABab])\b', n[2:])[1].upper()}" or "")
def gorbi(n):
    y = n[:4]; b = re.match(r"\d{4} Gorbatschow (?:In China )?(\d\d)\b", n) if "Deutschland" not in n else None; x = "Abrüstungsvertrag in Washington" if "Washington" in n else "in China" if "In China" in n else "in Deutschland, Juni 1989" if "in Deutschland" in n else "Honecker tritt ab" if "Honni" in n else "Zurück zu Lenin" if "Lenin" in n else ""
    s = re.search(r"\b([abc])(x?)\b(?: Zur| Hon|$)", n); return y, "Gorbatschow" + (f" {x}" if x.startswith("in ") else f": {x}" if x else " in den Nachrichten") + (f", Band {int(b[1])}" if b else "") + (f", Seite {s[1].upper()}{' (2)' if s[2] else ''}" if s else "") + (f" ({y})" if y not in x else "")
SRC = {"WegZurDeutschenEinheit": einheit, "198911FallDerMauer02A": mauer, "chinaimwandel": china, "1988Gorbatschow12A": gorbi}
def main():
    p = argparse.ArgumentParser(); p.add_argument("--show", action="store_true"); a = p.parse_args(); path = os.path.join(ROOT, "catalog.json"); C = json.load(open(path, encoding="utf-8")); n = 0
    old = {t["url"]: t for y in C if y.isdigit() for l in C[y].values() for t in l if any(i in t["id"] for i in SRC)}
    for i, f in SRC.items():
        used = set()
        for x in json.loads(fetch(f"https://archive.org/metadata/{i}/files")[0])["result"]:
            if not x["name"].lower().endswith(".mp3") or "30 in Deutschland" in x["name"]: continue   # doppelt vorhanden
            y, t = f(x["name"][:-4]); d = round(secs(x.get("length") or 0)); k = 2; base = t
            while t in used: head, _, tail = base.partition(" · "); t = f"{head} ({k})" + (f" · {tail}" if tail else ""); k += 1
            used.add(t); url = f"https://archive.org/download/{i}/{urllib.parse.quote(x['name'])}"
            if a.show: print(y, d // 60, x["name"][:50].ljust(52), t)
            if url in old: old[url]["title"] = t; old[url]["g"] = 1; continue
            C[y].setdefault("nachrichten", []).append({"id": f"ia:{i}/{x['name']}", "title": t, "url": url, "source": f"https://archive.org/details/{i}", "license": "unklar", "lang": "de", "g": 1, "d": d, "c": "Deutscher Rundfunk"}); n += 1
    print(n, "Bandseiten neu")
    if not a.show: json.dump(C, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
if __name__ == "__main__": main()
