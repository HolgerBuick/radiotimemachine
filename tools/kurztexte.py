#!/usr/bin/env python3
"""Deutsche Kurztexte (kurztexte.txt) den Aufnahmen zuordnen. split_catalog.py ruft das auf; direkt gestartet zeigt es alle Zuordnungen zum Gegenlesen."""
import datetime, json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
MON = {m: i + 1 for i, m in enumerate("january february march april may june july august september october november december".split())}
D = [(re.compile(r"(?<!\d)(19\d\d|20\d\d)[-_. ](\d\d)[-_. ](\d\d)(?!\d)"), "ymd"), (re.compile(r"(?<!\d)(\d\d)\.(\d\d)\.(19\d\d|20\d\d)(?!\d)"), "dmy"), (re.compile(r"(?<!\d)(\d{1,2})[-_/ ](\d{1,2})[-_/ ](19\d\d)(?!\d)"), "mdy"),
     (re.compile(r"\b(" + "|".join(MON) + r")[ _](\d{1,2}),?[ _](19\d\d)", re.I), "Mdy"), (re.compile(r"(?<!\d)(19\d\d)[-_ ](\d\d)[-_ ]xx", re.I), "ym")]
def day(title):
    for r, how in D:
        m = r.search(title)
        if not m: continue
        g = m.groups()
        if how == "ym": return f"{g[0]}-{g[1]}"
        y, mo, d = {"ymd": g, "dmy": g[::-1]}.get(how) or (g[2], MON.get(g[0].lower(), g[0]), g[1])
        try: return datetime.date(int(y), int(mo), int(d)).isoformat()
        except ValueError: continue
    return ""
plain = lambda s: re.sub(r"[\s_-]+", " ", s.replace("ß", "ss").replace("’", "'"))
def load():
    R = []
    for l in (ROOT / "tools/kurztexte.txt").read_text(encoding="utf-8").splitlines():
        if not l.strip() or l.startswith("#"): continue
        when, pat, text = l.split(" | ", 2); R.append((re.compile(when), pat, re.compile(plain(pat), re.I), text.strip()))
    return R
RULES = load(); used = set()
def short(title, year, date="", music=False):
    """Text zur Aufnahme oder "". Regeln, die nur auf den Tag schauen („.“), gelten nicht für Musik und Unterhaltung."""
    d = day(title) or str(date or ""); T = {d, d[:7], d[:4]} if d else set(); s = plain(title)
    if not d: T.add(str(year))
    for i, (when, pat, r, text) in enumerate(RULES):
        if music and pat == ".": continue
        if any(when.fullmatch(t) for t in T if t) and r.search(s): used.add(i); return text
    return ""
def add(t, year, music=False):
    P = t.get("parts")
    if P and len(P[0]) > 2:   # Folgen mit eigenen Titeln: jeder Teil bekommt seinen eigenen Text
        X = [short(p[2], year, "", music) for p in P]
        if any(X): t["parts"] = [[*p[:3], x] for p, x in zip(P, X)]
        return sum(map(bool, X))
    x = short(t["title"], year, t.get("date", ""), music)
    if x: t["de"] = x
    else: t.pop("de", None)
    return int(bool(x))
def moments():
    p = ROOT / "moments.json"; M = json.loads(p.read_text(encoding="utf-8")); n = sum(add(t, m["from"][:4]) for m in M["moments"] for t in m["tracks"])
    p.write_text(json.dumps(M, ensure_ascii=False, indent=1), encoding="utf-8"); return n
if __name__ == "__main__":
    C = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8")); by = {}
    for y in sorted(k for k in C if k.isdigit()):
        for k, l in C[y].items():
            for t in l:
                for s in ([p[2] for p in t["parts"]] if len(t.get("parts", [[0]])[0]) > 2 else [t["title"]]):
                    x = short(s, y, t.get("date", ""), k == "kultur")
                    if x: by.setdefault(x, []).append(f"{y} {k[0]} {s}")
    for x, l in by.items(): print("##", x); [print("   ", s[:150]) for s in l]
    print("Ohne Treffer:"); [print("   ", RULES[i][0].pattern, "|", RULES[i][1]) for i in range(len(RULES)) if i not in used]
    print(len(by), "Texte,", sum(map(len, by.values())), "Aufnahmen")
