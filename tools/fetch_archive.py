#!/usr/bin/env python3
"""Laedt automatisch Audio vom Internet Archive, sortiert nach Jahr und Kategorie.

Beispiel:
  python3 tools/fetch_archive.py --years 1933-1945 --per-category 5
  python3 tools/fetch_archive.py --years 1969 --categories politik,geschichte --only-free

Ergebnis: audio/<jahr>/<kategorie>/<id>_<datei>.mp3  und  web/catalog.json
"""
import argparse, json, os, re, sys, time, urllib.parse, urllib.request

CATEGORIES = {  # Suchbegriffe fuer das Feld subject/title (Englisch + Deutsch)
    "politik": "(speech OR address OR rede OR ansprache OR congress OR parliament OR bundestag OR president OR chancellor)",
    "nachrichten": "(news OR newscast OR broadcast OR nachrichten OR wochenschau OR report)",
    "geschichte": "(historic OR history OR war OR krieg OR interview OR eyewitness OR documentary)",
    "kultur": "(radio drama OR hoerspiel OR commentary OR lecture OR vortrag OR kultur)",
}
UA = {"User-Agent": "radiotimemachine/0.1 (hobby project)"}

def get_json(url):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            time.sleep(2 ** i)
    raise RuntimeError("Fehler bei " + url)

def search(year, cat, rows):
    q = f"mediatype:audio AND date:[{year}-01-01 TO {year}-12-31] AND {CATEGORIES[cat]}"
    params = urllib.parse.urlencode({"q": q, "fl[]": ["identifier", "title", "licenseurl"],
                                     "sort[]": "downloads desc", "rows": rows * 3, "output": "json"}, doseq=True)
    return get_json("https://archive.org/advancedsearch.php?" + params)["response"]["docs"]

def is_free(doc):
    lic = (doc.get("licenseurl") or "").lower()
    return "publicdomain" in lic or "creativecommons" in lic

def pick_mp3(ident, max_mb):
    files = get_json(f"https://archive.org/metadata/{ident}").get("files", [])
    mp3 = [f for f in files if f.get("name", "").lower().endswith(".mp3") and f.get("source") != "derivative_sample"]
    mp3 = [f for f in mp3 if int(f.get("size", 0) or 0) <= max_mb * 1e6]
    return mp3[0]["name"] if mp3 else None

def download(url, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if os.path.exists(path): return
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r, open(path, "wb") as out:
        while chunk := r.read(1 << 16): out.write(chunk)

def parse_years(s):
    a, _, b = s.partition("-")
    return range(int(a), int(b or a) + 1)

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--years", required=True, help="z.B. 1950 oder 1933-1945")
    p.add_argument("--categories", default=",".join(CATEGORIES))
    p.add_argument("--per-category", type=int, default=5)
    p.add_argument("--max-mb", type=float, default=40)
    p.add_argument("--only-free", action="store_true", help="nur Public Domain / Creative Commons")
    p.add_argument("--no-download", action="store_true", help="nur Katalog, Dateien bleiben bei archive.org")
    a = p.parse_args()
    cat_path = os.path.join(os.path.dirname(__file__), "..", "web", "catalog.json")
    catalog = json.load(open(cat_path)) if os.path.exists(cat_path) else {}
    for y in parse_years(a.years):
        for cat in a.categories.split(","):
            items = catalog.setdefault(str(y), {}).setdefault(cat, [])
            have = {i["id"] for i in items}
            n = 0
            for d in search(y, cat, a.per_category):
                if n >= a.per_category: break
                ident = d["identifier"]
                if ident in have or (a.only_free and not is_free(d)): continue
                name = pick_mp3(ident, a.max_mb)
                if not name: continue
                remote = f"https://archive.org/download/{ident}/{urllib.parse.quote(name)}"
                local = f"audio/{y}/{cat}/{ident}_{re.sub(r'[^A-Za-z0-9._-]', '_', name)}"
                if not a.no_download:
                    download(remote, os.path.join(os.path.dirname(__file__), "..", local))
                items.append({"id": ident, "title": d.get("title", ident), "url": remote if a.no_download else "../" + local,
                              "source": "https://archive.org/details/" + ident, "license": d.get("licenseurl", "unbekannt")})
                n += 1
                print(f"{y} {cat}: {d.get('title', ident)}")
            json.dump(catalog, open(cat_path, "w"), ensure_ascii=False, indent=1)

if __name__ == "__main__":
    main()
