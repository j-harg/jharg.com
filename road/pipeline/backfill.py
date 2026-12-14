# /// script
# requires-python = ">=3.11"
# dependencies = ["pyyaml>=6"]
# ///
"""Build a road season for /road/<year>/: every race in road/config/races.yaml.

A race not yet run (it starts after today, or DataRide has no results for it) is written as a planned
edition: dates from the UCI calendar and the route from Wikipedia once it's announced, marked `upcoming`.
Its Wikipedia page is asked for again every run. Rerunning the season after a race fills in its results. A stage
race under way is built from the stages raced so far, the rest of its route planned, and marked `under_way`.

Run from the repo root:
    uv run road/pipeline/backfill.py 2026                       # every race in the config
    uv run road/pipeline/backfill.py 2026 --race tour-de-france  # one race (repeatable)
    uv run road/pipeline/backfill.py 2026 --offline              # rebuild from road/cache only
    uv run road/pipeline/backfill.py 2027 --update               # only races just finished or to come
The daily workflow runs road/pipeline/update.py, which does --update for each season under way.

Writes public/road/data/editions/<year>/<race>.json, public/road/data/seasons/<year>.json,
public/road/data/riders/<year>.json (every rider's season), public/road/data/rider/<id>.json (each rider's
seasons together), public/road/data/seasons.json and the calendar feed public/road/races.ics (every season);
each only if its content changed. DataRide responses are kept raw in
road/cache/raw/ (gitignored), so a rerun asks DataRide nothing it already has. A stage race takes 1–2
minutes the first time (one request per table, with a pause between).
"""
from __future__ import annotations

import argparse
import json
import time
from datetime import date, datetime, timezone

from roadpipe import DATA, calendar, checks, config, editions, feed, results, season as season_mod, stages, wikinames
from cxpipe import dataride


def write(path, doc: dict) -> bool:
    """Write if the content (apart from generated_at) changed; keep the old timestamp otherwise."""
    old = json.loads(path.read_text()) if path.exists() else None
    if old is not None and {k: v for k, v in old.items() if k != "generated_at"} == \
            {k: v for k, v in doc.items() if k != "generated_at"}:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n")
    return True


def summary(ed: dict) -> dict:
    """An edition's line in the season file: dates, stages by terrain, the winner and each jersey's winner."""
    riders, last = ed["riders"], (ed["stages"] or [{}])[-1]

    def person(i: int | None) -> dict | None:
        if i is None:
            return None
        r = riders[i]
        return {"id": r["id"], "name": r["name"], "nation": r["nation"],
                "team": ed["teams"][r["team"]] if r["team"] is not None else None}

    lead = None
    if ed.get("upcoming"):
        winner, leaders = None, {}
    elif ed.get("under_way"):  # no winner yet: who leads after the last stage raced
        raced = [s for s in ed["stages"] if s["result"]]
        winner, leaders = None, {}
        lead = {"raced": len(raced), "leader": person(next((checks.leader(s, "gc") for s in reversed(raced)
                                                             if checks.leader(s, "gc") is not None), None))}
    elif len(ed["stages"]) == 1 and "standings" not in last:
        winner = next((row[0] for row in last["result"] if row[1] == 1), None)
        leaders = {}
    else:
        winner = checks.leader(last, "gc")
        leaders = {k: person(checks.leader(last, k)) for k in ("points", "mountains", "youth")
                   if checks.leader(last, k) is not None}
    return {"id": ed["id"], "race": ed["race"], "name": ed["name"], "gender": ed["gender"], "class": ed["class"],
            "country": ed["country"], "start": ed["start"], "end": ed["end"], "stages": len(ed["stages"]),
            "types": [s["type"] for s in ed["stages"]], "winner": person(winner), "leaders": leaders,
            "jerseys": ed["jerseys"], **({"tier": ed["tier"]} if ed.get("tier") else {}),
            **{k: True for k in ("upcoming", "under_way", "day_tbc") if ed.get(k)}, **(lead or {}),
            **({"venue": ed["venue"]} if ed.get("upcoming") and ed.get("venue") else {}),
            **({"uk": ed["uk"]} if ed.get("uk") else {})}


RECHECK_DAYS = 3  # --update: a finished race's results are fetched again for this many days after it ends


def run(year: int, races: list[str] | None = None, offline: bool = False, update: bool = False, quick: bool = False) -> int:
    """Build one season; returns how many files were written. update (the daily run): races already built
    and finished more than RECHECK_DAYS ago are left as they are, so DataRide is only asked about races
    just finished or still to come (CI has no raw cache). quick (the half-hourly runs, when a stage has just
    finished): races not started yet keep their route as last read, so Wikipedia isn't asked about each of them."""
    notes: list[str] = []
    args = argparse.Namespace(race=races, offline=offline)

    # each race as it was that season; races that weren't ours that season are left out
    cfg = {k: rc for k, v in config.load().items() if (rc := config.for_year(v, year))}
    chosen = {k: v for k, v in cfg.items() if not args.race or k in args.race}
    cal = calendar.load(year, {v["class"] for v in cfg.values()}, offline=args.offline)
    comps = results.competitions(year, offline=args.offline, refresh=year >= date.today().year)
    out_dir = DATA / "editions" / str(year)
    written = 0
    today = date.today().isoformat()
    since = lambda iso: (date.today() - date.fromisoformat(iso)).days  # noqa: E731

    def plan(race_id, rc, uci):
        """A race not run yet: dates now, the route once Wikipedia has it."""
        nonlocal written
        title = rc["wikipedia"].format(year=year) if rc.get("wikipedia") else None
        try:
            wiki = stages.load(race_id, title, year, offline=args.offline or quick) if title else {}
        except Exception as e:  # noqa: BLE001
            notes.append(f"{race_id}: Wikipedia page '{title}' failed ({e})")
            wiki = {}
        if title and not args.offline and not quick:
            time.sleep(0.5)
        ed = {**editions.planned(race_id, rc, year, uci, wiki), "uk": config.broadcast(race_id)}
        written += write(out_dir / f"{race_id}.json", {"generated_at": datetime.now(timezone.utc).strftime(
            "%Y-%m-%dT%H:%M:%SZ"), **ed})
        print(f"{race_id}: upcoming, {uci['start']}, {len(ed['stages'])} stages known")

    # 1. Find and fetch every race (DataRide answers are kept raw, so this is quick on a rerun)
    todo = []
    for race_id, rc in chosen.items():
        uci = calendar.find(cal, rc["uci"], rc["class"])
        if not uci:
            notes.append(f"{race_id}: {' / '.join(rc['uci'])} ({rc['class']}) not in the UCI calendar for {year}")
            continue
        if uci["start"] > today:
            plan(race_id, rc, uci)
            continue
        # started: a stage race under way is built from the stages raced so far (editions.finish_route), and a
        # one-day race from its results once DataRide has them; until then it stays planned
        path = out_dir / f"{race_id}.json"
        built = json.loads(path.read_text()) if path.exists() else None
        recent = since(uci["end"]) <= RECHECK_DAYS
        if update and built and not built.get("upcoming") and not recent:
            continue  # done: keep the edition as it is
        comp = results.match(uci, comps)
        if not comp:
            notes.append(f"{race_id}: no DataRide competition for {uci['name']} {uci['start']}")
            plan(race_id, rc, uci)
            continue
        fresh = update and not args.offline and (recent or bool(built and built.get("upcoming")))
        raw = results.fetch(year, comp, offline=args.offline, fresh=fresh)
        if not any(e["rows"] for x in raw["races"] for e in x["events"]):  # DataRide has the race, no results yet
            notes.append(f"{race_id}: no results in DataRide yet")
            plan(race_id, rc, uci)
            continue
        if rc.get("dataride"):  # one event of a championships: keep just its race
            want = rc["dataride"]
            races = [x for x in raw["races"] if x["race"]["CategoryCode"] == want["category"]
                     and x["race"]["RaceTypeCode"] == want["type"]]
            if len(races) != 1:
                notes.append(f"{race_id}: {len(races)} DataRide races match {want}")
                continue
            raw = {**raw, "races": races}
        title = rc["wikipedia"].format(year=year) if rc.get("wikipedia") else None
        try:
            wiki = stages.load(race_id, title, year, offline=args.offline, refresh=fresh) if title else {}
        except Exception as e:  # noqa: BLE001 - Wikipedia only adds stage details and checks
            notes.append(f"{race_id}: Wikipedia page '{title}' failed ({e})")
            wiki = {}
        todo.append((race_id, rc, uci, raw, wiki, uci["end"] >= today and not uci["cls"].startswith("1.")))
        print(f"fetched {race_id}")

    # 2. Racing names: every rider's birth date, asked of Wikidata once
    dobs = {dataride._ms_date(r["BirthDate"]).isoformat() for *_, raw, _, _ in todo for x in raw["races"]
            for e in x["events"] for r in e["rows"] if r.get("BirthDate")}
    wikidata = wikinames.load(dobs, notes, offline=args.offline)

    # 3. Build and check the editions
    for race_id, rc, uci, raw, wiki, going in todo:
        ed = editions.build(race_id, rc, year, uci, wiki, raw, notes, wikidata, under_way=going)
        if going:
            ed = editions.finish_route(ed, rc, year, uci, wiki)
        if ed.get("under_way"):
            ed["uk"] = config.broadcast(race_id)
        checks.run(ed, wiki, notes)
        ed = {"generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **ed}
        written += write(out_dir / f"{race_id}.json", ed)
        size = (out_dir / f"{race_id}.json").stat().st_size
        print(f"{race_id}: {len(ed['stages'])} stages, {len(ed['riders'])} riders, {size / 1024:.0f} KB")

    # The season file lists every edition built so far, not just this run's
    eds = [json.loads(f.read_text()) for f in sorted(out_dir.glob("*.json"))]
    season = {"generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "year": year,
              "editions": sorted((summary(e) for e in eds), key=lambda s: (s["start"], s["gender"], s["name"]))}
    written += write(DATA / "seasons" / f"{year}.json", season)
    # every rider's season, for the season tables and rider pages
    riders = season_mod.build(year, eds, notes)
    season_mod.check(riders, notes)
    written += write(DATA / "riders" / f"{year}.json", {"generated_at": season["generated_at"], **riders})
    written += season_mod.rider_files(DATA, write)
    years = sorted((int(f.stem) for f in (DATA / "seasons").glob("*.json")), reverse=True)
    index = {"seasons": []}
    for y in years:
        es = json.loads((DATA / "seasons" / f"{y}.json").read_text())["editions"]
        # raced: how many have results (fewer than editions while a season is under way); /road/ opens on the
        # newest season with any
        index["seasons"].append({"year": y, "editions": len(es), "raced": sum(1 for e in es if not e.get("upcoming"))})
    written += write(DATA / "seasons.json", index)
    written += feed.write(DATA, DATA.parent / "races.ics")  # public/road/races.ics, every season
    print(f"{year}: {written} files written")
    for n in notes:
        print(f"NOTE: {n}")
    return written


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("year", type=int)
    ap.add_argument("--race", action="append", help="only this race id (repeatable)")
    ap.add_argument("--offline", action="store_true", help="use road/cache only")
    ap.add_argument("--update", action="store_true",
                    help="the daily run: only races just finished or still to come (see run())")
    args = ap.parse_args()
    run(args.year, args.race, args.offline, args.update)


if __name__ == "__main__":
    main()
