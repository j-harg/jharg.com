"""One edition of a race as one file: its stages, each stage's result, the standings after it and who left.

Built from the raw DataRide competition (results.py) and the Wikipedia stage table (stages.py). Riders are
listed once per edition and rows point at them by position, as in /cx/'s derived tables.

Tables used, by DataRide's names:
  Stage Classification            -> stage result (a one-day race: "General Classification")
  Stage General Classification    -> standings.gc
  Overall Points / Mountain / Youth Classification -> standings.points / mountains / youth
On a stage race's last stage the overall tables are under the "Final Classification" race ("Final Result"
before 2026) instead
("General Classification", "Points Classification", ...). The daily tables ("Stage Points Classification"
etc.) aren't stored: the points won on a day are the difference between two standings.

Team time trials: the stage table comes grouped by team; the first row of each team carries the team's rank
and name, the teammates after it have neither, and every rider has their own time. Ranks and teams are
filled down, so a rider's rank there is the team's.
"""
from __future__ import annotations

import re
from functools import cache

import yaml
from cxpipe import dataride, derived, names

from . import ROOT, config, wikinames

STANDINGS = {"Stage General Classification": "gc", "Overall Points Classification": "points",
             "Overall Mountain Classification": "mountains", "Overall Youth Classification": "youth"}
FINAL = {"General Classification": "gc", "Points Classification": "points",
         "Mountain Classification": "mountains", "Youth Classification": "youth"}
POINTS = {"points", "mountains"}  # values are points; the others are times
TYPES = {"IRR": None, "ITT": "itt", "TTT": "ttt"}  # DataRide's type, only when Wikipedia has none


@cache
def _same_names() -> dict[str, str]:
    """road/config/riders.yaml: riders DataRide names alike, keyed by "<DataRide name> <birth date>"."""
    path = ROOT / "road" / "config" / "riders.yaml"
    return (yaml.safe_load(path.read_text()) or {}).get("riders") or {} if path.exists() else {}


@cache
def _teams() -> dict[str, str]:
    path = ROOT / "road" / "config" / "teams.yaml"
    return (yaml.safe_load(path.read_text()) or {}).get("teams") or {}


def team_name(raw: str, notes: list[str], national: bool = False) -> str:
    raw = raw.strip()
    if raw in _teams():
        return _teams()[raw]
    if national:  # a championships' national team: "GREAT BRITAIN", "TRINIDAD AND TOBAGO"
        return re.sub(r"\b(And|Of|The)\b", lambda m: m.group(1).lower(), dataride._cap(raw))
    notes.append(f"teams: '{raw}' isn't in road/config/teams.yaml; shown as '{dataride._cap(raw)}'")
    return dataride._cap(raw)


def seconds(v: str) -> float | int | None:
    """'4:05:59', '73:56:26' (h:mm:ss), '21:47' (m:ss), '21:47.87', '+1:24', '+00' -> seconds."""
    m = re.fullmatch(r"\+?(?:(\d+):)?(?:(\d+):)?(\d+)(?:\.(\d+))?", (v or "").strip())
    if not m:
        return None
    a, b, c, frac = m.groups()
    h, mi = (int(a), int(b)) if b is not None else (0, int(a or 0))
    s = h * 3600 + mi * 60 + int(c)
    return round(s + int(frac) / 10 ** len(frac), 2) if frac else s


def _rank(r: dict) -> int | None:
    v = str(r.get("Rank") or "").strip()
    return int(v) if v.isdigit() else None


def _stage_no(race: dict) -> int:
    if re.search(r"prolog", race["RaceName"], re.I):
        return 0
    m = re.search(r"(\d+)", race["RaceName"])
    return int(m.group(1)) if m else 999


class Riders:
    """Riders of one edition, in order of first appearance; `at(row)` gives a row's position."""

    def __init__(self, notes: list[str], wikidata: dict | None = None, national: bool = False):
        self.wikidata = wikidata or {}
        self.national = national  # teams are countries (a championships)
        self.list: list[dict] = []
        self.pos: dict[tuple, int] = {}
        self.teams: list[str] = []
        self.team_pos: dict[str, int] = {}
        self.notes = notes

    def at(self, r: dict) -> int:
        nation = (r.get("NationName") or "").strip()
        born = dataride._ms_date(r["BirthDate"]).isoformat() if r.get("BirthDate") else None
        key = (r["DisplayName"].strip(), nation, born)
        if key not in self.pos:
            # "O'connor" / "O’brien" -> "O'Connor", "O'Brien" (DataRide's capitals don't survive the case change)
            fixed = re.sub(r"\b([OD])['’]([a-z])", lambda m: f"{m.group(1)}'{m.group(2).upper()}",
                           names.fix(dataride._name(r), nation))
            name = _same_names().get(f"{r['DisplayName'].strip()} {born}") \
                or wikinames.racing_name(r["DisplayName"], fixed, nation, born, self.wikidata)
            self.pos[key] = len(self.list)
            rid = derived.rider_id(name, nation) + (f"-{born[:4]}" if born else "")
            self.list.append({"id": rid, "name": name, "nation": nation, "born": born,
                              "team": None, "bib": int(r["Bib"]) if str(r.get("Bib") or "").isdigit() else None})
        i = self.pos[key]
        team = (r.get("TeamName") or "").strip()
        if team and self.list[i]["team"] is None:
            name = team_name(team, self.notes, self.national)
            if name not in self.team_pos:
                self.team_pos[name] = len(self.teams)
                self.teams.append(name)
            self.list[i]["team"] = self.team_pos[name]
        return i


def _result(rows: list[dict], riders: Riders, ttt: bool, notes: list[str], where: str) -> tuple[list, float | None, list]:
    """[[rider, rank, gap_s, status]], the winner's time, and for a team time trial [[team, rank]]."""
    out, team_ranks = [], []
    win = seconds(rows[0]["ResultValue"]) if rows and _rank(rows[0]) == 1 else None
    team_rank = None
    for r in rows:
        i = riders.at(r)
        status = (r.get("Irm") or "").strip() or None
        rank = _rank(r)
        if ttt:
            if rank is not None:
                team_rank = rank
                if riders.list[i]["team"] is not None:
                    team_ranks.append([riders.list[i]["team"], rank])
            elif status is None:
                rank = team_rank
        v = (r.get("ResultValue") or "").strip()
        gap = None
        if status is None and v:
            if v.startswith("+-"):
                notes.append(f"{where}: {r['DisplayName']} has a negative gap ({v}); left out")
            elif v.startswith("+"):
                gap = seconds(v)
            elif win is not None:
                # a time ("21:47.87" in a time trial), or a gap with no "+" ("00:01:00" in a one-day race):
                # a gap is always less than the winner's time, a time never is
                t = seconds(v)
                gap = None if t is None else t if t < win else round(t - win, 2) if isinstance(t, float) or isinstance(win, float) else t - win
        if rank == 1 and not ttt:
            gap = 0
        out.append([i, rank, gap, status])
    return out, win, team_ranks


def _standing(rows: list[dict], kind: str, riders: Riders) -> tuple[list, float | None]:
    """[[rider, rank, value]]: value = points, or the gap in seconds; and the leader's time for a time table."""
    out, lead = [], None
    for r in rows:
        v = (r.get("ResultValue") or "").strip()
        rank = _rank(r)
        if kind in POINTS:
            value = int(v) if re.fullmatch(r"-?\d+", v) else None
        elif rank == 1 and not v.startswith("+"):
            lead, value = seconds(v), 0
        else:
            value = seconds(v)
        out.append([riders.at(r), rank, value, v.startswith("+")])
    # some tables (the 2023 Giro Donne) give the others' total times, not gaps: a time without a "+" that's
    # at least the leader's is a total
    if lead:
        for row in out:
            if row[1] != 1 and not row[3] and row[2] is not None and row[2] >= lead:
                row[2] = row[2] - lead
    return [row[:3] for row in out], lead


def build(race_id: str, cfg: dict, year: int, uci: dict, wiki: dict, raw: dict, notes: list[str],
          wikidata: dict | None = None, under_way: bool = False) -> dict:
    where = f"{race_id}/{year}"
    riders = Riders(notes, wikidata, national=bool(cfg.get("dataride")))
    # the overall tables' race: "Final Classification" (2026), "Final Result" (2025 and before)
    final = next((x for x in raw["races"] if x["race"]["RaceName"].lower() in ("final classification", "final result")), None)
    stage_races = sorted((x for x in raw["races"] if x is not final),
                         key=lambda x: (dataride._ms_date(x["race"]["StartDate"]), _stage_no(x["race"])))
    if final and not stage_races:  # a one-day race: DataRide's only race is "Final Classification"
        stage_races, final = [final], None
    one_day = len(stage_races) == 1 and final is None and not under_way  # (a stage race after its first stage)
    wst = wiki.get("stages") or []
    # (no Wikipedia page: nothing to compare; a race under way may not have its later stages in DataRide yet)
    if not one_day and wiki and len(wst) != len(stage_races) and not (under_way and len(stage_races) < len(wst)):
        notes.append(f"{where}: Wikipedia has {len(wst)} stages, DataRide {len(stage_races)}")

    stages = []
    prev_gc: set[int] = set()
    for n, x in enumerate(stage_races, 1):
        race = x["race"]
        date = dataride._ms_date(race["StartDate"]).isoformat()
        w = wst[n - 1] if not one_day and n <= len(wst) else {}
        if w and w["date"] != date:
            notes.append(f"{where} stage {n}: Wikipedia dates it {w['date']}, DataRide {date}")
        stype = w.get("type") or TYPES.get(race.get("RaceTypeCode"))
        tables = {e["event"]["EventName"]: e["rows"] for e in x["events"]}
        if n == len(stage_races) and final:  # the last stage's standings live under Final Classification
            for e in final["events"]:
                kind = FINAL.get(e["event"]["EventName"])
                if kind:
                    tables.setdefault(next(k for k, v in STANDINGS.items() if v == kind), e["rows"])
        res_rows = tables.get("Stage Classification") or tables.get("General Classification") or []
        result, win, team_ranks = _result(res_rows, riders, stype == "ttt", notes, f"{where} stage {n}")
        st = {"n": n, "label": "Prologue" if _stage_no(race) == 0 else (race["RaceName"] if not one_day else None),
              "date": date, "type": stype, "from": w.get("from"), "to": w.get("to"),
              # a one-day race has no stage table: its distance is the infobox's
              "km": w.get("km") or ((wiki.get("infobox") or {}).get("distance_km") if one_day else None),
              "note": w.get("note"), "winner_time_s": win, "result": result}
        if team_ranks:
            st["team_ranks"] = team_ranks
        if not one_day and result:  # (a stage DataRide lists but hasn't raced has no tables yet)
            standings, lead = {}, {}
            for table, kind in STANDINGS.items():
                if tables.get(table):
                    standings[kind], t = _standing(tables[table], kind, riders)
                    if t is not None:
                        lead[kind] = t
            # the best young rider can't be faster than the overall leader: DataRide's table is something else
            # (the 2025 Giro Women after stage 6 has points in it). Dropped, so the one before carries over
            if "youth" in lead and "gc" in lead and lead["youth"] < lead["gc"]:
                notes.append(f"{where} stage {n}: DataRide's youth table isn't times; left out")
                del standings["youth"], lead["youth"]
            st["standings"], st["leader_time_s"] = standings, lead
            gc = {row[0] for row in standings.get("gc", [])}
            left = [[row[0], row[3]] for row in result if row[3]]
            listed = {a for a, _ in left}
            if gc:  # (standings not out yet: nobody has left for want of them)
                left += [[i, None] for i in sorted(prev_gc - gc - listed)]
            st["abandons"] = left
            prev_gc = gc or prev_gc
        stages.append(st)

    _fill_youth(stages, where, notes)
    edition = {
        "id": f"{race_id}/{year}", "race": race_id, "year": year, "name": cfg["name"], "gender": cfg["gender"],
        **({"tier": cfg["tier"]} if cfg.get("tier") else {}),
        "class": uci["cls"], "country": uci["country"],
        # a championship event is one race of the championships: its own day
        "start": stages[0]["date"] if cfg.get("dataride") else uci["start"],
        "end": stages[-1]["date"] if cfg.get("dataride") else uci["end"],
        "jerseys": jerseys(cfg, wiki, stages, where, notes), "riders": riders.list, "teams": riders.teams,
        "fields": {"result": ["rider", "rank", "gap_s", "status"], "standing": ["rider", "rank", "value"]},
        "stages": stages,
        "sources": {"uci": uci["url"], "dataride": raw["competition"]["CompetitionId"],
                    "wikipedia": wiki.get("title")},
    }
    return edition


def finish_route(ed: dict, cfg: dict, year: int, uci: dict, wiki: dict) -> dict:
    """A stage race under way: the stages raced so far as built, then the rest of the route as planned (from
    Wikipedia; DataRide may list them already, with no results). Marked `under_way` while a stage is still to come;
    once the last has results it's an ordinary finished edition. The overall standings are those after the last
    stage raced, so nothing in it is final: the season's winners and riders' totals wait for the end."""
    plan = planned(ed["race"], cfg, year, uci, wiki)["stages"]
    stages = ed["stages"]
    for st in stages:  # a stage DataRide lists but hasn't raced: Wikipedia's label for it
        if not st["result"] and st["n"] <= len(plan):
            st["label"] = st["label"] or plan[st["n"] - 1]["label"]
    stages += plan[len(stages):]
    if any(not st["result"] for st in stages):
        ed["under_way"] = True
    return ed


def planned(race_id: str, cfg: dict, year: int, uci: dict, wiki: dict) -> dict:
    """An edition not yet run: dates, class and country from the UCI calendar, the route from Wikipedia once
    it's there (stage dates, places, distances and terrain; no results). `upcoming` marks it. A championship
    event whose day isn't known yet spans the championships, with `day_tbc`."""
    wst = wiki.get("stages") or []
    one_day = uci["cls"].startswith("1.") or bool(cfg.get("dataride"))
    stages = [{"n": n, "label": "Prologue" if w.get("label") in ("P", "Prologue") else f"Stage {w.get('label') or n}",
               "date": w["date"], "type": w.get("type"), "from": w.get("from"), "to": w.get("to"),
               "km": w.get("km"), "note": w.get("note"), "winner_time_s": None, "result": []}
              for n, w in enumerate(wst, 1)] if not one_day else []
    if one_day and not stages:
        stages = [{"n": 1, "label": None, "date": uci["start"], "type": TYPES.get((cfg.get("dataride") or {}).get("type")),
                   "from": None, "to": None, "km": (wiki.get("infobox") or {}).get("distance_km"), "note": None,
                   "winner_time_s": None, "result": []}]
    kinds = {"gc", "points", "mountains", "youth"} if not one_day else set()
    return {
        "id": f"{race_id}/{year}", "race": race_id, "year": year, "name": cfg["name"], "gender": cfg["gender"],
        **({"tier": cfg["tier"]} if cfg.get("tier") else {}),
        "class": uci["cls"], "country": uci["country"], "start": uci["start"], "end": uci["end"],
        "upcoming": True, **({"day_tbc": True} if cfg.get("dataride") and uci["start"] != uci["end"] else {}),
        # the UCI's placeholder for a place not yet decided is "A DEFINIR"
        **({"venue": uci["venue"]} if uci.get("venue") and uci["venue"].upper() not in ("A DEFINIR", "À DÉFINIR", "TBC", "TBD")
           else {}),
        "jerseys": {k: v for k, v in (cfg.get("jerseys") or {}).items() if k in kinds},
        "riders": [], "teams": [],
        "fields": {"result": ["rider", "rank", "gap_s", "status"], "standing": ["rider", "rank", "value"]},
        "stages": stages,
        "sources": {"uci": uci["url"], "dataride": None, "wikipedia": wiki.get("title")},
    }


def jerseys(cfg: dict, wiki: dict, stages: list[dict], where: str, notes: list[str]) -> dict:
    """Each standings table's leader's jersey: the colour from this edition's Wikipedia infobox when it names
    one (jerseys change over the years), else races.yaml's. A table the race doesn't have is left out."""
    have = {k for s in stages for k in (s.get("standings") or {})}
    if not have:
        return {}
    ib, out = wiki.get("infobox") or {}, {}
    for kind in ("gc", "points", "mountains", "youth"):
        mine = (cfg.get("jerseys") or {}).get(kind)
        said = ib.get(f"{'first' if kind == 'gc' else kind}_colour")
        colour = config.jersey_colour(said)
        if said and not colour:
            notes.append(f"{where}: Wikipedia's {kind} jersey colour '{said}' isn't one road.css has")
        if colour and (not mine or mine["colour"] != colour):
            out[kind] = {"name": config.jersey_name(colour), "colour": colour}
        elif mine:
            out[kind] = mine
    return {k: v for k, v in out.items() if k in have}


def _fill_youth(stages: list[dict], where: str, notes: list[str]) -> None:
    """A stage race whose last stage has no youth table (the 2026 Tour de France Femmes): rank the riders
    from the previous youth standings by the overall standings. Who's eligible doesn't change in a race."""
    if len(stages) < 2 or "standings" not in stages[-1]:
        return
    last, before = stages[-1], next((s for s in reversed(stages[:-1]) if s["standings"].get("youth")), None)
    if last["standings"].get("youth") or not before or not last["standings"].get("gc"):
        return
    young = {row[0] for row in before["standings"]["youth"]}
    rows = [row for row in last["standings"]["gc"] if row[0] in young and row[1] is not None]
    if not rows:
        return
    base = rows[0][2] or 0
    last["standings"]["youth"] = [[r, k, (v or 0) - base] for k, (r, _, v) in enumerate(rows, 1)]
    if "gc" in last["leader_time_s"]:
        last["leader_time_s"]["youth"] = last["leader_time_s"]["gc"] + base
    last["derived"] = ["youth"]
    notes.append(f"{where}: no youth table after the last stage; worked out from the overall standings")
