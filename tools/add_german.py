#!/usr/bin/env python3
"""Ergänzt gezielt deutschsprachige Wortaufnahmen 1945–1990 aus dem Internet Archive:
Reden, Nachrichten, Reportagen, Features, Gespräche, Vorträge, Hörspiele und Theater – keine Musik.

  python3 tools/add_german.py                       # auffüllen bis 60 neue je Jahr
  python3 tools/add_german.py --per-year 5          # kleiner Lauf fürs wöchentliche Update
Vorrang haben Zeitdokumente; Hörspiele und Theater füllen auf. Rechtsextremes Material (Rechtsrock, Holocaustleugnung) wird nie aufgenommen.
"""
import argparse, collections, json, os, re, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from fill_info import ROOT, clean
UA = {"User-Agent": "radiozeitmaschine/1.0 (catalog builder)"}
txt = lambda v: " ".join(map(str, v)) if isinstance(v, list) else str(v or "")
G = "mediatype:audio AND language:(German OR ger OR deu OR Deutsch)"
NOMUSIC = " AND NOT collection:(vinyl_lp OR album_recordings OR georgeblood OR 78rpm OR hifidelity OR hifidelity_potpourri)"
BLOCK = re.compile(r"rechtsrock|landser|st[öo]rkraft|kraftschlag|s[ck]?rewdriver|endstufe|noie werte|stahlgewitter|sturmwehr|zillertaler t|onkelz|blood.{0,5}hono|j(ü|ue)rgen rieger|leuchter|z(ü|ue)ndel|david irving|germar rudolf|ernst remer|otto ernst|r(ö|oe)der|k(ü|ue)hnen|christophersen|horst mahler|auschwitz-?l(ü|ue)ge|revisionis|holohoax|emmy g(ö|oe)ring|savitri|degrelle|walendy|ursula haverbeck|\bNPD\b|germanische|mochuleo|nationaleurop|LSSAH|waffen-?ss", re.I)
MUSIC = re.compile(r"\b(jazz|rock|pop|punk|blues|disco|schlager\w*|beat|metal|techno|vinyl|single|tefifon|tefi\w*|oper|operette|opera|arias?|arien|recital|symphon\w*|sinfonie\w*|konzert|concert|lieder|kinderlieder|volkslied\w*|chor|orchest\w*|walzer|marsch|m(ä|ae)rsche|messe|kantate|soundtrack|album|musikverlag|band|live aid|amiga|songs?|gesang|tenor|sopran|bariton|bass|(ö|oe)rgel|remix|karaoke|music)\b", re.I)
JUNK = re.compile(r"\b(seite [ab]|side [ab]|screenshot|test ?upload|deutsche synchro|official video|librivox|predigt|h(ä|ae)nssler|schulte-verlag|asmr|podcast|zeitzeichen|stichtag)\b", re.I)
DOC = re.compile(r"\brede\b|ansprache|bundestag|parteitag|regierungserkl|volkskammer|kundgebung|nachrichten|rundfunk\b|reportage|interview|gespr(ä|ae)ch|feature|dokumentation|zeitzeug|kommentar|presseclub|fr(ü|ue)hschoppen|glasnost|weltmeister|wm \d|finale|l(ä|ae)nderspiel|vortrag|vorlesung|kurzwelle|shortwave|mauer|jingle|h(ö|oe)rfunk|staatsvertrag|sendung|radio 100|freies radio|\bccc\b", re.I)
PLAY = re.compile(r"h(ö|oe)rspiel|krimi|theater|lesung|m(ä|ae)rchen|\b(SDR|SWF|NDR|WDR|BR|HR|SFB|RIAS|DRS|ORF|NWDR|NWRV|SR|RB|DLF)\b|^\*", re.I)
POL = re.compile(r"\brede\b|ansprache|bundestag|parteitag|regierung|volkskammer|kundgebung|glasnost|adenauer|brandt|ulbricht|honecker|kanzler|politik|\bddr\b|opposition|staatsvertrag|sozialis|faschis|demokrat", re.I)
NEWS = re.compile(r"nachrichten|reportage|sendung|kurzwelle|shortwave|jingle|medienbericht|umfrage|kommentar|weltmeister|wm \d|finale|l(ä|ae)nderspiel|radio", re.I)

def get(url):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r: return json.load(r)
        except Exception: time.sleep(1.5 * (k + 1))

def search(q, page):
    p = urllib.parse.urlencode({"q": q, "fl[]": ["identifier", "title", "date", "creator", "description", "licenseurl", "collection", "subject"], "rows": 500, "page": page, "sort[]": "downloads desc", "output": "json"}, doseq=True)
    return ((get("https://archive.org/advancedsearch.php?" + p) or {}).get("response") or {}).get("docs", [])

def year_of(d):
    """Sendejahr: letzte Jahreszahl im Titel; sonst das Datumsfeld."""
    t = [int(y) for y in re.findall(r"(?<!\d)(19\d\d|20\d\d)(?!\d)", txt(d.get("title"))) if y != "1984"]
    m = re.match(r"(\d{4})", txt(d.get("date"))); f = int(m[1]) if m else 0
    if f and (f in t or t and f <= 1990 < t[-1]): return f   # „Festival 2017: Radio Glasnost“ von 1988
    return t[-1] if t else f

def rate(d):
    """0 = nicht aufnehmen, 3 = Zeitdokument, 2 = Hörspiel, 1 = Theater/Lesung"""
    t = txt(d.get("title")); s = " ".join((t, txt(d.get("subject")), txt(d.get("creator")))); a = s + " " + txt(d.get("description")); c = txt(d.get("collection"))
    if BLOCK.search(a) or JUNK.search(s): return 0
    radio = "germanradio" in c or re.search(r"h(ö|oe)rspiel|feature", s, re.I)
    if not radio and (MUSIC.search(s) and not re.search(r"glasnost|radio 100|finale|weltmeister|rede\b", s, re.I)): return 0
    if re.search(r"h(ö|oe)rspiel|krimi", s, re.I): return 2
    if DOC.search(s) or "radio100" in c or "shortwave" in c: return 3
    if "theatreaudioarchive" in c or t.startswith("*"): return 1
    return 2 if radio else 1 if PLAY.search(a) else 0

def item(y, d, r):
    m = get("https://archive.org/metadata/" + urllib.parse.quote(d["identifier"]))
    if not m or not m.get("files") or m.get("is_dark"): return None
    def secs(v):
        try:
            s = 0.0
            for p in str(v).split(":"): s = s * 60 + float(p)
            return s
        except ValueError: return 0
    fs = []
    for f in m["files"]:
        n = f.get("name", ""); L = secs(f.get("length") or 0); size = int(f.get("size") or 0)
        if n.lower().endswith(".mp3") and L >= 60 and L <= 4 * 3600 and 0 < size <= 130e6 and f.get("private") != "true": fs.append((n, L, size))
    if not fs: return None
    n, L, _ = sorted(fs)[0]; q = urllib.parse.quote(n); ident = d["identifier"]; md = m.get("metadata") or {}
    t = re.sub(r"^\*", "", txt(d["title"])).strip(); parts = len(fs)
    e = {"id": "ia:" + ident, "title": t[:140], "url": f"https://archive.org/download/{ident}/{q}", "source": "https://archive.org/details/" + ident, "license": d.get("licenseurl") or "unklar",
         "lang": "de", "g": 1, "d": round(L), "c": clean(d.get("creator"), 80)}
    if m.get("d1") and m.get("dir"): e["u2"] = f"https://{m['d1']}{m['dir']}/{q}"
    x = clean(md.get("description"), 260)
    if len(x) > 24 and x.lower() != t.lower(): e["x"] = x
    s = " ".join((t, txt(d.get("subject"))))
    k = "kultur" if r < 3 else "politik" if POL.search(s) else "nachrichten" if NEWS.search(s) else "geschichte"
    return y, k, e

def main():
    a = argparse.ArgumentParser(); a.add_argument("--per-year", type=int, default=60); a.add_argument("--years", default="1945-1990"); a.add_argument("--min", type=int, default=1, help="3 = nur Zeitdokumente"); a.add_argument("--dry", action="store_true"); a = a.parse_args()
    y0, y1 = map(int, a.years.split("-")); path = os.path.join(ROOT, "catalog.json"); cat = json.load(open(path, encoding="utf-8"))
    L = [t for y in cat if y.isdigit() for l in cat[y].values() for t in l]; have = {t["id"].split("/")[0] for t in L}; names = {(y, re.sub(r"\W+", "", t["title"].lower())) for y in cat if y.isdigit() for l in cat[y].values() for t in l}
    J = []
    for s in range(y0, y1 + 1, 5):
        e = min(s + 4, y1); ys = " OR ".join(map(str, range(s, e + 1)))
        J += [(f"mediatype:audio AND collection:germanradio AND title:({ys})", p) for p in (1, 2)]
        J += [(f"{G}{NOMUSIC} AND date:[{s}-01-01 TO {e}-12-31]", p) for p in (1, 2, 3)]
        J += [(f"{G} AND title:({ys}) AND (title:(Hörspiel OR Feature OR Rede OR Ansprache OR Interview OR Rundfunk OR Nachrichten OR Reportage) OR subject:(Hörspiel OR Feature))", 1)]
    D = {}
    with ThreadPoolExecutor(4) as ex:
        for docs in ex.map(lambda j: search(*j), J):
            for d in docs: D.setdefault(d["identifier"], d)
    by = collections.defaultdict(list)
    for d in D.values():
        y, r = year_of(d), rate(d); n = (str(y), re.sub(r"\W+", "", re.sub(r"^\*", "", txt(d.get("title"))).lower()))
        if r >= a.min and y0 <= y <= y1 and "ia:" + d["identifier"] not in have and n not in names: names.add(n); by[y].append((r, d))
    jobs = [(y, d, r) for y, l in sorted(by.items()) for r, d in sorted(l, key=lambda x: -x[0])[:a.per_year]]
    print(len(D), "gefunden,", sum(map(len, by.values())), "passend,", len(jobs), "ausgewählt", flush=True)
    if a.dry:
        for y, d, r in jobs: print(r, y, txt(d["title"])[:90], "|", txt(d.get("creator"))[:30])
        return
    n = collections.Counter()
    def save():
        with open(path, "w", encoding="utf-8") as f: json.dump(cat, f, ensure_ascii=False, indent=0, sort_keys=True)
    with ThreadPoolExecutor(5) as ex:
        for i, g in enumerate(ex.map(lambda j: item(*j), jobs), 1):
            if g: y, k, e = g; cat.setdefault(str(y), {}).setdefault(k, []).append(e); n[k] += 1
            if i % 300 == 0: save(); print(i, "geprüft", dict(n), flush=True)
    save(); print("neu:", sum(n.values()), dict(n))

if __name__ == "__main__": main()
