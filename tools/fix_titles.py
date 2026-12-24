#!/usr/bin/env python3
"""Setzt die von Hand verbesserten Titel aus newsbox_titel.txt in catalog.json und moments.json ein (Sender, Uhrzeit und Datum hinter dem Titel bleiben). Nach add_newsbox.py bzw. add_events.py ausführen, dann split_catalog.py."""
import json, pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
def load():
    M = {}
    for l in (ROOT / "tools/newsbox_titel.txt").read_text().splitlines():
        if l.startswith("#") or "=" not in l: continue
        a, b = l.rsplit("=", 1)
        assert a not in M or M[a] == b, a; M[a] = b
    return M
def main():
    M = load(); used = set()
    def fix(t):
        m = re.fullmatch(r"(.*?)((?: \([^()]*\))?(?: · [\d.]+)?)", t); 
        for cut in (m.start(2), len(re.sub(r" · [\d.]+$", "", t))):
            base = re.sub(r"\s+", " ", t[:cut]).strip()
            if base in M: used.add(base); return M[base] + t[cut:]
        return t
    C = json.loads((ROOT / "catalog.json").read_text()); D = json.loads((ROOT / "moments.json").read_text()); n = 0
    L = [t for y in C if y.isdigit() for l in C[y].values() for t in l] + [t for m in D["moments"] for t in m["tracks"]]
    for t in L:
        if "GeschichteImSpieg" not in t["id"]: continue
        a = t["title"]; t["title"] = fix(a); n += a != t["title"]
        for p in t.get("parts", []):
            if len(p) > 2: a = p[2]; p[2] = fix(a); n += a != p[2]
    (ROOT / "catalog.json").write_text(json.dumps(C, ensure_ascii=False, indent=0, sort_keys=True)); (ROOT / "moments.json").write_text(json.dumps(D, ensure_ascii=False, indent=1))
    print(n, "Titel verbessert; ohne Treffer:", [a for a in M if a not in used])
if __name__ == "__main__": main()
