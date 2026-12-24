#!/usr/bin/env python3
"""Mehrteilige deutsche Aufnahmen (Hörspiele, Features, Reden): Der Katalog kannte bisher nur eine Datei je Archiveintrag.
Trägt bei Fortsetzungen die ganze Reihe als "parts": [[Datei, Sekunden], …] ein; die App spielt sie nacheinander auf demselben Sender.

  python3 tools/add_parts.py            # alle deutschen Einträge prüfen, die noch nicht geprüft sind
  python3 tools/add_parts.py --cache F  # Dateilisten in F zwischenspeichern
Danach tools/split_catalog.py ausführen.
"""
import argparse, json, os, re, sys, urllib.parse
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fill_durations import fetch, secs, ROOT
from split_catalog import true_lang, MUS, DE
MUSIC = re.compile(r"glocken|platzkonzert|lieder|schlager|märsche|tanz|chor\b|klavier|gesang|punk|funk\b|rock\b|disco|flac|remaster|edition cd|operette|dreigroschenoper|hansa 30|hänssler|bonus|trilha|christus", re.I)
NOT = re.compile(r"himmler|goebbels|hitler|zündel|zundel|burg,|wilfred|yatharth|nazi connection|triebtäter|when i die|still bill|^i am$|marsch der fussball|swf2 68ff|weg zur deutschen einheit|china im wandel|in nachrichten und kommentaren|gorbatschow|fall der mauer|spiegel der nachrichten|ansprachen 1900|vitaphone", re.I)   # keine Großsammlungen aus dieser Ecke nachladen (Vorhandenes bleibt)

def series(fs):
    """Dateien [(Name, Sekunden)] in Teil-Reihenfolge, wenn eine durchlaufende Nummer im Namen steht; sonst None (Sammlung oder Zweitfassung)."""
    n = len(fs); nums = [[int(x) for x in re.findall(r"\d+", f[0].rsplit(".", 1)[0]) if len(x) < 6] for f in fs]
    if n < 2 or n > 80 or len({len(x) for x in nums}) > 1 and min(map(len, nums)) == 0: return None
    for j in range(min(map(len, nums))):
        col = [x[j] for x in nums]
        if len(set(col)) < n: continue
        if n < 10 and sorted(col) == [10 * i + n for i in range(1, n + 1)]: pass          # „_14, _24, _34, _44“ = Teil 1 bis 4 von 4
        elif min(col) == 101 and max(col) < 1000 and all(c % 100 for c in col) and sorted({c // 100 for c in col}) == list(range(1, max(col) // 100 + 1)): pass   # Akt und Szene: 101, 102, 201 …
        elif min(col) > 1 and min(col) not in (101, 1001): continue                       # beginnt nicht bei Teil 0/1: Jahreszahlen o. Ä.
        elif max(col) - min(col) > 1.35 * n + 1: continue
        return [f for _, f in sorted(zip(col, fs), key=lambda q: q[0])]
    for j in range(min(map(len, nums)) - 1):   # Seite/Akt + Nummer: 1-01, 1-02, 2-01 …
        col = [(x[j], x[j + 1]) for x in nums]
        if len(set(col)) == n and min(col)[0] in (0, 1) and min(col)[1] in (0, 1) and max(c[0] for c in col) <= 12: return [f for _, f in sorted(zip(col, fs), key=lambda q: q[0])]
    ab = [re.fullmatch(r"(.*?)[ _-]*(?:seite|side|teil)?[ _-]*([ab])", f[0].rsplit(".", 1)[0], re.I) for f in fs]
    if n == 2 and all(ab) and ab[0][1].lower() == ab[1][1].lower(): return sorted(fs, key=lambda f: f[0].lower())
    return None

def main():
    p = argparse.ArgumentParser(); p.add_argument("--cache"); p.add_argument("--show", action="store_true"); a = p.parse_args()
    path = os.path.join(ROOT, "catalog.json"); C = json.load(open(path, encoding="utf-8")); todo = []
    cache = json.load(open(a.cache)) if a.cache and os.path.exists(a.cache) else {}
    for y in C:
        if not y.isdigit() or int(y) < 1923: continue
        for k, l in C[y].items():
            for t in l:
                if t.get("gone") or "parts" in t or "/download/" not in t["url"] or not (t.get("g") or true_lang(t, y) == "de"): continue
                if MUSIC.search(t["title"]) or NOT.search(t["title"]) or not t.get("g") and MUS.search(t["title"]): continue
                todo.append((y, k, t))
    def files(i):
        if i in cache: return
        raw, _ = fetch(f"https://archive.org/metadata/{urllib.parse.quote(i)}/files")
        if raw: cache[i] = [(x["name"], x.get("length"), x.get("source"), x.get("original"), x.get("private"), x.get("format")) for x in json.loads(raw).get("result") or []]
    ident = lambda t: t["url"].split("/download/")[1].split("/")[0]
    with ThreadPoolExecutor(12) as ex: list(ex.map(files, {ident(t) for _, _, t in todo}))
    done = add = 0; h = 0.0; skipped = []
    for y, k, t in todo:
        i = ident(t); cur = urllib.parse.unquote(t["url"].split("/download/")[1].split("/", 1)[1])
        fs = [(f[0], round(secs(f[1]))) for f in cache.get(i, []) if f[0].lower().endswith(".mp3") and not re.search(r"_(64kb|vbr)\.mp3$", f[0]) and f[4] != "true" and secs(f[1]) >= 5]
        if len(fs) < 2: continue
        s = series(fs)
        if s and not t.get("g") and not (DE.search(t["title"]) and (k != "kultur" and sum(f[1] for f in s) / len(s) > 100 or sum(f[1] for f in s) / len(s) > 240 or re.search(r"teil|predigt|liest|gelesen|hörspiel", t["title"] + s[0][0], re.I))): s = None   # vermutlich Musik
        if not s or cur not in [f[0] for f in s]: skipped.append((y, t["title"][:60], len(fs), [f[0][:34] for f in fs[:3]])); continue
        t["parts"] = [list(f) for f in s]; done += 1; add += len(s) - 1; h += sum(f[1] for f in s) / 3600 - (t.get("d") or 0) / 3600
        if a.show: print("+", y, k, t["title"][:58], len(s), f"{sum(f[1] for f in s) / 3600:.1f} h", [f[0][-26:] for f in s[:3]])
    print(f"{done} Reihen, {add} weitere Teile, {h:.0f} Stunden dazu; {len(skipped)} Sammlungen/Zweitfassungen ausgelassen")
    if a.show: [print("-", *x) for x in skipped]; return
    if a.cache: json.dump(cache, open(a.cache, "w"))
    json.dump(C, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
if __name__ == "__main__": main()
