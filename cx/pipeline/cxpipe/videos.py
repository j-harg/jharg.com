"""Video store: gather from YouTube, classify new ones, attach matches to events.

State lives in cx/state/videos.json (committed):
  {"videos": {video_id: {...metadata, "first_seen", "match": {...} | absent}},
   "searched": {event_id: last_search_iso}}
cx/state/youtube_checked.json is when the stored videos, here and in the past seasons' files, were last looked
up again: YouTube's API policies want that at least every 30 days (ytapi.py).
"""
from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from . import classify, seasons, youtube, ytapi

STATE = Path(__file__).resolve().parents[2] / "state" / "videos.json"
CHECKED = STATE.with_name("youtube_checked.json")
SEARCH_DAYS = 11  # a gap-fill search looks at uploads this long after a race (classify.candidates goes back 10 days)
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
    return False


def has_video(state: dict, event_id: str) -> bool:
    """A race video we link: one blocked in the UK (the UCI's elite live streams) doesn't count, so the gap search
    still looks for the race's highlights."""
    return any(v.get("match", {}).get("event_id") == event_id
               and v["match"]["kind"] in ("highlights", "full_race", "live_stream") and v.get("uk") is not False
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
            got = youtube.rss(ch)
        except Exception as e:  # noqa: BLE001 - YouTube's feeds go down for hours at a time: ask the API instead
            if not ytapi.available():
                warnings.append(f"youtube rss {ch['name']}: {e} (and no YOUTUBE_API_KEY to fall back on)")
                continue
            try:
                got = youtube.uploads(ch)
                notes.append(f"youtube rss {ch['name']}: {e}; read its uploads from the API instead")
            except Exception as e2:  # noqa: BLE001 - both ways in failed: that's worth an email
                warnings.append(f"youtube {ch['name']}: rss: {e}; api: {e2}")
                continue
        for v in got:
            added += _add(state, v, now)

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
    if due and not ytapi.available():
        notes.append(f"{len(due)} races with no video not searched for: set YOUTUBE_API_KEY")
        due = []
    for ev in sorted(due, key=lambda e: e["end_date"], reverse=True)[:cap]:
        q = f"{ev['name']} {ev['date'][:4]} cyclocross"
        try:
            before = (date.fromisoformat(ev["end_date"]) + timedelta(days=SEARCH_DAYS)).isoformat()
            for v in youtube.search(q, channels, after=ev["date"], before=before):
                added += _add(state, v, now)
            state["searched"][ev["id"]] = now
        except Exception as e:  # noqa: BLE001 - search is best-effort; don't fail the run for it
            notes.append(f"youtube search '{q}': {e}")
    return added


def refresh(state: dict, *, warnings: list[str], notes: list[str], force: bool = False) -> int:
    """Look up every stored video again when it's due: new titles, dates and lengths, and drop the ones that are
    gone, and whether each can be watched in the UK (a past season's video that can't is dropped). Covers this
    season's store and the past seasons' files. Returns how many were dropped."""
    if not (force or ytapi.due(CHECKED)):
        return 0
    if not ytapi.available():
        notes.append("stored videos not re-checked: set YOUTUBE_API_KEY")
        if late := ytapi.overdue(CHECKED):
            warnings.append(late)
        return 0
    docs = {p: json.loads(p.read_text()) for p in sorted(seasons.SEASONS_DIR.glob("*.json"))}
    past = [v for d in docs.values() for ev in d["events"] for v in ev.get("videos", [])]
    ids = [*state["videos"], *(v["video_id"] for v in past)]
    try:
        found = ytapi.lookup(ids)
        lost = ytapi.gone(ids, found)
    except Exception as e:  # noqa: BLE001 - the links we have still work: try again next run
        notes.append(f"stored videos not re-checked: {e}")
        if late := ytapi.overdue(CHECKED):
            warnings.append(late)
        return 0
    for vid in lost & set(state["videos"]):
        del state["videos"][vid]
    for vid, v in state["videos"].items():
        new = found[vid]
        # the description only helps classify a video: no need to keep it after that
        v.update(title=new["title"], published=new["published"],
                 description="" if "match" in v else new["description"].strip()[:400])
        v.pop("published_uncertainty_days", None)
        v["uk"] = new["uk"]
        if new["s"]:
            v["duration_s"] = new["s"]
    for path, doc in docs.items():
        before = json.dumps(doc, ensure_ascii=False)
        for ev in doc["events"]:
            ev["videos"] = [{**v, "title": found[v["video_id"]]["title"].replace("\u200b", ""),
                             "published": found[v["video_id"]]["published"]}
                            for v in ev.get("videos", []) if v["video_id"] not in lost and found[v["video_id"]]["uk"]]
        if json.dumps(doc, ensure_ascii=False) != before:
            seasons.write_season(doc)
    ytapi.mark(CHECKED)
    if lost:
        notes.append(f"{len(lost)} stored videos are gone from YouTube and were dropped: {', '.join(sorted(lost)[:10])}")
    return len(lost)


def check_uk(state: dict, *, notes: list[str]) -> int:
    """Look up whether each newly linked video can be watched in the UK; the weekly refresh looks again, as the
    UCI unblocks some streams later. One that can't isn't linked (attach). Returns how many were looked up."""
    todo = [vid for vid, v in state["videos"].items()
            if "uk" not in v and (v.get("match") or {}).get("event_id") and v["match"]["kind"] in SHOW_KINDS]
    if not todo or not ytapi.available():
        return 0
    try:
        found = ytapi.lookup(todo)
    except Exception as e:  # noqa: BLE001 - linked as before; next run tries again
        notes.append(f"videos not checked for the UK: {e}")
        return 0
    for vid in todo:
        if vid in found:
            state["videos"][vid]["uk"] = found[vid]["uk"]
    if blocked := [state["videos"][v]["title"] for v in todo if v in found and not found[v]["uk"]]:
        notes.append(f"not linked, as YouTube blocks them in the UK: {'; '.join(blocked)}")
    return len(todo)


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
        if not m or not m.get("event_id") or m["kind"] not in SHOW_KINDS or v.get("uk") is False:
            continue  # uk False: blocked in the UK, where the site's readers are
        by_event.setdefault(m["event_id"], []).append({
            "video_id": v["video_id"], "url": v["url"], "title": v["title"], "channel": v["channel"],
            "published": v["published"], "kind": m["kind"], "category": m["category"],
        })
    for ev in events:
        vids = by_event.get(ev["id"], [])
        ev["videos"] = sorted(vids, key=lambda x: (KIND_ORDER[x["kind"]], CAT_ORDER.get(x["category"], 99),
                                                   x["channel"], x["video_id"]))
