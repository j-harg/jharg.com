"""Fetch full results for finished races and publish one JSON per race for the results subpages.

Files: public/cx/data/results/<event_id>.json — also the cache. A race is re-fetched daily for a
week after it finishes (late corrections, relegations), then left alone.
"""
from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from . import dataride

OUT = Path(__file__).resolve().parents[3] / "public" / "cx" / "data" / "results"
REFRESH_DAYS = 7


def _load(eid: str) -> dict | None:
    p = OUT / f"{eid}.json"
    return json.loads(p.read_text()) if p.exists() else None


def update(cfg: dict, events: list[dict], *, warnings: list[str], notes: list[str],
           cap: int | None = None) -> int:
    today = datetime.now(timezone.utc).date()
    rc = cfg.get("results", {})
    cap = rc.get("max_per_run", 12) if cap is None else cap
    due = []
    for ev in events:
        if not ev["confirmed"] or ev["series"] == "nt" or date.fromisoformat(ev["end_date"]) > today:
            continue
        cur = _load(ev["id"])
        if cur and date.fromisoformat(cur["fetched_at"][:10]) > date.fromisoformat(ev["end_date"]) + timedelta(days=REFRESH_DAYS):
            continue  # final
        due.append(ev)
    if not due:
        return 0
    try:
        comps = dataride.competitions(dataride.season_id(cfg["season"]))
    except Exception as e:  # noqa: BLE001
        warnings.append(f"dataride competitions: {e}")
        return 0
    matched = dataride.match(due, comps)
    OUT.mkdir(parents=True, exist_ok=True)
    n = 0
    # Never-fetched races first, then those still in their refresh window (oldest first)
    due.sort(key=lambda e: (_load(e["id"]) is not None, e["end_date"]), reverse=False)
    for ev in due[:cap]:
        comp = matched.get(ev["id"])
        if not comp:
            if (today - date.fromisoformat(ev["end_date"])).days >= 2:
                notes.append(f"results: no UCI DataRide match for {ev['name']}")
            continue
        try:
            cats = dataride.results_for(comp, ZoneInfo(ev["tz"]))
        except Exception as e:  # noqa: BLE001
            warnings.append(f"dataride results {ev['name']}: {e}")
            continue
        if not cats:
            continue  # results not posted yet
        doc = {
            "event_id": ev["id"], "name": ev["name"], "series": ev["series"], "round": ev.get("round"),
            "date": ev["date"], "end_date": ev["end_date"], "place": ev["place"], "country": ev["country"],
            "source": {"name": "UCI DataRide", "competition": comp["CompetitionName"],
                       "competition_id": comp["CompetitionId"],
                       "url": f"https://dataride.uci.ch/iframe/CompetitionResults/{comp['CompetitionId']}?disciplineId=3"},
            "categories": cats,
        }
        prev = _load(ev["id"])
        if prev and {k: v for k, v in prev.items() if k != "fetched_at"} == doc:
            doc["fetched_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            # unchanged: only bump fetched_at if that moves it past the refresh window (keeps commits quiet)
            if date.fromisoformat(doc["fetched_at"][:10]) <= date.fromisoformat(ev["end_date"]) + timedelta(days=REFRESH_DAYS):
                continue
        else:
            doc["fetched_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        (OUT / f"{ev['id']}.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
        n += 1
    return n


def attach(events: list[dict]) -> None:
    """Add podiums + a results-page flag to each event; fill missing winners from results."""
    for ev in events:
        doc = _load(ev["id"])
        if not doc:
            ev["results"] = None
            continue
        ev["results"] = {
            "page": f"/cx/results/{ev['id']}",
            "podiums": {c["category"]: [r["name"] for r in c["riders"] if r["rank"] in (1, 2, 3)][:3]
                        for c in doc["categories"]},
            "finishers": {c["category"]: sum(1 for r in c["riders"] if r["rank"]) for c in doc["categories"]},
        }
        for cat, pod in ev["results"]["podiums"].items():
            if pod and cat in ("Elite Women", "Elite Men"):
                ev["winners"].setdefault(cat, pod[0])
