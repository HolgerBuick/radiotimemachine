#!/usr/bin/env python3
"""Ergänzt deutschsprachige Schellackplatten 1900–1930 aus dem Internet Archive, bis jedes Jahr genug Deutsches hat.

  python3 tools/add_records.py [--target 40] [--years 1900-1930] [--dry]
Gesprochenes (Rezitation, Vortrag, Humor, Szenen) hat Vorrang, dann Lieder und Couplets; Oper füllt nur auf. Höchstens zwei Platten je Künstler und Jahr.
Danach: resolve_direct, split_catalog, check_data.
"""
import argparse, collections, json, os, re, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from add_german import get, txt
from fill_info import ROOT, clean
LANG = "language:(German OR ger OR deu OR Deutsch)"
SPOKEN = re.compile(r"spoken|sprecher|schauspieler|rezitat|recitation|ansprache|monolog(?!.*(oper|wagner))|humorist|komiker|komik|sketch|parodie|parody|mundart|dialekt|genreszene|- vortrag|humorous|couplet|lach(lied|couplet)|bauchredner|tierimitat", re.I)
OPERA = re.compile(r"\boper\b|opera\b|\barie|\baria|wagner|verdi|mozart|puccini|bizet|gounod|meyerbeer|lohengrin|meistersinger|tannh|walk(ü|ue)re|siegfried|parsifal|oratori|symphon|sinfonie|sonat|quartett op", re.I)
SONG = re.compile(r"vortragslied|wiener lied|volkslied|schlager|operette|marsch|patriot|soldat|walzer|tanz|foxtrot|kinderlied|weihnacht|kabarett|chanson|lied\b", re.I)
SKIP = re.compile(r"lesung|librivox|h(ö|oe)rbuch|lighter side|recital|collection|sammlung|compil|complete|\bCD\b|\bvol\b|side [ab]\b|SLUB|discophilia|preiser|lebendige verg|festival|sound recordings|j(ü|ue)dische k(ü|ue)nstler|singt lieder|podcast|remaster(ed)? album|\bLP\b|riesenverbrechen|socialist party|goo goo", re.I)
GERMAN = re.compile(r"[äöüß]|\b(der|die|das|dem|den|des|ein|eine|einen|einer|und|ich|ist|im|am|vom|zum|zur|mit|mein|meine|meiner|dein|deine|du|wir|sie|er|es|auf|für|von|in der|an der|nur|nicht|wenn|wo|was|wie|hab|bin|lied|liebe|lieder|marsch|walzer|gruss|heimat|mädel|wien|rhein|berlin|nacht|abend|herz)\b|(lied|marsch|walzer|l(ä|ae)ndler|st(ä|ae)ndchen|mädel|tanz|traum|glocken)\b", re.I)
SPEECH = re.compile(r"funkprolog|einweihung|rundfunk|\brede\b|ansprache|grundstein|sendestelle", re.I)
CODE = r"(?=[\w./-]*\d)[A-Za-z&.]{0,4}[-. ]?\d[\w./-]*"

def title(d):
    t = re.sub(r"[_\s]+", " ", txt(d.get("title"))).strip(); c = txt(d.get("creator"))
    t = re.sub(rf"^(?:{CODE}\s+)+(?=\S)", "", t); t = re.sub(rf"(?:\s+(?:Polydor|Odeon|Vox|Gramm?ophone?|G&T|Homocord|Parlophon|Path(?:é|e))?\s*{CODE})+(\s+x)?$", "", t)
    m = re.match(r"([^-–]{3,40}?)\s+[-–]\s+(.{4,})$", t)
    if m and any(len(w) > 3 and w.lower() in c.lower() for w in re.findall(r"\w+", m[1])): t = m[2]   # Künstler steht schon im eigenen Feld
    return re.sub(r"\s+(P|Vx|Op|Ax?|ar)$", "", t.strip(" -–,."))[:110]

def grade(d):
    s = " ".join(txt(d.get(k)) for k in ("title", "creator", "subject"))
    if SKIP.search(s) or re.search(r"\bfake\b", s, re.I): return 0
    t = title(d)
    if SPEECH.search(t) and not OPERA.search(s) and "sopran" not in s.lower(): return 4
    if re.search(r"\d{3}|\b(EPH?|EH|rpm)\b|:$", t) or re.search(r"\w{24}|[a-zäöü][A-ZÄÖÜ]", t): return 0
    if OPERA.search(s): return 3 if re.search(r"spoken|sprecher|schauspieler|rezitat", s, re.I) else 1
    if SPOKEN.search(s): return 3
    if not GERMAN.search(t): return 0
    return 2 if SONG.search(s) else 1.5

def item(y, r, d):
    ident = d["identifier"]; m = get("https://archive.org/metadata/" + urllib.parse.quote(ident))
    if not m or m.get("is_dark") or (m.get("metadata") or {}).get("access-restricted-item"): return None
    def secs(v):
        s = 0.0
        try:
            for p in str(v).split(":"): s = s * 60 + float(p)
        except ValueError: return 0
        return s
    fs = [(f["name"], secs(f.get("length") or 0)) for f in m.get("files", []) if f.get("name", "").lower().endswith(".mp3") and f.get("private") != "true" and 0 < int(f.get("size") or 0) < 30e6]
    if not 1 <= len(fs) <= 3 or not 40 <= fs[0][1] <= 600: return None
    n, L = fs[0]; q = urllib.parse.quote(n)
    e = {"id": "ia:" + ident, "title": f"{title(d)} (Schellack {y})", "url": f"https://archive.org/download/{ident}/{q}", "source": "https://archive.org/details/" + ident,
         "license": d.get("licenseurl") or "unklar", "lang": "de", "d": round(L), "c": clean(re.sub(r"\s*\[i\.e\.,[^\]]*\]", "", txt(d.get("creator"))), 80)}
    if m.get("d1") and m.get("dir"): e["u2"] = f"https://{m['d1']}{m['dir']}/{q}"
    x = clean((m.get("metadata") or {}).get("description"), 260)
    if len(x) > 24: e["x"] = x
    k = re.match(rf"({y})-(\d\d)-(\d\d)", txt(d.get("date")))
    if k and k[3] not in ("01", "15") and k[0][5:] != "12-31": e["date"] = k[0]   # der 1., der 15. und Silvester sind meist nur geschätzt
    return e

def main():
    a = argparse.ArgumentParser(); a.add_argument("--target", type=int, default=32); a.add_argument("--years", default="1900-1930"); a.add_argument("--dry", action="store_true"); a = a.parse_args()
    y0, y1 = map(int, a.years.split("-")); path = os.path.join(ROOT, "catalog.json"); cat = json.load(open(path, encoding="utf-8"))
    norm = lambda s: re.sub(r"\W+", "", re.sub(r"\(.*?\)", "", s).lower())
    every = [(y, t) for y in cat if y.isdigit() for l in cat[y].values() for t in l]; have = {t["id"] for _, t in every}; names = {(y, norm(t["title"])) for y, t in every}
    q = lambda y: "https://archive.org/advancedsearch.php?" + urllib.parse.urlencode({"q": f"mediatype:audio AND {LANG} AND date:[{y}-01-01 TO {y}-12-31]", "fl[]": ["identifier", "title", "date", "creator", "subject", "licenseurl", "downloads"], "rows": 1000, "sort[]": "downloads desc", "output": "json"}, doseq=True)
    years = list(range(y0, y1 + 1)); new = collections.Counter()
    with ThreadPoolExecutor(5) as ex: found = dict(zip(years, ex.map(lambda y: ((get(q(y)) or {}).get("response") or {}).get("docs", []), years)))
    def fill(y):
        need = a.target - sum(t.get("lang") == "de" for l in cat.get(str(y), {}).values() for t in l); C = []; who = collections.Counter(); seen = set(); opera = 0
        for r, d in sorted(((grade(d), d) for d in found[y]), key=lambda x: (-x[0], -int(x[1].get("downloads") or 0))):
            t = title(d); w = re.split(r" - |;|,", txt(d.get("creator")))[0].strip().lower()
            if not r or len(norm(t)) < 4 or "ia:" + d["identifier"] in have or (str(y), norm(t)) in names or norm(t) in seen or (re.search(r"(?<!\d)(19\d\d|20\d\d)(?!\d)", t) and str(y) not in t): continue
            if who[w] >= (4 if r >= 3 else 2) or (r == 1 and opera >= max(4, need // 4)): continue
            who[w] += 1; opera += r == 1; seen.add(norm(t)); C.append((r, d))
        if a.dry: return y, [(r, {"title": title(d), "c": txt(d.get("creator"))[:40], "date": txt(d.get("date"))[:10]}) for r, d in C[:max(0, need)]]
        C = C[:max(0, need) + 6]; return y, [(r, e) for (r, _), e in zip(C, pool.map(lambda x: item(y, *x), C)) if e][:max(0, need)]
    def save():
        with open(path, "w", encoding="utf-8") as f: json.dump(cat, f, ensure_ascii=False, indent=0, sort_keys=True)
    with ThreadPoolExecutor(10) as pool, ThreadPoolExecutor(3) as ex:
        for y, out in ex.map(fill, years):
            new[y] = len(out); print(y, "+%d" % len(out), "gesprochen/heiter %d" % sum(r >= 3 for r, _ in out), flush=True)
            if a.dry: [print("   ", r, e["date"], e["title"][:70], "|", e["c"]) for r, e in out[:: max(1, len(out) // 5)]]
            else: [cat.setdefault(str(y), {}).setdefault("geschichte" if r == 4 else "kultur", []).append(e) for r, e in out]; save()
    print("neu:", sum(new.values()))

if __name__ == "__main__": main()
