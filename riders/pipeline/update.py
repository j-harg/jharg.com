# /// script
# requires-python = ">=3.11"
# dependencies = ["pyyaml>=6", "pypdf>=5"]
# ///
"""The headline riders' pages: every result, road, cyclocross and mountain bike, in one list each; and the list of
everyone in our results, for /riders/.

Run:  uv run riders/pipeline/update.py            (riders/config/riders.yaml)
      uv run riders/pipeline/update.py --offline  (only what's stored; asks DataRide nothing)
      uv run riders/pipeline/update.py --force    (ask for finished seasons' rankings again too)

Reads public/road/data and public/cx/data, so run it after those pipelines. Writes public/riders/data/.
A place that differs from the UCI's rankings is a NOTE: refetch that race in its own pipeline.
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import date, datetime, timezone
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "cx" / "pipeline"))  # cxpipe: the DataRide client

from riderpipe import build, everyone, rankings  # noqa: E402

OUT = ROOT / "public" / "riders" / "data"


def _write(path: Path, doc: dict) -> bool:
    """Only when something other than the timestamp changed."""
    old = json.loads(path.read_text()) if path.exists() else {}
    if {k: v for k, v in old.items() if k != "generated_at"} == json.loads(json.dumps(doc)):
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **doc},
                               ensure_ascii=False, separators=(",", ":")) + "\n")
    return True


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    notes: list[str] = []
    index = []
    for rid, conf in yaml.safe_load((ROOT / "riders" / "config" / "riders.yaml").read_text()).items():
        who = json.loads((ROOT / "public" / "road" / "data" / "rider" / f"{rid}.json").read_text())
        stored = rankings.CACHE / f"{rid}.json"
        cache = (json.loads(stored.read_text()) if args.offline and stored.exists() else
                 rankings.update(rid, who["name"], who["born"], who["gender"], notes, date.today(), force=args.force))
        doc, tally = build.rider(rid, who, (conf or {}).get("cx", who["name"]), cache, notes)
        changed = _write(OUT / "rider" / f"{rid}.json", doc)
        index.append({k: doc[k] for k in ("id", "name", "nation", "gender")})
        print(f"{who['name']}: {len(doc['results'])} races; {tally['both']} places in both, {tally['differ']} differ; "
              f"{tally['added']} races added from the rankings{'' if changed else '; unchanged'}")
    _write(OUT / "riders.json", {"riders": index})
    _write(OUT / "everyone.json", everyone.build({r["id"] for r in index}, notes))
    for n in notes:
        print(f"NOTE: {n}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
