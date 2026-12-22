#!/usr/bin/env python3
"""Baut specials.json (Sondersendung 11.–20. September 2001) aus einer kuratierten Liste von archive.org-Aufnahmen.
Dateinamen/Größen werden über die archive.org-Metadaten ermittelt. Aufruf: python3 tools/build_specials.py"""
import json, sys, urllib.parse, urllib.request
UA = {"User-Agent": "radiotimemachine/0.3 (specials builder)"}
# (identifier, Sendername, Sprache, Datum, Hinweis)
ITEMS = [
 ("wabc_am_77_sept_11_broacast", "WABC New York", "en", "2001-09-11"), ("wfan911broadcastfull", "WFAN New York", "en", "2001-09-11"),
 ("September112001WORRadio", "WOR New York", "en", "2001-09-11"), ("wcbs-880-9-11-coverage", "WCBS 880 New York", "en", "2001-09-11"),
 ("wnyc-september-11th-2001-live-broadcast", "WNYC New York", "en", "2001-09-11"), ("kfi_am_640_sept_11_full", "KFI Los Angeles", "en", "2001-09-11"),
 ("koham780sept11", "KOH Reno", "en", "2001-09-11"), ("eric-hogue-9-11-radio-broadcast", "KTKZ Sacramento", "en", "2001-09-11"),
 ("kq-morning-show-full-september-11-2001-audio-coverage", "KQRS Minneapolis", "en", "2001-09-11"),
 ("the-keeler-tapes-keeler-in-the-morning-9-11-radio-show-9-11-01-480p-30fps-h-264-128kbit-aac", "Keeler in the Morning", "en", "2001-09-11"),
 ("MarkAndBrian-2001-09-11", "Mark & Brian", "en", "2001-09-11"), ("alex-jones-09-11", "Alex Jones Show", "en", "2001-09-11"),
 ("coast-to-coast-am-late-night-talkradio-with-art-bell-from-september-11-2001", "Coast to Coast AM", "en", "2001-09-11"),
 ("2001.09.11-3-pm-kaos", "KAOS Olympia", "en", "2001-09-11"), ("9-11-2001-tape-side-a", "Radio Frankfort MI", "en", "2001-09-12"),
 ("voa-news-now-2001-09-11", "Voice of America", "en", "2001-09-11"), ("bbc-radio-4-the-world-tonight-9-11-2001", "BBC Radio 4 · World Tonight", "en", "2001-09-11"),
 ("Unsung_Heroes_BBC_Radio_4_Sept_11", "BBC Radio 4", "en", "2001-09-11"), ("sraa-radio-canada-international-911-coverage-september-11-2001-part-1", "Radio Canada Intl", "en", "2001-09-11"),
 ("rki-news_audio-20010911", "Radio Korea Intl", "en", "2001-09-11"), ("rki-news_audio-20010912", "Radio Korea Intl", "en", "2001-09-12"),
 ("npr-morning-edition-09-11-2001", "NPR Morning Edition", "en", "2001-09-11"), ("npr-all-things-considered-09-11-2001", "NPR All Things Considered", "en", "2001-09-11"),
 ("dn2001-0911", "Democracy Now!", "en", "2001-09-11"), ("dn2001-0912", "Democracy Now!", "en", "2001-09-12"), ("dn2001-0913", "Democracy Now!", "en", "2001-09-13"),
 ("dn2001-0914", "Democracy Now!", "en", "2001-09-14"), ("dn2001-0917", "Democracy Now!", "en", "2001-09-17"),
 ("GWBush_Oval_Office_Address_20010911", "Ansprache Präsident Bush", "en", "2001-09-11"), ("gwb2001-09-20.flac16", "Bush vor dem Kongress", "en", "2001-09-20"),
 ("rplzbg8ptipbyxmocvt3in18y4xy9v6cfrymyt4j", "BBC · Alistair Cooke", "en", "2001-09-14"), ("radio4all-3651", "Co-op Radio Vancouver", "en", "2001-09-16"),
 ("radio4all-3646", "Between the Lines", "en", "2001-09-14"), ("radioreport_2001-09-16", "International Radio Report", "en", "2001-09-16"),
 ("MancowsMorningMadhouse91201Segments", "Mancow Chicago", "en", "2001-09-12"), ("OTE_20010913_WTC_Terrorist_Show", "WTC Terrorist Show", "en", "2001-09-13"),
 ("radio4all-45437", "PCJ / CRI", "en", "2001-09-12"),
 ("rai-radio-1-11-settembre-2001", "Rai Radio 1 (Italien)", "it", "2001-09-11"), ("cadena-ser-especial-11-9-01", "Cadena SER (Spanien)", "es", "2001-09-11"),
 ("radio-3-fm-avrotros-kort-en-corne-klijn-11.-september-2001", "Radio 3FM (Niederlande)", "nl", "2001-09-11"),
 ("rmf-fm-osmiogodzinne-wydanie-faktow-z-11-wrzesnia-2001", "RMF FM (Polen)", "pl", "2001-09-11"),
 ("sraa-bbc-world-service-september-12-2001", "BBC World Service", "en", "2001-09-12"), ("sraa-kol-israel-september-12-2001", "Kol Israel", "en", "2001-09-12"),
 ("tv-20210907-1158-4600.webxl.h-264", "Tagesschau (ARD, TV-Ton)", "de", "2001-09-11"),
 ("9-11-2001-al-jazeera-live-coverage-arabic-9-02am-10-49am-37-tn-strte-us", "Al Jazeera live (TV-Ton)", "ar", "2001-09-11"),
 ("su-se-2001-kw-38-part-1", "Radio FSK Hamburg", "de", "2001-09-17"), ("su-se-2001-kw-38-part-2", "Radio FSK Hamburg", "de", "2001-09-17"), ("su-se-2001-kw-38-part-3", "Radio FSK Hamburg", "de", "2001-09-17"),
]
def get(u):
    return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60))
# Fernsehkanäle aus dem „September 11 Television News Archive“ (archive.org, collection:911). Jede Sendung hat eine MP3-Tonspur.
TV = [("IRAQ", "Irak TV (Satellit)", "ar", 14), ("PSC", "Palästina TV (Satellit)", "ar", 14), ("ANT1", "Antenna 1 (Griechenland)", "el", 6),
      ("MCM", "MCM (Frankreich)", "fr", 6), ("NTV", "NTV (Russland)", "ru", 6), ("NHK", "NHK (Japan)", "ja", 6),
      ("CCTV3", "CCTV (China)", "zh", 6), ("WORLDNET", "WorldNet (US-Regierung)", "en", 6), ("BBC", "BBC World (TV)", "en", 6)]
def tv_items():
    res = []
    for ch, name, lang, n in TV:
        q = urllib.parse.urlencode({"q": f"collection:911 AND identifier:{ch}_* AND date:[2001-09-11 TO 2001-09-20]", "fl[]": ["identifier", "title"], "rows": 400, "sort[]": "date asc", "output": "json"}, doseq=True)
        docs = [d for d in get("https://archive.org/advancedsearch.php?" + q)["response"]["docs"] if d["identifier"].startswith(ch + "_2001")]
        step = max(1, len(docs) // n)
        for d in docs[::step][:n]:
            i = d["identifier"]; dt = i.split("_")[1]
            res.append((i, name, lang, f"{dt[:4]}-{dt[4:6]}-{dt[6:]}", d["title"].split(" : ")[0] + " – " + d["title"].split(" : ", 2)[-1]))
    return res
out = []
def tvfile(i):
    return f"https://archive.org/download/{i}/{i}.mp3"
for item in ITEMS + tv_items():
    ident, name, lang, date = item[:4]
    try:
        if len(item) == 5:
            out.append({"id": "ia:" + ident, "title": item[4][:110], "url": tvfile(ident), "source": f"https://archive.org/details/{ident}", "license": "unklar", "lang": lang, "station": name, "date": date, "tv": True}); continue
        m = get("https://archive.org/metadata/" + ident)
        fs = [f for f in m.get("files", []) if f["name"].lower().endswith(".mp3") and int(f.get("size", 0)) > 500_000]
        tv = False
        if not fs:   # Fernsehmitschnitte ohne MP3: MP4 (der Browser spielt nur die Tonspur)
            fs = [f for f in m.get("files", []) if f["name"].lower().endswith(".mp4") and int(f.get("size", 0)) > 500_000]; tv = True
        if not fs: print("keine mp3:", ident, file=sys.stderr); continue
        f = max(fs, key=lambda f: int(f.get("size", 0)))
        out.append({"id": "ia:" + ident, "title": m["metadata"].get("title", name)[:110], "url": f"https://archive.org/download/{ident}/{urllib.parse.quote(f['name'])}",
                    "source": f"https://archive.org/details/{ident}", "license": "unklar", "lang": lang, "station": name, "date": date, **({"tv": True} if tv else {})})
        print("ok", ident, int(f["size"]) // 10**6, "MB")
    except Exception as e:
        print("Fehler", ident, str(e)[:60], file=sys.stderr)

# ---------------- Zukunft: Science-Fiction-Hörspiele im Radioformat (je Sendung eine „Station“ mit Playlist) ----------------
import random, re
SF = [("OTRR_X_Minus_One_Singles", "X Minus One (NBC)", "en", 60), ("OTRR_Dimension_X_Singles", "Dimension X (NBC)", "en", 40),
      ("OTRR_2000_Plus_Singles", "2000 Plus (Mutual)", "en", 30), ("beyondtomorrow_201707", "Beyond Tomorrow (CBS)", "en", 10),
      ("OTRR_Space_Patrol_Singles", "Space Patrol", "en", 30), ("Exploring_Tomorrow", "Exploring Tomorrow", "en", 25),
      ("SpaceCadet", "Tom Corbett, Space Cadet", "en", 20), ("OTRR_Planet_Man_Ver2_Singles", "Planet Man", "en", 15),
      ("otr_buckrogers", "Buck Rogers im 25. Jahrhundert", "en", 25), ("Flash_Gordon1935", "Flash Gordon", "en", 20),
      ("journey-into-space-the-world-in-peril", "Journey into Space (BBC)", "en", 20), ("journey-into-space-operation-luna-1958", "Journey into Space – Operation Luna (BBC)", "en", 15),
      ("Mindwebs_230", "Mindwebs", "en", 30), ("Sci-fiRadio", "Sci-Fi Radio", "en", 25),
      ("der-wachter", "Der Wächter (Science-Fiction-Hörspiel)", "de", 10), ("slughunters", "Slughunters (Science-Fiction-Hörspiel)", "de", 10)]
def sf_tracks():
    rnd, res = random.Random(2100), []
    for ident, name, lang, n in SF:
        try:
            m = get("https://archive.org/metadata/" + ident)
            fs = [f for f in m.get("files", []) if f["name"].lower().endswith((".mp3", ".m4a")) and 500_000 < int(f.get("size", 0)) <= 80e6]
            rnd.shuffle(fs)
            for f in fs[:n]:
                t = re.sub(r"[_]+", " ", re.sub(r"\.(mp3|m4a)$", "", f["name"], flags=re.I))
                res.append({"id": f"ia:{ident}/{f['name']}", "title": f"{name} – {t}"[:110], "url": f"https://archive.org/download/{ident}/{urllib.parse.quote(f['name'])}",
                            "source": "https://archive.org/details/" + ident, "license": "unklar", "lang": lang, "station": name})
            print("sf", ident, min(n, len(fs)))
        except Exception as e: print("sf Fehler", ident, str(e)[:50], file=sys.stderr)
    # deutsche Hörspiele mit Zukunfts-/Weltraum-Thema
    q = urllib.parse.urlencode({"q": "mediatype:audio AND collection:germanradio AND title:(Zukunft OR Raumschiff OR Weltraum OR Mars OR Roboter OR Utopie OR Planet OR Weltall OR Raumfahrt OR Krieg der Welten OR Atom OR Kybernetik OR 2000)", "fl[]": ["identifier", "title"], "sort[]": "downloads desc", "rows": 12, "output": "json"}, doseq=True)
    for d in get("https://archive.org/advancedsearch.php?" + q)["response"]["docs"]:
        try:
            m = get("https://archive.org/metadata/" + d["identifier"])
            fs = [f for f in m.get("files", []) if f["name"].lower().endswith(".mp3") and 500_000 < int(f.get("size", 0)) <= 60e6]
            if fs: res.append({"id": "ia:" + d["identifier"], "title": d["title"][:110], "url": f"https://archive.org/download/{d['identifier']}/{urllib.parse.quote(fs[0]['name'])}",
                               "source": "https://archive.org/details/" + d["identifier"], "license": "unklar", "lang": "de", "station": "Hörspiel (Zukunft, deutsch)"})
        except Exception: pass
    return res

# ---------------- Ferne Vergangenheit: „You Are There“ (CBS, 1947–50: Reporter berichten live aus der Antike) u.a. ----------------
def antike_tracks():
    res = []
    q = urllib.parse.urlencode({"q": 'mediatype:audio AND title:("You Are There") AND (Caesar OR Troy OR Socrates OR Rome OR Pompeii OR Cleopatra OR Alexander OR Hannibal OR Cicero OR Nero OR Carthage OR Pharaoh OR Gladiator OR Athens OR Sparta OR Archimedes OR Olympic OR Caligula OR Moses OR Egypt OR Babylon)',
                                "fl[]": ["identifier", "title"], "rows": 40, "output": "json"}, doseq=True)
    docs = get("https://archive.org/advancedsearch.php?" + q)["response"]["docs"]
    extra = [("hannibal-radio-play-adaptation", "Hannibal (Hörspiel)", "en"), ("atlantis-der-versunkene-kontinent-audito", "Atlantis – Der versunkene Kontinent (Hörspiel, Auditon 1978)", "de"),
             ("the-odyssey-2004-radio-drama", "Die Odyssee (Radio-Drama)", "en"), ("Escape480215AncientSorceries", "Escape – Ancient Sorceries", "en"),
             ("william-shakespeare-julius-caesar", "Shakespeare: Julius Caesar", "en"), ("george-bernard-shaw-caesar-and-cleopatra", "Shaw: Caesar and Cleopatra", "en"),
             ("JuliusCaesar_201711", "Julius Caesar (KSDB Radio Playhouse)", "en")]
    for d in docs: extra.append((d["identifier"], d["title"], "en"))
    q2 = urllib.parse.urlencode({"q": 'mediatype:audio AND collection:oldtimeradio AND title:(Gladiator OR "Julius Caesar" OR Cleopatra OR Pompeii OR Spartacus OR Hannibal OR Pharaoh OR "Ancient Rome" OR Socrates OR "Roman Empire" OR Caligula)',
                                 "fl[]": ["identifier", "title"], "sort[]": "downloads desc", "rows": 40, "output": "json"}, doseq=True)
    for d in get("https://archive.org/advancedsearch.php?" + q2)["response"]["docs"]:
        if re.search(r"Gladiator|Caesar|Cleopatra|Pompeii|Spartacus|Hannibal|Pharaoh|Rome|Roman|Socrates|Caligula", d["title"]) and re.search(r"\b(19[2-6]\d)", d["title"]) and not re.search(r"Joan Looks|Nero Wolfe|Passing Parade|Peter Troy|Coin of Cleopatra|Lecter|Gadot|Horse|Freddy|Parenti|TUC Radio|Yangosian|Curious|KGRC|God Rock|Mission Control|Temporada", d["title"]):
            extra.append((d["identifier"], d["title"], "en"))
    for ident, title, lang in extra:
        try:
            m = get("https://archive.org/metadata/" + ident)
            fs = [f for f in m.get("files", []) if f["name"].lower().endswith(".mp3") and 300_000 < int(f.get("size", 0)) <= 60e6]
            if not fs: continue
            f = max(fs, key=lambda f: int(f.get("size", 0)))
            station = "You Are There (CBS)" if "You Are There" in title else "Hörspiel" if lang == "de" else "Escape (CBS)" if title.startswith("Escape") else "Radio-Theater"
            res.append({"id": "ia:" + ident, "title": title[:110], "url": f"https://archive.org/download/{ident}/{urllib.parse.quote(f['name'])}",
                        "source": "https://archive.org/details/" + ident, "license": "unklar", "lang": lang, "station": station})
        except Exception as e: print("antike Fehler", ident, str(e)[:40], file=sys.stderr)
    return res

json.dump({"911": {"from": "2001-09-11", "to": "2001-09-20", "tracks": out}, "zukunft": {"tracks": sf_tracks()}, "antike": {"tracks": antike_tracks()}}, open("specials.json", "w"), ensure_ascii=False, indent=1)
print(len(out), "Aufnahmen")
