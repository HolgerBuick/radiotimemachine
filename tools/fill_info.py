#!/usr/bin/env python3
"""Holt Sprache, Urheber und Kurzbeschreibung der archive.org-Aufnahmen (gebündelt über die Suche).

  lang  Sprachkürzel (de, en, fr …) – nur, wenn noch keines eingetragen ist
  c     Sprecher/Interpret laut Archiv ("" = geprüft, nichts vorhanden)
  x     Kurzbeschreibung, höchstens 260 Zeichen
Nicht mehr auffindbare Einträge werden nur gemeldet, nicht gelöscht.

  python3 tools/fill_info.py            # nur neue Einträge
"""
import argparse, collections, html, json, os, re, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CODES = {"de": "ger deu de german deutsch", "en": "eng en english en-us en-gb", "fr": "fre fra fr french français", "es": "spa es spanish español", "it": "ita it italian italiano",
  "ru": "rus ru russian", "ar": "ara ar arabic", "pl": "pol pl polish polski", "sv": "swe sv swedish svenska", "da": "dan da danish", "no": "nor no nob norwegian", "fi": "fin fi finnish",
  "nl": "dut nld nl dutch", "pt": "por pt portuguese", "ja": "jpn ja japanese", "zh": "chi zho zh chinese mandarin", "hu": "hun hu hungarian", "cs": "cze ces cs czech", "el": "gre ell el greek",
  "tr": "tur tr turkish", "he": "heb he hebrew", "yi": "yid yi yiddish", "uk": "ukr uk ukrainian", "hi": "hin hi hindi", "bn": "ben bn bengali", "ta": "tam ta tamil", "la": "lat la latin",
  "ro": "rum ron ro romanian", "sr": "srp scc sr serbian", "hr": "hrv scr hr croatian", "ko": "kor ko korean", "fa": "per fas fa persian", "ur": "urd ur urdu", "bg": "bul bg bulgarian", "lt": "lit lt lithuanian"}
CODE = {w: k for k, v in CODES.items() for w in v.split()}
one = lambda v: ", ".join(map(str, v)) if isinstance(v, list) else str(v or "")

def lang(v):
    got = [CODE.get(w.strip().lower(), "") for w in re.split(r"[;,/&]|\band\b", one(v)) if w.strip()]
    return "" if not got or "" in got else got[0] if len(set(got)) == 1 else "de" if "de" in got else ""

def clean(v, n):
    s = html.unescape(re.sub(r"<[^>]+>", " ", html.unescape(one(v)))); s = re.sub(r"https?://\S+|www\.\S+", "", s); s = re.sub(r"\s+", " ", s).strip(" -–·,;:")
    if len(s) <= n: return s
    cut = s[:n]; p = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
    return cut[:p + 1] if p > n * .5 else cut[:cut.rfind(" ")] + " …"

def ask(ids):
    p = urllib.parse.urlencode({"q": "identifier:(" + " OR ".join(f'"{i}"' for i in ids) + ")", "fl[]": ["identifier", "language", "creator", "description"], "rows": 100, "output": "json"}, doseq=True)
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request("https://archive.org/advancedsearch.php?" + p, headers={"User-Agent": "radiozeitmaschine/1.0 (info builder)"}), timeout=20) as r:
                return {d["identifier"]: d for d in json.load(r)["response"]["docs"]}
        except Exception: time.sleep(1 + 2 * k)
    return None

def main():
    a = argparse.ArgumentParser(); a.add_argument("--seconds", type=int, default=600); a = a.parse_args()
    path = os.path.join(ROOT, "catalog.json"); cat = json.load(open(path, encoding="utf-8")); by = collections.defaultdict(list)
    for y in cat:
        if y.isdigit():
            for l in cat[y].values():
                for t in l:
                    if "/download/" in t["url"] and "c" not in t: by[urllib.parse.unquote(t["url"].split("/download/", 1)[1].split("/")[0])].append(t)
    ids = sorted(by); B = []; size = 9999
    for i in ids:   # das Archiv lehnt zu lange Anfragen ab: höchstens 40 Kennungen und rund 1300 Zeichen
        if size + len(i) + 6 > 1300 or len(B[-1]) >= 40: B.append([]); size = 0
        B[-1].append(i); size += len(i) + 6
    t0 = time.time(); miss, err, ok = [], 0, 0
    with ThreadPoolExecutor(4) as ex:
        for b, got in zip(B, ex.map(lambda b: ask(b) if time.time() - t0 < a.seconds else None, B)):
            if got is None: err += 1; continue
            for i in b:
                d = got.get(i)
                if not d: miss.append(i); continue
                ok += 1; L = lang(d.get("language")); c = clean(d.get("creator"), 80); x = clean(d.get("description"), 260)
                for t in by[i]:
                    if not t.get("lang") and L: t["lang"] = L
                    t["c"] = c
                    if len(x) > 24 and x.lower() != t["title"].lower(): t["x"] = x
    with open(path, "w", encoding="utf-8") as f: json.dump(cat, f, ensure_ascii=False, indent=0, sort_keys=True)
    print(f"{ok} ergänzt, {err} Abfragen offen, {len(miss)} nicht (mehr) in der Suche"); print("\n".join(miss[:400]))

if __name__ == "__main__": main()
