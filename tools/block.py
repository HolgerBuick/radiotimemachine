#!/usr/bin/env python3
"""Was nie in die App kommt: Rechtsrock, Holocaustleugnung und heutige rechtsextreme Selbstdarstellung.
Zeitgenössische Aufnahmen aus der NS-Zeit bleiben als gekennzeichnete Dokumente erhalten – sie fallen nicht darunter.
Gilt für das wöchentliche Update (update_catalog.py) und noch einmal beim Aufteilen (split_catalog.py)."""
import re
BLOCK = re.compile(r"rechtsrock|s[ck]?re[wd]+river|onkelz|st[öo]rkraft|kraftschlag|noie werte|stahlgewitter|sturmwehr|zillertaler t[üu]rkenj|"
                   r"degrelle|my commando operations|ernst ?z[üu]ndel|john de nugent|holohoax|auschwitz-?l(ü|ue)ge|david irving|germar rudolf", re.I)

def blocked(t):
    return bool(BLOCK.search(" ".join(str(t.get(k, "")) for k in ("id", "title", "c"))))
