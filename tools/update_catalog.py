#!/usr/bin/env python3
"""Aktualisiert catalog.json aus mehreren Quellen (nur Links, es wird nichts heruntergeladen).

  python3 tools/update_catalog.py --years 1920-1990 --per-category 6
  python3 tools/update_catalog.py --years 1933 --sources archive,loc --only-free

Quellen:  archive  = Internet Archive (inkl. deutschsprachiger Suche)
          curated  = Archive.org-Sammlungen: germanradio, audio_news, oldtimeradio, audio_bookspoetry, pacifica_radio_archives, audio_foreign, shortwave-airchecks, radioprograms
          loc      = Library of Congress (Audio, meist gemeinfrei)
          commons  = Wikimedia Commons (Reden-Kategorien, Jahr aus Metadaten)
          otr      = Lückenjahre mit alten Radiosendungen (Old Time Radio u. a.) bis --target auffüllen
          shellac  = Lückenjahre bis 1935 mit den meistgehörten Schellackplatten des Jahres auffüllen (auch Musik)
Bereits bekannte Aufnahmen werden uebersprungen: jeder Lauf ergaenzt den Katalog.
"""
import argparse, datetime, json, os, re, sys, threading, time, urllib.parse, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed

UA = {"User-Agent": "radiotimemachine/0.2 (hobby project; catalog builder)"}
CATS = ["politik", "nachrichten", "geschichte", "kultur"]
CATALOG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "catalog.json")

# Rechtsrock u. Ä. wird nie aufgenommen (auch nicht beim wöchentlichen Update)
VIDEO = re.compile(r"\.(mp4|m4v|ogv|webm|mpe?g|avi|mov|mkv|wmv|flv|3gp)(\?|#|$)", re.I)   # nie Videos: zu viel Datenvolumen
BLOCK = re.compile(r"rechtsrock|s[ck]?re[wd]+river|onkelz|st[öo]rkraft|kraftschlag|noie werte|stahlgewitter|sturmwehr|zillertaler t[üu]rkenj", re.I)
GERMAN_W = re.compile(r"\b(der|die|das|und|rede|ansprache|hörspiel|hoerspiel|nachrichten|aus|von|des|dem|den|im|zum|zur|über|für|mit|bundestag|reichstag|kanzler|führer|krieg|wochenschau|sendung|funk|rundfunk|deutsch\w*|bundes\w*|volk|vortrag|gespräch|stimme|aufruf|erklärung|regierung|frieden|republik)\b", re.I)
GERMAN_STRONG = re.compile(r"\b(hörspiel|hoerspiel|rundfunk|wochenschau|nachrichten|zeitzeug\w*|deutschsprach\w*|reichstagsrede|sportpalast)\b", re.I)
def looks_german(title):
    t = str(title); h = len(GERMAN_W.findall(t))
    return bool(GERMAN_STRONG.search(t)) or h >= 3 or (h >= 2 and bool(re.search("[äöüß]", t, re.I)))

def http_json(url, tries=5):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
        except Exception:
            pass
        time.sleep(2 ** i)
    return None

_gate = {}
def polite(host, gap):  # Mindestabstand pro Host (LoC und Wikimedia haengen Limits)
    lock = _gate.setdefault(host, [threading.Lock(), 0.0])
    with lock[0]:
        wait = lock[1] + gap - time.time()
        if wait > 0: time.sleep(wait)
        lock[1] = time.time()

# ---------------- Internet Archive ----------------
IA_TERMS = {
    "politik": '(speech OR address OR rede OR ansprache OR parliament OR bundestag OR reichstag OR president OR chancellor OR kanzler OR campaign)',
    "nachrichten": '(newscast OR "news broadcast" OR "radio news" OR nachrichten OR wochenschau OR "news report")',
    "geschichte": '(historic OR eyewitness OR interview OR documentary OR "oral history" OR zeitzeuge OR krieg OR "world war")',
    "kultur": '("radio drama" OR "radio play" OR hoerspiel OR hörspiel OR "poetry reading" OR kabarett OR commentary)'}
IA_DE = {"politik": '(rede OR ansprache OR bundestag OR reichstag OR kanzler OR regierungserklärung OR "rede vor" OR aufruf OR wahlkampf)',
         "nachrichten": '(nachrichten OR wochenschau OR rundfunknachrichten OR "funk" OR sondermeldung OR "radio nachrichten")',
         "geschichte": '(zeitzeuge OR zeitzeugen OR krieg OR "zweiter weltkrieg" OR erinnerungen OR dokumentation OR geschichte OR nachkriegszeit)',
         "kultur": '(hörspiel OR hoerspiel OR kabarett OR lesung OR feature OR rundfunk)'}
IA_EXCL = 'NOT collection:(etree OR 78rpm OR georgeblood OR audio_music OR netlabels OR librivoxaudio) AND NOT subject:(music OR songs OR concert OR jazz)'

MUSIC_TITLE = re.compile(r"\b(lost-found|bootleg|live and bootlegs|side [ab]|cylinder|score|ballad|album|hits|song|songs|lieder|symphon|sonata|concerto|waltz|ständchen|ouvertüre|overture|melod|jeffersonian|ai narration|springsteen|sonic youth|radio 100 festival|live - \d{4}|live at)", re.I)

def ia_search(y, cat, rows, german):
    q = f"mediatype:audio AND date:[{y}-01-01 TO {y}-12-31] AND {IA_TERMS[cat]} AND {IA_EXCL}"
    if german: q += " AND language:(German OR ger OR deu OR Deutsch)"
    p = urllib.parse.urlencode({"q": q, "fl[]": ["identifier", "title", "licenseurl", "language"], "sort[]": "downloads desc",
                                "rows": rows, "output": "json"}, doseq=True)
    j = http_json("https://archive.org/advancedsearch.php?" + p)
    return (j or {}).get("response", {}).get("docs", [])

def ia_mp3(ident, max_mb):
    files = (http_json(f"https://archive.org/metadata/{ident}") or {}).get("files", [])
    ok = [f for f in files if f.get("name", "").lower().endswith(".mp3") and f.get("source") != "derivative_sample"
          and 20_000 < int(f.get("size", 0) or 0) <= max_mb * 1e6]
    return ok[0]["name"] if ok else None

def ia_search_de(y, cat, rows):   # deutsche Stichwoerter, auch wenn die Sprache im Eintrag fehlt
    q = f"mediatype:audio AND date:[{y}-01-01 TO {y}-12-31] AND {IA_DE[cat]} AND {IA_EXCL}"
    p = urllib.parse.urlencode({"q": q, "fl[]": ["identifier", "title", "licenseurl", "language"], "sort[]": "downloads desc", "rows": rows, "output": "json"}, doseq=True)
    return (http_json("https://archive.org/advancedsearch.php?" + p) or {}).get("response", {}).get("docs", [])

def src_archive(y, cat, want, have, a):
    out = []
    for german in ((True, "de") if a.only_german else (True, "de", False)):  # 1. Sprache=Deutsch, 2. deutsche Stichwoerter, 3. Rest
        for d in (ia_search_de(y, cat, want * 4) if german == "de" else ia_search(y, cat, want * 4, german)):
            if len(out) >= want: return out
            ident, lic = d["identifier"], d.get("licenseurl") or ""
            if MUSIC_TITLE.search(str(d.get("title", ""))): continue
            if "ia:" + ident in have or (a.only_free and not re.search("publicdomain|creativecommons", lic, re.I)): continue
            name = ia_mp3(ident, a.max_mb)
            if not name: continue
            have.add("ia:" + ident)
            out.append({"id": "ia:" + ident, "title": str(d.get("title", ident))[:140],
                        "url": f"https://archive.org/download/{ident}/{urllib.parse.quote(name)}",
                        "source": "https://archive.org/details/" + ident, "license": lic or "unklar",
                        "lang": "de" if german or looks_german(d.get("title", "")) else ""})
    return out

# ---------------- Kuratierte Archive.org-Sammlungen ----------------
# (Sammlung, Suchbegriffe der Kategorie verwenden?) in Reihenfolge der Bevorzugung
CURATED = {"politik": [("audio_news", True), ("pacifica_radio_archives", True), ("shortwave-airchecks", True), ("radioprograms", True)],
           "nachrichten": [("audio_news", True), ("shortwave-airchecks", False), ("radioprograms", True), ("pacifica_radio_archives", True)],
           "geschichte": [("germanradio", True), ("audio_news", True), ("pacifica_radio_archives", False), ("audio_foreign", False), ("shortwave-airchecks", False)],
           "kultur": [("germanradio", False), ("oldtimeradio", False), ("audio_bookspoetry", False), ("audio_foreign", False), ("pacifica_radio_archives", False)]}
CURATED_DE = {"politik": [("germanradio", True)], "nachrichten": [("germanradio", True)], "geschichte": [("germanradio", False)], "kultur": [("germanradio", False)]}

def src_curated(y, cat, want, have, a):
    out = []
    for coll, use_terms in (CURATED_DE if a.only_german else CURATED)[cat]:
        q = f"mediatype:audio AND date:[{y}-01-01 TO {y}-12-31] AND collection:{coll}" + (f" AND {IA_TERMS[cat]}" if use_terms else "")
        p = urllib.parse.urlencode({"q": q, "fl[]": ["identifier", "title", "licenseurl", "language"], "sort[]": "downloads desc", "rows": want * 4, "output": "json"}, doseq=True)
        for d in ((http_json("https://archive.org/advancedsearch.php?" + p) or {}).get("response", {}).get("docs", [])):
            if len(out) >= want: return out
            ident, lic = d["identifier"], d.get("licenseurl") or ""
            if "ia:" + ident in have or MUSIC_TITLE.search(str(d.get("title", ""))): continue
            if a.only_free and not re.search("publicdomain|creativecommons", lic, re.I): continue
            name = ia_mp3(ident, a.max_mb)
            if not name: continue
            have.add("ia:" + ident)
            out.append({"id": "ia:" + ident, "title": str(d.get("title", ident))[:140],
                        "url": f"https://archive.org/download/{ident}/{urllib.parse.quote(name)}",
                        "source": "https://archive.org/details/" + ident, "license": lic or "unklar",
                        "lang": "de" if coll == "germanradio" or looks_german(d.get("title", "")) or re.search(r"german|^ger$|deu", str(d.get("language", "")), re.I) else ""})
    return out

# ---------------- Frühe Schellackplatten (Great 78 Project / 78rpm): nur gesprochene Aufnahmen ----------------
EARLY_POL = re.compile(r"\b(address|speech|president|senator|governor|campaign|liberty loan|league of nations|congress|rede|ansprache|kaiser|wilson|roosevelt|taft|harding|coolidge|bryan|pershing|suffrage|prohibition)\b", re.I)
EARLY_HIS = re.compile(r"\b(war|troops|battle|army|navy|soldier|front|france|armistice|krieg|front|lincoln|washington|gettysburg|declaration)\b", re.I)
def src_early(years, a, have):
    lo, hi = min(years), max(years); res = {}
    q = (f"(collection:georgeblood OR collection:78rpm) AND date:[{lo}-01-01 TO {hi}-12-31] AND "
         '(subject:(speech OR "spoken word" OR recitation OR monologue OR comedy OR vaudeville OR address OR talking OR sketch) '
         "OR title:(address OR speech OR recitation OR monologue OR rede OR ansprache OR vortrag))")
    p = urllib.parse.urlencode({"q": q, "fl[]": ["identifier", "title", "date", "licenseurl", "subject", "language"], "sort[]": "date asc", "rows": 3000, "output": "json"}, doseq=True)
    docs = (http_json("https://archive.org/advancedsearch.php?" + p) or {}).get("response", {}).get("docs", [])
    todo = []
    for d in docs:
        ident, title = d["identifier"], str(d.get("title", ""))
        m = re.match(r"(\d{4})", str(d.get("date") or ""))
        if not m or int(m.group(1)) not in years or "ia:" + ident in have: continue
        subj = " ".join(d["subject"]) if isinstance(d.get("subject"), list) else str(d.get("subject") or "")
        if re.search(r"\b(song|vocal|fox ?trot|waltz|orchestra|band|instrumental|opera|ballad)\b", subj + " " + title, re.I) and not re.search(r"speech|spoken|recitation|monologue|address", subj, re.I): continue
        c = "politik" if EARLY_POL.search(title) else "geschichte" if EARLY_HIS.search(title) else "kultur"
        todo.append((int(m.group(1)), c, d))
    def work(t):
        y, c, d = t; name = ia_mp3(d["identifier"], a.max_mb)
        if not name: return None
        ident = d["identifier"]
        return y, c, {"id": "ia:" + ident, "title": str(d.get("title", ident))[:140] + " (Schellack " + str(y) + ")",
                      "url": f"https://archive.org/download/{ident}/{urllib.parse.quote(name)}", "source": "https://archive.org/details/" + ident,
                      "license": d.get("licenseurl") or "unklar", "lang": "de" if looks_german(d.get("title", "")) or re.search(r"german|ger|deu", str(d.get("language", "")), re.I) else ""}
    with ThreadPoolExecutor(a.workers) as ex:
        for r in ex.map(work, todo):
            if r: res.setdefault((r[0], r[1]), []).append(r[2])
    print(f"Schellack: {len(docs)} Treffer, {sum(len(v) for v in res.values())} mit MP3", flush=True)
    return res

# ---------------- Library of Congress "National Jukebox": gesprochene Schellackplatten 1900–1925 (direkte MP3) ----------------
def src_jukebox(years, a, have):
    res, page = {}, 1
    while page:
        for wait in (0, 20, 40, 60, 90):   # loc.gov drosselt schnell: geduldig wiederholen
            time.sleep(wait); j = http_json(f"https://www.loc.gov/collections/national-jukebox/?fo=json&c=100&sp={page}&fa=subject_category:spoken")
            if j and "results" in j: break
        if not j or "results" not in j: break
        for r in j.get("results", []):
            iid = "loc:" + str(r.get("id", "")).rstrip("/").split("/")[-1]
            m = re.match(r"(\d{4})", str(r.get("date") or ""))
            media = next((x.get("media") for x in r.get("resources", []) if str(x.get("media", "")).endswith(".mp3")), None)
            if not m or not media or int(m.group(1)) not in years or iid in have: continue
            title = str(r.get("title", "")).strip()
            c = "politik" if EARLY_POL.search(title) else "geschichte" if EARLY_HIS.search(title) else "kultur"
            langs = " ".join(r.get("language", []) if isinstance(r.get("language"), list) else [str(r.get("language", ""))])
            res.setdefault((int(m.group(1)), c), []).append({"id": iid, "title": f"{title[:130]} (Schellack {m.group(1)})", "url": media,
                "source": str(r.get("id", "")).replace("http://", "https://"), "license": "https://www.loc.gov/collections/national-jukebox/about-this-collection/rights-and-access/",
                "lang": "de" if re.search("german", langs, re.I) or looks_german(title) else ""})
        page = page + 1 if (j.get("pagination") or {}).get("next") else 0
    print(f"National Jukebox: {sum(len(v) for v in res.values())} gesprochene Platten", flush=True)
    return res

# ---------------- Deutsche Aufnahmen mit Jahr im Titel (ohne Datumsfeld) ----------------
DATED_Q = ['title:(Rede OR Ansprache OR Reichstag OR Bundestag OR Regierungserklärung OR Weihnachtsansprache OR Neujahrsansprache OR Kanzler OR Reichskanzler)',
           'title:(Wochenschau OR Sondermeldung OR Rundfunk OR Nachrichten OR Reichsrundfunk OR Hörbericht OR Reportage OR Zeitzeuge OR Interview)',
           'title:(Adenauer OR Brandt OR Heuss OR Erhard OR Schmidt OR Kohl OR Honecker OR Ulbricht OR Hindenburg OR Stresemann OR Churchill OR Kennedy OR Weizsäcker OR Kiesinger OR Scheel)']
def src_dated(years, a, have):
    res, seen = {}, set()
    for dq in DATED_Q:
        q = f"mediatype:audio AND language:(German OR ger OR deu OR Deutsch) AND {dq} AND {IA_EXCL}"
        p = urllib.parse.urlencode({"q": q, "fl[]": ["identifier", "title", "date", "licenseurl"], "sort[]": "downloads desc", "rows": 400, "output": "json"}, doseq=True)
        for d in ((http_json("https://archive.org/advancedsearch.php?" + p) or {}).get("response", {}).get("docs", [])):
            ident, title = d["identifier"], str(d.get("title", ""))
            m = re.match(r"\W*(19[2-9]\d)\b", title) or re.match(r"(19[2-9]\d)\d{4}", ident) or re.match(r"(19[2-9]\d)", str(d.get("date") or ""))
            if not m or int(m.group(1)) not in years or "ia:" + ident in have or ident in seen or MUSIC_TITLE.search(title): continue
            seen.add(ident); res.setdefault(int(m.group(1)), []).append(d)
    out = {}
    def work(y, d):
        name = ia_mp3(d["identifier"], a.max_mb)
        if not name: return None
        t = str(d.get("title", ""))
        c = "politik" if re.search(r"Rede|Ansprache|Reichstag|Bundestag|Regierungserkl|Kanzler", t, re.I) else "nachrichten" if re.search(r"Wochenschau|Sondermeldung|Rundfunk|Nachrichten|Hörbericht|Reportage", t, re.I) else "geschichte"
        ident = d["identifier"]
        return y, c, {"id": "ia:" + ident, "title": t[:140], "url": f"https://archive.org/download/{ident}/{urllib.parse.quote(name)}",
                      "source": "https://archive.org/details/" + ident, "license": d.get("licenseurl") or "unklar", "lang": "de"}
    jobs = [(y, d) for y, ds in res.items() for d in ds[:a.per_category * 2]]
    with ThreadPoolExecutor(a.workers) as ex:
        for r in ex.map(lambda j: work(*j), jobs):
            if r: out.setdefault((r[0], r[1]), []).append(r[2])
    return out

# ---------------- Arabischsprachige Sender (Kurzwellen-Mitschnitte u.a.) ----------------
ARAB_Q = ('(Qatar OR Cairo OR Egypt OR Baghdad OR Iraq OR Kuwait OR Libya OR Tripoli OR "Saudi Arabia" OR Riyadh OR Jordan OR Amman OR Sudan OR Omdurman OR Syria OR Damascus OR '
          'Morocco OR Rabat OR Algeria OR Algiers OR Tunis OR Tunisia OR Oman OR Muscat OR Yemen OR Sanaa OR Beirut OR Lebanon OR Arabic OR "Voice of the Arabs" OR Emirates OR "Abu Dhabi" OR Dubai OR Bahrain OR Mauritania OR Somalia OR Palestine OR Nasser OR Jerusalem OR "Kol Israel" OR "Radio Monte Carlo" OR "Sawt")')
def src_arab(years, a, have):
    out, seen = {}, set()
    for coll in ("shortwave-airchecks", "radioshowarchive", "radioprograms", "audio_news", "audio_foreign", "opensource_audio"):
        q = f"mediatype:audio AND collection:{coll} AND {ARAB_Q} AND date:[1900-01-01 TO 1990-12-31] AND {IA_EXCL}"
        p = urllib.parse.urlencode({"q": q, "fl[]": ["identifier", "title", "date", "language", "licenseurl"], "sort[]": "downloads desc", "rows": 300, "output": "json"}, doseq=True)
        for d in ((http_json("https://archive.org/advancedsearch.php?" + p) or {}).get("response", {}).get("docs", [])):
            ident, t = d["identifier"], str(d.get("title", ""))
            m = re.match(r"(19\d\d)", str(d.get("date") or ""))
            if not m or int(m.group(1)) not in years or "ia:" + ident in have or ident in seen or MUSIC_TITLE.search(t): continue
            if re.search(r"\bIn (English|French|German|Spanish|Russian|Greek|Italian)\b", t, re.I): continue   # nur arabisch oder unbestimmt
            seen.add(ident); out.setdefault(int(m.group(1)), []).append(d)
    res = {}
    def work(y, d):
        name = ia_mp3(d["identifier"], a.max_mb)
        if not name: return None
        ident, t = d["identifier"], str(d.get("title", ""))
        arabic = re.search(r"ara", str(d.get("language", "")), re.I) or re.search(r"Arabic|Voice of the Arabs|Mother of Battles|Free Iraq|Baghdad|Cairo|Qatar|Kuwait|Radio Jordan", t, re.I)
        return y, {"id": "ia:" + ident, "title": t[:140], "url": f"https://archive.org/download/{ident}/{urllib.parse.quote(name)}",
                   "source": "https://archive.org/details/" + ident, "license": d.get("licenseurl") or "unklar", "lang": "ar" if arabic else ""}
    jobs = [(y, d) for y, ds in out.items() for d in ds[:a.per_category * 2]]
    with ThreadPoolExecutor(a.workers) as ex:
        for r in ex.map(lambda j: work(*j), jobs):
            if r: res.setdefault(r[0], []).append(r[1])
    return res

# ---------------- Lückenjahre auffüllen: alte Radiosendungen (Old Time Radio) und Schellackplatten der Zeit ----------------
OTR_COLLS = "(oldtimeradio OR radioprograms OR radioindex OR otrr OR old_time_radio OR radioshowarchive)"
def year_count(cat, y): return sum(len(l) for l in cat.get(str(y), {}).values())
def cat_of(title):
    t = str(title)
    if re.search(r"\b(speech|address|president|senator|congress|election|campaign|rede|ansprache|truman|eisenhower|churchill|roosevelt|kennedy|politic)\w*", t, re.I): return "politik"
    if re.search(r"\b(news|report|bulletin|commentary|nachrichten|world today|headlines|correspondent)\w*", t, re.I): return "nachrichten"
    if re.search(r"\b(war|history|documentary|interview|eyewitness|oral history|krieg|anniversary)\b", t, re.I): return "geschichte"
    return "kultur"
def src_fill(years, a, have, cat, kind):
    """kind = otr: Radiosendungen mit Datum; kind = shellac: meistgehörte Schellackplatten (auch Musik) des Jahres."""
    res = {}
    def one(y):
        need = a.target - year_count(cat, y)
        if need <= 0: return y, []
        if kind == "otr": q = f"mediatype:audio AND date:[{y}-01-01 TO {y}-12-31] AND collection:{OTR_COLLS}"
        else: q = f"mediatype:audio AND date:[{y}-01-01 TO {y}-12-31] AND (collection:georgeblood OR collection:78rpm)"
        p = urllib.parse.urlencode({"q": q, "fl[]": ["identifier", "title", "licenseurl", "language"], "sort[]": "downloads desc", "rows": min(600, need * 4), "output": "json"}, doseq=True)
        docs = (http_json("https://archive.org/advancedsearch.php?" + p) or {}).get("response", {}).get("docs", [])
        out = []
        for d in docs:
            if len(out) >= min(need, a.fill_max): break
            ident, t = d["identifier"], str(d.get("title", ""))
            if "ia:" + ident in have or (kind == "otr" and MUSIC_TITLE.search(t)): continue
            name = ia_mp3(ident, a.max_mb)
            if not name: continue
            have.add("ia:" + ident)
            out.append((cat_of(t) if kind == "otr" else "kultur", {"id": "ia:" + ident, "title": (t[:140] + (f" (Schellack {y})" if kind == "shellac" else "")),
                "url": f"https://archive.org/download/{ident}/{urllib.parse.quote(name)}", "source": "https://archive.org/details/" + ident,
                "license": d.get("licenseurl") or "unklar", "lang": "de" if looks_german(t) or re.search(r"german|^ger$|deu", str(d.get("language", "")), re.I) else ""}))
        return y, out
    with ThreadPoolExecutor(a.workers) as ex:
        for y, out in ex.map(one, sorted(years)):
            for c, i in out: res.setdefault((y, c), []).append(i)
            if out: print(f"{kind} {y}: +{len(out)}", flush=True)
    return res

# ---------------- Library of Congress ----------------
LOC_Q = {"politik": "speech", "nachrichten": "news", "geschichte": "interview", "kultur": "radio"}
def src_loc(y, cat, want, have, a):
    polite("loc", 1.5)
    j = http_json(f"https://www.loc.gov/search/?q={LOC_Q[cat]}&dates={y}/{y}&fa=online-format:audio&fo=json&c=25")
    out = []
    for r in (j or {}).get("results", []):
        url = r.get("url", "")
        if not url.startswith("https://www.loc.gov/item/") or "loc:" + url in have or "collection" in str(r.get("title", "")).lower() or MUSIC_TITLE.search(str(r.get("title", ""))): continue
        if len(out) >= want: break
        polite("loc", 1.5)
        it = http_json(url.rstrip("/") + "/?fo=json")
        if not it: continue
        mp3 = next((x["audio"] for x in it.get("resources", []) if str(x.get("audio", "")).endswith(".mp3")), None)
        if not mp3: continue
        adv = str(it.get("item", {}).get("rights_advisory") or "").lower()
        lic = "publicdomain (LoC: keine bekannten Einschraenkungen)" if "no known restrictions" in adv else "unklar"
        if a.only_free and lic == "unklar": continue
        have.add("loc:" + url)
        out.append({"id": "loc:" + url, "title": str(r.get("title", url))[:140], "url": mp3, "source": url, "license": lic, "lang": "de" if looks_german(r.get("title", "")) else ""})
    return out

# ---------------- Wikimedia Commons ----------------
COMMONS = "https://commons.wikimedia.org/w/api.php"
COMMONS_SEEDS = {"politik": ["Audio files of speeches", "Audio files of speeches by language"],
                 "geschichte": ["Audio files of speeches about World War I", "Audio files of speeches about World War II", "Historical audio recordings"],
                 "nachrichten": ["Radio broadcasts"], "kultur": ["Radio dramas", "Audio files of poetry readings"]}
def wc_subcats(title):
    polite("wc", .3)
    j = http_json(f"{COMMONS}?format=json&action=query&list=categorymembers&cmlimit=100&cmtype=subcat&cmtitle={urllib.parse.quote(title)}")
    return [m["title"] for m in (j or {}).get("query", {}).get("categorymembers", [])]
def wc_files(title):
    cont, out = "", []
    for _ in range(6):
        polite("wc", .3)
        j = http_json(f"{COMMONS}?format=json&action=query&generator=categorymembers&gcmtype=file&gcmlimit=50&gcmtitle={urllib.parse.quote(title)}"
                      "&prop=imageinfo&iiprop=url|mime|extmetadata&iiextmetadatafilter=DateTimeOriginal|LicenseShortName|ObjectName" + cont)
        if not j: break
        out += list(j.get("query", {}).get("pages", {}).values())
        if "continue" not in j: break
        cont = "&" + urllib.parse.urlencode(j["continue"])
    return out
def wc_year(page):
    meta = (page.get("imageinfo") or [{}])[0].get("extmetadata", {})
    for s in (meta.get("DateTimeOriginal", {}).get("value", ""), page.get("title", "")):
        m = re.search(r"\b(19[2-9]\d)\b", s)
        if m: return int(m.group(1))
def src_commons(years, a):
    found = {}  # (jahr, kategorie) -> items
    seen_cat, seen_file = set(), set()
    for cat, seeds in COMMONS_SEEDS.items():
        queue = [("Category:" + s, 0) for s in seeds]
        while queue and len(seen_file) < a.commons_limit:
            c, depth = queue.pop(0)
            if c in seen_cat: continue
            seen_cat.add(c)
            for p in wc_files(c):
                ii = (p.get("imageinfo") or [{}])[0]; y = wc_year(p)
                if p["title"] in seen_file or not y or y not in years or not re.search(r"audio/(ogg|mpeg|mp3)|application/ogg", ii.get("mime", "")): continue
                lic = ii.get("extmetadata", {}).get("LicenseShortName", {}).get("value", "") or "unklar"
                if a.only_free and not re.search("public domain|cc|pd", lic, re.I): continue
                seen_file.add(p["title"])
                found.setdefault((y, cat), []).append({"id": "wc:" + p["title"], "title": re.sub(r"^File:|\.\w+$", "", p["title"])[:140],
                    "url": ii["url"], "source": ii.get("descriptionurl", "https://commons.wikimedia.org/wiki/" + p["title"].replace(" ", "_")), "license": lic, "lang": "de" if re.search("german|deutsch", c, re.I) or looks_german(p["title"]) else ""})
            if depth < 3: queue += [(s, depth + 1) for s in wc_subcats(c)]
    return found

# ---------------- Hauptprogramm ----------------
def parse_years(s):
    a, _, b = s.partition("-"); return range(int(a), int(b or a) + 1)

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--years", default="1920-1990"); p.add_argument("--categories", default=",".join(CATS))
    p.add_argument("--sources", default="archive,loc,commons,curated"); p.add_argument("--per-category", type=int, default=4, help="neue Aufnahmen je Jahr/Kategorie und Quelle")
    p.add_argument("--max-mb", type=float, default=40); p.add_argument("--only-free", action="store_true")
    p.add_argument("--only-german", action="store_true", help="nur deutschsprachige Suche (Archive + germanradio)")
    p.add_argument("--relabel", action="store_true", help="nur Sprache der vorhandenen Eintraege neu erkennen, kein Netzwerk")
    p.add_argument("--target", type=int, default=150, help="otr/shellac: Jahre bis zu dieser Gesamtzahl auffüllen")
    p.add_argument("--fill-max", type=int, default=80, help="otr/shellac: höchstens so viele neue je Jahr und Lauf")
    p.add_argument("--workers", type=int, default=6); p.add_argument("--commons-limit", type=int, default=1500)
    a = p.parse_args()
    cat = json.load(open(CATALOG)) if os.path.exists(CATALOG) else {}
    have = {i["id"] for k, y in cat.items() if k[0].isdigit() for l in y.values() for i in l} | \
           {"ia:" + i["id"] for k, y in cat.items() if k[0].isdigit() for l in y.values() for i in l if ":" not in i["id"]}
    for k, y in cat.items():  # alte Eintraege ohne Praefix angleichen
        if k[0].isdigit():
            for l in y.values():
                for i in l:
                    if ":" not in i["id"]: i["id"] = "ia:" + i["id"]
    def save():
        n = sum(len(l) for k, y in cat.items() if k[0].isdigit() for l in y.values())
        for k, y in cat.items():   # Etikettenfoto der Schellackplatte (George-Blood-Digitalisate haben eins)
            if k[0].isdigit():
                for l in y.values():
                    for i in l:
                        if "gbia" in i["id"] and "/" not in i["id"] and "img" not in i: i["img"] = f"https://archive.org/download/{i['id'][3:]}/{i['id'][3:]}_itemimage.jpg"
        cat["_meta"] = {"updated": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), "count": n}
        json.dump(cat, open(CATALOG, "w"), ensure_ascii=False, indent=0, sort_keys=True)
        return n
    if a.relabel:
        n0 = n1 = 0
        for k, y in cat.items():
            if k[0].isdigit():
                for l in y.values():
                    for i in l:
                        n0 += i.get("lang") == "de"
                        if i.get("lang") != "de" and looks_german(i["title"]): i["lang"] = "de"
                        n1 += i.get("lang") == "de"
        print(f"Deutsch erkannt: {n0} -> {n1}"); save(); return
    years, srcs, cats = list(parse_years(a.years)), a.sources.split(","), a.categories.split(",")
    added = 0
    def put(y, c, items):
        nonlocal added
        lst = cat.setdefault(str(y), {}).setdefault(c, [])
        for i in items:
            if BLOCK.search(i["title"] + " " + i["id"]) or VIDEO.search(i["url"]): continue
            if i["id"] not in {x["id"] for x in lst}: lst.append(i); added += 1
    jobs = [(f, y, c) for y in years for c in cats for f in (src_archive, src_loc, src_curated) if f.__name__[4:] in srcs]
    with ThreadPoolExecutor(a.workers) as ex:
        futs = {ex.submit(f, y, c, a.per_category, set(have), a): (f, y, c) for f, y, c in jobs}
        for n, fu in enumerate(as_completed(futs), 1):
            f, y, c = futs[fu]
            try: items = fu.result()
            except Exception as e: print("Fehler", f.__name__, y, c, e, file=sys.stderr); continue
            put(y, c, items)
            if n % 40 == 0: save(); print(f"{n}/{len(jobs)} Aufgaben, +{added}", flush=True)
    if "commons" in srcs:
        for (y, c), items in src_commons(set(years), a).items():
            put(y, c, [i for i in items if c in cats][:a.per_category * 3])
    if "dated" in srcs:
        for (y, c), items in src_dated(set(years), a, have).items():
            put(y, c, items[:a.per_category])
    if "jukebox" in srcs:
        for (y, c), items in src_jukebox(set(years), a, have).items():
            if c in cats: put(y, c, items[:a.per_category])
    if "early" in srcs:
        for (y, c), items in src_early(set(years), a, have).items():
            if c in cats: put(y, c, items[:a.per_category])
    if "arab" in srcs:
        for y, items in src_arab(set(years), a, have).items():
            put(y, "nachrichten", items[:a.per_category])
    for kind in ("otr", "shellac"):
        if kind in srcs:
            yrs = {y for y in years if kind == "otr" or y <= 1935}
            for (y, c), items in src_fill(yrs, a, have, cat, kind).items(): put(y, c, items)
            save()
    n = save()
    print(f"Fertig: +{added} neue Aufnahmen, gesamt {n}")

if __name__ == "__main__":
    main()
