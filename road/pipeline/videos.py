# /// script
# requires-python = ">=3.11"
# dependencies = ["pyyaml>=6"]
# ///
"""Match highlights to every race and stage (roadpipe/videos.py): public/road/data/videos/<year>.json.

Run from the repo root:
    uv run road/pipeline/videos.py              # fetch new uploads (YOUTUBE_API_KEY), then every season
    uv run road/pipeline/videos.py 2026 2025    # just these seasons
    uv run road/pipeline/videos.py --offline    # match from road/cache/youtube only

The first run with a key reads each channel's whole upload history (a few hundred quota units of the 10,000 a
day); later runs read only what's new. The daily road workflow runs this for the seasons with recent races.
"""
from __future__ import annotations

import argparse
import json
import os

from backfill import write
from roadpipe import DATA, videos


def run(years: list[int] | None = None, offline: bool = False) -> int:
    notes: list[str] = []
    if offline or not os.environ.get("YOUTUBE_API_KEY"):
        if not offline:
            print("no YOUTUBE_API_KEY: matching from the cached uploads only")
    else:
        videos.update_channels(notes)
    if years is None:
        years = sorted(s["year"] for s in json.loads((DATA / "seasons.json").read_text())["seasons"])
    written = sum(videos.build(y, notes, write) for y in years)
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
