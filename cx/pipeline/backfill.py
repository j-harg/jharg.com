# /// script
# requires-python = ">=3.11"
# dependencies = ["pyyaml>=6", "pypdf>=5"]
# ///
"""Build a past season for /cx/<season>/: calendar, winners, full results and World Cup details.

Run (from the repo root), once per season; re-running fills in anything missing:
    uv run cx/pipeline/backfill.py 2025-26 2024-25

Writes public/cx/data/seasons/<season>.json, public/cx/data/results/<event_id>.json for each race,
and refreshes public/cx/data/seasons.json. The season needs an entry in cx/config/history.yaml.
No videos (yet), no start times or broadcasters: it's a record of what happened.
"""
from __future__ import annotations

import argparse
import copy
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import yaml

from cxpipe import history, results, seasons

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

    page = history.season_page(season)
    events = history.build(cfg, page, history.championship_rows(season, history.championship_venues(page)))
    print(f"{season}: {len(events)} events from Wikipedia + DataRide; fetching results…")
    n = results.update(cfg, events, warnings=warnings, notes=notes, cap=1000, backfill=True, record=False)
    history.races_from_results(events, results._load)
    results.attach(events)
    for ev in events:
        ev.setdefault("videos", [])

    wiki = f"https://en.wikipedia.org/wiki/{season.replace('-', '–')}_UCI_Cyclo-cross_season"
    doc = {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "season": season, "display_tz": cfg["display_tz"],
        "series": {k: {"name": v["name"], "short": v["short"]} for k, v in cfg["series"].items()},
        "events": events,
        "sources": {"sporza": None, "wikipedia": [wiki]},
    }
    path = seasons.write_season(doc)
    seasons.write_index(json.loads(seasons.OUT_JSON.read_text()))

    with_results = sum(1 for e in events if e["results"])
    missing = [e["name"] for e in events if not e["results"] and e["note"] != history.CANCELLED]
    print(f"{season}: wrote {path.relative_to(ROOT)}; {n} results files written, "
          f"{with_results}/{len(events)} races have results")
    if missing:
        print(f"  no results ({len(missing)}): {', '.join(missing)}")
    for x in notes:
        print(f"  NOTE: {x}")
    for w in warnings:
        print(f"  WARNING: {w}", file=sys.stderr)
    return 1 if warnings else 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("season", nargs="+", help="e.g. 2025-26")
    args = ap.parse_args()
    base = yaml.safe_load(CONFIG.read_text())
    hist = (yaml.safe_load(HISTORY.read_text()) or {}).get("seasons", {})
    return max(backfill(s, base, hist) for s in args.season)


if __name__ == "__main__":
    sys.exit(main())
