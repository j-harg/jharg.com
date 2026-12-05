# /// script
# requires-python = ">=3.11"
# dependencies = ["pyyaml>=6"]
# ///
"""The daily road update (.github/workflows/road-update.yml): `backfill.run(year, update=True)` for each season
still under way, which fetches only races just finished or still to come and rebuilds the season, riders and
calendar feed files.

A season is under way while any of its races is upcoming or ended in the last RECHECK_DAYS. A new season
(2028) is started once by hand: `uv run road/pipeline/backfill.py 2028`; after that this keeps it up to date.

Run from the repo root: uv run road/pipeline/update.py
"""
from __future__ import annotations

import json
import sys
from datetime import date

import backfill
from roadpipe import DATA


def under_way(year: int) -> bool:
    path = DATA / "seasons" / f"{year}.json"
    if not path.exists():
        return False
    today = date.today()
    return any(e.get("upcoming") or (today - date.fromisoformat(e["end"])).days <= backfill.RECHECK_DAYS
               for e in json.loads(path.read_text())["editions"])


def main() -> int:
    index = json.loads((DATA / "seasons.json").read_text())
    years = sorted(s["year"] for s in index["seasons"] if under_way(s["year"]))
    if not years:
        print("no season under way: nothing to do")
        return 0
    for y in years:
        backfill.run(y, update=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
