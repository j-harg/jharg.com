"""Who has said they'll ride: riders' announced calendars (riders/config/plans.yaml) put on the events.

Each event gets "expected": the headline riders whose announced calendar includes it, in the file's order, with
where and when it was said. It stays after the race, so the results page can say who isn't in them. Kept by hand,
so every mistake here is a NOTE and never stops a run: a race id that isn't on the calendar, a rider the cx
results don't know (a misspelt name would never match its results), a rider missing from a race just run.
"""
from __future__ import annotations

import json
from datetime import date, timedelta
from pathlib import Path

import yaml

from . import results

ROOT = Path(__file__).resolve().parents[3]
PLANS = ROOT / "riders" / "config" / "plans.yaml"
ROAD_RIDERS = ROOT / "public" / "road" / "data" / "rider"
CX_RIDERS = ROOT / "public" / "cx" / "data" / "derived" / "riders.json"
RECENT_DAYS = 3  # how long a no-show stays in the run's notes


def short(name: str) -> str:
    """"Mathieu van der Poel" -> "Van der Poel"."""
    last = name.split(" ", 1)[-1]
    return last[0].upper() + last[1:]


def apply(events: list[dict], season: str, notes: list[str], today: date, path: Path = PLANS) -> int:
    """Set "expected" on every event; returns how many riders have a calendar for the season."""
    by_id = {e["id"]: e for e in events}
    for e in events:
        e["expected"] = []
    try:
        plans = yaml.safe_load(path.read_text()) or {}
    except (OSError, yaml.YAMLError) as err:
        notes.append(f"riders' calendars not read, so nobody is shown as expected: {err}")
        return 0
    known = {(r["name"], r["nation"]) for r in json.loads(CX_RIDERS.read_text())["riders"]} if CX_RIDERS.exists() else None
    n = 0
    for rid, rider in plans.items():
        try:
            plan = rider.get(season)
            if not plan:
                continue
            name, cat = rider["name"], rider["category"]
            races, unsure = plan["races"], set(plan.get("unsure") or [])
            base = {"id": rid, "name": name, "short": short(name), "category": cat,
                    "road": (ROAD_RIDERS / f"{rid}.json").exists(),
                    "announced": str(plan["announced"]), "source": plan["source"]}
        except (AttributeError, KeyError, TypeError) as err:
            notes.append(f"plans.yaml, {rid}: entry not understood ({err!r}), skipped")
            continue
        n += 1
        if known is not None and (name, rider.get("nation")) not in known:
            notes.append(f"plans.yaml, {rid}: no cx rider called {name} ({rider.get('nation')})")
        for x in sorted(unsure - set(races)):
            notes.append(f"plans.yaml, {rid}: {x} is under unsure but not under races")
        for x in races:
            ev = by_id.get(x)
            if not ev:
                notes.append(f"plans.yaml, {rid}: no race {x} on the calendar (moved or renamed?)")
                continue
            if cat not in {r["category"] for r in ev["races"]}:
                notes.append(f"plans.yaml, {rid}: {x} has no {cat} race")
            ev["expected"].append({**base, "unsure": x in unsure})
            if today - timedelta(days=RECENT_DAYS) <= date.fromisoformat(ev["end_date"]) <= today:
                rows = [r for c in (results._load(x) or {}).get("categories", []) if c["category"] == cat for r in c["riders"]]
                if rows and not any(r["name"] == name and r["status"] != "DNS" for r in rows):
                    notes.append(f"{name} had announced {x} and isn't in its results")
    return n
