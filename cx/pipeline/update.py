# /// script
# requires-python = ">=3.11"
# dependencies = ["pyyaml>=6", "anthropic>=1"]
# ///
"""Rebuild the cyclocross calendar: fetch sources -> merge -> videos -> write events.json + races.ics.

Run:  uv run cx/pipeline/update.py            (from the repo root)
      uv run cx/pipeline/update.py --offline  (reuse cx/cache/ + video store only; no network)
      uv run cx/pipeline/update.py --search-cap 40   (bigger YouTube gap-fill, e.g. a backfill)

Video classification needs ANTHROPIC_API_KEY. Without it, videos are collected and wait.

Writes only when the event data changed, so scheduled runs don't create empty commits.
Exits non-zero if any source failed (the last good cached copy is still used), so the
scheduled GitHub Action shows red and sends a failure email.
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import yaml

from cxpipe import build, net, results, sporza, videos, wiki

ROOT = Path(__file__).resolve().parents[2]
CONFIG = ROOT / "cx" / "config" / "season.yaml"
OUT_JSON = ROOT / "public" / "cx" / "data" / "events.json"
OUT_ICS = ROOT / "public" / "cx" / "races.ics"  # public/ is copied verbatim into dist/ by `npm run build`
PAGE_URL = "https://jharg.com/cx/"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true", help="use cached source data only")
    ap.add_argument("--search-cap", type=int, default=None, help="max YouTube gap-fill searches this run")
    ap.add_argument("--results-cap", type=int, default=None, help="max races to fetch results for this run")
    ap.add_argument("--backfill", action="store_true", help="also search races older than give_up_after_days")
    args = ap.parse_args()

    cfg = yaml.safe_load(CONFIG.read_text())
    src = cfg["sources"]
    start_year = int(cfg["season"][:4])
    warnings: list[str] = []   # fail the run (email) - a core source broke
    notes: list[str] = []      # print only - best-effort extras

    def source(name, produce, min_rows):
        if args.offline:
            return json.loads((net.CACHE_DIR / f"{name}.json").read_text())
        return net.with_cache(name, produce, min_rows=min_rows, warnings=warnings)

    sporza_rows = source("sporza", lambda: sporza.parse(net.fetch(src["sporza_calendar"]), start_year), 20)
    wc_rows = source("wiki_world_cup", lambda: wiki.world_cup(net.wiki_wikitext(src["wiki_world_cup"])), 6)
    nt_rows = source("wiki_national_trophy",
                     lambda: wiki.national_trophy(net.wiki_wikitext(src["wiki_season"]),
                                                  src["wiki_national_trophy_section"]), 3)

    events = build.build_events(cfg, sporza_rows, wc_rows, nt_rows)

    fetched_results = 0 if args.offline else results.update(
        cfg, events, warnings=warnings, notes=notes, cap=args.results_cap)
    results.attach(events)

    vstate = videos.load()
    new_videos = 0 if args.offline else videos.gather(
        vstate, cfg, events, warnings=warnings, notes=notes, search_cap=args.search_cap, backfill=args.backfill)
    try:
        classified = videos.classify_new(vstate, events, notes=notes)
    except Exception as e:  # noqa: BLE001 - keep the calendar publishing even if the model call fails
        warnings.append(f"video classifier: {e}")
        classified = 0
    videos.save(vstate)
    videos.attach(vstate, events)

    previous = json.loads(OUT_JSON.read_text()) if OUT_JSON.exists() else {}
    content = {"season": cfg["season"], "display_tz": cfg["display_tz"],
               "series": {k: {"name": v["name"], "short": v["short"]} for k, v in cfg["series"].items()},
               "events": events}
    changed = {k: previous.get(k) for k in content} != content
    generated_at = (datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") if changed
                    else previous.get("generated_at"))
    doc = {"generated_at": generated_at, **content,
           "sources": {"sporza": src["sporza_calendar"],
                       "wikipedia": [f"https://en.wikipedia.org/wiki/{src['wiki_world_cup'].replace(' ', '_')}",
                                     f"https://en.wikipedia.org/wiki/{src['wiki_season'].replace(' ', '_')}"]}}

    stamp = generated_at.replace("-", "").replace(":", "")
    ics = build.render_ics(events, cfg, PAGE_URL, stamp)
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    if changed or not OUT_JSON.exists():
        OUT_JSON.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
    # The ICS is deterministic (DTSTAMP comes from generated_at), so compare text directly;
    # this also catches feed-only changes such as the page URL or description format.
    OUT_ICS.parent.mkdir(parents=True, exist_ok=True)
    if not OUT_ICS.exists() or OUT_ICS.read_bytes() != ics.encode():
        OUT_ICS.write_bytes(ics.encode())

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
