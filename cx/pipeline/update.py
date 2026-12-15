# /// script
# requires-python = ">=3.11"
# dependencies = ["pyyaml>=6", "anthropic>=1", "pypdf>=5"]
# ///
"""Rebuild the cyclocross calendar: fetch sources -> merge -> videos -> write events.json + the calendar feeds.

Run:  uv run cx/pipeline/update.py            (from the repo root)
      uv run cx/pipeline/update.py --offline  (reuse cx/cache/ + video store only; no network)
      uv run cx/pipeline/update.py --search-cap 40   (bigger YouTube gap-fill, e.g. a backfill)
      uv run cx/pipeline/update.py --force    (ignore the schedules below and check everything now)

How often things are looked at (to save fetches and model calls):
- Off-season (no race within QUIET_DAYS either side of today): only Mondays' runs do anything.
- Results: see results.py (re-checked on a falling schedule for 14 days after a race).
- Start times: see programmes.py (daily in the fortnight before a race, weekly before that).
- Video search: see video_search in season.yaml (less often as a race gets older).
- YouTube RSS: every run in season; the feeds only hold a channel's last 15 uploads.
- Stored videos: looked up again weekly, as YouTube's API policies ask (videos.refresh).
- The model only sees videos it hasn't classified before, so its cost follows new uploads.

Video classification needs ANTHROPIC_API_KEY. Without it, videos are collected and wait.
Video search and the weekly check need YOUTUBE_API_KEY. Without it, only the RSS feeds are read.

Writes only when the event data changed, so scheduled runs don't create empty commits.
Exits non-zero if any source failed (the last good cached copy is still used), so the
scheduled GitHub Action shows red and sends a failure email.
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import yaml

from cxpipe import build, derived, names, net, plans, programmes, results, seasons, starttimes, ucical, videos, wiki

ROOT = Path(__file__).resolve().parents[2]
CONFIG = ROOT / "cx" / "config" / "season.yaml"
OUT_JSON = ROOT / "public" / "cx" / "data" / "events.json"
# public/ is copied verbatim into dist/ by `npm run build`
OUT_ICS = {"days": ROOT / "public" / "cx" / "races.ics", "times": ROOT / "public" / "cx" / "start-times.ics"}
PAGE_URL = "https://jharg.com/cx/"
QUIET_DAYS = 21


def off_season(today: date, season: str) -> bool:
    """True when the last published calendar is this season's and has no race within QUIET_DAYS of today."""
    if not OUT_JSON.exists():
        return False
    published = json.loads(OUT_JSON.read_text())
    if published.get("season") != season:
        return False  # season.yaml has moved on: run now, which archives the old season
    near = timedelta(days=QUIET_DAYS)
    return not any(date.fromisoformat(e["date"]) - near <= today <= date.fromisoformat(e["end_date"]) + near
                   for e in published["events"] if e["confirmed"])


def keep_published_ids(events: list[dict], published: list[dict], cfg: dict, notes: list[str]) -> None:
    """A race already published keeps its id, place and name when the UCI renames its venue (in December 2026
    'Hamme' became 'Mirabrug'): people subscribe to the feeds, and a new id deletes the race from their calendars
    and adds another. It's the same race when it's the only one missing from the published calendar on its date,
    in its series and country."""
    ids = {e["id"] for e in events}
    gone = [p for p in published if p["id"] not in ids]
    for e in events:
        if e["id"] in {p["id"] for p in published}:
            continue
        same = [p for p in gone if (p["date"], p["series"], p["country"]) == (e["date"], e["series"], e["country"])]
        if len(same) != 1:
            continue
        p = same[0]
        notes.append(f"{e['id']}: the UCI now calls {p['place']} '{e['place']}'; kept as {p['id']}. If that's its "
                     f"real name now, map it under uci_names in season.yaml")
        # a series race is named after its place ('World Cup Hamme'); others keep their own name
        if e["name"] == f"{cfg['series'].get(e['series'], {}).get('short')} {e['place']}":
            e["name"] = p["name"]
        e["id"], e["place"] = p["id"], p["place"]
        gone.remove(p)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true", help="use cached source data only")
    ap.add_argument("--search-cap", type=int, default=None, help="max YouTube gap-fill searches this run")
    ap.add_argument("--results-cap", type=int, default=None, help="max races to fetch results for this run")
    ap.add_argument("--backfill", action="store_true",
                    help="also look at older races: video search past its last step, results never found")
    ap.add_argument("--force", action="store_true", help="ignore the schedules and check everything due now")
    args = ap.parse_args()

    cfg = yaml.safe_load(CONFIG.read_text())
    today = datetime.now(timezone.utc).date()
    if not (args.force or args.offline) and today.weekday() != 0 and off_season(today, cfg["season"]):
        print(f"off-season: no race within {QUIET_DAYS} days, so only Monday runs update. Nothing to do.")
        return 0

    src = cfg["sources"]
    archived = seasons.archive_previous(cfg["season"])
    if archived:
        print(f"new season {cfg['season']}: archived {archived} to public/cx/data/seasons/{archived}.json")
    warnings: list[str] = []   # fail the run (email) - a core source broke
    notes: list[str] = []      # print only - best-effort extras

    def source(name, produce, min_rows):
        if args.offline:
            return json.loads((net.CACHE_DIR / f"{name}.json").read_text())
        return net.with_cache(name, produce, min_rows=min_rows, warnings=warnings)

    # The UCI's calendar is the calendar: a failure here is a warning, and the last good copy is used
    uci_cal = ucical.in_season(source("uci_calendar", lambda: ucical.fetch(cfg["season"]), 100), cfg["season"])
    wc_rows = source("wiki_world_cup", lambda: wiki.world_cup(net.wiki_wikitext(src["wiki_world_cup"])), 6)
    nt_rows = source("wiki_national_trophy",
                     lambda: wiki.national_trophy(net.wiki_wikitext(src["wiki_season"]),
                                                  src["wiki_national_trophy_section"]), 3)

    events = build.build_events(cfg, uci_cal, wc_rows, nt_rows, warnings)
    ucical.fill_championships(events, uci_cal, notes)  # venues and dates for placeholders in extra_events
    ucical.check(events, uci_cal, wc_rows, notes)
    previous = json.loads(OUT_JSON.read_text()) if OUT_JSON.exists() else {}
    if previous.get("season") == cfg["season"]:
        keep_published_ids(events, previous["events"], cfg, notes)
        ids = {e["id"] for e in events}
        for e in previous["events"]:  # an id that goes takes its feed entry, start times, videos and results page
            if e["id"] not in ids:
                warnings.append(f"{e['id']} was on the published calendar and isn't any more: moved, renamed or "
                                "cancelled? (names: uci_names in season.yaml)")

    fetched_results = 0 if args.offline else results.update(
        cfg, events, warnings=warnings, notes=notes, cap=args.results_cap, force=args.force, backfill=args.backfill)
    names.normalize(notes)  # one spelling per rider, everywhere (cx/config/names.yaml)
    results.attach(events)
    if not args.offline:
        programmes.update(cfg, events, notes, force=args.force)
    programmes.apply(events)  # start times from the organisers' sites
    starttimes.apply(events)  # times seen once stay
    programmes.missing(cfg, events, warnings)

    plans.apply(events, cfg["season"], notes, today)  # who has said they'll ride (riders/config/plans.yaml)

    vstate = videos.load()
    new_videos = 0 if args.offline else videos.gather(
        vstate, cfg, events, warnings=warnings, notes=notes, search_cap=args.search_cap, backfill=args.backfill,
        force=args.force)
    if not args.offline:
        videos.refresh(vstate, warnings=warnings, notes=notes)
    try:
        classified = videos.classify_new(vstate, events, notes=notes)
    except Exception as e:  # noqa: BLE001 - keep the calendar publishing even if the model call fails
        warnings.append(f"video classifier: {e}")
        classified = 0
    if not args.offline:
        videos.check_uk(vstate, notes=notes)
    videos.save(vstate)
    videos.attach(vstate, events)

    content = {"season": cfg["season"], "display_tz": cfg["display_tz"],
               "series": {k: {"name": v["name"], "short": v["short"]} for k, v in cfg["series"].items()},
               "events": events,
               "sources": {"calendar": "uci",
                           "wikipedia": [f"https://en.wikipedia.org/wiki/{src['wiki_world_cup'].replace(' ', '_')}",
                                         f"https://en.wikipedia.org/wiki/{src['wiki_season'].replace(' ', '_')}"]}}
    changed = {k: previous.get(k) for k in content} != content
    generated_at = (datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") if changed
                    else previous.get("generated_at"))
    doc = {"generated_at": generated_at, **content}

    stamp = generated_at.replace("-", "").replace(":", "")
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    if changed or not OUT_JSON.exists():
        OUT_JSON.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
    seasons.write_index(doc)
    derived.build()  # the cross-season tables in public/cx/data/derived/
    # The ICS is deterministic (DTSTAMP comes from generated_at), so compare text directly;
    # this also catches feed-only changes such as the page URL or description format.
    past = seasons.past_docs(cfg["season"])  # every archived season, for races.ics
    for kind, path in OUT_ICS.items():
        ics = build.render_ics(events, cfg, PAGE_URL, stamp, kind, past=past).encode()
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists() or path.read_bytes() != ics:
            path.write_bytes(ics)

    timed = sum(1 for e in events for r in e["races"] if r["start_utc"])
    linked = sum(len(e["videos"]) for e in events)
    print(f"{len(events)} events, {timed} timed races, {new_videos} new videos, "
          f"{classified} classified, {linked} linked, {fetched_results} results updated, changed={changed}")
    today = datetime.now(timezone.utc).date().isoformat()
    gaps = [e["name"] for e in events if e["confirmed"] and e["end_date"] < today
            and not any(v["kind"] in ("highlights", "full_race", "live_stream") for v in e["videos"])]
    if gaps:
        print(f"no video yet ({len(gaps)}): " + ", ".join(gaps[-8:]))
    for n in notes:
        print(f"NOTE: {n}")
    for w in warnings:
        print(f"WARNING: {w}", file=sys.stderr)
    return 1 if warnings else 0


if __name__ == "__main__":
    sys.exit(main())
