"""Baut ereignisse.json: die Ereignisse der Bücher, zu denen das Radio etwas spielt, mit allen Namen, für die Suche.

python3 tools/build_ereignisse.py     liest das gemeinsame Regal nebenan (../colab-knowledge-graph/buecher)

Welcher Moment oder welches Jahr zu einem Ereignis gehört, steht dort im Feld `radio` (zeit_ort.txt). Hier wird nichts von Hand eingetragen."""
import json, pathlib
WURZEL = pathlib.Path(__file__).resolve().parent.parent
REGAL = WURZEL.parent / "colab-knowledge-graph/buecher"
lies = lambda p: json.loads(p.read_text(encoding="utf-8"))
aus = []
for buch in lies(REGAL / "index.json")["datasets"]:
    en = {n["id"]: n for n in lies(REGAL / buch["file"])["nodes"]}
    for n in lies(REGAL / buch["de"]["file"])["nodes"]:
        if not n.get("radio"): continue
        e = en[n["id"]]
        aus.append({"id": f"{buch['file'].removesuffix('.json')}/{n['id']}", "radio": str(n["radio"]), "jahr": n["year"], "name": n["name"],
                    "auch": [x for x in dict.fromkeys([e["name"], *n.get("synonyms", []), *e.get("synonyms", [])]) if x != n["name"]]})
(WURZEL / "ereignisse.json").write_text("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in aus) + "\n]\n", encoding="utf-8")
print(len(aus), "Ereignisse")
