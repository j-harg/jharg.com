"""Everyone in our road and cyclocross results, one person each: the list for /riders/ and who gets a page there.

A cyclocross rider and a road rider are the same person if the name (accents aside) and nation match and the birth
years don't disagree; riders/config/matches.yaml settles the rest. Anyone who is or may be under 18 (`maybe_under_18`)
is left out, of the list and the pages, until they can't be; so are riders who have only raced as juniors. Wins here are in the races we follow, so a headline rider's own page has more.

Everyone who has raced cyclocross has a page at /riders/<id>/; the rest have theirs in /road/. The id is the road one
(name-nation-birth year), or made the same way; without a birth year, name-nation. It's the page's address, so it's kept
in riders/state/ids.json the first time it's given and never changes, whatever turns up later.
"""
from __future__ import annotations

import json
import re
import unicodedata
from collections import defaultdict
from datetime import date

import yaml

from .build import CX, ROAD, ROOT, _edition

FIELDS = ["id", "name", "nation", "born", "women", "road_races", "road_wins", "cx_races", "cx_wins", "first", "last", "page"]
IDS = ROOT / "riders" / "state" / "ids.json"


def fold(name: str) -> str:
    name = name.lower().translate(str.maketrans({"ø": "o", "ł": "l", "đ": "d", "æ": "ae", "ß": "ss"}))
    return re.sub(r"[^a-z]", "", unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode())


def _team_race(year: int, race: dict) -> bool:
    if race["stages"] > 1 or race["class"] not in ("CM", "CC"):
        return False
    ed = _edition(year, race["race"])
    return bool(ed and ed["stages"][0]["type"] == "ttt")


def maybe_under_18(today: date, date_born: str | None, born: int | None, last_junior: int | None) -> bool:
    """On what we know. A birth year alone: until the year they turn 18 is over. None: juniors are 17 or 18 in the year
    a season ends, so until the year after their last junior season is over."""
    if date_born:
        return (today.year - int(date_born[:4])) - (today.isoformat()[5:] < date_born[5:10]) < 18
    if born:
        return today.year - born <= 18
    return last_junior is not None and today.year <= last_junior + 1


def people(notes: list[str], today: date) -> list[dict]:
    """One dict a person: the list's fields, with `road` and `cx` (their ids there) and `date_born` (in full, from road)."""
    out: list[dict] = []
    young = 0
    by_road, by_name, by_surname = {}, defaultdict(list), defaultdict(list)
    for f in sorted((ROAD / "rider").glob("*.json")):
        r = json.loads(f.read_text())
        rows = [(s["year"], x) for s in r["seasons"] for x in s["results"]
                if not (x.get("status") == "DNS" and (x["race"]["stages"] == 1 or not x["raced"]))]  # DNS on a later stage: they left
        if not rows or maybe_under_18(today, r["born"], None, None):  # no rows: entered but never started
            young += bool(rows)
            continue
        p = {"id": r["id"], "road": r["id"], "cx": [], "name": r["name"], "nation": r["nation"], "date_born": r["born"],
             "born": int(r["born"][:4]) if r["born"] else None, "women": int(r["gender"] == "women"), "road_races": len(rows),
             "road_wins": sum((x["rank"] == 1 and not _team_race(y, x["race"])) + len(x.get("stage_wins", [])) for y, x in rows),
             "cx_races": 0, "cx_wins": 0, "first": min(y for y, _ in rows), "last": max(y for y, _ in rows), "page": "riders"}
        out.append(p)
        by_road[r["id"]] = p
        by_name[(fold(p["name"]), p["nation"])].append(p)
        if p["born"]:
            by_surname[(fold(p["name"].split()[-1]), p["nation"], p["born"], p["women"])].append(p)

    matches = yaml.safe_load((ROOT / "riders" / "config" / "matches.yaml").read_text()) or {}
    ids = json.loads(IDS.read_text()) if IDS.exists() else {}
    doc = json.loads((CX / "derived" / "riders.json").read_text())
    moved = {a: b for a, b in matches.items() if b not in by_road}  # changed nation: one cx id to another
    by_cx: dict[str, dict] = {}
    for c in sorted(doc["riders"], key=lambda c: c["id"] in moved):  # those last, once who they became is there
        seasons = [dict(zip(doc["fields"], s)) for s in c["seasons"]]
        juniors = [int(s["season"][:4]) + 1 for s in seasons if "Junior" in s["category"]]  # entered counts, for age
        seasons = [s for s in seasons if s["starts"]]  # entered but never started
        if all("Junior" in s["category"] for s in seasons) and c["id"] not in moved:
            continue
        women, born = int("Women" in seasons[0]["category"]), c.get("yob")
        if c["id"] in moved:
            if not seasons or moved[c["id"]] not in by_cx:  # nothing raced, or the other is left out
                continue
            same = [by_cx[moved[c["id"]]]]
        elif c["id"] in matches:
            same = [by_road[matches[c["id"]]]]
        else:
            same = [p for p in by_name[(fold(c["name"]), c["nation"])]
                    if p["women"] == women and not (born and p["born"] and p["born"] != born)]
            if not same and born:
                # "Samuel" and "Sam": worth a look, never joined without one
                for p in by_surname[(fold(c["name"].split()[-1]), c["nation"], born, women)]:
                    if fold(c["name"].split()[0])[:1] == fold(p["name"].split()[0])[:1]:
                        notes.append(f"everyone: is cx's {c['name']} ({c['id']}) road's {p['name']} ({p['id']})? If so, add it to riders/config/matches.yaml")
        if len(same) > 1:
            notes.append(f"everyone: {c['name']} ({c['nation']}) could be {', '.join(p['road'] for p in same)}; not joined")
        years = [int(s["season"][:4]) + 1 for s in seasons]
        if c["id"] not in moved and not (len(same) == 1 and same[0]["date_born"]) and maybe_under_18(today, None, born, max(juniors, default=None)):
            young += 1
            continue
        if len(same) == 1 and (not same[0]["cx"] or c["id"] in moved):
            p = same[0]
        else:
            if len(same) == 1:
                notes.append(f"everyone: cx's {same[0]['cx'][0]} and {c['id']} both match road's {same[0]['road']}; only the first is joined")
            p = {"id": f"{c['id']}-{born}" if born else c["id"], "road": None, "cx": [], "name": c["name"], "nation": c["nation"], "date_born": None,
                 "born": born, "women": women, "road_races": 0, "road_wins": 0, "cx_races": 0, "cx_wins": 0,
                 "first": min(years), "last": max(years)}
            out.append(p)
        p["cx"].append(c["id"])
        p["page"] = "riders"
        by_cx[c["id"]] = p
        p["cx_races"] += sum(s["starts"] for s in seasons if "Junior" not in s["category"])
        p["cx_wins"] += sum(s["wins"] for s in seasons if s["category"].startswith("Elite"))
        p["first"], p["last"] = min(p["first"], *years), max(p["last"], *years)
        if c["id"] not in moved:
            p["id"] = ids.setdefault(c["id"], p["id"])

    for gone in sorted(set(ids) - set(by_cx)):
        notes.append(f"everyone: {gone} has a page ({ids[gone]}) but is no longer in the cx results. Renamed? Give its line in riders/state/ids.json the new cx id")
    count = defaultdict(list)
    for p in out:
        count[p["id"]].append(p)
    for pid, ps in count.items():
        if len(ps) > 1:
            raise SystemExit(f"two people would share /riders/{pid}/: {[(p['road'], p['cx']) for p in ps]}. Join them in riders/config/matches.yaml, or give one another id in riders/state/ids.json")
    for gone in moved:  # their page is the one they became
        ids.pop(gone, None)
    IDS.parent.mkdir(exist_ok=True)
    IDS.write_text(json.dumps(dict(sorted(ids.items())), ensure_ascii=False, indent=0) + "\n")
    print(f"everyone: {len(out)} riders, {sum(p['page'] == 'riders' for p in out)} with a page in /riders/, "
          f"{sum(bool(p['road'] and p['cx']) for p in out)} of them in both road and cyclocross; "
          f"{young} who are or may be under 18 left out")
    return sorted(out, key=lambda p: (-(p["road_wins"] + p["cx_wins"]), -(p["road_races"] + p["cx_races"]), p["id"]))


def listing(ps: list[dict]) -> dict:
    return {"fields": FIELDS, "riders": [[p[k] for k in FIELDS] for p in ps]}


def links(ps: list[dict]) -> dict:
    """Where a name in the results links to (app/src/lib/RiderLink.tsx): only people with a page here.
    cx: cx id -> page id, as what to add to the cx id ("-1997") where that's all it takes. road: road id -> page id.
    shared: names two people in the cx results have, so a name with no nation beside it (a race's winner) can't be linked."""
    cx = {c: p["id"][len(c):] if p["id"].startswith(c) else p["id"] for p in ps if p["page"] == "riders" for c in p["cx"]}
    who = {c: p["id"] for p in ps for c in p["cx"]}
    names = defaultdict(set)
    for r in json.loads((CX / "derived" / "riders.json").read_text())["riders"]:
        names[r["id"].rsplit("-", 1)[0]].add(who.get(r["id"], r["id"]))
    road = {p["road"]: p["id"] for p in sorted(ps, key=lambda p: p["id"]) if p["road"] and p["page"] == "riders"}
    # road: a road id -> page id where they differ; road_same: those whose page has their road id (nearly all)
    return {"cx": dict(sorted(cx.items())), "road": {k: v for k, v in road.items() if k != v}, "road_same": [k for k, v in road.items() if k == v],
            "shared": sorted(n for n, w in names.items() if len(w) > 1)}
