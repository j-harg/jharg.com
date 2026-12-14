"""Fetch full results for finished races and publish one JSON per race for the results subpages.

Files: public/cx/data/results/<event_id>.json — also the cache.

When a race is looked at again (to save fetches; corrections come early):
- results not found yet, or an elite race still missing from them: every run for 2 days, then daily, giving up after GIVE_UP_DAYS;
- found: on the days in CHECK_DAYS after the race, then never again (it's final);
- World Cup details (from the official PDFs, see wcresults.py) still missing: daily until final.
The last check per race is kept in cx/state/results.json, so a check that finds nothing new
changes no published file and doesn't redeploy the site.
"""
from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from . import dataride, wcresults

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "public" / "cx" / "data" / "results"
CHECKS = ROOT / "cx" / "state" / "results.json"
CHECK_DAYS = (1, 2, 3, 5, 7, 10, 14)  # days after the race to re-check results already found
FINAL_DAYS = CHECK_DAYS[-1]
GIVE_UP_DAYS = 30  # results never found: stop looking (bar --backfill)
RIDER_EXTRAS = ("team", "yob", "u23")  # what the PDFs add to DataRide's riders


def _load(eid: str) -> dict | None:
    p = OUT / f"{eid}.json"
    return json.loads(p.read_text()) if p.exists() else None


def _needs_details(ev: dict, doc: dict) -> bool:
    return ev["series"] == "wc" and any("race" not in c for c in doc["categories"])


def _complete(ev: dict, doc: dict | None) -> bool:
    """False until every elite race is in: the juniors' results can be out while the elite men are still racing."""
    have = {c["category"] for c in doc["categories"]} if doc else set()
    return doc is not None and all(r["category"] in have for r in ev["races"] if r["category"].startswith("Elite"))


def due_reason(ev: dict, doc: dict | None, last: date | None, today: date, *,
               force: bool = False, backfill: bool = False) -> str | None:
    """Why this race's results should be fetched this run, or None to leave it."""
    end = date.fromisoformat(ev["end_date"])
    # A championship over two days has Saturday's elite race in before Sunday's: fetch once one has finished
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M")
    started = any(r["start_utc"] and r["start_utc"][:16] <= now for r in ev["races"] if r["category"].startswith("Elite"))
    # The National Trophy isn't UCI-classed this season; for past seasons (backfill) it may be
    if not ev["confirmed"] or (ev["series"] == "nt" and not backfill) or (end > today and not started):
        return None
    age = max((today - end).days, 0)
    if not _complete(ev, doc):
        if age > GIVE_UP_DAYS and not backfill:
            return None
        return "new" if age <= 2 or last != today or force else None
    if age > FINAL_DAYS and not backfill:
        return None
    if last == today and not force:
        return None
    if _needs_details(ev, doc):
        return "details"
    if age > FINAL_DAYS:
        return None
    if force:
        return "forced"
    checkpoint = max((d for d in CHECK_DAYS if d <= age), default=0)
    return "scheduled" if last is None or last < end + timedelta(days=checkpoint) else None


def _carry_forward(cats: list[dict], prev: dict | None) -> None:
    """Keep what earlier runs found in the PDFs, so a fresh DataRide fetch doesn't lose it."""
    if not prev:
        return
    old = {c["category"]: c for c in prev["categories"]}
    for c in cats:
        o = old.get(c["category"])
        if not o:
            continue
        if "race" in o:
            c["race"] = o["race"]
        extras = {(r["name"], r["nation"]): r for r in o["riders"]}
        for r in c["riders"]:
            e = extras.get((r["name"], r["nation"]))
            for k in RIDER_EXTRAS:
                if e and e.get(k) is not None and r.get(k) is None:
                    r[k] = e[k]


def _add_details(ev: dict, cats: list[dict], notes: list[str]) -> None:
    missing = [c for c in cats if "race" not in c]
    if ev["series"] != "wc" or not missing:
        return
    try:
        pdfs = wcresults.index().get(ev["date"], {})
    except Exception as e:  # noqa: BLE001 - details are an extra; the results still publish
        notes.append(f"world cup results page: {e}")
        return
    for c in missing:
        url = pdfs.get(c["category"])
        if not url:
            continue
        try:
            race = wcresults.details(c, url)
        except Exception as e:  # noqa: BLE001
            notes.append(f"world cup pdf {ev['name']} {c['category']}: {e}")
            continue
        if race:
            c["race"] = race
        else:
            notes.append(f"world cup pdf {ev['name']} {c['category']}: nothing readable")


def update(cfg: dict, events: list[dict], *, warnings: list[str], notes: list[str],
           cap: int | None = None, force: bool = False, backfill: bool = False, record: bool = True) -> int:
    """Fetch due results. `record=False` (past seasons) leaves the check log alone."""
    today = datetime.now(timezone.utc).date()
    rc = cfg.get("results", {})
    cap = rc.get("max_per_run", 12) if cap is None else cap
    checks: dict[str, str] = json.loads(CHECKS.read_text()) if CHECKS.exists() else {}
    due = []
    for ev in events:
        last = checks.get(ev["id"])
        if due_reason(ev, _load(ev["id"]), date.fromisoformat(last) if last else None, today,
                      force=force, backfill=backfill):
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
    # Never-fetched races first, then the rest (oldest first)
    due.sort(key=lambda e: (_load(e["id"]) is not None, e["end_date"]))
    for ev in due[:cap]:
        checks[ev["id"]] = today.isoformat()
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
        for sib in dataride.junior_siblings(ev, comp, comps):
            try:
                have = {c["category"] for c in cats}
                cats += [c for c in dataride.results_for(sib, ZoneInfo(ev["tz"])) if c["category"] not in have]
            except Exception as e:  # noqa: BLE001 - the junior races are an extra
                notes.append(f"dataride junior results {ev['name']}: {e}")
        cats.sort(key=lambda c: dataride.CATEGORY_ORDER.index(c["category"]))
        prev = _load(ev["id"])
        _carry_forward(cats, prev)
        _add_details(ev, cats, notes)
        doc = {
            "event_id": ev["id"], "name": ev["name"], "series": ev["series"], "round": ev.get("round"),
            "date": ev["date"], "end_date": ev["end_date"], "place": ev["place"], "country": ev["country"],
            "source": {"name": "UCI DataRide", "competition": comp["CompetitionName"],
                       "competition_id": comp["CompetitionId"],
                       "url": f"https://dataride.uci.ch/iframe/CompetitionResults/{comp['CompetitionId']}?disciplineId=3"},
            "categories": cats,
        }
        if prev and {k: v for k, v in prev.items() if k != "fetched_at"} == doc:
            continue  # unchanged: fetched_at keeps saying when the data last changed
        doc["fetched_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        (OUT / f"{ev['id']}.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
        n += 1
    if not record:
        return n
    CHECKS.parent.mkdir(parents=True, exist_ok=True)
    CHECKS.write_text(json.dumps(dict(sorted(checks.items())), indent=1) + "\n")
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
