"""Results from UCI DataRide (discipline 10, road), through cxpipe.dataride.

competition (an edition) -> races (one per stage, plus "Final Classification"; a one-day race has one) ->
events (the tables: "Stage Classification", "Stage General Classification", "Overall Points Classification",
...) -> rows.

Everything for one competition is kept raw in road/cache/raw/<year>/<competition id>.json (gitignored: about
40 fields a row), so editions can be rebuilt offline and the parsing changed without asking DataRide again.
"""
from __future__ import annotations

import json
import re
import unicodedata

from cxpipe import dataride

from . import CACHE

ROAD = 10


def competitions(year: int, offline: bool = False, refresh: bool = False) -> list[dict]:
    """DataRide's competitions that season; refresh (a season under way) asks again."""
    path = CACHE / "raw" / str(year) / "competitions.json"
    if offline or (path.exists() and not refresh):
        return json.loads(path.read_text()) if path.exists() else []
    comps = dataride.competitions(dataride.season_id(str(year), ROAD), ROAD)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(comps, ensure_ascii=False))
    return comps


def _tokens(s: str) -> set[str]:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return {t for t in re.findall(r"[a-z0-9]+", s) if len(t) > 2}


def match(uci: dict, comps: list[dict]) -> dict | None:
    """The DataRide competition for a UCI calendar race: same class, overlapping dates, then the most shared
    words in the name. DataRide and the calendar give the same race different ids."""
    cands = [c for c in comps if c["ClassCode"] == uci["cls"]
             and dataride._ms_date(c["StartDate"]).isoformat() <= uci["end"]
             and dataride._ms_date(c["EndDate"]).isoformat() >= uci["start"]]
    if len(cands) > 1:
        want = _tokens(uci["name"])
        cands.sort(key=lambda c: -len(want & _tokens(c["CompetitionName"])))
        if len(want & _tokens(cands[0]["CompetitionName"])) == len(want & _tokens(cands[1]["CompetitionName"])):
            return None
    return cands[0] if cands else None


def fetch(year: int, comp: dict, offline: bool = False, fresh: bool = False) -> dict:
    """{competition, races: [{race, events: [{event, rows}]}]}, from the raw cache when there (fresh: ask again,
    for a race just finished whose results may still be filling in)."""
    path = CACHE / "raw" / str(year) / f"{comp['CompetitionId']}.json"
    if offline or (path.exists() and not fresh):
        return json.loads(path.read_text())
    races = []
    for race in dataride.races(comp["CompetitionId"], ROAD):
        evs = [{"event": e, "rows": dataride.rows(e["EventId"], ROAD)} for e in dataride.events(race["Id"], ROAD)]
        races.append({"race": race, "events": evs})
    doc = {"competition": comp, "races": races}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(doc, ensure_ascii=False))
    return doc
