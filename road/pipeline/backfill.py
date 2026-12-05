# /// script
# requires-python = ">=3.11"
# dependencies = ["pyyaml>=6"]
# ///
"""Build a finished road season for /road/<year>/: every race in road/config/races.yaml.

Run from the repo root:
    uv run road/pipeline/backfill.py 2026                       # every race in the config
    uv run road/pipeline/backfill.py 2026 --race tour-de-france  # one race (repeatable)
    uv run road/pipeline/backfill.py 2026 --offline              # rebuild from road/cache only

Writes public/road/data/editions/<year>/<race>.json, public/road/data/seasons/<year>.json,
public/road/data/riders/<year>.json (every rider's season), public/road/data/rider/<id>.json (each rider's
seasons together) and public/road/data/seasons.json; each only if its content changed. DataRide responses are kept raw in
road/cache/raw/ (gitignored), so a rerun asks DataRide nothing it already has. A stage race takes 1–2
minutes the first time (one request per table, with a pause between).
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone

from roadpipe import DATA, calendar, checks, config, editions, results, season as season_mod, stages, wikinames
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
    riders, last = ed["riders"], ed["stages"][-1]

    def person(i: int | None) -> dict | None:
        if i is None:
            return None
        r = riders[i]
        return {"id": r["id"], "name": r["name"], "nation": r["nation"],
                "team": ed["teams"][r["team"]] if r["team"] is not None else None}

    if len(ed["stages"]) == 1 and "standings" not in last:
        winner = next((row[0] for row in last["result"] if row[1] == 1), None)
        leaders = {}
    else:
        winner = checks.leader(last, "gc")
        leaders = {k: person(checks.leader(last, k)) for k in ("points", "mountains", "youth")
                   if checks.leader(last, k) is not None}
    return {"id": ed["id"], "race": ed["race"], "name": ed["name"], "gender": ed["gender"], "class": ed["class"],
            "country": ed["country"], "start": ed["start"], "end": ed["end"], "stages": len(ed["stages"]),
            "types": [s["type"] for s in ed["stages"]], "winner": person(winner), "leaders": leaders,
            "jerseys": ed["jerseys"], **({"tier": ed["tier"]} if ed.get("tier") else {})}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("year", type=int)
    ap.add_argument("--race", action="append", help="only this race id (repeatable)")
    ap.add_argument("--offline", action="store_true", help="use road/cache only")
    args = ap.parse_args()
    year, notes = args.year, []

    # each race as it was that season; races that weren't ours that season are left out
    cfg = {k: rc for k, v in config.load().items() if (rc := config.for_year(v, year))}
    chosen = {k: v for k, v in cfg.items() if not args.race or k in args.race}
    cal = calendar.load(year, {v["class"] for v in cfg.values()}, offline=args.offline)
    comps = results.competitions(year, offline=args.offline)
    out_dir = DATA / "editions" / str(year)
    written = 0

    # 1. Find and fetch every race (DataRide answers are kept raw, so this is quick on a rerun)
    todo = []
    for race_id, rc in chosen.items():
        uci = calendar.find(cal, rc["uci"], rc["class"])
        if not uci:
            notes.append(f"{race_id}: {' / '.join(rc['uci'])} ({rc['class']}) not in the UCI calendar for {year}")
            continue
        comp = results.match(uci, comps)
        if not comp:
            notes.append(f"{race_id}: no DataRide competition for {uci['name']} {uci['start']}")
            continue
        raw = results.fetch(year, comp, offline=args.offline)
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
            wiki = stages.load(race_id, title, year, offline=args.offline) if title else {}
        except Exception as e:  # noqa: BLE001 - Wikipedia only adds stage details and checks
            notes.append(f"{race_id}: Wikipedia page '{title}' failed ({e})")
            wiki = {}
        todo.append((race_id, rc, uci, raw, wiki))
        print(f"fetched {race_id}")

    # 2. Racing names: every rider's birth date, asked of Wikidata once
    dobs = {dataride._ms_date(r["BirthDate"]).isoformat() for *_, raw, _ in todo for x in raw["races"]
            for e in x["events"] for r in e["rows"] if r.get("BirthDate")}
    wikidata = wikinames.load(dobs, notes, offline=args.offline)

    # 3. Build and check the editions
    for race_id, rc, uci, raw, wiki in todo:
        ed = editions.build(race_id, rc, year, uci, wiki, raw, notes, wikidata)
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
    index = {"seasons": [{"year": y, "editions": len(json.loads((DATA / "seasons" / f"{y}.json").read_text())["editions"])}
                         for y in years]}
    written += write(DATA / "seasons.json", index)
    print(f"{written} files written")
    for n in notes:
        print(f"NOTE: {n}")


if __name__ == "__main__":
    main()
