"""What the rankings can't give, read from DataRide's own results sheets.

- older(): the Worlds, Europeans and Olympics before the rankings begin (RANKINGS_FROM), every finisher, so a title won
  in 2015 isn't missing. Other races from those years aren't looked for. Kept once, for every rider, in
  riders/cache/championships/<discipline>-<year>.json.
- meeting(): where and on what day a mountain bike race was. The rankings call every round "UCI MTB WORLD CUP" and give
  the meeting's first day. Kept in riders/cache/meetings.json.
"""
from __future__ import annotations

import json
from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path

from cxpipe import dataride as d

from .rankings import DISCIPLINES, seasons

CACHE = Path(__file__).resolve().parents[2] / "cache"
RANKINGS_FROM = 2017  # the first season whose rankings list their results
OLDEST = 2012
CLASSES = {"CM", "CC", "JO"}
MTB_TYPES = {"XCO", "XCC", "XCM"}
LEVELS = {"Elite": "elite", "Under 23": "u23", "U23": "u23", "Junior": "junior", "Juniors": "junior"}


def level(text: str) -> str:
    """"Men Under 23 - Cross-country Olympic" -> "u23". Elite when it doesn't say."""
    return next((v for k, v in LEVELS.items() if k in text and k != "Elite"), "elite")


@lru_cache(maxsize=None)
def _competitions(disc: int, year: int) -> tuple[dict, ...]:
    return tuple(d.competitions(seasons(disc)[year], disc))


def older(key: str, year: int) -> list[dict]:
    path = CACHE / "championships" / f"{key}-{year}.json"
    if path.exists():
        return json.loads(path.read_text())
    disc, out = DISCIPLINES[key], []
    for c in _competitions(disc, year):
        if c["ClassCode"] not in CLASSES or (c["ClassCode"] == "CC" and "Europ" not in c["CompetitionName"]):
            continue
        for r in d.races(c["CompetitionId"], disc):
            if not any(k in (r["CategoryCode"] or "") for k in LEVELS) or (key == "mtb" and r["RaceTypeCode"] not in MTB_TYPES):
                continue
            evs = d.events(r["Id"], disc)
            ev = next((e for e in evs or [] if "General" in (e.get("EventName") or "")), evs[0] if evs else None)
            if not ev:
                continue
            rows = [[x.get("BirthDate") and d._ms_date(x["BirthDate"]).isoformat(), d._name(x),
                     int(x["Rank"]) if str(x.get("Rank") or "").strip().isdigit() else None, (x.get("Irm") or "").strip() or None]
                    for x in d.rows(ev["EventId"], disc)]
            out.append({"competition": c["CompetitionName"].strip(), "class": c["ClassCode"], "country": c["CountryIsoCode3"],
                        "venue": (r.get("Venue") or "").strip() or None, "date": d._ms_date(r["StartDate"]).isoformat(),
                        "category": r["CategoryCode"], "type": r["RaceTypeCode"], "race": r["RaceName"], "rows": rows})
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(out, ensure_ascii=False) + "\n")
    return out


def older_for(born: str, surname: str) -> list[dict]:
    """One rider's results in them: matched on birth date and the last word of the name."""
    out = []
    for key in DISCIPLINES:
        for year in range(max(OLDEST, int(born[:4]) + 17), RANKINGS_FROM):
            if year not in seasons(DISCIPLINES[key]):
                continue
            for r in older(key, year):
                for b, name, rank, status in r["rows"]:
                    if b == born and surname.lower() in name.lower():
                        out.append({**{k: v for k, v in r.items() if k != "rows"}, "disc": key, "year": year, "rank": rank, "status": status})
    return out


_meetings: dict | None = None


def meeting(r: dict) -> dict:
    """{"venue", "country", "date"} of a mountain bike result from the rankings; {} if it can't be found."""
    global _meetings
    path = CACHE / "meetings.json"
    if _meetings is None:
        _meetings = json.loads(path.read_text()) if path.exists() else {}
    k = f"{r['competition']} {r['date']}"
    if k not in _meetings:
        day, found = date.fromisoformat(r["date"]), []
        for c in _competitions(DISCIPLINES["mtb"], day.year):
            if (c["CompetitionName"].strip() == r["competition"] and c["ClassCode"] == r["class"]
                    and d._ms_date(c["StartDate"]) - timedelta(days=1) <= day <= d._ms_date(c["EndDate"]) + timedelta(days=1)):
                found.append(c)
        # two rounds in one week: the one that starts that day
        found = [c for c in found if d._ms_date(c["StartDate"]) == day] or found if len(found) > 1 else found
        _meetings[k] = {"country": found[0]["CountryIsoCode3"], "races": [
            [x["RaceName"], (x.get("Venue") or "").strip() or None, d._ms_date(x["StartDate"]).isoformat()]
            for x in d.races(found[0]["CompetitionId"], DISCIPLINES["mtb"])]} if len(found) == 1 else {}
        path.write_text(json.dumps(_meetings, indent=0, ensure_ascii=False, sort_keys=True) + "\n")
    m = _meetings[k]
    if not m:
        return {}
    hit = next((x for x in m["races"] if x[0].strip() == r["race"]), None)
    return {"country": m["country"], "venue": hit[1] if hit else None, "date": hit[2] if hit else r["date"]}
