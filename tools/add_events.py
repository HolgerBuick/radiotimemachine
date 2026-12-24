#!/usr/bin/env python3
"""Historische Momente aus dem eigenen Katalog: sucht die deutschen Aufnahmen der jeweiligen Tage heraus und trägt sie, zeitlich geordnet und nach Sender getrennt, in moments.json ein.
Neue Momente werden angelegt, vorhandene ergänzt. Aufruf (nach add_newsbox.py, add_tapes.py, add_parts.py, resolve_direct.py): python3 tools/add_events.py [--show]"""
import json, pathlib, re, sys, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from split_catalog import ISO, DMY, tidy
ROOT = pathlib.Path(__file__).resolve().parent.parent
# id, Titel, Anzeige, von, bis, Titelmuster (leer = alle datierten deutschen Aufnahmen dieser Tage), zusätzliche Aufnahmen (Kennung, Datei, Titel, Sender, Sprache, Datum, Sekunden)
A = lambda i, f, t, s, l, d, n: (i, f, t, s, l, d, n)
E = [
 ("luftbruecke", "Berliner Blockade und Luftbrücke", "24.06.1948–12.05.1949", "1948-06-15", "1949-05-15", "", []),
 ("zweistaaten", "Zwei deutsche Staaten 1949", "September–Oktober 1949", "1949-09-07", "1949-10-20", "", []),
 ("juni53", "17. Juni 1953", "16.–24.06.1953", "1953-06-15", "1953-06-26", "", []),
 ("bern", "Das Wunder von Bern 1954", "04.07.1954", "1954-07-01", "1954-07-10", "", [A("bern-1954", "1. Halbzeit.mp3", "WM-Endspiel Deutschland – Ungarn, 1. Halbzeit", "Bern", "de", "1954-07-04", 2874), A("bern-1954", "2. Halbzeit.mp3", "WM-Endspiel Deutschland – Ungarn, 2. Halbzeit", "Bern", "de", "1954-07-04", 3488)]),
 ("ungarn", "Aufstand in Ungarn 1956", "23.10.–04.11.1956", "1956-10-20", "1956-11-15", "", []),
 ("mauerbau", "Mauerbau 1961", "13.08.1961", "1961-08-10", "1961-08-31", "", [A("kennedy-addressing-berlin-crisis-610715", "Kennedy Addressing Berlin Crisis 610715.mp3", "John F. Kennedy: Rede zur Berlin-Krise", "Washington", "en", "1961-07-25", 1876), A("jfks19630626", "jfk_1963_0626_berliner.mp3", "John F. Kennedy: „Ich bin ein Berliner“", "Washington", "en", "1963-06-26", 517)]),
 ("prag", "Prag 1968", "21.08.1968", "1968-07-15", "1968-09-15", "", [A("TheCzechCrisis1968", f, t, s, "en", "1968-08-21", n) for f, t, s, n in [("01. 21 Aug 1968 ABC-TV News.mp3", "Eilmeldung zum Einmarsch", "ABC New York", 182), ("03. U.N. Security Council.mp3", "Sitzung des UN-Sicherheitsrats", "Vereinte Nationen", 978), ("04. Radio Peking.mp3", "Radio Peking zum Einmarsch", "Radio Peking", 926), ("05. Radio Moscow.mp3", "Radio Moskau zum Einmarsch", "Radio Moskau", 1088), ("06. VOA- Special English.mp3", "Stimme Amerikas in einfachem Englisch", "Stimme Amerikas", 372), ("07. Czech Crisis- various.mp3", "Kurzwellensender zum Einmarsch", "Kurzwelle", 1931)]]),
 ("sechstage", "Sechstagekrieg 1967", "05.–10.06.1967", "1967-05-20", "1967-06-15", "", []),
 ("muenchen72", "Olympia-Attentat München 1972", "05.–06.09.1972", "1972-09-04", "1972-09-12", "", []),
 ("kriegsende45", None, None, "1945-04-28", "1945-05-12", "", []), ("kennedy", None, None, "1963-11-22", "1963-11-27", "", []), ("mond", None, None, "1969-07-15", "1969-07-25", "", []), ("olympia36", None, None, "1936-08-01", "1936-08-16", "", []), ("weltkrieg2-beginn", None, None, "1939-08-31", "1939-09-05", "", []),
 ("mauerfall", None, None, "1989-11-09", "1989-12-31", "Fall der Mauer", [A("FallOfTheBerlin", "01. Radio Berlin International.mp3", "Radio Berlin International zur Maueröffnung", "Radio Berlin International", "en", "1989-11-10", 164), A("FallOfTheBerlin", "02. BBC News (11-00GMT).mp3", "BBC-Nachrichten zur Maueröffnung", "BBC", "en", "1989-11-10", 353), A("FallOfTheBerlin", "03. Swiss Radio International.mp3", "Schweizer Radio International", "Schweizer Radio", "en", "1989-11-10", 198)]),
 ("einheit", None, None, "1990-01-01", "1990-12-31", "Weg zur Deutschen Einheit", [A("sraa-elections-in-east-germany-19-march-1990", "(2)Radio Berlin International.mp3", "Radio Berlin International zur Volkskammerwahl", "Radio Berlin International", "en", "1990-03-19", 590), A("radio-berlin-international-01-july-1990", "RadioBerlinInternational-01July1990.mp3", "Radio Berlin International am Tag der Währungsunion", "Radio Berlin International", "en", "1990-07-01", 2585), A("19901002KunstrauschAusschnittWiedervereinigungssendung", "19901002_Kunstrausch_Ausschnitt_Wiedervereinigungssendung.mp3", "Kunstrausch: Sendung in der Nacht der Wiedervereinigung", "Radio 100 Berlin", "de", "1990-10-02", 2912)]),
 ("tiananmen", None, None, "1989-05-01", "1989-06-30", "China im Wandel|Gorbatschow in China", []),
 ("sowjetunion", None, None, "1990-01-01", "1991-12-31", "Das Ende Der UDSSR", []),
]
SEND = re.compile(r"\((RIAS|SFB|NWDR|NDR|SWF|BBC|AFN|ARD|DDR-Rundfunk|DDR-Fernsehen|Berliner Rundfunk|Deutschlandsender|Drahtloser Dienst|Wehrmachtsbericht|Propagandakompanie|Großdeutscher Rundfunk|Stimme Amerikas|Radio \w+|Kol Israel|Sender 1212|Stadtfunk Leipzig|Freiheitssender 904)[,)]")
def parts(t):
    if "parts" not in t: return [t]
    item = t["url"].split("/download/")[1].split("/")[0]; at = t.get("u2", "").find(f"/{item}/"); out = []
    for i, (f, d, *own) in enumerate(t["parts"]):
        q = urllib.parse.quote(f); x = {a: b for a, b in t.items() if a not in ("parts", "u2")}; x.update(id=t["id"] if urllib.parse.unquote(t["url"]).endswith("/" + f) else f"ia:{item}/{f}", title=own[0] if own else f"{t['title']} ({i + 1})", d=d, url=f"https://archive.org/download/{item}/{q}")
        if at > 0: x["u2"] = t["u2"][:at] + f"/{item}/{q}"
        out.append(x)
    return out
def when(s):
    m = ISO.search(s)
    if m: return f"{m[1]}-{m[2]}-{m[3]}"
    m = DMY.search(s); return f"{m[3]}-{int(m[2]):02}-{int(m[1]):02}" if m else ""
def main():
    C = json.loads((ROOT / "catalog.json").read_text()); p = ROOT / "moments.json"; D = json.loads(p.read_text()); by = {m["id"]: m for m in D["moments"]}
    for mid, title, shown, a, b, pat, extra in E:
        m = by.get(mid)
        if not m: m = {"id": mid, "title": title, "shown": shown, "from": a, "to": b, "tracks": []}; D["moments"].append(m)
        have = {t["id"] for t in m["tracks"]} | {t["url"] for t in m["tracks"]}; new = []
        for k, l in C.get(a[:4], {}).items() if a[:4] == b[:4] else [(k, l) for y in range(int(a[:4]), int(b[:4]) + 1) for k, l in C.get(str(y), {}).items()]:
            for t in l:
                if t.get("gone") or k == "kultur" and not t.get("g"): continue
                if "Glasgow" in t["title"]: continue   # Fußball zufällig in denselben Tagen
                if pat and not re.search(pat, t["title"]): continue
                for x in parts(tidy(t, a[:4], k)):
                    d = when(x["title"])
                    if x["lang"] != "de" or not pat and not a <= d <= b or d and not a <= d <= b and pat != "Weg zur Deutschen Einheit": continue
                    s = SEND.search(x["title"]); x["station"] = s[1] if s else "Deutscher Rundfunk" if a < "1945-06" or pat or not m.get("icon") else "Deutsche Berichte"; x["date"] = d or a[:4]; b0 = re.search(r"Band (\d+)", x["title"]); n = int(b0[1]) if b0 else 99
                    if mid == "einheit": x["station"] = "Winter 1990" if n < 15 else "Frühjahr 1990" if n < 31 else "Sommer 1990" if n < 54 else "Herbst 1990"
                    if mid == "mauerfall": x["station"] = "Dezember 1989" if "Dezember" in x["title"] or "Ceau" in x["title"] else "November 1989"
                    if pat: x["_"] = f"{n:03}{x['title']}" if b0 else ""
                    x.pop("p", None); new.append(x)
        for i, f, t, s, l, d, n in extra: new.append({"id": f"ia:{i}/{f}", "title": t, "url": f"https://archive.org/download/{i}/{urllib.parse.quote(f)}", "source": f"https://archive.org/details/{i}", "license": "unklar", "lang": l, "station": s, "date": d, "d": n})
        seen = set(); new = [x for x in new if x["id"] not in have and x["url"] not in have and not (x["id"] in seen or seen.add(x["id"]))]
        new.sort(key=lambda x: (x.pop("_"),) if x.get("_") else ("",) if "_" in x and x.pop("_") == "" else (x["date"] if len(x["date"]) > 4 else x["date"] + "-99", (re.search(r"(\d\d\.\d\d) Uhr", x["title"]) or ["", ""])[1] if re.search(r"(\d\d\.\d\d) Uhr", x["title"]) else ""))
        for x in new: x["ser"] = f"{mid}/{x['station']}"   # auf jedem Sender der zeitlichen Reihe nach
        m["tracks"] += new; print(mid, "+", len(new), "=", len(m["tracks"]), f"{sum(x['d'] for x in new) / 3600:.1f} h", sorted({x['station'] for x in new}))
        if "--show" in sys.argv: [print("     ", x["date"], x["d"], x["title"][:90]) for x in new[:: max(1, len(new) // 9)]]
    if "--show" not in sys.argv: p.write_text(json.dumps(D, ensure_ascii=False, indent=1))
if __name__ == "__main__": main()
