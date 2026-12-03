"""Video store: gather from YouTube, classify new ones, attach matches to events.

State lives in cx/state/videos.json (committed):
  {"videos": {video_id: {...metadata, "first_seen", "match": {...} | absent}},
   "searched": {event_id: last_search_iso}}
"""
from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from . import classify, youtube

STATE = Path(__file__).resolve().parents[2] / "state" / "videos.json"
SHOW_KINDS = ("highlights", "full_race", "live_stream", "interview")
KIND_ORDER = {k: i for i, k in enumerate(SHOW_KINDS)}
CAT_ORDER = {c: i for i, c in enumerate(classify.CATEGORIES)}


def load() -> dict:
    if STATE.exists():
        return json.loads(STATE.read_text())
    return {"videos": {}, "searched": {}}


def save(state: dict) -> None:
    STATE.parent.mkdir(parents=True, exist_ok=True)
    state["videos"] = dict(sorted(state["videos"].items(), key=lambda kv: (kv[1]["published"], kv[0])))
    state["searched"] = dict(sorted(state["searched"].items()))
    STATE.write_text(json.dumps(state, indent=1, ensure_ascii=False) + "\n")


def _add(state: dict, v: dict, now: str) -> bool:
    cur = state["videos"].get(v["video_id"])
    if cur is None:
        state["videos"][v["video_id"]] = {**v, "first_seen": now}
        return True
    if v["source"] == "rss" and cur.get("is_short") is None:
        # Back-fill the Shorts flag on videos stored before it existed
        cur["is_short"], cur["url"] = v["is_short"], v["url"]
        if v["is_short"] and cur.get("match", {}).get("kind") in classify.LONG_FORM:
            cur["match"]["kind"] = "clip"
    if cur.get("source") == "search" and v["source"] == "rss":
        # RSS has the exact publish time; search only had "2 weeks ago"
        cur.update(published=v["published"], description=v["description"], source="rss")
        cur.pop("published_uncertainty_days", None)
    return False


def has_video(state: dict, event_id: str) -> bool:
    return any(v.get("match", {}).get("event_id") == event_id
               and v["match"]["kind"] in ("highlights", "full_race", "live_stream")
               for v in state["videos"].values())


def search_interval(sc: dict, age: int, *, backfill: bool = False, force: bool = False) -> float | None:
    """Days between searches for a race `age` days old with no video yet; None = stop searching."""
    if force:
        return 0
    steps = sorted((int(k), v) for k, v in (sc.get("retry_after_days") or {3: 1, 7: 2, 21: 5}).items())
    for upto, every in steps:
        if age <= upto:
            return every
    return steps[-1][1] if backfill else None


def gather(state: dict, cfg: dict, events: list[dict], *, warnings: list[str], notes: list[str],
           search_cap: int | None = None, backfill: bool = False, force: bool = False) -> int:
    now_dt = datetime.now(timezone.utc)
    now = now_dt.strftime("%Y-%m-%dT%H:%M:%SZ")
    channels = cfg["youtube_channels"]
    added = 0

    for ch in channels:
        try:
            for v in youtube.rss(ch):
                added += _add(state, v, now)
        except Exception as e:  # noqa: BLE001
            warnings.append(f"youtube rss {ch['name']}: {e}")

    sc = cfg.get("video_search", {})
    cap = sc.get("max_searches_per_run", 6) if search_cap is None else search_cap
    today = now_dt.date()
    due = []
    for ev in events:
        end = date.fromisoformat(ev["end_date"])
        if not ev["confirmed"] or end >= today or has_video(state, ev["id"]):
            continue
        every = search_interval(sc, (today - end).days, backfill=backfill, force=force)
        if every is None:
            continue
        last = state["searched"].get(ev["id"])
        # a little slack, so a run a few minutes earlier than yesterday's still counts as a day on
        if last and (now_dt - datetime.fromisoformat(last.replace("Z", "+00:00"))) < timedelta(days=every, hours=-3):
            continue
        due.append(ev)
    for ev in sorted(due, key=lambda e: e["end_date"], reverse=True)[:cap]:
        q = f"{ev['name']} {ev['date'][:4]} cyclocross"
        try:
            for v in youtube.search(q, channels):
                added += _add(state, v, now)
            state["searched"][ev["id"]] = now
        except Exception as e:  # noqa: BLE001 - search is best-effort; don't fail the run for it
            notes.append(f"youtube search '{q}': {e}")
    return added


def classify_new(state: dict, events: list[dict], *, notes: list[str], cap: int = 160) -> int:
    todo = [v for v in state["videos"].values() if "match" not in v]
    if not todo:
        return 0
    todo = sorted(todo, key=lambda v: v["published"], reverse=True)[:cap]
    if not classify.available():
        # Still resolve the ones that can't match anything, so the backlog only holds real candidates
        local = {v["video_id"] for v in todo if not classify.candidates(v, events)}
        res = classify.classify([v for v in todo if v["video_id"] in local], events)
        for vid, m in res.items():
            state["videos"][vid]["match"] = m
        waiting = len(todo) - len(res)
        if waiting:
            notes.append(f"{waiting} videos waiting for classification: set ANTHROPIC_API_KEY")
        return len(res)
    res = classify.classify(todo, events)
    for vid, m in res.items():
        state["videos"][vid]["match"] = m
    return len(res)


def attach(state: dict, events: list[dict]) -> None:
    by_event: dict[str, list[dict]] = {}
    for v in state["videos"].values():
        m = v.get("match")
        if not m or not m.get("event_id") or m["kind"] not in SHOW_KINDS:
            continue
        by_event.setdefault(m["event_id"], []).append({
            "video_id": v["video_id"], "url": v["url"], "title": v["title"], "channel": v["channel"],
            "published": v["published"], "kind": m["kind"], "category": m["category"],
        })
    for ev in events:
        vids = by_event.get(ev["id"], [])
        ev["videos"] = sorted(vids, key=lambda x: (KIND_ORDER[x["kind"]], CAT_ORDER.get(x["category"], 99),
                                                   x["channel"], x["video_id"]))
