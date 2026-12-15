"""Everyone in our road and cyclocross results, one line each: public/riders/data/everyone.json, for /riders/.

A cyclocross rider and a road rider are the same person if the name (accents aside) and nation match and the birth
years don't disagree; riders/config/matches.yaml settles the rest. Riders who have only raced as juniors are left
out: most are under 18. Wins here are in the races we follow, so a headline rider's own page has more.
"""
from __future__ import annotations

import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

import yaml

from .build import CX, ROAD, ROOT, _edition

FIELDS = ["id", "name", "nation", "born", "women", "road_races", "road_wins", "cx_races", "cx_wins", "first", "last", "page"]


def fold(name: str) -> str:
    name = name.lower().translate(str.maketrans({"ø": "o", "ł": "l", "đ": "d", "æ": "ae", "ß": "ss"}))
    return re.sub(r"[^a-z]", "", unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode())


def _team_race(year: int, race: dict) -> bool:
    if race["stages"] > 1 or race["class"] not in ("CM", "CC"):
        return False
    ed = _edition(year, race["race"])
    return bool(ed and ed["stages"][0]["type"] == "ttt")


def build(headline: set[str], notes: list[str]) -> dict:
    people: dict[str, dict] = {}
    by_name, by_surname = defaultdict(list), defaultdict(list)
    for f in sorted((ROAD / "rider").glob("*.json")):
        r = json.loads(f.read_text())
        rows = [(s["year"], x) for s in r["seasons"] for x in s["results"]]
        p = {"id": r["id"], "name": r["name"], "nation": r["nation"], "born": int(r["born"][:4]) if r["born"] else None,
             "women": int(r["gender"] == "women"), "road_races": len(rows),
             "road_wins": sum((x["rank"] == 1 and not _team_race(y, x["race"])) + len(x.get("stage_wins", [])) for y, x in rows),
             "cx_races": 0, "cx_wins": 0, "first": min(y for y, _ in rows), "last": max(y for y, _ in rows), "page": "road"}
        people[p["id"]] = p
        by_name[(fold(p["name"]), p["nation"])].append(p)
        if p["born"]:
            by_surname[(fold(p["name"].split()[-1]), p["nation"], p["born"], p["women"])].append(p)

    matches = yaml.safe_load((ROOT / "riders" / "config" / "matches.yaml").read_text()) or {}
    doc = json.loads((CX / "derived" / "riders.json").read_text())
    joined = 0
    for c in doc["riders"]:
        seasons = [dict(zip(doc["fields"], s)) for s in c["seasons"]]
        seasons = [s for s in seasons if s["starts"]]  # entered but never started
        if all("Junior" in s["category"] for s in seasons):
            continue
        women, born = int("Women" in seasons[0]["category"]), c.get("yob")
        if c["id"] in matches:
            same = [people[matches[c["id"]]]]
        else:
            same = [p for p in by_name[(fold(c["name"]), c["nation"])]
                    if p["women"] == women and not (born and p["born"] and p["born"] != born)]
            if not same and born:
                near = by_surname[(fold(c["name"].split()[-1]), c["nation"], born, women)]
                first = fold(c["name"].split()[0])
                # "Samuel" and "Sam": worth a look, never joined without one
                for p in near:
                    other = fold(p["name"].split()[0])
                    if first[:1] == other[:1]:
                        notes.append(f"everyone: is cx's {c['name']} ({c['id']}) road's {p['name']} ({p['id']})? If so, add it to riders/config/matches.yaml")
        if len(same) > 1:
            notes.append(f"everyone: {c['name']} ({c['nation']}) could be {', '.join(p['id'] for p in same)}; not joined")
        years = [int(s["season"][:4]) + 1 for s in seasons]
        if len(same) == 1:
            p = same[0]
            joined += 1
        else:
            p = people[c["id"]] = {"id": c["id"], "name": c["name"], "nation": c["nation"], "born": born, "women": women, "road_races": 0,
                                   "road_wins": 0, "cx_races": 0, "cx_wins": 0, "first": min(years), "last": max(years), "page": None}
        p["cx_races"] += sum(s["starts"] for s in seasons if "Junior" not in s["category"])
        p["cx_wins"] += sum(s["wins"] for s in seasons if s["category"].startswith("Elite"))
        p["first"], p["last"] = min(p["first"], *years), max(p["last"], *years)

    for rid in headline:
        people[rid]["page"] = "riders"
    rows = sorted(people.values(), key=lambda p: (-(p["road_wins"] + p["cx_wins"]), -(p["road_races"] + p["cx_races"]), p["id"]))
    print(f"everyone: {len(rows)} riders, {joined} of them in both road and cyclocross")
    return {"fields": FIELDS, "riders": [[p[k] for k in FIELDS] for p in rows]}
