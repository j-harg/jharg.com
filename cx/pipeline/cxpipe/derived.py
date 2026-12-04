"""Files built from all the stored results, for charts across seasons. Rebuilt on every run; never edit by hand.

public/cx/data/derived/results.json: every finish in one table, stored by column (a list per field) so it
    stays small. `races` has one row per race (an event's category), `riders` one per rider, and `rows`
    one per result, pointing into both by position.
public/cx/data/derived/riders.json: per rider, totals and a line per season and category. Same order and ids
    as `riders` in results.json, so a rider page can load this alone.

A rider is name + nation (DataRide gives no rider id), after names.normalize has settled the spelling.
Gaps come from a dozen source formats ("+0:26", "s.t.", the gap typed into the time column, "-2 LAPS",
a fraction of a day); anything that doesn't parse cleanly is left out (null) rather than guessed.
"""
from __future__ import annotations

import json
import re
import unicodedata
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
DATA = ROOT / "public" / "cx" / "data"
OUT = DATA / "derived"
DETAIL_KEYS = ("laps", "lap_km", "distance_km", "avg_kmh", "temp_c", "weather", "entries", "nations")


def season_of(iso: str) -> str:
    y, m = int(iso[:4]), int(iso[5:7])
    start = y if m >= 7 else y - 1
    return f"{start}-{(start + 1) % 100:02d}"


def rider_id(name: str, nation: str) -> str:
    s = unicodedata.normalize("NFKD", f"{name} {nation}").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def seconds(s: str | None) -> int | None:
    """'0:41:01', '00:40:11', '48:03', '49:01.0', '00.54.50', "'1:01:25", '4.08E-2' (a fraction of a day)."""
    if not s:
        return None
    s = s.strip().lstrip("'+")
    if re.fullmatch(r"\d\.\d+E-\d", s, re.I):
        return round(float(s) * 86400)
    if re.fullmatch(r"\d{1,2}\.\d{2}\.\d{2}", s):
        s = s.replace(".", ":")
    m = re.fullmatch(r"(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:\.\d+)?", s)
    if not m:
        return None
    h, mi, se = int(m.group(1) or 0), int(m.group(2)), int(m.group(3))
    return h * 3600 + mi * 60 + se


def laps_down(time: str | None) -> int | None:
    m = re.fullmatch(r"-?\s*(\d+)\s*laps?", (time or "").strip(), re.I)
    return int(m.group(1)) if m else None


def gaps(riders: list[dict]) -> list[tuple[int | None, str | None]]:
    """(gap to the winner in seconds, status) for each rider, in order. Status: None, LAP, DNF, DNS or DSQ."""
    win = seconds(riders[0]["time"]) if riders and riders[0]["rank"] == 1 else None
    out: list[tuple[int | None, str | None]] = []
    prev: int | None = 0
    for i, r in enumerate(riders):
        status = r["status"]
        if status in ("DNF", "DNS", "DSQ"):
            out.append((None, status))
            continue
        if r["rank"] is None:
            out.append((None, status or "DNF"))
            continue
        if i == 0 and r["rank"] == 1:
            out.append((0, None))
            prev = 0
            continue
        t, g = r["time"], r["gap"]
        if status == "LAP" or g == "lapped" or laps_down(t) is not None or re.fullmatch(r"\d", (t or "").strip()):
            out.append((None, "LAP"))
            continue
        gap: int | None = None
        if g == "s.t.":
            gap = prev
        elif t and t.strip().startswith("+"):
            gap = seconds(t)
        elif g and re.fullmatch(r"\+\d[\d:]*", g):
            gap = seconds(g)
        else:
            ts = seconds(t)
            if ts is not None and win:
                gap = ts - win if ts >= win else ts if ts < win / 2 else None  # some sources put the gap in `time`
        if gap is not None and win and not (0 <= gap < win):
            gap = None
        if gap is not None:
            prev = gap
        out.append((gap, None))
    return out


def build() -> dict[str, int]:
    # Only races a season lists: a results file no season points at (left from an older backfill) is skipped
    listed = {e["id"] for f in [DATA / "events.json", *(DATA / "seasons").glob("*.json")] if f.exists()
              for e in json.loads(f.read_text())["events"]}
    files = sorted(f for f in (DATA / "results").glob("*.json") if f.stem in listed)
    races, riders, pos, teams = [], {}, {}, {}
    cols: dict[str, list] = {k: [] for k in ("race", "rider", "rank", "gap_s", "status", "team")}
    stats: dict[str, dict] = defaultdict(lambda: defaultdict(lambda: [0, 0, 0, 0, None]))  # starts wins pods top10 best

    for f in files:
        doc = json.loads(f.read_text())
        season = season_of(doc["date"])
        for c in doc["categories"]:
            rs = c["riders"]
            if not rs:
                continue
            ri = len(races)
            d = c.get("race") or {}
            races.append({
                "event": doc["event_id"], "category": c["category"], "date": c.get("date") or doc["date"],
                "season": season, "series": doc["series"], "name": doc["name"], "place": doc["place"],
                "country": doc["country"], "finishers": sum(1 for r in rs if r["rank"] is not None),
                "winner_s": seconds(rs[0]["time"]) if rs[0]["rank"] == 1 else None,
                **({"details": {k: d[k] for k in DETAIL_KEYS if d.get(k) is not None}} if d else {}),
            })
            for r, (gap, status) in zip(rs, gaps(rs)):
                rid = rider_id(r["name"], r["nation"])
                if rid not in riders:
                    pos[rid] = len(riders)
                    riders[rid] = {"id": rid, "name": r["name"], "nation": r["nation"]}
                info = riders[rid]
                if r.get("yob"):
                    info["yob"] = r["yob"]
                team = r.get("team")
                cols["race"].append(ri)
                cols["rider"].append(pos[rid])
                cols["rank"].append(r["rank"])
                cols["gap_s"].append(gap)
                cols["status"].append(status)
                cols["team"].append(teams.setdefault(team, len(teams)) if team else None)
                s = stats[rid][(season, c["category"])]
                if status != "DNS":
                    s[0] += 1
                rank = r["rank"]
                if rank:
                    s[1] += rank == 1
                    s[2] += rank <= 3
                    s[3] += rank <= 10
                    s[4] = rank if s[4] is None else min(s[4], rank)

    rider_list = list(riders.values())
    generated = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    table = {"generated_at": generated, "races": races, "riders": rider_list, "teams": list(teams), "rows": cols}
    order = {c: i for i, c in enumerate(["Elite Women", "Elite Men", "U23 Women", "U23 Men", "Junior Women", "Junior Men"])}
    index = {"generated_at": generated, "fields": ["season", "category", "starts", "wins", "podiums", "top10", "best"],
             "riders": []}
    for r in rider_list:
        lines = sorted(stats[r["id"]].items(), key=lambda kv: (kv[0][0], order.get(kv[0][1], 9)))
        tot = [sum(v[i] for _, v in lines) for i in range(4)]
        index["riders"].append({**r, "starts": tot[0], "wins": tot[1], "podiums": tot[2], "top10": tot[3],
                                "seasons": [[s, c, *v] for (s, c), v in lines]})

    OUT.mkdir(parents=True, exist_ok=True)
    written = 0
    for name, doc in (("results.json", table), ("riders.json", index)):
        path = OUT / name
        old = json.loads(path.read_text()) if path.exists() else {}
        if {k: v for k, v in old.items() if k != "generated_at"} == {k: v for k, v in doc.items() if k != "generated_at"}:
            continue  # unchanged: keep the file (and its timestamp) so there's no empty commit
        path.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n")
        written += 1
    return {"races": len(races), "rows": len(cols["race"]), "riders": len(rider_list), "written": written}


if __name__ == "__main__":
    print(build())
