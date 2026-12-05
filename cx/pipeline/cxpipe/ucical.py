"""The UCI's own cyclo-cross calendar (uci.org/calendar), as a check on ours and the source for championship venues.

uci.org's calendar pages load their races from a JSON endpoint: /api/calendar/upcoming and /api/calendar/past,
with `discipline=CRO` and `year` = the year the season ends (2027 for 2026-27). It isn't a documented public
API, so: few requests (one per class, once a run), cached like the other sources, and nothing depends on it
being up. It lists every UCI-classed race months ahead, with venue, country and dates, but no start times and
no National Trophy (not UCI-classed).

Two jobs, both after build.build_events:
- fill_championships: a championship we only know as a placeholder (place "TBC" or `confirmed: false`, from
  extra_events) takes its venue and dates from the UCI. Its id doesn't change (ICS UIDs and results pages
  hang off it).
- check: notes where our calendar and the UCI's disagree: one of our races the UCI doesn't list, different
  dates or venue, or a World Cup round, Worlds, Europeans or BE/NL/GB nationals missing from ours.
"""
from __future__ import annotations

import json
import re
import time
import unicodedata
import urllib.parse
import urllib.request
from datetime import date, datetime

from . import net

API = "https://www.uci.org/api/calendar"
# Classes we tag; anything else (C1, C2: the Belgian series and other races) comes through untagged
CLASSES = ("CDM", "CM", "CC", "CN")
TRACKED_NATIONALS = {"BEL", "NED", "GBR"}
# Words in the UCI's race names that say which of our series it is (sponsor names change; these don't)
SERIES_WORDS = {"wc": ("worldcup",), "sp": ("superprestige",), "x2o": ("x2o", "trofee"), "hg": ("hgcross", "exactcross")}


def _get(kind: str, params: dict, discipline: str = "CRO") -> dict:
    """One listing (`past` or `upcoming`). discipline: CRO cyclo-cross, ROA road."""
    url = f"{API}/{kind}?" + urllib.parse.urlencode({"discipline": discipline, **params})
    req = urllib.request.Request(url, headers={"User-Agent": net.USER_AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        out = json.loads(resp.read().decode("utf-8"))
    time.sleep(0.5)  # someone else's website: go slowly
    return out


def _dates(text: str) -> tuple[str, str]:
    """'09 Jan - 10 Jan 2027' / '29 Nov 2026' / '30 Dec 2026 - 01 Jan 2027' -> (start, end) ISO dates."""
    parts = [p.strip() for p in text.split(" - ")]
    end = datetime.strptime(parts[-1], "%d %b %Y").date()
    if len(parts) == 1:
        return end.isoformat(), end.isoformat()
    first = parts[0].split()
    start = datetime.strptime(" ".join(first + ([str(end.year)] if len(first) == 2 else [])), "%d %b %Y").date()
    if start > end:  # '30 Dec - 01 Jan 2027': the start is in the year before
        start = start.replace(year=end.year - 1)
    return start.isoformat(), end.isoformat()


def fetch(season: str) -> list[dict]:
    """Every race the UCI lists for a season ('2026-27'), past and upcoming: [{name, venue, country, start,
    end, cls, url}]. A race runs over several days in the listing; it comes back once."""
    year = int(season[:4]) + 1
    races: dict[str, dict] = {}

    def add(doc: dict, cls: str | None) -> None:
        for month in doc.get("items", []):
            for day in month["items"]:
                for c in day["items"]:
                    url = c["detailsLink"]["url"]
                    if url not in races:
                        start, end = _dates(c["dates"])
                        races[url] = {"name": c["name"].strip(), "venue": c["venue"].strip(), "country": c["country"],
                                      "start": start, "end": end, "cls": None, "url": "https://www.uci.org" + url}
                    if cls:
                        races[url]["cls"] = cls

    for kind in ("past", "upcoming"):
        add(_get(kind, {"year": year}), None)
        for cls in CLASSES:
            add(_get(kind, {"year": year, "raceClass": cls}), cls)
    return sorted(races.values(), key=lambda r: (r["start"], r["name"]))


def _fold(s: str) -> str:
    return re.sub(r"[^a-z]", "", unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower())


def _overlaps(ev: dict, r: dict) -> bool:
    return r["start"] <= ev["end_date"] and ev["date"] <= r["end"]


def _nationals(ev: dict) -> bool:
    return ev["series"] == "champs" and "National" in ev["name"]


def _placeholder(ev: dict) -> bool:
    return not ev["confirmed"] or ev["place"] in ("", "TBC")


def match(ev: dict, cal: list[dict]) -> dict | None:
    """The UCI race for one of our events: same country, overlapping dates (or, for a placeholder whose date
    is a guess, within a week), then the place, then the class, to choose between races that day."""
    near = 7 if _placeholder(ev) else 0
    d0 = date.fromisoformat(ev["date"]).toordinal() - near
    d1 = date.fromisoformat(ev["end_date"]).toordinal() + near
    cands = [r for r in cal if r["country"] == ev["country"]
             and date.fromisoformat(r["start"]).toordinal() <= d1 and d0 <= date.fromisoformat(r["end"]).toordinal()]
    if ev["series"] == "champs":
        want = "CN" if _nationals(ev) else "CM" if "World" in ev["name"] else "CC"
        cands = [r for r in cands if r["cls"] == want] or cands
    elif ev["series"] == "wc":
        cands = [r for r in cands if r["cls"] == "CDM"] or cands
    place = _fold(ev["place"])
    if place and place != "tbc" and ev["series"] != "champs":
        named = [r for r in cands if place in _fold(r["venue"] + r["name"]) or _fold(r["venue"]) in place]
        # the UCI sometimes files a race under a nearby town (the Noordzeecross in Middelkerke is "Gistel"):
        # then take the race carrying the series' name, or the only race in that country those days
        series = [r for r in cands if any(w in _fold(r["name"]) for w in SERIES_WORDS.get(ev["series"], ()))]
        cands = named or (series if len(series) == 1 else cands if len(cands) == 1 else [])
    return cands[0] if cands else None


def fill_championships(events: list[dict], cal: list[dict], notes: list[str]) -> int:
    """Placeholder championships take the UCI's venue and dates. Returns how many changed."""
    changed = 0
    for ev in events:
        if ev["series"] != "champs" or not _placeholder(ev):
            continue
        r = match(ev, cal)
        if not r:
            continue
        venue = r["venue"].split(",")[0].strip() or ev["place"]
        if (ev["place"], ev["date"], ev["end_date"], ev["confirmed"]) == (venue, r["start"], r["end"], True):
            continue
        notes.append(f"UCI calendar: {ev['name']} is at {venue}, {r['start']}–{r['end']} (was {ev['place']}, "
                     f"{ev['date']}); filled in from {r['url']}")
        # the placeholder's note ("venue not yet found") no longer applies; the run log says where this came from
        ev.update(place=venue, date=r["start"], end_date=r["end"], confirmed=True, note=None)
        changed += 1
    return changed


def check(events: list[dict], cal: list[dict], notes: list[str]) -> None:
    """Note every disagreement between our calendar and the UCI's (print only: the UCI isn't always right)."""
    used: set[str] = set()
    for ev in events:
        if ev["series"] == "nt" or not ev["confirmed"] or re.match(r"(?i)cancell?ed", ev.get("note") or ""):
            continue
        r = match(ev, cal)
        if not r:
            notes.append(f"UCI calendar: no race for {ev['id']} ({ev['place']}, {ev['country']}, {ev['date']})")
            continue
        used.add(r["url"])
        if (r["start"], r["end"]) != (ev["date"], ev["end_date"]) and not (ev["series"] == "champs"
                                                                          and r["start"] <= ev["date"] <= ev["end_date"] <= r["end"]):
            notes.append(f"UCI calendar: {ev['id']} is {r['start']}–{r['end']} there ({r['url']})")
    for r in cal:
        wanted = (r["cls"] in ("CDM", "CM") or (r["cls"] == "CC" and re.search(r"(?i)europe|UEC", r["name"]))
                  or (r["cls"] == "CN" and r["country"] in TRACKED_NATIONALS))
        if wanted and r["url"] not in used:
            notes.append(f"UCI calendar lists {r['name']} ({r['venue']}, {r['start']}) but our calendar doesn't: "
                         f"add it to season.yaml if it belongs ({r['url']})")


def load(season: str, notes: list[str], offline: bool = False) -> list[dict]:
    """The calendar, or the last good copy (cx/cache/uci_calendar.json) if uci.org fails. A failure here is a
    note, not a warning: the UCI calendar only checks and fills in, so it shouldn't turn the run red."""
    path = net.CACHE_DIR / "uci_calendar.json"
    if offline:
        return json.loads(path.read_text()) if path.exists() else []
    problems: list[str] = []
    try:
        return net.with_cache("uci_calendar", lambda: fetch(season), min_rows=20, warnings=problems)
    except Exception as e:  # noqa: BLE001 - no cache yet and the fetch failed
        problems.append(f"uci_calendar: {e}")
        return []
    finally:
        notes.extend(f"UCI calendar unavailable, used the last copy: {p}" for p in problems)
