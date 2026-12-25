#!/usr/bin/env python3
"""Baut moments.json: Tondokumente zu den wichtigsten historischen Momenten (archive.org).
Pro Moment: Zeitfenster + Stichwörter -> Treffer mit Datum im Fenster, plus Treffer nur über die Stichwörter im Titel.
Aufruf: python3 tools/build_moments.py --neu
Achtung: ersetzt moments.json komplett. Danach add_events.py, add_modern.py und split_catalog.py ausführen; Handarbeit geht verloren."""
import json, re, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
UA = {"User-Agent": "radiotimemachine/0.4 (moments builder)"}
def get(u):
    for _ in range(4):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=90))
        except Exception: pass
    return {}
MUSIC = re.compile(r"\b(album|song|songs|lieder|symphon\w*|concerto|sonata|karaoke|remix|dj mix|instrumental|soundtrack|playlist|pink floyd|the cure|live at|lux radio)\b", re.I)
# (id, Symbol, Titel, Anzeigedatum, von, bis, Stichwörter (Lucene), Titel-Pflichtwörter (Regex))
M = [
 ("machtergreifung", "🏴", "Machtergreifung 1933", "30.01.–23.03.1933", "1933-01-25", "1933-03-31", '(Hitler OR Machtergreifung OR Ermächtigungsgesetz OR Reichstagsbrand OR Fackelzug OR Hindenburg OR Wels)', r"1933|Ermächtigung|Machtergreifung|Reichstag|Fackelzug"),
 ("olympia36", "🏅", "Olympia Berlin 1936", "01.–16.08.1936", "1936-07-25", "1936-08-20", '(Olympia OR Olympic OR Olympiade OR "Jesse Owens" OR Olympische)', r"1936|Olymp|Owens"),
 ("hindenburg", "🎈", "Hindenburg-Katastrophe 1937", "06.05.1937", "1937-05-01", "1937-05-12", '(Hindenburg OR Zeppelin OR Lakehurst OR "Herbert Morrison" OR humanity)', r"Hindenburg|Zeppelin|Lakehurst|humanity|Morrison"),
 ("weltkrieg2-beginn", "⚔", "Kriegsbeginn 1939", "25.08.–03.09.1939", "1939-08-24", "1939-09-05", '(Polen OR Poland OR Kriegserklärung OR Chamberlain OR Danzig OR Reichstag OR "declaration of war" OR Hitler OR Roosevelt)', r"1939|Kriegserkl|Chamberlain|Polen|Poland|Danzig|declaration"),
 ("dunkirk", "🇬🇧", "Dünkirchen & Churchill 1940", "Mai–Juni 1940", "1940-05-10", "1940-06-30", '(Churchill OR Dunkirk OR Dünkirchen OR "blood toil" OR "finest hour" OR "fight on the beaches" OR Reynaud OR Frankreich)', r"Churchill|Dunkirk|Dünkirchen|1940|beaches|finest"),
 ("pearl-harbor", "🌺", "Pearl Harbor 1941", "07.–11.12.1941", "1941-12-06", "1941-12-12", '("Pearl Harbor" OR "day of infamy" OR Roosevelt OR "declaration of war" OR Kriegserklärung OR Hawaii)', r"Pearl|infamy|Roosevelt|1941|Kriegserkl|declaration"),
 ("dday", "🪖", "D-Day 1944", "06.–07.06.1944", "1944-06-05", "1944-06-10", '("D-Day" OR Normandy OR Normandie OR Eisenhower OR invasion OR Invasion OR Overlord OR Omaha)', r"D-Day|Normand|Eisenhower|invasion|Invasion|1944"),
 ("kriegsende45", "🕊", "Kriegsende 1945", "30.04.–09.05.1945", "1945-04-28", "1945-05-12", '(Kapitulation OR surrender OR "V-E Day" OR "VE Day" OR Dönitz OR Roosevelt OR Churchill OR Truman OR Kriegsende OR "end of the war")', r"Kapitulation|surrender|V-E|VE Day|Dönitz|Kriegsende|1945|end of the war"),
 ("hiroshima", "☢", "Hiroshima 1945", "06.–15.08.1945", "1945-08-05", "1945-08-16", '(Hiroshima OR Nagasaki OR Truman OR "atomic bomb" OR Atombombe OR Hirohito OR "surrender of Japan")', r"Hiroshima|Nagasaki|Truman|atomic|Atombombe|Hirohito|Japan"),
 ("bundesrepublik", "🏛", "Gründung der Bundesrepublik 1949", "23.05.–15.09.1949", "1949-05-20", "1949-09-20", '(Grundgesetz OR Adenauer OR Heuss OR Bundesrepublik OR "Parlamentarischer Rat" OR Bundestag OR Bundeskanzler)', r"Grundgesetz|Adenauer|Heuss|Bundesrepublik|Parlamentarischer|1949"),
 ("17juni", "✊", "17. Juni 1953", "16.–20.06.1953", "1953-06-14", "1953-06-25", '(Aufstand OR "17. Juni" OR Ulbricht OR Volksaufstand OR Streik OR "East Berlin" OR Ostberlin)', r"17\. Juni|Aufstand|Ulbricht|1953|East Berlin|Ostberlin"),
 ("gagarin", "🚀", "Gagarin im All 1961", "12.04.1961", "1961-04-10", "1961-04-20", '(Gagarin OR Wostok OR Vostok OR "first man in space" OR Kosmonaut OR cosmonaut)', r"Gagarin|Wostok|Vostok|space|Kosmonaut|cosmonaut"),
 ("mauerbau", "🧱", "Mauerbau 1961", "13.08.1961", "1961-08-10", "1961-08-31", '(Mauer OR "Berlin Wall" OR Mauerbau OR Ulbricht OR Brandt OR Chruschtschow OR "Checkpoint Charlie" OR "13. August")', r"Mauer|Wall|1961|Ulbricht|Brandt|Checkpoint"),
 ("kuba", "🛰", "Kuba-Krise 1962", "16.–28.10.1962", "1962-10-15", "1962-11-02", '(Cuba OR Kuba OR Kennedy OR Chruschtschow OR Khrushchev OR missile OR blockade OR Blockade)', r"Cuba|Kuba|Kennedy|Khrushchev|Chruschtschow|missile|1962"),
 ("kennedy", "🕯", "Kennedy-Attentat 1963", "22.–25.11.1963", "1963-11-21", "1963-11-27", '(Kennedy OR Dallas OR Oswald OR Johnson OR assassination OR Attentat OR "Lee Harvey Oswald" OR Ruby)', r"Kennedy|Dallas|Oswald|Johnson|assassin|Attentat|1963"),
 ("mlk", "✊", "Martin Luther King", "28.08.1963 / 04.04.1968", "1963-08-26", "1968-04-10", '("Martin Luther King" OR "I have a dream" OR Memphis OR "King assassination" OR "March on Washington")', r"King|dream|Memphis|Washington"),
 ("mond", "🌕", "Mondlandung 1969", "16.–24.07.1969", "1969-07-15", "1969-07-25", '(Apollo OR Armstrong OR Aldrin OR Moon OR Mond OR Mondlandung OR "Tranquility" OR "one small step")', r"Apollo|Armstrong|Moon|Mond|Tranquil|small step|1969"),
 ("muenchen72", "⭕", "Olympia-Attentat München 1972", "05.–06.09.1972", "1972-09-04", "1972-09-10", '(München OR Munich OR Olympia OR Olympic OR Geiselnahme OR hostages OR Fürstenfeldbruck OR "Black September" OR Terror)', r"München|Munich|Olymp|Geisel|hostage|1972"),
 ("nixon", "🏛", "Nixon-Rücktritt 1974", "08.–09.08.1974", "1974-08-05", "1974-08-12", '(Nixon OR Watergate OR resignation OR Rücktritt OR Ford)', r"Nixon|Watergate|resign|Rücktritt|1974"),
 ("challenger", "🛸", "Challenger 1986", "28.01.1986", "1986-01-27", "1986-02-05", '(Challenger OR NASA OR Reagan OR shuttle OR Raumfähre OR "Christa McAuliffe")', r"Challenger|NASA|shuttle|Reagan|1986"),
 ("tschernobyl", "☢", "Tschernobyl 1986", "26.04.–10.05.1986", "1986-04-26", "1986-05-12", '(Tschernobyl OR Chernobyl OR Tschernobyl OR Fallout OR Strahlung OR radiation OR Reaktor OR reactor)', r"Tschernobyl|Chernobyl|Reaktor|reactor|1986|Strahlung|radiation"),
 ("tiananmen", "🐘", "Tian’anmen 1989", "03.–05.06.1989", "1989-05-30", "1989-06-10", '(Tiananmen OR Peking OR Beijing OR Tian\'anmen OR "Tank Man" OR "Platz des Himmlischen Friedens")', r"Tiananmen|Peking|Beijing|1989"),
 ("mauerfall", "🔓", "Mauerfall 1989", "09.–10.11.1989", "1989-11-08", "1989-11-12", '(Mauerfall OR "fall of the Berlin Wall" OR Schabowski OR Bornholmer OR "Berlin Wall" OR Mauer OR Brandt OR Kohl OR Genscher)', r"Mauer|Wall|Schabowski|Mauerfall|1989|Bornholmer|Berlin"),
 ("einheit", "🇩🇪", "Deutsche Einheit 1990", "03.10.1990", "1990-09-28", "1990-10-06", '(Wiedervereinigung OR Einheit OR "German reunification" OR Kohl OR Weizsäcker OR Einigungsvertrag OR "Tag der Deutschen Einheit")', r"Wiedervereinigung|Einheit|reunification|Kohl|1990|Weizsäcker"),
]
def fields(): return ["identifier", "title", "date", "language", "creator"]
def search(q, rows=60):
    p = urllib.parse.urlencode({"q": q, "fl[]": fields(), "sort[]": "downloads desc", "rows": rows, "output": "json"}, doseq=True)
    return get("https://archive.org/advancedsearch.php?" + p).get("response", {}).get("docs", [])
def pick_mp3(ident, maxmb):
    fs = [f for f in get("https://archive.org/metadata/" + ident).get("files", []) if f["name"].lower().endswith(".mp3") and 200_000 < int(f.get("size", 0) or 0) <= maxmb * 1e6]
    return max(fs, key=lambda f: int(f["size"]))["name"] if fs else None
def station_of(d):
    c = d.get("creator"); c = c[0] if isinstance(c, list) and c else c
    if c and len(str(c)) < 30: return str(c)
    return re.split(r" - |: | – ", str(d["title"]))[0][:26]
def lang_of(d):
    l = str(d.get("language") or "")
    return "de" if re.search(r"ger|deu|german", l, re.I) else "ar" if re.search(r"ara", l, re.I) else "fr" if re.search(r"fre|fra|french", l, re.I) else "ru" if re.search(r"rus", l, re.I) else "en" if re.search(r"en", l, re.I) else ""
def moment(m, maxmb=60, cap=18):
    mid, icon, title, shown, a, b, kw, must = m
    docs = search(f"mediatype:audio AND date:[{a} TO {b}] AND {kw}") + search(f'mediatype:audio AND language:(German OR ger OR deu) AND title:{kw} AND date:[{a[:4]}-01-01 TO {b[:4]}-12-31]', 20)
    # Treffer ohne Datumsfeld: Jahr im Titel + Pflichtwort
    docs += [d for d in search(f"mediatype:audio AND title:{kw} AND title:({a[:4]})", 40) if not d.get("date")]
    out, seen = [], set()
    for d in docs:
        t = str(d["title"])
        if d["identifier"] in seen or MUSIC.search(t) or not re.search(must, t, re.I): continue
        seen.add(d["identifier"]); out.append(d)
    out = out[:cap + 10]
    def work(d):
        n = pick_mp3(d["identifier"], maxmb)
        if not n: return None
        i = d["identifier"]
        return {"id": "ia:" + i, "title": str(d["title"])[:110], "url": f"https://archive.org/download/{i}/{urllib.parse.quote(n)}", "source": "https://archive.org/details/" + i,
                "license": "unklar", "lang": lang_of(d), "station": station_of(d), "date": str(d.get("date") or "")[:10]}
    with ThreadPoolExecutor(6) as ex: tr = [x for x in ex.map(work, out) if x][:cap]
    print(f"{mid}: {len(tr)} Aufnahmen", file=sys.stderr)
    return {"id": mid, "icon": icon, "title": title, "shown": shown, "from": a, "to": b, "tracks": tr}
if __name__ == "__main__":
    if "--neu" not in sys.argv: sys.exit("moments.json enthält von Hand Ergänztes. Wirklich komplett neu bauen: --neu")
    res = [moment(m) for m in M]
    json.dump({"moments": res}, open("moments.json", "w"), ensure_ascii=False, indent=1)
    print(sum(len(r["tracks"]) for r in res), "Aufnahmen,", len(res), "Momente")
