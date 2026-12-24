#!/usr/bin/env python3
"""Deutsche Rundfunk-Nachrichten 1920–1976 aus der Sammlung „Geschichte im Spiegel der Nachrichten“ (915 Dateien, archive.org).
Übersetzt die Dateinamen („19530617 18.00 r schuesse am potsdamer platz 2 .mp3“) in lesbare Titel; mehrere Meldungen eines Tages werden
eine Folge ("parts" mit eigenem Titel je Teil). Braucht für Umlaute und Großschreibung eine deutsche Wortliste (Debian/Ubuntu: Paket wngerman).
  python3 tools/add_newsbox.py --dict /usr/share/dict/ngerman [--show]      danach resolve_direct.py und split_catalog.py"""
import argparse, collections, json, os, re, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fill_durations import fetch, secs, ROOT
ITEM = "19490920KonradAdenauerRegierungserklaerungImBundestag68m20sNewsGeschichteImSpieg"
SENDER = {"r": "RIAS", "rias": "RIAS", "br": "Berliner Rundfunk", "sfb": "SFB", "nwdr": "NWDR", "ds": "Deutschlandsender", "deutschlandsender": "Deutschlandsender", "ddr": "DDR-Rundfunk", "bbc": "BBC", "afn": "AFN", "norag": "NORAG", "swf": "SWF", "mdr": "Mitteldeutscher Rundfunk", "ndr": "NDR",
 "stamerika": "Stimme Amerikas", "imt": "Nürnberger Prozess", "okw": "Wehrmachtsbericht", "drahtlosdienst": "Drahtloser Dienst", "sender1212": "Sender 1212", "pk": "Propagandakompanie", "propagandakommando": "Propagandakompanie", "funkstunde": "Funk-Stunde Berlin", "ravag": "RAVAG Wien", "ard": "ARD", "dff": "DDR-Fernsehen", "tass": "TASS", "dw": "Deutsche Welle", "suedfunk": "Süddeutscher Rundfunk"}
MULTI = [("fnkstd berlin", "Funk-Stunde Berlin"), ("funkstd berlin", "Funk-Stunde Berlin"), ("stimme amerikas", "Stimme Amerikas"), ("radio prag", "Radio Prag"), ("radio kairo", "Radio Kairo"), ("radio algier", "Radio Algier"), ("radio peking", "Radio Peking"), ("radio tirana", "Radio Tirana"), ("kol israel", "Kol Israel"), ("radio luxemburg", "Radio Luxemburg"), ("soldatensender west", "Soldatensender West"), ("berliner rundfunk", "Berliner Rundfunk"), ("grossdeutscher rundfunk", "Großdeutscher Rundfunk"), ("reichssender berlin", "Reichssender Berlin"), ("alle sender", "Alle Sender"), ("radio stuttgart", "Radio Stuttgart"), ("stadtfunk lpz", "Stadtfunk Leipzig")]
KURZ = {"n": "Nachrichten", "nachr": "Nachrichten", "rep": "Reportage", "rpt": "Reportage", "komm": "Kommentar", "int": "Interview", "gespr": "Gespräch", "korr": "Korrespondentenberichte", "lfd": "laufendes", "akt": "Aktuelle", "zif": "Zeit im Funk", "ram": "Rundschau am Mittag", "raa": "Rundschau am Abend", "ts": "Tagesschau", "ak": "Aktuelle Kamera", "sta": "Sendung", "direkt": "Direktübertragung", "kgb": "Kundgebung", "kdgb": "Kundgebung", "sdg": "Sendung", "sondersdg": "Sondersendung", "dt": "deutscher", "frz": "französische", "brit": "britische", "tschech": "tschechischer", "chin": "chinesische", "amerik": "amerikanische", "niederl": "niederländische", "ital": "italienische", "russ": "russisch", "ung": "ungarisch", "engl": "englisch", "eng": "englisch",
 "u": "und", "o": "Ost", "w": "West", "forts": "Fortsetzung", "dtschld": "Deutschland", "dld": "Deutscher Rundfunk:", "sptp": "Sportpalast:", "rtg": "Reichstag", "btg": "Bundestag", "btgs": "Bundestags", "lpz": "Leipzig", "nbg": "Nürnberg", "fam": "Familie", "abg": "Abgeordnete", "vors": "Vorsitzender", "praes": "Präsident", "prov": "provisorische", "int.": "Interview", "rdfk": "Rundfunk", "rdfks": "Rundfunks", "bhf": "Bahnhof", "hbhf": "Hauptbahnhof", "ob": "Oberbürgermeister", "amt": "amtierender", "gen": "General", "v": "von", "svv": "Stadtverordnetenversammlung", "svv.": "Stadtverordnetenversammlung", "uebertr": "Übertragung", "pr": "Prozess", "sd": "Sender", "be": "Berliner Ensemble", "disk": "Diskussion", "mod": "Moderation", "ansp": "Ansprache", "festakt": "Festakt", "xx": "", "xxxx": "", "haw": "", "lz": "LZ", "x": "", "a": "A", "tel": "Telefon", "telverkehr": "Telefonverkehr", "innerstaedt": "innerstädtischer", "geb": "Geburts", "stadtpal": "Stadtpalast", "hochkomm": "Hochkommissar", "konf": "Konferenz", "pressekonf": "Pressekonferenz", "gedenksdg": "Gedenksendung", "wahlsondersdg": "Wahlsondersendung", "nachrichtensdg": "Nachrichtensendung", "frontberichtssdg": "Frontberichtssendung", "programmdir": "Programmdirektor", "auslandsdt": "Auslandsdeutsche", "sudetendt": "Sudetendeutsche", "i": "", "view": "Interview", "dc": "Washington", "tisou": "Tisou", "min": "Minister", "weltfestsp": "Weltfestspiele:", "volkskammer": "Volkskammer", "grosskgb": "Großkundgebung", "schlusskgb": "Schlusskundgebung", "schlusskdgb": "Schlusskundgebung", "protestkdgb": "Protestkundgebung", "wahlkgb": "Wahlkundgebung", "jugendkgb": "Jugendkundgebung", "auszeichn": "Auszeichnung von", "bedingungsl": "bedingungslosen", "palaest": "palästinensisches", "ueberleb": "Überlebender", "dresd": "Dresdner", "bombenangr": "Bombenangriffs", "karlh": "Karlshorst", "heidelbger": "Heidelberger", "volksrat": "Volksrat", "fr": "Friedrich-", "veranst": "Veranstaltungen", "brunwdr": "Berliner Rundfunk und NWDR: ", "org": "Organisation", "techn": "technische", "entw": "Entwicklung", "univ": "Universität", "westl": "westlich", "reko": "Rekonstruktion", "eroeffn": "Eröffnung", "wehrtechn": "wehrtechnischen", "oscharff": "Oberscharführer", "maj": "Major", "ek": "Eisernes Kreuz", "ua": "und andere", "sylvesteransprache": "Silvesteransprache", "bi": "Bi-", "sportp": "Sportpalast:", "kundgeb": "Kundgebung", "reichspror": "Reichspropaganda", "redaktionskonf": "Redaktionskonferenz"}
TIPP = {"arc": "Ark", "getuerkte": "gestellte", "ehrhard": "Erhard", "ehrhards": "Erhards", "linses": "Linses", "luebkes": "Lübkes", "surveyer": "Surveyor", "propaganta": "Propaganda", "hochaus": "Hochhaus", "feiheitssender": "Freiheitssender", "nuernbergeger": "Nürnberger", "scharnowksi": "Scharnowski", "heimkehrrer": "Heimkehrer", "erdumfauf": "Erdumlauf", "umbennenung": "Umbenennung", "philipinen": "Philippinen", "dias": "das", "zumtod": "zum Tod", "rerlin": "Berlin", "grosdeutschen": "Großdeutschen", "ungeschn": "ungeschnitten", "grohnau": "Gronau", "forder": "fordert", "ausfuerlicher": "ausführlicher", "pitsburgh": "Pittsburgh", "tschichau": "Tschichau", "loewenthal": "Löwenthal", "bruening": "Brüning", "schuetz": "Schütz", "goettling": "Göttling", "doenitz": "Dönitz", "goering": "Göring", "hess": "Heß", "schroeder": "Schroeder", "loebe": "Löbe", "georgi": "Georgi", "muellerstr": "Müllerstraße", "ringstr": "Ringstraße", "muenzstrasse": "Münzstraße", "masurenallee": "Masurenallee", "roehm": "Röhm", "buerkel": "Bürckel", "koeln": "Köln", "muenchen": "München", "nuernberg": "Nürnberg", "oesterreich": "Österreich", "kuestrin": "Küstrin", "kuestrins": "Küstrins", "lueneburg": "Lüneburg", "roechling": "Röchling", "brd": "BRD", "ddr": "DDR", "cssr": "ČSSR", "spd": "SPD", "sed": "SED", "cdu": "CDU", "kpd": "KPD", "nato": "NATO", "dgb": "DGB", "fdjlern": "FDJlern", "eko": "Eisenhüttenkombinat", "smad": "SMAD", "unrra": "UNRRA", "apo": "APO", "csr": "ČSR", "bdm": "BDM", "hj": "HJ", "ss": "SS", "sa": "SA", "rad": "RAD", "nsv": "NSV", "nkfd": "NKFD", "us": "US-", "ioc": "IOC", "lkw": "Lkw", "nsdap": "NSDAP", "wls": "WLS", "rb": "", "rbd": "Reichsbahndirektion", "ii": "II.", "vi": "VI.", "kaleu": "Kapitänleutnant", "uspraesident": "US-Präsident", "xxx": "", "wjasma": "Wjasma", "volskammer": "Volkskammer", "regierungserkaerung": "Regierungserklärung", "schmehling": "Schmeling", "hoess": "Höß", "nwdr": "NWDR", "okw": "OKW", "fs": "Fernsehen:", "sfb": "SFB", "tass": "TASS", "dw": "Deutsche Welle", "ndr": "NDR", "kdka": "KDKA", "br": "", "xxxxxx": "", "kwo": "KWO", "brt": "Bruttoregistertonnen", "drahtlosdienst": "Drahtloser Dienst:", "olymp": "olympisches", "fnkstd": "Funk-Stunde:", "funkstd": "Funk-Stunde:", "kw": "Kurzwellen-", "froehlich": "Fröhlich", "wiener": "Wiener", "goldenes": "Goldenes", "r": "RIAS:", "su": "der Sowjetunion", "ts": "Tagesschau", "volkssturmmaennern": "Volkssturmmännern", "vox": "Vox-", "dt": "deutscher"}
NOMEN = set("platz ansage absage angriff rennen fahrt dienst kurt ernst karl max hans willi otto ende ausstieg opfer toten zeit krieg spiele feuer lauf buch rede platze familie hoeren luegen gruesse strafen frage fragen reich lehre angriffe beginn hunger spende staffel koffer probe spielen berichte tage meldungen abkommen abschied betrieb wochenschau braun wilde trauer".split())
KLEIN = set("in im am an auf aus bei bis das dem den der des die ein eine einem einen einer es fuer gegen hat ist mit nach nicht oder seit sich sind so ueber um und unter vom von vor war was waehrend weil wenn wie wieder wird zu zum zur zwischen wir sie er durch als alle haben hinter dass ueberall sowjetischer neuen neue neues erste erster ersten letzter ohne".split())
def words(path):
    D = {}; tr = lambda s: s.lower().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")
    for w in open(path, encoding="utf-8"): D.setdefault(tr(w.strip()), []).append(w.strip())
    return D
def spell(w, D, miss):
    if w in TIPP: return TIPP[w]
    if w in D:
        c = D[w]; low = [x for x in c if x[0].islower()]; up = [x for x in c if x[0].isupper()]
        if w in KLEIN and low: return low[0]
        c = up or low
        if not up and len(w) > 3 and w in NOMEN: return low[0].capitalize()
        return min(c, key=lambda x: (x.isupper(), "ue" in x.lower() or "oe" in x.lower() or "ae" in x.lower(), len(x)))
    for i in range(len(w) - 3, 3, -1):   # Zusammensetzung aus zwei bekannten Wörtern
        a, b = w[:i], w[i:]
        for a2 in (a, a[:-1] if a.endswith("s") else a):
            if a2 in D and b in D and any(x[0].isupper() for x in D[a2]): return spell(a2, D, miss) + a[len(a2):] + spell(b, D, miss).lower()
    miss[w] += 1
    if not re.search(r"goebbels|oetker|michael|israel|raeder|loe[sw]|quer", w): w = re.sub(r"(?<![aeq])ue", "ü", re.sub(r"oe", "ö", re.sub(r"ae", "ä", w)))
    return w.capitalize()
def title(name, D, miss):
    s = re.sub(r"\.mp3$", "", name, flags=re.I).strip(); m = re.match(r"(\d{4})(\d\d|xx)(\d\d|xx|\dx)\s*", s) or re.match(r"(19\d\d)()()x*\s*", s)
    y, mo, da = m.groups() if m else ("", "", ""); s = s[m.end():] if m else s; date = f"{da}.{mo}.{y}" if mo.isdigit() and da.isdigit() and mo != "00" and da != "00" else ""
    s = re.sub(r"\(\d+m \d+s\)", "", s); hour = ""; s = re.sub(r"\brep\.(?=\w)", "rep. ", s); s = re.sub(r"^(\d\d\.\d\d)\.(?=[a-z])", r"\1 ", s); s = re.sub(r"^[1-5] (?=kurt|konrad|bundestag|r )", "", s); h = re.match(r"([01]\d|2[0-4])[. ]([0-5]\d)\.?\s", s)
    if h: hour, s = f"{h[1]}.{h[2]} Uhr", s[h.end():]
    s = re.sub(r"^\d\d\.svv \d\d ?", lambda q: q[0].split(".")[0] + ". Stadtverordnetenversammlung: ", s); s = re.sub(r"70\.geb\.tag", "70. Geburtstag", s); src = ""
    s = s.strip(); low = s.lower(); pre = re.match(r"\d+\. Stadt\w+: ", s); head = pre[0] if pre else ""; s = s[len(head):]
    if head and re.match(r"\d+\. ?svv", s): head = ""
    for a, b in MULTI:
        if s.lower().startswith(a): src, s = b, s[len(a):]; break
    else:
        q = re.match(r"(\d )?([a-zäöü0-9]+)\.?(?=\s|$)", s.lower())
        if q and q[2] in SENDER and not (q[2] == "ard" and False): src, s = SENDER[q[2]], s[q.end():]
    out = re.sub(r"[A-Za-zÄÖÜäöüß]+\.?", lambda q: (lambda w, dot: KURZ[w] if w in KURZ else spell(w, D, miss) + (dot if w in ("dr",) else dot))(q[0].rstrip(".").lower(), "." if q[0].endswith(".") else ""), s)
    out = re.sub(r"\s+", " ", re.sub(r"(?<=\w)\.(?=\s|$)(?<!Dr\.)(?<!\d\.)", "", out)).strip(" .,"); out = re.sub(r"\b(Ost|West) (Berlin\w*|Deutschland|Zone|Alliierte\w*|CDU)", r"\1-\2", out).replace("Bi- Zone", "Bizone").replace("US- ", "US-").replace("Friedrich- ", "Friedrich-")
    out = re.sub(r"\s+([,:)])", r"\1", re.sub(r"::", ":", out)); out = (head + out).strip(" :,") or "Nachrichten"; out = out[0].upper() + out[1:]
    out = out.replace("RundfunkAnsprache", "Rundfunkansprache").replace("FortsetzungNachrichten", "Fortsetzung").replace("teil1 2", "").replace("BundestagsWahl", "Bundestagswahl").replace("Ost Ton", "O-Ton").replace("neue deutscher", "neue deutsche").replace("oder Neiße Linie", "Oder-Neiße-Linie").replace("mit amtierender", "mit dem amtierenden").replace("Vox- ", "Vox-").replace("Kurzwellen- ", "Kurzwellen-").replace("A Bombe", "Atombombe").replace("Bolsch ", "Bolschewistische ").replace(" Lh ", " Lufthansa-")
    out = re.sub(r"\s+,|,(?=\S)", ", ", re.sub(r"(\d)\.(?=[A-ZÄÖÜa-z])", r"\1. ", out)); out = re.sub(r"\bDr\.(?=\S)", "Dr. ", out).replace("  ", " ")
    out = re.sub(r"^(Nachrichten|Reportage|Kommentar|Sondermeldung|Tagesschau|Zeit im Funk|Rundschau am \w+|Direktübertragung|Interview|Bundestag|Ansage)(?: |: )(?=(?:\d+\. ?)?[A-ZÄÖÜ])", r"\1: ", out); out = re.sub(r"^(Deutscher|Deutsche|Deutsches)$", "Sendung auf Deutsch", out)
    if src == "Berliner Rundfunk" and int(y or 0) >= 1972: src = "Bayerischer Rundfunk"
    if out.endswith("im RIAS") and src == "RIAS": src = ""
    zus = ", ".join(x for x in (src, hour) if x)
    return y, date, out + (f" ({zus})" if zus else "")
def main():
    p = argparse.ArgumentParser(); p.add_argument("--dict", default="/usr/share/dict/ngerman"); p.add_argument("--cache"); p.add_argument("--show", action="store_true"); a = p.parse_args()
    D, miss = words(a.dict), collections.Counter(); path = os.path.join(ROOT, "catalog.json"); C = json.load(open(path, encoding="utf-8"))
    if a.cache: F = [(f[0], f[1]) for f in json.load(open(a.cache))[ITEM]]
    else: F = [(f["name"], f.get("length")) for f in json.loads(fetch(f"https://archive.org/metadata/{ITEM}/files")[0])["result"]]
    days = collections.OrderedDict(); double = 0; W = lambda s: set(re.findall(r"[a-zäöüß]{5,}", s.lower())) - {"reportage", "nachrichten", "rundfunk", "deutscher", "kommentar", "series", "historical", "sender"}
    def twin(y, name, d, t):   # dieselbe Aufnahme steht schon einzeln im Katalog
        iso = f"{name[:4]}-{name[4:6]}-{name[6:8]}"
        return any(ITEM not in o["id"] and abs((o.get("d") or 0) - d) <= 2 and (iso in o["title"] and W(t) & W(o["title"]) or len(W(t) & W(o["title"])) > 1) for l in C.get(y, {}).values() for o in l if not o.get("gone"))
    for l in C["1949"].values():   # der bisherige Sammeleintrag spielte die falsche Datei (Pittsburgh 1920): zeigt jetzt auf Adenauers Regierungserklärung, nach der die Sammlung heißt
        for o in l:
            if o["id"] == "ia:" + ITEM: g = next(f for f in F if f[0].startswith("19490920 ") and "68m" in f[0]); o.update(title="Konrad Adenauer: erste Regierungserklärung im Bundestag · 20.09.1949", url=f"https://archive.org/download/{ITEM}/{urllib.parse.quote(g[0])}", d=round(secs(g[1])), g=1, lang="de"); [o.pop(q, None) for q in ("u2", "x")]; F.remove(g)
    for name, l in sorted(F):
        if not name.lower().endswith(".mp3"): continue
        y, date, t = title(name, D, miss)
        if not y: y = (re.search(r"19[2-7]\d", name) or ["1946" if name.startswith("alltag") else "1944" if "freies deutschland" in name or "sender freies" in name else "1952"])[0]; date = ""; t = re.sub(r"^Alltag ", "", t); t = "Alltag nach dem Krieg: " + t[0].upper() + t[1:] if name.startswith("alltag") else t
        if not 1920 <= int(y) <= 1990: continue
        if twin(y, name, round(secs(l)), t): double += 1; continue
        days.setdefault((y, date or ("alltag" if name.startswith("alltag") else name)), []).append((name, round(secs(l)), t))
    n = 0; have = {t["id"] for y in C if y.isdigit() for l in C[y].values() for t in l}
    for (y, key), L in days.items():
        date = key if re.fullmatch(r"\d\d\.\d\d\.\d{4}", key) else ""; url = lambda f: f"https://archive.org/download/{ITEM}/{urllib.parse.quote(f)}"; name, d, t = L[0]; tag = f" · {date}" if date else ""
        rec = {"id": f"ia:{ITEM}/{name}", "title": t + tag, "url": url(name), "source": f"https://archive.org/details/{ITEM}", "license": "unklar", "lang": "de", "g": 1, "d": d, "c": "Geschichte im Spiegel der Nachrichten"}
        if len(L) > 1: rec["parts"] = [[f, dd, tt + tag] for f, dd, tt in L]
        cat = "politik" if re.search(r"\b(Rede|Ansprache|Regierungserklärung|\w*ansprache|\w*rede)\b", t) else "geschichte" if key == "alltag" else "nachrichten"
        if a.show: print(y, cat, *(f"\n     {f[:60]:62}{tt}" for f, _, tt in L))
        if rec["id"] not in have: C.setdefault(y, {}).setdefault(cat, []).append(rec); n += 1
    print(n, "Einträge,", sum(map(len, days.values())), "Dateien,", double, "schon im Katalog; unbekannte Wörter:", " ".join(w for w, _ in miss.most_common()))
    if not a.show: json.dump(C, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
if __name__ == "__main__": main()
