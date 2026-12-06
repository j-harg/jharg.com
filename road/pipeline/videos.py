# /// script
# requires-python = ">=3.11"
# dependencies = ["pyyaml>=6"]
# ///
"""Match highlights to every race and stage (roadpipe/videos.py): public/road/data/videos/<year>.json.

Run from the repo root:
    uv run road/pipeline/videos.py              # read the channels' uploads (YOUTUBE_API_KEY), then every season
    uv run road/pipeline/videos.py 2026 2025    # just these seasons
    uv run road/pipeline/videos.py --offline    # match from road/cache/youtube only

Reads each channel's whole upload history (about 1,500 quota units of the 10,000 a day), kept in road/cache/youtube
(gitignored) for four weeks, so later runs read only what's new. The daily road workflow runs this for the seasons
with recent races, reading only the last few weeks' uploads, and re-checks every published video weekly.
"""
from __future__ import annotations

import argparse
import json
import os

from backfill import write
from roadpipe import DATA, videos


def run(years: list[int] | None = None, offline: bool = False, since: str | None = None) -> int:
    """years: None for every season, [] for none (just the weekly check). since: how far back to read uploads."""
    notes: list[str] = []
    if offline or not os.environ.get("YOUTUBE_API_KEY"):
        if not offline:
            print("no YOUTUBE_API_KEY: matching from the kept uploads only")
    elif years != []:
        videos.update_channels(notes, since)
    if years is None:
        years = sorted(s["year"] for s in json.loads((DATA / "seasons.json").read_text())["seasons"])
    written = sum(videos.build(y, notes, write) for y in years)
    if not offline:
        written += videos.refresh(notes, write)
    print(f"videos: {written} files written")
    for n in notes:
        print(f"NOTE: {n}")
    return written


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("years", type=int, nargs="*")
    ap.add_argument("--offline", action="store_true")
    args = ap.parse_args()
    run(args.years or None, args.offline)


if __name__ == "__main__":
    main()
