"""Every result that scored a rider UCI points, from UCI DataRide's rankings, in any race whether we track it or not.

A season's rankings ("RankingsDiscipline") each list the results behind a rider's points ("IndividualEventRankings").
Riders are found once by name and birth date and kept by DataRide's own id, the same in every discipline.

What it can't give: a race where the rider scored nothing or didn't finish. Fewer places scored before 2023, so
older seasons are thinner.

Kept in riders/cache/rankings/<rider id>.json. A season that's over is asked for once; the last two years again each run.
"""
from __future__ import annotations

import json
from datetime import date
from functools import lru_cache
from pathlib import Path

from cxpipe import dataride as d
from cxpipe import net

CACHE = Path(__file__).resolve().parents[2] / "cache" / "rankings"
DISCIPLINES = {"road": 10, "cx": 3, "mtb": 7}
# DataRide's category ids, and the age (in the season's year) a rider can be in each
CATEGORIES = {"men": {"elite": 22, "u23": 26, "junior": 24}, "women": {"elite": 23, "u23": 27, "junior": 25}}
AGES = {"elite": range(17, 60), "u23": range(19, 23), "junior": range(17, 19)}
REFRESH_YEARS = 1  # seasons ending this many years ago or later are asked for again


def _filters(**kv) -> dict:
    out = {}
    for i, (k, v) in enumerate(kv.items()):
        out[f"filter[filters][{i}][field]"], out[f"filter[filters][{i}][value]"] = k, v
    return out


def _data(x) -> list:
    return (x.get("data") if isinstance(x, dict) else x) or []


@lru_cache
def seasons(disc: int) -> dict[int, int]:
    return {s["Year"]: s["Id"] for s in json.loads(net.fetch(f"{d.BASE}/GetDisciplineSeasons/?disciplineId={disc}"))}


@lru_cache(maxsize=None)
def rankings(disc: int, year: int, cat: int) -> tuple[dict, ...]:
    """The individual rankings of a season. On the road the World Ranking, where there is one, has every result the others do."""
    groups = d._post("RankingsDiscipline", {"disciplineId": disc, "take": 40, "skip": 0, "page": 1, "pageSize": 40, **_filters(
        RaceTypeId=0, CategoryId=cat, SeasonId=seasons(disc)[year], MomentId=0, CountryId=0, IndividualName="", TeamName="")})
    out = [{**rk, "GroupId": g["GroupId"], "GroupName": g["GroupName"]} for g in groups or [] for rk in g["Rankings"] if rk["RankingTypeId"] == 1]
    world = [rk for rk in out if rk["GroupName"] == "World Ranking"]
    return tuple(world if disc == 10 and world else out)


def find(name: str, born: str, gender: str, today: date) -> dict | None:
    """DataRide's ids for a rider: matched on the last word of the name and the birth date."""
    cat = CATEGORIES[gender]["elite"]
    for disc in DISCIPLINES.values():
        for year in (today.year, today.year - 1, today.year - 2):
            if year not in seasons(disc):
                continue
            for rk in rankings(disc, year, cat):
                got = _data(d._post("ObjectRankings", {"rankingId": rk["Id"], "disciplineId": disc, "rankingTypeId": 1,
                    "take": 40, "skip": 0, "page": 1, "pageSize": 40, **_filters(RaceTypeId=rk["RaceTypeId"], CategoryId=cat,
                        SeasonId=seasons(disc)[year], MomentId=rk["MomentId"], CountryId=0, IndividualName=name.split()[-1], TeamName="")}))
                for r in got:
                    if r.get("BirthDate") and d._ms_date(r["BirthDate"]).isoformat() == born:
                        return {"uci_id": r["UciId"], "object_id": r["ObjectId"], "dataride_name": r["DisplayName"]}
    return None


def _results(disc: int, year: int, cat: int, rk: dict, who: int) -> list[dict]:
    return _data(d._post("IndividualEventRankings", {"disciplineId": disc, "groupId": rk["GroupId"], "momentId": rk["MomentId"],
        "disciplineSeasonId": seasons(disc)[year], "rankingTypeId": 1, "categoryId": cat, "raceTypeId": rk["RaceTypeId"],
        "countryId": 0, "teamId": 0, "individualId": who, "rankingId": rk["Id"], "baseRankingTypeId": 1,
        "take": 500, "skip": 0, "page": 1, "pageSize": 500}))


def update(rid: str, name: str, born: str, gender: str, notes: list[str], today: date, force: bool = False) -> dict:
    """The rider's stored rankings file, brought up to date."""
    path = CACHE / f"{rid}.json"
    doc = json.loads(path.read_text()) if path.exists() else {}
    if not doc.get("object_id"):
        who = find(name, born, gender, today)
        if not who:
            notes.append(f"{rid}: not found in DataRide's rankings, so only our own races are shown")
            return {"seasons": {}}
        doc = {**who, "seasons": {}}
    for key, disc in DISCIPLINES.items():
        for year in range(int(born[:4]) + 17, today.year + 2):
            k = f"{key} {year}"
            if year not in seasons(disc) or (k in doc["seasons"] and year < today.year - REFRESH_YEARS and not force):
                continue
            found: dict[int, dict] = {}
            for level, cat in CATEGORIES[gender].items():
                if year - int(born[:4]) not in AGES[level]:
                    continue
                for rk in rankings(disc, year, cat):
                    for r in _results(disc, year, cat, rk, doc["object_id"]):
                        found.setdefault(r["ResultId"], {
                            "id": r["ResultId"], "date": d._ms_date(r["StartDate"]).isoformat(), "class": r["ClassCode"],
                            "competition": (r["CompetitionName"] or "").strip(), "race": (r["RaceName"] or "").strip(),
                            "event": (r["EventName"] or "").strip(), "rank": r["Rank"], "points": r["Points"],
                            "level": level, "ranking": rk["RankingName"], **({"void": True} if r.get("IsInvalidResult") else {})})
            doc["seasons"][k] = sorted(found.values(), key=lambda r: (r["date"], r["id"]))
            CACHE.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(doc, indent=0, ensure_ascii=False) + "\n")
    return doc
