#!/usr/bin/env python3
"""Von Hand ausgewählte „Historische Momente“ nach 1990. Die Zeitwalze endet bewusst 1990, einzelne große Ereignisse danach stehen als Momente bereit.
Trägt sie in moments.json ein (vorhandene mit derselben id werden ersetzt). Nur Ton, keine Videos.
Aufruf: python3 tools/add_modern.py && python3 tools/resolve_direct.py   (nach build_moments.py erneut ausführen)"""
import json, pathlib, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from fill_durations import secs, UA
ROOT = pathlib.Path(__file__).resolve().parent.parent
G = "OperationDesertStormInGermanNews"; DLF = "Deutschland"
TAPES = [("01 01-17 Desert Storm beginnt 01", "Der Krieg beginnt, 17. Januar 1991 (1)", "01-17"), ("01 01-17 Desert Storm beginnt 02", "Der Krieg beginnt, 17. Januar 1991 (2)", "01-17"),
 ("02 a", "Erste Kriegstage, Januar 1991 (1)", ""), ("02 b", "Erste Kriegstage, Januar 1991 (2)", "")] + [(f"{n:02} {d}" + (f"{x} {s}" if n > 11 else f" {s}{x}"), f"{txt}, {int(d[3:])}. {'Januar' if d[:2] == '01' else 'Februar'} 1991 ({k})", d)
 for n, d, x, txt in [(3, "01-19", "", "Nachrichten und Kommentare zum Golfkrieg"), (4, "01-19", "", "Berichte zum Golfkrieg"), (5, "01-21", "", "Berichte zum Golfkrieg"), (6, "01-28", "", "Berichte zum Golfkrieg"), (8, "02-05", "", "Berichte zum Golfkrieg"),
 (9, "02-14", "", "Berichte zum Golfkrieg"), (10, "02-17", "", "Berichte zum Golfkrieg"), (11, "02-21", " Bodenkrieg", "Vor dem Bodenkrieg"), (12, "02-25", " war over", "Der Bodenkrieg"), (13, "02-28", " War Is Over", "Waffenruhe am Golf")] for k, s in ((1, "a"), (2, "b"))] + [
 ("07 a", "Berichte zum Golfkrieg, Anfang 1991 (1)", ""), ("07 b", "Berichte zum Golfkrieg, Anfang 1991 (2)", "")]
F = "Free Speech Radio News"; fsrn = lambda d, t: (f"fsrn_2003{d}", f"2003{d}hifi.mp3", t, F, "en", f"2003-{d[:2]}-{d[2:]}")
KW = "Shortwave Radio Audio Archive"
# (Archiv-Kennung, Datei, Titel, Sender, Sprache, Datum)
M = [
 ("golfkrieg", "Golfkrieg 1991", "17.01.–28.02.1991", "1991-01-16", "1991-02-28", [(G, f"1991 {f}.mp3", t, DLF, "de", f"1991-{d}" if d else "1991") for f, t, d in TAPES] + [
  ("19910223MorgengrauenNachrichten700UhrNachrichtenAriGoschJoachimSchulteAmMikroPit", None, "Morgengrauen: Nachrichten vom 23. Februar 1991", "Radio 100 Berlin", "de", "1991-02-23"),
  ("sraa-voice-of-kuwait-start-of-iraqi-invasion-august-2-1990", None, "Radio Kuwait am Tag des irakischen Einmarschs", "Radio Kuwait", "en", "1990-08-02"),
  ("sraa-voice-of-peace-from-baghdad-december-29-1990", None, "Voice of Peace, Propagandasender aus Bagdad", "Bagdad", "en", "1990-12-29"),
  ("sraa-radio-baghdad-january-16-1991", None, "Radio Bagdad, kurz vor den ersten Angriffen", "Bagdad", "en", "1991-01-16"),
  ("sraa-kol-yisrael-missile-attack-on-israel-on-first-night-of-first-gulf-war-18-ja", "1-", "Kol Yisrael in der Nacht der Raketenangriffe (1)", "Kol Yisrael", "en", "1991-01-18"),
  ("sraa-kol-yisrael-missile-attack-on-israel-on-first-night-of-first-gulf-war-18-ja", "2-", "Kol Yisrael in der Nacht der Raketenangriffe (2)", "Kol Yisrael", "en", "1991-01-18"),
  ("pra-IZ1257C", None, "Friedensmarsch in Washington, Live-Bericht (1)", "WBAI New York", "en", "1991-01-19"), ("pra-IZ1257D", None, "Friedensmarsch in Washington, Live-Bericht (2)", "WBAI New York", "en", "1991-01-19"),
  ("radiojordan9.560mhz13february19912135utc", "2-", "Radio Jordanien, englischer Dienst", "Radio Jordanien", "en", "1991-02-13")]),
 ("sowjetunion", "Ende der Sowjetunion 1991", "19.08.–25.12.1991", "1991-08-19", "1991-12-25", [
  ("RussianCoup1991", "01.", "Radio Moskau: Putsch gegen Gorbatschow", "Radio Moskau", "en", "1991-08-19"), ("RussianCoup1991", "02.", "BBC World Service zum Putsch (1)", "BBC", "en", "1991-08-19"),
  ("RussianCoup1991", "03.", "Radio Moskau am ersten Tag des Putsches", "Radio Moskau", "en", "1991-08-19"), ("RussianCoup1991", "04.", "BBC World Service zum Putsch (2)", "BBC", "en", "1991-08-19"),
  ("sraa-akhazdv44vtv7a5t5rjh94j8vyfild", None, "Der Putsch auf Kurzwelle: BBC und Radio Moskau", KW, "en", "1991-08-19"), ("RussianCoup1991", "05.", "BBC World Service: Der Putsch scheitert", "BBC", "en", "1991-08-21"),
  ("voanewscasts1991-08-21", None, "Stimme Amerikas: Nachrichtenüberblick", "Voice of America", "en", "1991-08-21"),
  ("radio-moscow-endof-coup-attempt-22-august-1991", None, "Radio Moskau nach dem Ende des Putsches", "Radio Moskau", "en", "1991-08-22"),
  ("RadioMoscowWS17.670MHz25Dec911657UTC", "RadioMoscowWS", "Gorbatschows Rücktrittsrede, live auf Radio Moskau", "Radio Moskau", "en", "1991-12-25")]),
 ("irakkrieg", "Irakkrieg 2003", "Januar–April 2003", "2003-01-28", "2003-04-10", [
  ("SOTU_2003", None, "George W. Bush: Rede zur Lage der Nation", "Weißes Haus", "en", "2003-01-28"), fsrn("0213", "Streit in der NATO vor dem Irakkrieg"), fsrn("0217", "Millionen protestieren gegen den drohenden Krieg"), fsrn("0317", "Die UNO verlässt den Irak"), fsrn("0318", "48 Stunden Ultimatum an Saddam Hussein"),
  fsrn("0319", "Der letzte Tag vor dem Krieg"), fsrn("0320", "Nachrichten vom ersten Kriegstag"), fsrn("0321", "Schwere Luftangriffe auf Bagdad"), fsrn("0324", "Vormarsch auf Bagdad"), fsrn("0407", "US-Truppen in Bagdad"), fsrn("0410", "Bagdad nach dem Sturz Saddam Husseins")]),
 ("obama", "Barack Obama 2008/2009", "18.03.2008–04.06.2009", "2008-03-18", "2009-06-04", [
  ("obama_A_More_Perfect_union_20080318", None, "Barack Obama: „A More Perfect Union“, Rede über Rassismus", "Barack Obama", "en", "2008-03-18"), ("tth_081105", None, "Travus T. Hipp: Kommentar am Morgen nach der Wahl", "Travus T. Hipp", "en", "2008-11-05"),
  ("Obama-InauguralSpeech2009-01-20", "InauguralSpeech.mp3", "Barack Obama: Rede zur Amtseinführung", "Barack Obama", "en", "2009-01-20"), ("PresidentObamaWeeklyAddress012409", "wh_podcast_01_24_09.mp3", "Barack Obama: Erste wöchentliche Ansprache", "Barack Obama", "en", "2009-01-24"),
  ("PresidentObamaAddressJointSessionOfCongress022409", "n_obama_full_090224.mp3", "Barack Obama: Rede vor dem Kongress zur Finanzkrise", "Barack Obama", "en", "2009-02-24"), ("PresidentObamaSpeechCairoUniversity", None, "Barack Obama: Rede an die islamische Welt in Kairo", "Barack Obama", "en", "2009-06-04")]),
]
def meta(i):
    for _ in range(3):
        try: return json.load(urllib.request.urlopen(urllib.request.Request("https://archive.org/metadata/" + i, headers=UA), timeout=40))
        except Exception: pass
    return {}
def main():
    ids = {x[0] for m in M for x in m[5]}
    with ThreadPoolExecutor(6) as ex: I = dict(zip(ids, ex.map(meta, ids)))
    new = []
    for mid, title, shown, a, b, L in M:
        tr = []
        for i, name, t, st, lang, date in L:
            fs = [f for f in I[i].get("files", []) if f["name"].lower().endswith(".mp3") and f.get("private") != "true"]
            f = next((f for f in fs if not name or f["name"].startswith(name)), None)
            if not f: print("fehlt:", i, name); continue
            lic = I[i]["metadata"].get("licenseurl") or "unklar"; multi = sum(x[0] == i for x in L) > 1
            tr.append({"id": f"ia:{i}" + (f"/{f['name']}" if multi else ""), "title": t, "url": f"https://archive.org/download/{i}/{urllib.parse.quote(f['name'])}", "source": f"https://archive.org/details/{i}", "license": lic, "lang": lang, "station": st, "date": date, "d": round(secs(f.get("length") or 0))})
        new.append({"id": mid, "title": title, "shown": shown, "from": a, "to": b, "tracks": tr}); print(title, len(tr), "Aufnahmen", sum(x["d"] for x in tr) // 60, "min", "ohne Dauer:", [x["id"] for x in tr if not x["d"]])
    p = ROOT / "moments.json"; D = json.loads(p.read_text()); have = {m["id"] for m in new}
    if any(not m["tracks"] for m in new): sys.exit("Ein Moment wäre leer, nichts geändert")
    D["moments"] = [m for m in D["moments"] if m["id"] not in have] + new; p.write_text(json.dumps(D, ensure_ascii=False, indent=1))
if __name__ == "__main__": main()
