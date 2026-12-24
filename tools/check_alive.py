#!/usr/bin/env python3
"""Prüft und repariert: Sind die archive.org-Aufnahmen noch abrufbar (gelöscht, gesperrt, Tondatei privat)?
„access-restricted“ allein heißt meist nur „nicht herunterladbar“ (stream_only) – das spielt die App ganz normal.

Ist nur die Tondatei gesperrt oder umbenannt, wird eine freie Fassung gleicher Länge aus demselben Eintrag genommen (nur Tondateien, nie Videos).
Nicht abrufbare Aufnahmen bleiben in catalog.json, bekommen aber "gone": 1 und werden beim Aufteilen übersprungen. Kommt eine
Aufnahme zurück, verschwindet die Markierung beim nächsten Lauf. Bei Netzfehlern wird nichts geändert.

  python3 tools/check_alive.py [--dry]
"""
import argparse, collections, json, os, random, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def get(url, tries=3):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "radiozeitmaschine/1.0 (link check)"}), timeout=25) as r: return json.load(r)
        except Exception: time.sleep(1 + 2 * k)
    return None

def batch(ids):   # → {Kennung: gesperrt?} oder None bei Netzfehler
    q = "identifier:(" + " OR ".join(f'"{i}"' for i in ids) + ")"
    j = get("https://archive.org/advancedsearch.php?" + urllib.parse.urlencode({"q": q, "fl[]": ["identifier", "access-restricted-item"], "rows": 100, "output": "json"}, doseq=True))
    return None if j is None or "response" not in j else {d["identifier"]: str(d.get("access-restricted-item", "")).lower() == "true" for d in j["response"]["docs"]}

def secs(f):
    try: return sum(float(x) * 60 ** k for k, x in enumerate(reversed(str(f.get("length") or 0).split(":"))))
    except ValueError: return 0

def lost(i, t):   # fehlende oder gesperrte Teile einer mehrteiligen Aufnahme entfernen
    m = get("https://archive.org/metadata/" + urllib.parse.quote(i)); ok = {f["name"] for f in (m or {}).get("files", []) if str(f.get("private", "")).lower() != "true"}
    if not ok: return 0
    keep = [p for p in t["parts"] if p[0] in ok]; n = len(t["parts"]) - len(keep)
    if n: t["parts"] = keep
    if len(keep) < 2: t.pop("parts")
    return n

def state(i, name, d=0):   # Einzelprüfung → ("", None) abrufbar, sonst (Grund, Ersatzdatei oder None); None bei Netzfehler
    m = get("https://archive.org/metadata/" + urllib.parse.quote(i))
    if m is None: return None
    if not m: return "gelöscht", None
    if m.get("is_dark"): return "gesperrt", None
    F = m.get("files", []); f = next((f for f in F if f["name"] == name), None); private = lambda f: str(f.get("private", "")).lower() == "true"
    if f and not private(f): return "", None
    want = (f and secs(f)) or d; ORDER = ("mp3", "m4a", "ogg")   # nur Ton: Videos verbrauchen zu viel Datenvolumen
    alt = [g for g in F if g["name"].lower().endswith(ORDER) and not private(g) and want and abs(secs(g) - want) < max(5, want * .02)]
    alt.sort(key=lambda g: (ORDER.index(g["name"].lower().rsplit(".", 1)[1]), int(g.get("size") or 0)))
    return "Datei privat" if f else "Datei fehlt", {"name": alt[0]["name"], "size": int(alt[0].get("size") or 0), "base": f"https://{m['server']}{m['dir']}/"} if alt and m.get("server") else None

def main():
    a = argparse.ArgumentParser(); a.add_argument("--dry", action="store_true"); a.add_argument("--sample", type=int, default=0, help="zusätzlich so viele zufällige Aufnahmen einzeln prüfen"); a = a.parse_args()
    docs = {f: json.load(open(os.path.join(ROOT, f), encoding="utf-8")) for f in ("catalog.json", "specials.json", "moments.json")}; by = collections.defaultdict(list)
    cat, spec, mom = docs.values()
    L = [(t, y) for y in cat if y.isdigit() for l in cat[y].values() for t in l] + [(t, k) for k, s in spec.items() for t in s["tracks"]] + [(t, m["id"]) for m in mom["moments"] for t in m["tracks"]]
    for t, y in L:
        if "archive.org/download/" in t["url"]:
            i, _, name = t["url"].split("/download/", 1)[1].partition("/"); by[urllib.parse.unquote(i)].append((urllib.parse.unquote(name), t, y))
    B, size = [], 9999
    for i in sorted(by):
        if size + len(i) + 6 > 1300 or len(B[-1]) >= 40: B.append([]); size = 0
        B[-1].append(i); size += len(i) + 6
    sus, fine, err = [], [], 0
    with ThreadPoolExecutor(8) as ex:
        for b, got in zip(B, ex.map(batch, B)):
            if got is None: err += 1; continue
            for i in b: (fine if got.get(i) is False else sus).append(i)
        print(f"{len(by)} Kennungen, {len(sus)} auffällig, {err} Anfragen fehlgeschlagen"); random.shuffle(fine)
        jobs = [(i, n, t, y) for i in sus + fine[:a.sample] for n, t, y in by[i]] + [(i, n, t, y) for i in fine[a.sample:] for n, t, y in by[i] if t.get("gone")]
        why = collections.Counter(); new = 0
        for (i, n, t, y), s in zip(jobs, ex.map(lambda j: state(j[0], j[1], j[2].get("d", 0)), jobs)):
            if s is None: why["Netzfehler"] += 1; continue
            s, alt = s; why[(s + (" → ersetzt" if alt else "")) or "abrufbar"] += 1
            if alt:
                q = urllib.parse.quote(alt["name"]); t["url"] = f"https://archive.org/download/{urllib.parse.quote(i)}/{q}"; t["u2"] = alt["base"] + q; t.pop("gone", None)
                print(" ", y, s, i, "→", alt["name"][-40:], f"{alt['size'] / 1e6:.0f} MB")
            elif s: new += not t.get("gone"); t["gone"] = 1; print(" ", y, s, i)
            else: t.pop("gone", None)
        P = [(i, t) for i in by for _, t, _ in by[i] if "parts" in t and not t.get("gone")]; print("fehlende Teile entfernt:", sum(ex.map(lambda x: lost(*x), P)) if not a.dry else "-", "in", len(P), "Folgen")
    print(dict(why), "neu markiert:", new)
    if new > len(by) * .05: sys.exit("Ungewöhnlich viele Ausfälle – wahrscheinlich eine Störung im Archiv, nichts gespeichert")
    if a.dry: return
    for f, d in docs.items():
        kw = {"indent": 0, "sort_keys": True} if f == "catalog.json" else {"indent": 1}
        json.dump(d, open(os.path.join(ROOT, f), "w", encoding="utf-8"), ensure_ascii=False, **kw)

if __name__ == "__main__": main()
