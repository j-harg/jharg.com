"""Riders' racing names from Wikidata. DataRide gives full legal names ("VINGEGAARD HANSEN Jonas",
"MARTINEZ Lenny Sydney"); Wikidata's English label is the name a rider is known by ("Jonas Vingegaard").

The name used is the person's English Wikipedia article title when there is one ("Tom Pidcock", where the
label says "Thomas Pidcock"), else the label. A rider matches a Wikidata person with the same birth date who is a cyclist (occupation racing cyclist or
track cyclist, or sport road cycling) and whose label shares a surname word with DataRide's name. Births go to
Wikidata in batches; the answers are cached by birth date in road/cache/wikidata_riders.json (committed),
so each date is asked about once.

Which name wins, in order: an exact spelling in cx/config/names.yaml; the DataRide name when it has the same
letters as the label (only case or accents differ: keeps /cx/'s "Wout Van Aert" for Belgians, and the label
when it has accents DataRide lacks); otherwise the label.
"""
from __future__ import annotations

import json
import re
import time
import unicodedata
import urllib.parse
import urllib.request

from cxpipe import names, net

from . import CACHE

ENDPOINT = "https://query.wikidata.org/sparql"
PATH = CACHE / "wikidata_riders.json"
BATCH = 120


def _query(dobs: list[str]) -> dict[str, list[list[str]]]:
    values = " ".join(f'"{d}T00:00:00Z"^^xsd:dateTime' for d in dobs)
    q = f"""SELECT DISTINCT ?p ?pLabel ?dob ?title WHERE {{
      VALUES ?dob {{ {values} }}
      ?p wdt:P569 ?dob .
      {{ ?p wdt:P106 wd:Q2309784 }} UNION {{ ?p wdt:P106 wd:Q15117395 }} UNION {{ ?p wdt:P641 wd:Q3609 }}
      OPTIONAL {{ ?article schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title . }}
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }}
    }}"""
    req = urllib.request.Request(f"{ENDPOINT}?" + urllib.parse.urlencode({"query": q, "format": "json"}),
                                 headers={"User-Agent": net.USER_AGENT, "Accept": "application/sparql-results+json"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            break
        except Exception:  # noqa: BLE001
            if attempt == 2:
                raise
            time.sleep(5 * (attempt + 1))
    out: dict[str, list[list[str]]] = {d: [] for d in dobs}
    for b in data["results"]["bindings"]:
        label = b["pLabel"]["value"]
        title = re.sub(r"\s*\([^)]*\)$", "", b["title"]["value"]) if "title" in b else None  # "(cyclist)"
        if re.fullmatch(r"Q\d+", label) and not title:
            continue  # no English name at all
        out[b["dob"]["value"][:10]].append([b["p"]["value"].rsplit("/", 1)[-1], label, title])
    return out


def load(dobs: set[str], notes: list[str], offline: bool = False) -> dict[str, list[list[str]]]:
    """Wikidata cyclists by birth date, asking only about dates not cached yet."""
    cache = json.loads(PATH.read_text()) if PATH.exists() else {}
    todo = sorted(d for d in dobs if d not in cache)
    if todo and not offline:
        try:
            for i in range(0, len(todo), BATCH):
                cache.update(_query(todo[i:i + BATCH]))
                time.sleep(1)  # the query service asks for gentle use
        except Exception as e:  # noqa: BLE001 - names fall back to DataRide's; try again next run
            notes.append(f"wikidata: {e}; {len(todo)} birth dates not looked up")
        PATH.parent.mkdir(parents=True, exist_ok=True)
        PATH.write_text(json.dumps(dict(sorted(cache.items())), ensure_ascii=False, indent=0) + "\n")
    return cache


def _fold(s: str) -> set[str]:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return {w for w in re.findall(r"[a-z]+", s) if len(w) > 1}


def _accents(s: str) -> int:
    return sum(ord(c) > 127 for c in s)


def racing_name(display: str, fixed: str, nation: str, born: str | None, cache: dict[str, list[list[str]]]) -> str:
    """display: DataRide's "SURNAME Firstname"; fixed: what names.fix made of it. Returns the name to show."""
    _, exact = names._config()
    if fixed in exact.values() or not born:
        return fixed  # spelled by hand in names.yaml: that wins
    surname = _fold(" ".join(w for w in display.split() if w.isupper()))
    first = _fold(" ".join(w for w in display.split() if not w.isupper()))
    # matched on the label and the article title together ("Magnus Cort Nielsen" / "Magnus Cort"); shown as the
    # title. Surname words first; first names settle a tie (twins: Laura and Lucía Ruiz Pérez, Rui and Ivo Oliveira)
    scored = sorted((((len(surname & (w := _fold(f"{label} {title or ''}"))), len(first & w)), title or label)
                     for _, label, title in cache.get(born, [])), reverse=True)
    if not scored or scored[0][0][0] == 0 or (len(scored) > 1 and scored[1][0] == scored[0][0] and scored[1][1] != scored[0][1]):
        return fixed
    label = scored[0][1]
    if names.key(label) == names.key(fixed):
        # only case or accents differ: the label when it has more accents or a capital inside a word
        # ("McNulty" for DataRide's "Mcnulty"); else DataRide's, which keeps /cx/'s "Van Aert"
        inner = lambda s: len(re.findall(r"(?<=[a-z'’-])[A-Z]", s))  # noqa: E731
        return label if _accents(label) > _accents(fixed) or inner(label) > inner(fixed) else fixed
    if _fold(fixed) < _fold(label):
        return fixed  # DataRide's is already the shorter name ("Paula Ostiz", not "Paula Ostiz Taco")
    return label
