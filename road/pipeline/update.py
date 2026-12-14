# /// script
# requires-python = ">=3.11"
# dependencies = ["pyyaml>=6"]
# ///
"""The road update (.github/workflows/road-update.yml): `backfill.run(year, update=True)` for each season still
under way, which fetches only races just finished, under way or still to come and rebuilds the season, riders and
calendar feed files; then highlights (videos.py) for seasons with a race under way or in the last VIDEO_DAYS, and
the weekly check that every published video is still there. Runs twice a day, and half-hourly when a stage has just
finished (due.py).

A season is under way while any of its races is upcoming or ended in the last RECHECK_DAYS. A new season
(2028) is started once by hand: `uv run road/pipeline/backfill.py 2028`; after that this keeps it up to date.

Run from the repo root: uv run road/pipeline/update.py [--quick]
"""
from __future__ import annotations

import json
import sys
from datetime import date, timedelta

import backfill
import videos
from roadpipe import DATA

VIDEO_DAYS = 21  # highlights are looked for in seasons with a race in the last three weeks


def under_way(year: int) -> bool:
    path = DATA / "seasons" / f"{year}.json"
    if not path.exists():
        return False
    today = date.today()
    return any(e.get("upcoming") or (today - date.fromisoformat(e["end"])).days <= backfill.RECHECK_DAYS
               for e in json.loads(path.read_text())["editions"])


def recent(year: int, days: int) -> bool:
    path = DATA / "seasons" / f"{year}.json"
    today = date.today()
    return path.exists() and any(e.get("under_way") or (not e.get("upcoming") and 0 <= (today - date.fromisoformat(e["end"])).days <= days)
                                 for e in json.loads(path.read_text())["editions"])


def main() -> int:
    quick = "--quick" in sys.argv  # a half-hourly run (due.py): see backfill.run
    index = json.loads((DATA / "seasons.json").read_text())
    years = sorted(s["year"] for s in index["seasons"] if under_way(s["year"]))
    for y in years:
        backfill.run(y, update=True, quick=quick)
    # then highlights for races of the last few weeks (needs YOUTUBE_API_KEY to see new uploads)
    vyears = [s["year"] for s in index["seasons"] if recent(s["year"], VIDEO_DAYS)]
    videos.run(sorted(vyears), since=(date.today() - timedelta(days=VIDEO_DAYS)).isoformat())
    if not years and not vyears:
        print("no season under way")
    return 0


if __name__ == "__main__":
    sys.exit(main())
