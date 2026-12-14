"""Is a road update worth running now? For the half-hourly runs of .github/workflows/road-update.yml.

GitHub starts the update every 30 minutes; this decides, in a second and with no network, whether that run does
anything. It's due when a stage (or a one-day race) may have finished, from FINISH_LOCAL on its day in the race's
own time zone, in the last WINDOW_HOURS, and its result or highlights aren't in yet. Otherwise the run stops here,
and the two daily runs carry on as before.

    python3 road/pipeline/due.py        prints why, or "nothing due"; exits 0 when due, 1 when not

Standard library only, so it runs before anything is installed.
"""
from __future__ import annotations

import json
import sys
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

DATA = Path(__file__).resolve().parents[2] / "public" / "road" / "data"
FINISH_LOCAL = time(14, 0)  # the earliest a stage finishes, local time (most finish between 15:00 and 17:30)
WINDOW_HOURS = 12           # after that, the daily runs are soon enough
# where races aren't on European time; the rest are
ZONES = {"AUS": "Australia/Adelaide", "UAE": "Asia/Dubai", "CHN": "Asia/Shanghai", "CAN": "America/Toronto",
         "USA": "America/Denver", "GBR": "Europe/London", "POR": "Europe/Lisbon"}


def due(now: datetime) -> list[str]:
    reasons = []
    for year in (now.year - 1, now.year):  # (a race on 31 December in UTC is a day on in Australia)
        path = DATA / "seasons" / f"{year}.json"
        if not path.exists():
            continue
        vids = DATA / "videos" / f"{year}.json"
        videos = json.loads(vids.read_text())["races"] if vids.exists() else {}
        for e in json.loads(path.read_text())["editions"]:
            if e.get("day_tbc") or not e["start"] <= now.date().isoformat() <= (date.fromisoformat(e["end"]) + timedelta(days=1)).isoformat():
                continue
            ed = json.loads((DATA / "editions" / str(year) / f"{e['race']}.json").read_text())
            zone = ZoneInfo(ZONES.get(ed["country"], "Europe/Paris"))
            for st in ed["stages"]:
                done = datetime.combine(date.fromisoformat(st["date"]), FINISH_LOCAL, zone)
                if not done <= now <= done + timedelta(hours=WINDOW_HOURS):
                    continue
                missing = [what for what, have in (("result", st["result"]), ("highlights", str(st["n"]) in videos.get(e["race"], {})))
                           if not have]
                if missing:
                    name = e["name"] + (f" stage {st['n']}" if len(ed["stages"]) > 1 else "")
                    reasons.append(f"{name}: no {' or '.join(missing)} yet")
    return reasons


if __name__ == "__main__":
    reasons = due(datetime.now(timezone.utc))
    print("\n".join(reasons) or "nothing due")
    sys.exit(0 if reasons else 1)
