"""Every rider's season, from the edition files: public/road/data/riders/<year>.json.

One entry per rider (ids are the same in every edition: name, nation, birth year), with a result per race:
the place (a one-day race's, or the final overall place in a stage race), how and where they left a stage
race, the stages they won, the days they led each classification and the jerseys they took home. The site's
season tables (wins, stage wins, days leading, by rider and by team) and rider pages are counted from it.
"""
from __future__ import annotations

from collections import defaultdict

KINDS = ("gc", "points", "mountains", "youth")


def _one_day(ed: dict) -> bool:
    return len(ed["stages"]) == 1 and "standings" not in ed["stages"][-1]


def build(year: int, eds: list[dict], notes: list[str]) -> dict:
    eds = sorted(eds, key=lambda e: (e["start"], e["gender"], e["name"]))
    races, teams, team_pos = [], [], {}
    riders: dict[str, dict] = {}

    def team_at(name: str | None) -> int | None:
        if name is None:
            return None
        if name not in team_pos:
            team_pos[name] = len(teams)
            teams.append(name)
        return team_pos[name]

    for ri, ed in enumerate(eds):
        champs = ed["class"] in ("CM", "CC")
        races.append({"race": ed["race"], "name": ed["name"], "gender": ed["gender"], "class": ed["class"],
                      "start": ed["start"], "end": ed["end"], "stages": len(ed["stages"]),
                      **({"prologue": True} if ed["stages"][0]["label"] == "Prologue" else {}),
                      **({"tier": ed["tier"]} if ed.get("tier") else {})})
        stages = ed["stages"]
        res: dict[int, dict] = {}  # edition rider index -> this race's result

        def entry(i: int) -> dict:
            if i not in res:
                r = ed["riders"][i]
                # a championships' "team" is the country: not a team for the season tables
                res[i] = {"race": ri, "team": None if champs or r["team"] is None else team_at(ed["teams"][r["team"]])}
            return res[i]

        if _one_day(ed):
            for i, rank, _gap, status in stages[0]["result"]:
                e = entry(i)
                e["rank"] = rank if status is None else None
                if status:
                    e["status"] = status
                e["raced"] = 1
        else:
            out: dict[int, tuple[int, str | None]] = {}  # rider -> (stage they left in, status)
            for s in stages:
                for i, *_ in s["result"]:
                    entry(i)
                for i, status in s.get("abandons") or []:
                    out.setdefault(i, (s["n"], status))
                    entry(i)
                if s["type"] != "ttt":
                    for i, rank, *_ in s["result"]:
                        if rank == 1:
                            entry(i).setdefault("stage_wins", []).append(s["n"])
            final = {row[0]: row[1] for row in (stages[-1].get("standings") or {}).get("gc") or []}
            for i, e in res.items():
                if i in out:
                    n, status = out[i]
                    e["rank"], e["status"], e["out"] = None, status or "DNF", n
                    e["raced"] = n - 1 if status == "DNS" else n
                else:
                    e["rank"] = final.get(i)
                    e["raced"] = len(stages)
            # days leading each classification: the leader after each stage (a missing table carries over)
            for kind in KINDS:
                leader = None
                for s in stages:
                    rows = (s.get("standings") or {}).get(kind) or []
                    if rows and rows[0][1] == 1:
                        leader = rows[0][0]
                    if leader is not None:
                        led = entry(leader).setdefault("led", {})
                        led[kind] = led.get(kind, 0) + 1
                if leader is not None and leader in final:
                    entry(leader).setdefault("jerseys", []).append(kind)

        for i, e in res.items():
            r = ed["riders"][i]
            rd = riders.setdefault(r["id"], {"id": r["id"], "name": r["name"], "nation": r["nation"],
                                             "born": r["born"], "gender": ed["gender"], "results": []})
            if rd["name"] != r["name"]:
                notes.append(f"riders: {r['id']} is {rd['name']} in one race and {r['name']} in {ed['name']}")
            rd["results"].append({k: v for k, v in e.items() if v is not None or k == "rank"})

    return {"year": year, "races": races, "teams": teams, "riders": sorted(riders.values(), key=lambda r: r["id"])}


def check(doc: dict, notes: list[str]) -> None:
    """A rider id that appears with two names means two people collided (or one person was named twice)."""
    by_name = defaultdict(set)
    for r in doc["riders"]:
        by_name[(r["name"], r["nation"])].add(r["id"])
    for (name, nation), ids in by_name.items():
        if len(ids) > 1:
            notes.append(f"riders: {name} ({nation}) has {len(ids)} ids: {', '.join(sorted(ids))}")
