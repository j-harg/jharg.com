"""Is a cyclocross update worth running now? For the outside timer (ideas: .github/workflows/cx-update.yml).

The timer starts the update every 15 minutes through the day; this decides, in a second and with no network, whether
that run does anything. It's due when an elite race finished (its start plus RACE_MINUTES) in the last WINDOW_HOURS
and its winner or highlights aren't in yet. Otherwise the run stops here, and GitHub's own daily runs carry on as before.

    python3 cx/pipeline/due.py        prints why, or "nothing due"; exits 0 when due, 1 when not

Standard library only, so it runs before anything is installed.
"""
from __future__ import annotations

import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

EVENTS = Path(__file__).resolve().parents[2] / "public" / "cx" / "data" / "events.json"
RACE_MINUTES = 60    # an elite race is about an hour; DataRide has the result soon after
WINDOW_HOURS = 12    # after that, the daily runs are soon enough


def due(events: list[dict], now: datetime) -> list[str]:
    reasons = []
    for ev in events:
        for r in ev["races"]:
            cat, start = r["category"], r.get("start_utc")
            if not cat.startswith("Elite") or not start:
                continue
            done = datetime.fromisoformat(start.replace("Z", "+00:00")) + timedelta(minutes=RACE_MINUTES)
            if not done <= now <= done + timedelta(hours=WINDOW_HOURS):
                continue
            missing = [what for what, have in (
                ("winner", (ev.get("winners") or {}).get(cat)),
                ("highlights", any(v["kind"] == "highlights" and v["category"] == cat for v in ev.get("videos") or [])),
            ) if not have]
            if missing:
                reasons.append(f"{ev['name']} {cat}: no {' or '.join(missing)} yet")
    return reasons


if __name__ == "__main__":
    reasons = due(json.loads(EVENTS.read_text())["events"], datetime.now(timezone.utc))
    print("\n".join(reasons) or "nothing due")
    sys.exit(0 if reasons else 1)
