"""Start times, kept once known.

Sources list a race's start times only until it has been run, so a time seen once is kept in
cx/state/start_times.json ({event_id: {category: [start_utc, time_source]}}) and filled back in on
later runs. That keeps past races in the start-times feed and their times in the race-day titles.
A World Cup round's results sheet also gives each race's start (local time), used when nothing
else has.

A time from this run (an override in season.yaml) always wins over a stored one. Most of 2026-27's stored
times came from Sporza's calendar, which isn't read any more (see season.yaml).
"""
from __future__ import annotations

import json
from pathlib import Path
from zoneinfo import ZoneInfo

from . import build, results

STATE = Path(__file__).resolve().parents[2] / "state" / "start_times.json"
SHEET = "UCI results sheet (local time)"


def load() -> dict[str, dict[str, list[str]]]:
    return json.loads(STATE.read_text()) if STATE.exists() else {}


def apply(events: list[dict]) -> int:
    """Record this run's times, fill gaps from the store and results sheets; returns how many were filled."""
    store = load()
    filled = 0
    for ev in events:
        known = store.setdefault(ev["id"], {})
        sheet = {}
        doc = results._load(ev["id"])
        for c in (doc or {}).get("categories", []):
            t = (c.get("race") or {}).get("start_local")
            if t:
                sheet[c["category"]] = build._utc(c.get("date") or ev["date"], t, ZoneInfo(ev["tz"]))
        for race in ev["races"]:
            cat = race["category"]
            if race["start_utc"]:
                known[cat] = [race["start_utc"], race["time_source"]]
            elif cat in known:
                race["start_utc"], race["time_source"] = known[cat]
                filled += 1
            elif cat in sheet:
                race["start_utc"], race["time_source"] = sheet[cat], SHEET
                known[cat] = [sheet[cat], SHEET]
                filled += 1
        if not known:
            del store[ev["id"]]
    text = json.dumps(dict(sorted(store.items())), indent=1, ensure_ascii=False) + "\n"
    if not STATE.exists() or STATE.read_text() != text:
        STATE.parent.mkdir(parents=True, exist_ok=True)
        STATE.write_text(text)
    return filled
