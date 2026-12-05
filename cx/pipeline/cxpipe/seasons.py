"""Past seasons: frozen copies of events.json, and the index the page's season picker reads.

public/cx/data/events.json            the current season (written by update.py)
public/cx/data/seasons/<season>.json  past seasons (rollover in update.py, or backfill.py)
public/cx/data/seasons.json           {current, seasons: [current first, then newest to oldest]}
"""
from __future__ import annotations

import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[3] / "public" / "cx" / "data"
OUT_JSON = DATA / "events.json"
SEASONS_DIR = DATA / "seasons"
SEASONS_INDEX = DATA / "seasons.json"


def archive_previous(season: str) -> str | None:
    """Rollover: when season.yaml names a new season, keep the old events.json as seasons/<old>.json."""
    if not OUT_JSON.exists():
        return None
    old = json.loads(OUT_JSON.read_text())
    if old.get("season") in (None, season):
        return None
    SEASONS_DIR.mkdir(parents=True, exist_ok=True)
    dest = SEASONS_DIR / f"{old['season']}.json"
    if not dest.exists():
        dest.write_text(json.dumps(old, indent=1, ensure_ascii=False) + "\n")
    return old["season"]


def past_docs(current: str) -> list[dict]:
    """Every archived season's file (public/cx/data/seasons/), not the current one."""
    if not SEASONS_DIR.exists():
        return []
    return [json.loads(f.read_text()) for f in sorted(SEASONS_DIR.glob("*.json")) if f.stem != current]


def write_index(current: dict) -> None:
    """seasons.json: the current season first, then past ones newest first. Written only if it changed."""
    def entry(doc: dict, url: str) -> dict:
        evs = [e for e in doc["events"] if e["confirmed"]]
        return {"season": doc["season"], "url": url, "races": len(evs),
                "first": min((e["date"] for e in evs), default=None),
                "last": max((e["end_date"] for e in evs), default=None)}
    past = sorted(SEASONS_DIR.glob("*.json"), reverse=True) if SEASONS_DIR.exists() else []
    seasons = [entry(current, "/cx/data/events.json")]
    seasons += [entry(json.loads(f.read_text()), f"/cx/data/seasons/{f.name}")
                for f in past if f.stem != current["season"]]
    text = json.dumps({"current": current["season"], "seasons": seasons}, indent=1, ensure_ascii=False) + "\n"
    if not SEASONS_INDEX.exists() or SEASONS_INDEX.read_text() != text:
        SEASONS_INDEX.write_text(text)


def write_season(doc: dict) -> Path:
    SEASONS_DIR.mkdir(parents=True, exist_ok=True)
    path = SEASONS_DIR / f"{doc['season']}.json"
    path.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
    return path
