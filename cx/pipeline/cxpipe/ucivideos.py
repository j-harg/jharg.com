"""Video links for past seasons, from the UCI's own YouTube channel, matched by title alone.

The live pipeline asks Claude which race a video belongs to. For a finished season that's not
needed: the UCI names its uploads to a fixed pattern, and the title carries everything we match on:
    "Namur - Men Elite Highlights | 2025/26 Cyclo-cross World Cup"
    "Hulst - Men Elite Highlights - 2023/24 UCI Cyclo-cross World Cup"
    "LIVE - Men Elite - R6 Zonhoven (BEL) | 2024/25 UCI Cyclo-cross World Cup"
    "Men Elite Highlights | 2026 Rabobank UCI Cyclo-cross World Championships"
    "LIVE - Men Elite Race | 2025 UCI Cyclo-cross World Championships"
    "2018-2019 Telenet UCI Cyclocross World Cup – Koksijde (BEL) / Men Elite"   (older: no kind in the
        title, so a video of 30 minutes or more is the full race and one of 2-15 minutes the highlights)
Season (from the title, not the upload date: old races are uploaded again), competition, place,
category and kind must all be readable and point at exactly one race, or the video is skipped.
Only World Cup rounds and the Worlds: the UCI channel doesn't carry the other series.
Searches the channel with the YouTube Data API (YOUTUBE_API_KEY): about 5,000 of the day's 10,000 quota units a
season, so two seasons a day at most.
"""
from __future__ import annotations

import re
import unicodedata

from . import youtube, ytapi

UCI = {"id": "UCloqTh1nPpW13LCntQglS-Q", "name": "UCI"}
GENDERS = (("women", "Women"), ("men", "Men"))
LEVELS = (("elite", "Elite"), ("u23", "U23"), ("under 23", "U23"), ("juniors?", "Junior"), ("u19", "Junior"))
# Place names the UCI spells differently from Wikipedia
ALIAS_GROUPS = [{"antwerp", "antwerpen"}, {"val di sole", "vermiglio"}, {"tabor", "tábor"},
                {"hoogerheide", "hoogerheide provincie noord-brabant"}, {"pont-chateau", "pontchateau"}]
WORLDS = "UCI Cyclo-cross World Championships"


def fold(s: str) -> str:
    s = re.sub(r"[–—|]", " ", s.replace("\u200b", ""))  # 'Cup–Koksijde' must keep the place a word of its own
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", s.lower()).strip()


def _season(t: str, worlds: bool) -> str | None:
    m = re.search(r"\b(20\d\d)\s*[/-]\s*(?:20)?(\d\d)\b", t)
    if m:
        return f"{m.group(1)}-{m.group(2)}"
    m = re.search(r"\b(20\d\d)\b", t) if worlds else None
    return f"{int(m.group(1)) - 1}-{int(m.group(1)) % 100:02d}" if m else None  # the Worlds are in the new year


def parse(title: str, duration_s: int | None = None) -> dict | None:
    """Title -> {season, competition: 'wc'|'worlds', category, kind} or None if it isn't a race video."""
    t = fold(title)
    if not re.search(r"cyclo-?\s?cross|\bcx\b", t):  # the UCI also posts road, MTB, gravel and BMX Worlds
        return None
    comp = "worlds" if "world championships" in t else "wc" if "world cup" in t else None
    if not comp:
        return None
    gender = next((g for k, g in GENDERS if re.search(rf"\b{k}('?s)?\b", t)), None)
    level = next((lv for k, lv in LEVELS if re.search(rf"\b{k}\b", t)), None)
    if t.startswith("live"):
        kind = "live_stream"
    elif "highlights" in t:
        kind = "highlights"
    elif re.search(r"full (replay|re-?run|race)", t):
        kind = "full_race"
    elif duration_s and duration_s >= 30 * 60:
        kind = "full_race"
    elif duration_s and 2 * 60 <= duration_s <= 15 * 60:
        kind = "highlights"
    else:
        kind = None
    season = _season(t, comp == "worlds")
    if not (gender and level and kind and season):
        return None
    return {"season": season, "competition": comp, "category": f"{level} {gender}", "kind": kind}


def _names(ev: dict) -> list[str]:
    p = fold(ev["place"])
    return [p, *(fold(a) for g in ALIAS_GROUPS if p in {fold(x) for x in g} for a in g)]


def match(video: dict, season: str, events: list[dict]) -> dict | None:
    """The one event (and category) this video is of, or None."""
    p = parse(video["title"], video.get("duration_s"))
    if not p or p["season"] != season:
        return None
    if p["competition"] == "worlds":
        cands = [e for e in events if e["series"] == "champs" and e["name"] == WORLDS]
    else:
        t = fold(video["title"])
        cands = [e for e in events if e["series"] == "wc" and any(re.search(rf"\b{re.escape(n)}\b", t) for n in _names(e))]
    if len(cands) != 1:
        return None
    ev = cands[0]
    if p["category"] not in {r["category"] for r in ev["races"]}:
        return None
    return {"event_id": ev["id"], "category": p["category"], "kind": p["kind"]}


def queries(season: str, ev: dict) -> list[str]:
    y1, y2 = season.split("-")
    if ev["series"] == "wc":
        return [f"{ev['place']} {y1}/{y2} UCI Cyclo-cross World Cup highlights",
                f"LIVE {ev['place']} {y1}/{y2} UCI Cyclo-cross World Cup",
                f"{y1}-{int(y1) + 1} UCI Cyclocross World Cup {ev['place']}"]
    if ev["series"] == "champs" and ev["name"] == WORLDS:
        year = int(y1) + 1
        return [f"{g} Elite highlights {year} UCI Cyclo-cross World Championships" for g in ("Women", "Men")] + [
            f"{year} UCI Cyclo-cross World Championships highlights", f"LIVE {year} UCI Cyclo-cross World Championships",
            f"{year} UCI Cyclo-cross World Championships {ev['place']}"]
    return []


def gather(season: str, events: list[dict], warnings: list[str]) -> dict[str, dict]:
    """Search the UCI channel for every World Cup round and the Worlds: {video_id: video}."""
    seen: dict[str, dict] = {}
    if not ytapi.available():
        warnings.append("no YouTube searches: set YOUTUBE_API_KEY")
        return seen
    for ev in events:
        for q in queries(season, ev):
            try:
                for v in youtube.search(q, [UCI]):
                    seen.setdefault(v["video_id"], v)
            except Exception as e:  # noqa: BLE001 - one failed search shouldn't lose the rest
                warnings.append(f"YouTube search failed ({q}): {e}")
    return seen


def attach(season: str, events: list[dict], found: dict[str, dict]) -> int:
    """Add matched videos to events[].videos (keeping any already there that still match). Returns videos added."""
    from .videos import CAT_ORDER, KIND_ORDER

    by_id = {e["id"]: e for e in events}
    for ev in events:  # re-check earlier finds, so a tightened rule also clears out its old mistakes
        ev["videos"] = [x for x in ev.get("videos", []) if x["channel"] != UCI["name"]
                        or (match(x, season, events) or {}).get("event_id") == ev["id"]]
    added = 0
    for v in found.values():
        m = match(v, season, events)
        if not m:
            continue
        ev = by_id[m["event_id"]]
        vids = ev.setdefault("videos", [])
        if any(x["video_id"] == v["video_id"] or (x["category"], x["kind"]) == (m["category"], m["kind"]) for x in vids):
            continue  # already have it, or the same race uploaded twice ('Koksijde (BEL)' and 'Koksijde (BE)')
        vids.append({"video_id": v["video_id"], "url": v["url"], "title": v["title"].replace("​", ""),
                     "channel": v["channel"], "published": v["published"], "kind": m["kind"],
                     "category": m["category"]})
        added += 1
    for ev in events:
        ev.get("videos", []).sort(key=lambda x: (KIND_ORDER[x["kind"]], CAT_ORDER.get(x["category"], 99),
                                                 x["channel"], x["video_id"]))
    return added
