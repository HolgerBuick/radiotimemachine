#!/usr/bin/env python3
"""Löst archive.org-Links (https://archive.org/download/...) einmalig zur direkten Server-Adresse auf
und speichert sie als Feld "u2" in catalog.json / specials.json / moments.json.

Warum: archive.org braucht für die Weiterleitung oft 2–10 Sekunden, bevor überhaupt Ton kommt.
Die App spielt zuerst "u2" (sofort) und fällt bei einem Fehler auf den normalen Link zurück.

  python3 tools/resolve_direct.py            # nur fehlende auflösen
  python3 tools/resolve_direct.py --refresh  # alle neu auflösen
"""
import argparse, json, os, sys, threading, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "radiozeitmaschine/1.0 (link resolver)"}

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
OPENER = urllib.request.build_opener(NoRedirect)

def resolve(url):
    for _ in range(2):
        try:
            req = urllib.request.Request(url, headers=UA, method="HEAD")
            with OPENER.open(req, timeout=40) as r:
                return None   # keine Weiterleitung
        except urllib.error.HTTPError as e:
            if e.code in (301, 302, 303, 307, 308):
                loc = e.headers.get("Location", "")
                return loc if loc.startswith("https://") and ".archive.org/" in loc else None
            if e.code in (404, 403): return None
        except Exception:
            pass
    return None

def tracks_of(name, data):
    if name == "catalog.json":
        for y, d in data.items():
            if y.startswith("_"): continue
            for v in d.values(): yield from v
    elif name == "specials.json":
        for v in data.values(): yield from v.get("tracks", [])
    else:
        for m in data.get("moments", []): yield from m.get("tracks", [])

def main():
    p = argparse.ArgumentParser(); p.add_argument("--refresh", action="store_true"); p.add_argument("--workers", type=int, default=48)
    a = p.parse_args()
    for name in ("catalog.json", "specials.json", "moments.json"):
        path = os.path.join(ROOT, name)
        if not os.path.exists(path): continue
        data = json.load(open(path, encoding="utf-8"))
        todo = [t for t in tracks_of(name, data) if "archive.org/download/" in t.get("url", "") and (a.refresh or not t.get("u2"))]
        done, lock = [0], threading.Lock()
        def save():
            if name == "catalog.json": json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
            else: json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        def work(t):
            u = resolve(t["url"])
            with lock:
                if u: t["u2"] = u
                elif a.refresh: t.pop("u2", None)
                done[0] += 1
                if done[0] % 200 == 0: print(f"{name}: {done[0]}/{len(todo)}", flush=True)
                if done[0] % 500 == 0: save()   # Zwischenstand sichern
        with ThreadPoolExecutor(a.workers) as ex: list(ex.map(work, todo))
        save()
        print(f"{name}: {sum(1 for t in tracks_of(name, data) if t.get('u2'))} direkte Links", flush=True)
    print("Fertig")

if __name__ == "__main__": main()
