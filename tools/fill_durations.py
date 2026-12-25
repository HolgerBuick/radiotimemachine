#!/usr/bin/env python3
"""Trägt die Spieldauer (Feld "d", ganze Sekunden) in catalog.json / specials.json / moments.json ein.

Die App braucht sie für die Sendeuhr: Jeder Sender ist eine Endlos-Playlist, und aus Uhrzeit und
Spieldauern ergibt sich, welche Aufnahme gerade an welcher Stelle läuft.
  archive.org: Metadaten ("length") · Wikimedia: API (duration) · Library of Congress: MP3-Kopf + Dateigröße

  python3 tools/fill_durations.py             # nur fehlende
"""
import argparse, json, os, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from resolve_direct import ROOT, tracks_of

UA = {"User-Agent": "radiozeitmaschine/1.0 (duration builder)"}
NAMES = ("catalog.json", "specials.json", "moments.json")

def fetch(url, headers=None, n=None):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={**UA, **(headers or {})}), timeout=30) as r:
                return r.read(n) if n else r.read(), r.headers
        except Exception as e:
            if getattr(e, "code", 0) in (403, 404): return None, None
            time.sleep(1.5 * (k + 1))
    return None, None

def secs(v):
    try:
        s = 0.0
        for p in str(v).split(":"): s = s * 60 + float(p)
        return s
    except ValueError: return 0

def ia_split(url):
    ident, _, name = url.split("/download/", 1)[1].partition("/")
    return ident, urllib.parse.unquote(name)

def ia_item(ident, ts):
    raw, _ = fetch(f"https://archive.org/metadata/{urllib.parse.quote(ident)}/files")
    if not raw: return
    files = {f.get("name"): f for f in json.loads(raw).get("result") or []}
    for t in ts:
        f = files.get(ia_split(t["url"])[1])
        if not f: continue
        d = secs(f.get("length") or 0) or secs((files.get(f.get("original")) or {}).get("length") or 0)
        if d >= 1: t["d"] = round(d)
        elif t["url"].lower().endswith(".mp3"): mp3_one([t])   # Archiv nennt keine Länge: aus MP3-Kopf und Dateigröße rechnen

BR1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]   # MPEG1 Layer III
BR2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]       # MPEG2/2.5 Layer III
def mp3_secs(b, total):
    off = 0
    if b[:3] == b"ID3": off = 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9])
    for i in range(off, len(b) - 200):
        if b[i] != 0xFF or b[i + 1] & 0xE0 != 0xE0: continue
        ver, layer, bi, si = b[i + 1] >> 3 & 3, b[i + 1] >> 1 & 3, b[i + 2] >> 4, b[i + 2] >> 2 & 3
        if ver == 1 or layer != 1 or bi in (0, 15) or si == 3: continue
        rate = [44100, 48000, 32000][si] // (1 if ver == 3 else 2 if ver == 2 else 4)
        for tag in (b"Xing", b"Info"):
            k = b.find(tag, i, i + 60)
            if k > 0 and b[k + 7] & 1: return int.from_bytes(b[k + 8:k + 12], "big") * (1152 if ver == 3 else 576) / rate
        return (total - i) * 8 / ((BR1 if ver == 3 else BR2)[bi] * 1000)
    return 0

def mp3_one(ts):
    b, h = fetch(ts[0]["url"], {"Range": "bytes=0-65535"}, 65536)
    if not b: return
    d = mp3_secs(b, int((h.get("Content-Range") or "/0").split("/")[-1] or 0) or int(h.get("Content-Length") or 0))
    if d >= 1:
        for t in ts: t["d"] = round(d)

def commons(ts):
    by = {}
    for t in ts: by.setdefault(t["id"][3:].replace("_", " "), []).append(t)
    names = list(by)
    for i in range(0, len(names), 40):
        q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "size", "titles": "|".join(names[i:i + 40])})
        raw, _ = fetch("https://commons.wikimedia.org/w/api.php?" + q)
        for p in (json.loads(raw)["query"]["pages"].values() if raw else []):
            d = (p.get("imageinfo") or [{}])[0].get("duration") or 0
            for t in by.get(p.get("title"), []):
                if d >= 1: t["d"] = round(d)
        time.sleep(1)

def main():
    p = argparse.ArgumentParser(); p.add_argument("--workers", type=int, default=24); p.add_argument("--max-seconds", type=int, default=1500); a = p.parse_args()
    data = {n: json.load(open(os.path.join(ROOT, n), encoding="utf-8")) for n in NAMES if os.path.exists(os.path.join(ROOT, n))}
    allt = [t for n, d in data.items() for t in tracks_of(n, d)]
    todo = [t for t in allt if not t.get("d")]
    ia, loc = {}, {}
    for t in todo:
        if "archive.org/download/" in t["url"]: ia.setdefault(ia_split(t["url"])[0], []).append(t)
        elif "loc.gov" in t["url"]: loc.setdefault(t["url"], []).append(t)
    print(f"{len(todo)} ohne Dauer: {len(ia)} archive.org-Einträge, {len(loc)} LoC-Dateien", flush=True)
    end, n = time.time() + a.max_seconds, [0]
    def run(f, *x):
        if time.time() > end: return
        try: f(*x)
        except Exception as e: print("Fehler", str(x[0])[:60], str(e)[:80], file=sys.stderr)
        n[0] += 1
        if n[0] % 1000 == 0: print(n[0], flush=True)
    run(commons, [t for t in todo if t["id"].startswith("wc:")])
    with ThreadPoolExecutor(a.workers) as ex, ThreadPoolExecutor(6) as ex2:
        for k, v in ia.items(): ex.submit(run, ia_item, k, v)
        for v in loc.values(): ex2.submit(run, mp3_one, v)
    for name, d in data.items():
        kw = {"indent": 0, "sort_keys": True} if name == "catalog.json" else {"indent": 1}
        json.dump(d, open(os.path.join(ROOT, name), "w", encoding="utf-8"), ensure_ascii=False, **kw)
        ts = list(tracks_of(name, d)); print(f"{name}: {sum(1 for t in ts if t.get('d'))}/{len(ts)} mit Dauer", flush=True)

if __name__ == "__main__": main()
