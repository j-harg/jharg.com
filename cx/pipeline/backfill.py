# /// script
# requires-python = ">=3.11"
# dependencies = ["pyyaml>=6", "pypdf>=5"]
# ///
"""Build a past season for /cx/<season>/: calendar, winners, full results and World Cup details.

Run (from the repo root), once per season; re-running fills in anything missing:
    uv run cx/pipeline/backfill.py 2025-26 2024-25
    uv run cx/pipeline/backfill.py --videos-only 2025-26   # just look for videos again

Writes public/cx/data/seasons/<season>.json, public/cx/data/results/<event_id>.json for each race,
and refreshes public/cx/data/seasons.json. The season needs an entry in cx/config/history.yaml.
Videos: World Cup rounds and the Worlds from the UCI channel, matched by title (cxpipe/ucivideos.py),
added to what an earlier run found. No start times or broadcasters: it's a record of what happened.
"""
from __future__ import annotations

import argparse
import copy
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import yaml

from cxpipe import derived, history, names, results, seasons, ucivideos

ROOT = Path(__file__).resolve().parents[2]
CONFIG = ROOT / "cx" / "config" / "season.yaml"
HISTORY = ROOT / "cx" / "config" / "history.yaml"


def season_config(base: dict, season: str, hist: dict) -> dict:
    cfg = copy.deepcopy(base)
    cfg["season"] = season
    for key, names in (hist.get("series") or {}).items():
        cfg["series"][key] = {**cfg["series"][key], **names}
    return cfg


def backfill(season: str, base: dict, hist: dict) -> int:
    if season == base["season"]:
        print(f"{season} is the current season: the daily job builds it", file=sys.stderr)
        return 1
    if season not in hist:
        print(f"{season}: add it to {HISTORY.relative_to(ROOT)} first", file=sys.stderr)
        return 1
    cfg = season_config(base, season, hist[season])
    warnings: list[str] = []
    notes: list[str] = []

    if hist[season].get("calendar") == "dataride":
        events = history.dataride_calendar(cfg, season, warnings)
        wiki = [f"https://en.wikipedia.org/wiki/{history.HG_ARTICLE.replace(' ', '_')}"]
        print(f"{season}: {len(events)} events from DataRide; fetching results…")
    else:
        page = history.season_page(season)
        events = history.build(cfg, page, history.championship_rows(season, history.championship_venues(page)))
        wiki = [f"https://en.wikipedia.org/wiki/{season.replace('-', '–')}_UCI_Cyclo-cross_season"]
        print(f"{season}: {len(events)} events from Wikipedia + DataRide; fetching results…")
    n = results.update(cfg, events, warnings=warnings, notes=notes, cap=1000, backfill=True, record=False)
    names.normalize(notes)  # one spelling per rider, everywhere (cx/config/names.yaml)
    history.races_from_results(events, results._load)
    results.attach(events)
    old = _existing(season)
    for ev in events:
        ev.pop("dataride_id", None)  # only needed to fetch the results
        ev["videos"] = old.get(ev["id"], [])
    nv = add_videos(season, events, warnings)

    doc = {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "season": season, "display_tz": cfg["display_tz"],
        "series": {k: {"name": v["name"], "short": v["short"]} for k, v in cfg["series"].items()},
        "events": events,
        "sources": {"sporza": None, "wikipedia": wiki,
                    "calendar": "dataride" if hist[season].get("calendar") == "dataride" else "wikipedia"},
    }
    path = seasons.write_season(doc)
    derived.build()  # the cross-season tables in public/cx/data/derived/
    seasons.write_index(json.loads(seasons.OUT_JSON.read_text()))

    with_results = sum(1 for e in events if e["results"])
    missing = [e["name"] for e in events if not e["results"] and e["note"] != history.CANCELLED]
    print(f"{season}: wrote {path.relative_to(ROOT)}; {n} results files written, "
          f"{with_results}/{len(events)} races have results, {nv} new videos")
    if missing:
        print(f"  no results ({len(missing)}): {', '.join(missing)}")
    for x in notes:
        print(f"  NOTE: {x}")
    for w in warnings:
        print(f"  WARNING: {w}", file=sys.stderr)
    return 1 if warnings else 0


def _existing(season: str) -> dict[str, list[dict]]:
    """{event id: videos} from an earlier run, so a re-run never loses a link it found before."""
    path = seasons.SEASONS_DIR / f"{season}.json"
    if not path.exists():
        return {}
    return {e["id"]: e.get("videos", []) for e in json.loads(path.read_text())["events"]}


def add_videos(season: str, events: list[dict], warnings: list[str]) -> int:
    found = ucivideos.gather(season, events, warnings)
    return ucivideos.attach(season, events, found)


def videos_only(season: str) -> int:
    path = seasons.SEASONS_DIR / f"{season}.json"
    if not path.exists():
        print(f"{season}: no season file yet; run the full backfill first", file=sys.stderr)
        return 1
    doc = json.loads(path.read_text())
    warnings: list[str] = []
    n = add_videos(season, doc["events"], warnings)
    doc["generated_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    seasons.write_season(doc)
    with_v = sum(1 for e in doc["events"] if e["videos"])
    print(f"{season}: {n} new videos; {with_v} races have videos")
    for w in warnings:
        print(f"  WARNING: {w}", file=sys.stderr)
    return 1 if warnings else 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("season", nargs="+", help="e.g. 2025-26")
    ap.add_argument("--videos-only", action="store_true", help="only look for videos (season already built)")
    args = ap.parse_args()
    if args.videos_only:
        return max(videos_only(s) for s in args.season)
    base = yaml.safe_load(CONFIG.read_text())
    hist = (yaml.safe_load(HISTORY.read_text()) or {}).get("seasons", {})
    return max(backfill(s, base, hist) for s in args.season)


if __name__ == "__main__":
    sys.exit(main())
