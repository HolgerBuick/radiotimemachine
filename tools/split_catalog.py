#!/usr/bin/env python3
"""Zerlegt catalog.json in kleine Dateien, damit die App nur lädt, was sie gerade braucht.

  data/years/1962.json   alle Aufnahmen eines Jahres (Kategorie → Liste)
  data/days/12-23.json   Aufnahmen, die an diesem Kalendertag entstanden („Heute vor … Jahren“)
  data/search.json       Titel, Urheber, Sprache je Jahr (für die Suche)
  data/index.json        Anzahl und Stand

catalog.json bleibt die Quelle; nach jeder Änderung daran dieses Skript ausführen.
"""
import json, os, re, shutil
from datetime import date, timedelta
import kurztexte   # deutsche Kurztexte aus kurztexte.txt
from block import blocked
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data")
ISO = re.compile(r"(?<!\d)(19\d\d)[-_. ]?(0[1-9]|1[0-2])[-_. ]?(0[1-9]|[12]\d|3[01])(?!\d)")
US = re.compile(r"(?<!\d)(0?[1-9]|1[0-2])[-/.](0?[1-9]|[12]\d|3[01])[-/.](?:19)?(\d\d)(?!\d)")

DMY = re.compile(r"(?<!\d)(0?[1-9]|[12]\d|3[01])[-.] ?(0?[1-9]|1[0-2])[-.] ?(19\d\d)(?!\d)")
def day_of(title, y, de=False):
    """Datum im Titel – nur wenn das Jahr zum Katalogjahr passt."""
    m = ISO.search(title); p = (int(m[1]), int(m[2]), int(m[3])) if m else None
    if not p:
        m = None if de else US.search(title); p = (1900 + int(m[3]), int(m[1]), int(m[2])) if m else None
    if not p or p[0] != y:   # 30.07.1966 / 30-07-1966
        m = DMY.search(title); p = (int(m[3]), int(m[2]), int(m[1])) if m else p
    try: return date(*p) if p and p[0] == y else None
    except ValueError: return None

DE = re.compile(r"\b(der|die|das|und|von|vom|zum|zur|mit|ein|eine|einen|einer|im|am|des|dem|den|nicht|ich|du|wir|sie|aus|für|auf|ist|sind|war|wurde|nach|bei|über|rede|reden|\w*lied\w*|marsch|walzer|hörspiel|rundfunk|sendung|nachrichten|reichs\w*|bundes\w*|deutsche\w*|kanzler|liebe\w*|mädel|nacht|stille?|mir|welt|herz\w*|orchester|gesang|folge|teil|jahre|zeit)\b|\w[äöüß]\w|(?<!yo)(?<=\w)(ung|keit|heit|schaft|lein|chen)\b", re.I)
EN = re.compile(r"\b(the|of|and|with|for|to|from|you|your|my|me|we|this|that|it|on|by|at|out|off|feature|lights?|caravan|club|dance|unscoped|upload|mix|dvd|cd|fm|live|news|show|speech|address|radio city|love|christmas|remaster\w*|edition|bonus|tracks?|single|reissue|soundtrack|session|sessions|lost|time|world|blues|soul|night|day|recorded|recordings?)\b", re.I)
ABOUT_DE = re.compile(r"\bgerman\b|hitler|goebbels|göring|goering|himmler|hindenburg|adenauer|brandt|ulbricht|honecker|vienna|berlin|wien|schiller|goethe|brecht|suffix|wochenschau", re.I)
def true_lang(t, y):
    """Viele Uploader geben die Sprache falsch an (englische Popmusik als „German“). Titel und Beschreibung entscheiden mit."""
    L, s = t.get("lang", ""), t["title"]; x = t.get("x", "")
    de, en = 3 * len(DE.findall(s)) + len(DE.findall(x)), 3 * len(EN.findall(s)) + len(EN.findall(x))
    if L == "de" and (re.search(r"[\u3040-\u30ff\u4e00-\u9fff]", s) or not de and len(x) > 60 and int(y) > 1945 and not ABOUT_DE.search(s + x)): return ""
    if L == "de" and en > de + 2 and not ABOUT_DE.search(s) and (EN.search(s) or not DE.search(s)) and (EN.search(s) or int(y) > 1945) and not re.search(r"lied\b", s) and not ("(Schellack" in s and DE.search(s)): return ""
    if not L and de > en + 5 and re.search(r"\b(der|die|das|und|nicht|ich|rede)\b", s, re.I): return "de"
    return L

MUS = re.compile(r"\b(orchestra|orchester|band|blues|jazz|songs?|sings?|album|single|live at|concert|konzert|symphon\w*|sinfonie|sonata|opera|aria|walzer|waltz|marsch|remaster\w*|soundtrack|flac|vinyl|lp|remix|guitar|piano|quartet\w*|trio|choir|chor|hymns?|lied|lieder|rock|disco|soul|punk|funk|reggae|bonus tracks?|music)\b", re.I)
HSP = re.compile(r"h(ö|oe)rspiel|\((SDR|SWF|NDR|WDR|BR|HR|SFB|RIAS|DRS|ORF|NWDR|SR|RB|Rundfunk der DDR)\b", re.I)
SHOW = re.compile(r"19\d\d-\d\d-\d\d|radio play|audio drama|radio drama|\b(show|theat(er|re)|mystery|adventures?|comedy|episodes?|ep\.?)\b", re.I)
def programme(t):
    """Unterteilung von „kultur“: h Hörspiel, p Schallplatte, r Radioshow, m Musik, "" übrige Kultur"""
    s = t["title"]; a = s + " " + t.get("x", "")
    return "p" if "(Schellack" in s else "h" if t.get("g") or HSP.search(a) and t.get("lang") == "de" else "r" if SHOW.search(s) else "m" if MUS.search(a) else ""

def unmoji(s):
    """„PrÃ¤sident“ → „Präsident“: UTF-8, das im Archiv einmal falsch gelesen wurde"""
    def fix(m):
        try: return b"".join(ch.encode("latin-1") if ord(ch) < 256 else ch.encode("cp1252") for ch in m[0]).decode("utf-8")
        except UnicodeError: return m[0]
    return re.sub("[\u00c2-\u00f4][\u0080-\u00bf€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]{1,3}", fix, s)

def twins(l):
    """Kennungen, die nur eine zweite Kopie derselben Aufnahme sind (gleiche Library-of-Congress-Nummer oder gleicher Titel und auf 1 s gleiche Länge)"""
    G, out = {}, set(); rich = lambda t: (len(t.get("parts", [])), bool(t.get("img")), bool(t.get("g")), bool(t.get("c")), len(t.get("x", "")), "u2" in t)
    def meet(key, t):
        o = G.get(key)
        if o is None or o["id"] in out: G[key] = t; return
        if o["id"] == t["id"]: return
        a, b = (o, t) if rich(o) >= rich(t) else (t, o); out.add(b["id"]); G[key] = a
    for t in l:
        m = re.search(r"jukebox[-/](\d{2,})", t["id"])
        if m: meet("loc" + m[1], t)
    for t in l:
        w = re.sub(r"\W+", "", re.sub(r"\(Schellack \d+\)", "", t["title"])).lower(); d = round(t.get("d") or 0)
        if t["id"] in out or len(w) < 6 or not d or d % 60 == 0: continue   # glatte Minuten sind oft nur Sendeplätze
        k = next((q for q in (d, d - 1, d + 1) if (w, q) in G), d); meet((w, k), t)
    return out

def tidy(t, y, k):
    """Urheber und Beschreibung für die Anzeige glätten (catalog.json behält das Original)."""
    t = {a: unmoji(b) if a in ("title", "c", "x") else b for a, b in t.items()}; prog = programme(t); t["lang"] = "de" if t.pop("g", 0) else true_lang(t, y);   # g = aus gesicherter deutscher Quelle
    if k == "kultur" and prog: t["p"] = prog
    if t.get("c") == "Geschichte im Spiegel der Nachrichten" and DMY.search(t["title"]): t["p"] = "c"   # Chronik: datierte Originalberichte des Jahres
    c = t.pop("c", ""); x = re.split(r"\s*(?:ABOUT )?Sound recording digitized by the Library", t.pop("x", ""))[0].strip()
    if c and c == c.lower():   # „kellogg, charles ; band“ → „Charles Kellogg, Band“
        c = ", ".join(" ".join(reversed([q.strip() for q in n.split(",", 1)])).title() for n in c.replace(" …", "").split(";") if n.strip(" ,"))
    if c.strip().lower() not in ("", "unknown", "various", "various artists", "n/a", "none", "anonymous"): t["c"] = c.strip(" ,;")
    if len(x) > 24 and not re.search(r"sound recording, 1\d{3}[-\d]*\.?$", x): t["x"] = x
    return t

# Falsch einsortiert (Datum im Eintrag = Datum des Hochladens o. Ä.): Kennung → richtiges Jahr, None = weglassen
YEAR = {"ia:calodsjh_000002": 1963, "ia:C181_19xx-Lebenbaum_Peter": None, "ia:e760b551-009e-4393-818b-a0e5bde968c2": 1963,
        "wc:File:Himno Nacional del Perú - Coro de Hombres - New York 30 Julio 1926.ogg": 1926, "ia:1960JiminyCricket": 1960,
        "ia:Just-A-Minute": 1967, "ia:soundtrack_film_1973": 1973, "ia:06.-love-lights": None, "ia:lbj631102": 1963, "ia:wsl_wx_1977": 1977,
        "ia:radio-difusora-nacional-de-nicaragua-5.945-mhz-december-1978": 1978, "ia:radio-havana-cuba-9.525-mhz-21-may-1985-0630-utc": 1985,
        "ia:ntscvcrplayingpalspeedthefourseasonsdececember1963": None, "ia:die-letzte-schurkerei": 1989, "ia:1919ABaseballOpera": 1981,
        "ia:BlueVelvetOSTflac": 1986, "ia:1999-01-12-rense-radio-jordan-maxwell-end-times-never-change": None}

# Beim Einlesen im Archiv verlorene Buchstaben
SPELL = {"M\ufffdxico Espa\ufffda": "México España", "Nan\ufffd": "Naná"}

def resort(cat):
    for y in [k for k in cat if k.isdigit()]:
        for l in cat[y].values():
            for t in l:
                for bad, good in SPELL.items():
                    if bad in t["title"]: t["title"] = t["title"].replace(bad, good)
    move = []
    for y in [k for k in cat if k.isdigit()]:
        for k, l in cat[y].items():
            move += [(t, k, YEAR[t["id"]]) for t in l if t["id"] in YEAR and str(YEAR[t["id"]]) != y]
            l[:] = [t for t in l if t["id"] not in YEAR or str(YEAR[t["id"]]) == y]
    for t, k, to in move:
        if to: cat.setdefault(str(to), {}).setdefault(k, []).append(t)

def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f: json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))

def main():
    cat = json.load(open(os.path.join(ROOT, "catalog.json"), encoding="utf-8"))
    for d in ("years", "days"): shutil.rmtree(os.path.join(OUT, d), ignore_errors=True)
    n, double, days, find = 0, 0, {}, {}
    resort(cat)
    for y in sorted(k for k in cat if k.isdigit()):
        seen, out = twins([t for l in cat[y].values() for t in l if not t.get("gone")]), {}; double += len(seen)
        for k, l in cat[y].items():
            out[k] = []
            for t in l:
                if t.get("gone") or t["id"] in seen or blocked(t): continue   # nicht abrufbar, doppelt im selben Jahr oder gesperrter Inhalt
                seen.add(t["id"]); t = tidy(t, y, k); kurztexte.add(t, y, k == "kultur"); n += len(t.get("parts", [0])); out[k].append(t); d = day_of(t["title"], int(y), t.get("lang") == "de") or (date.fromisoformat(t["date"]) if str(t.get("date", ""))[:4] == y else None)   # sonst der Aufnahmetag der Platte
                if d: days.setdefault(d.strftime("%m-%d"), {})[t["id"]] = {**t, "station": y, "date": d.isoformat()}
        dump(os.path.join(OUT, "years", y + ".json"), out)
        find[y] = [[t["title"], t.get("c", ""), t.get("lang", "")] for l in out.values() for u in l for t in ([{**u, "title": p[2]} for p in u["parts"]] if len(u.get("parts", [[0]])[0]) > 2 else [u])]
    dump(os.path.join(OUT, "search.json"), find)
    d0 = date(2024, 1, 1)
    for i in range(366):
        d = d0 + timedelta(i); got = dict(days.get(d.strftime("%m-%d"), {}))
        for w in (1, 2, 3, 4, 5):   # ruhige Tage: Nachbartage dazu, bis mindestens 6 Aufnahmen da sind
            if len(got) >= 6: break
            for s in (-w, w): got.update(days.get((d + timedelta(s)).strftime("%m-%d"), {}))
        dump(os.path.join(OUT, "days", d.strftime("%m-%d") + ".json"), sorted(got.values(), key=lambda t: t["date"]))
    kurztexte.moments()   # Kurztexte auch für die Historischen Momente
    dump(os.path.join(OUT, "index.json"), {"n": n, "updated": (cat.get("_meta") or {}).get("updated")})
    print(n, "Aufnahmen,", sum(map(len, days.values())), "mit Tagesdatum,", double, "Zweitkopien übersprungen")

if __name__ == "__main__": main()
