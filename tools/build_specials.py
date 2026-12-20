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
json.dump({"911": {"from": "2001-09-11", "to": "2001-09-20", "tracks": out}}, open("specials.json", "w"), ensure_ascii=False, indent=1)
print(len(out), "Aufnahmen")
