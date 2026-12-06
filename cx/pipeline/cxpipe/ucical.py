"""The UCI's own cyclo-cross calendar (uci.org/calendar): the source for this season's races.

uci.org's calendar pages load their races from a JSON endpoint: /api/calendar/upcoming and /api/calendar/past,
with `discipline=CRO` and `year` = the year the season ends (2027 for 2026-27). It isn't a documented public
API, so: few requests (one per class, once a run), and the last good copy (cx/cache/uci_calendar.json) is used
when it fails. It lists every UCI-classed race months ahead, with venue, country and dates, but no start times
and no National Trophy (not UCI-classed).

build.uci_events picks our races out of it. Then, here:
- fill_championships: a championship we only know as a placeholder (place "TBC" or `confirmed: false`, from
  extra_events) takes its venue and dates from the UCI. Its id doesn't change (ICS UIDs and results pages
  hang off it).
- check: notes championships that disagree or are missing, and World Cup dates Wikipedia has differently.
"""
from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from datetime import date, datetime

from . import net

API = "https://www.uci.org/api/calendar"
# Classes we tag; anything else (C1, C2: the Belgian series and other races) comes through untagged
CLASSES = ("CDM", "CM", "CC", "CN")
TRACKED_NATIONALS = {"BEL", "NED", "GBR"}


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


def _placeholder(ev: dict) -> bool:
    return not ev["confirmed"] or ev["place"] in ("", "TBC")


def match(ev: dict, cal: list[dict]) -> dict | None:
    """The UCI's entry for one of our championships: same class and country, overlapping dates (or, for a
    placeholder whose date is a guess, within a week)."""
    near = 7 if _placeholder(ev) else 0
    d0 = date.fromisoformat(ev["date"]).toordinal() - near
    d1 = date.fromisoformat(ev["end_date"]).toordinal() + near
    want = "CN" if "National" in ev["name"] else "CM" if "World" in ev["name"] else "CC"
    return next((r for r in cal if r["cls"] == want and r["country"] == ev["country"]
                 and date.fromisoformat(r["start"]).toordinal() <= d1
                 and d0 <= date.fromisoformat(r["end"]).toordinal()), None)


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


def check(events: list[dict], cal: list[dict], wc_rows: list[dict], notes: list[str]) -> None:
    """Note (print only) what needs a look: a championship added by hand that the UCI has differently, one the UCI
    lists and we don't, and a World Cup round Wikipedia has on another day."""
    used: set[str] = set()
    for ev in events:
        if ev["series"] != "champs" or not ev["confirmed"]:
            continue
        r = match(ev, cal)
        if not r:
            notes.append(f"UCI calendar: no race for {ev['id']} ({ev['place']}, {ev['country']}, {ev['date']})")
            continue
        used.add(r["url"])
        if not r["start"] <= ev["date"] <= ev["end_date"] <= r["end"]:
            notes.append(f"UCI calendar: {ev['id']} is {r['start']}–{r['end']} there ({r['url']})")
    for r in cal:
        wanted = (r["cls"] == "CM" or (r["cls"] == "CC" and re.search(r"(?i)europe|UEC", r["name"]))
                  or (r["cls"] == "CN" and r["country"] in TRACKED_NATIONALS))
        if wanted and r["url"] not in used:
            notes.append(f"UCI calendar lists {r['name']} ({r['venue']}, {r['start']}) but our calendar doesn't: "
                         f"add it to season.yaml if it belongs ({r['url']})")
    ours, theirs = {e["date"] for e in events if e["series"] == "wc"}, {r["date"] for r in wc_rows}
    if ours != theirs:
        notes.append(f"World Cup dates differ: only the UCI has {sorted(ours - theirs)}, "
                     f"only Wikipedia has {sorted(theirs - ours)}")


def in_season(cal: list[dict], season: str) -> list[dict]:
    """The calendar's races in this season. Stops the run if there are none: the fetch failed in a new season's
    first run, and the last good copy is last season's."""
    y = int(season[:4])
    rows = [r for r in cal if f"{y}-07-01" <= r["start"] < f"{y + 1}-07-01"]
    if not rows:
        raise SystemExit(f"cx/cache/uci_calendar.json has no {season} races and the UCI calendar couldn't be read")
    return rows
