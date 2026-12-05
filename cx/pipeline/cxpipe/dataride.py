"""Full results from UCI DataRide (the JSON backend behind uci.org's results pages).

competition (one race day/meeting) -> races (one per category) -> events ("General
Classification" for a one-day race) -> results (every finisher, DNF, DNS).

Covers every UCI-classed race; the British National Trophy is not UCI-classed this season.
"""
from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

from . import names, net

BASE = "https://dataride.uci.ch/iframe"
CX = 3  # DataRide discipline id for cyclo-cross

CATEGORY_MAP = {"Men Elite": "Elite Men", "Women Elite": "Elite Women", "Men Under 23": "U23 Men",
                "Women Under 23": "U23 Women", "Men Junior": "Junior Men", "Women Junior": "Junior Women"}
CATEGORY_ORDER = ["Elite Women", "Elite Men", "U23 Women", "U23 Men", "Junior Women", "Junior Men"]
STOPWORDS = {"cross", "cyclo", "cyclocross", "cyclo-cross", "uci", "world", "cup", "trofee", "trophy", "x2o",
             "badkamers", "telenet", "superprestige", "hg", "the", "de", "van", "2026", "2027", "2026-2027"}


def _post(path: str, data: dict) -> dict | list:
    body = urllib.parse.urlencode(data).encode()
    for attempt in range(3):
        try:
            req = urllib.request.Request(f"{BASE}/{path}/", data=body, headers={"User-Agent": net.USER_AGENT})
            with urllib.request.urlopen(req, timeout=30) as resp:
                out = json.loads(resp.read().decode("utf-8"))
            time.sleep(0.3)  # be gentle: this is someone else's results service
            return out
        except Exception:  # noqa: BLE001
            if attempt == 2:
                raise
            time.sleep(2 * (attempt + 1))
    raise AssertionError("unreachable")


UCI_CLOCK = ZoneInfo("Europe/Zurich")


def _ms_date(s: str, tz: ZoneInfo | None = None) -> date:
    """DataRide's /Date(ms)/ is midnight on the UCI's own (Swiss) clock, whatever the venue's time zone:
    read it there, or a race in Britain or Ireland lands on the day before. `tz` is ignored."""
    ms = int(re.search(r"-?\d+", s).group())
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).astimezone(UCI_CLOCK).date()


def season_id(season: str, discipline: int = CX) -> int:
    """'2026-27' -> DataRide season id (DataRide names a season by its end year). For road (discipline 10)
    pass the calendar year: '2026'."""
    year = int(season[:4]) + (1 if "-" in season else 0)
    seasons = json.loads(net.fetch(f"{BASE}/GetDisciplineSeasons/?disciplineId={discipline}"))
    return next(s["Id"] for s in seasons if s["Year"] == year)


def competitions(sid: int, discipline: int = CX) -> list[dict]:
    out, skip = [], 0
    while True:
        page = _post("Competitions", {
            "disciplineId": discipline, "take": 200, "skip": skip, "page": skip // 200 + 1, "pageSize": 200,
            "sort[0][field]": "StartDate", "sort[0][dir]": "asc",
            "filter[filters][0][field]": "RaceTypeId", "filter[filters][0][value]": 0,
            "filter[filters][1][field]": "CategoryId", "filter[filters][1][value]": 0,
            "filter[filters][2][field]": "SeasonId", "filter[filters][2][value]": sid,
        })
        out += page["data"]
        skip += 200
        if skip >= page["total"]:
            return out


def _tokens(s: str) -> set[str]:
    return {t for t in re.findall(r"[a-zà-ÿ0-9]+", s.lower()) if t not in STOPWORDS and len(t) > 2}


def match(events: list[dict], comps: list[dict]) -> dict[str, dict]:
    """Map our event id -> DataRide competition, by country + overlapping dates (+ name when ambiguous)."""
    out = {}
    by_id = {c["CompetitionId"]: c for c in comps}
    for ev in events:
        if not ev["confirmed"]:
            continue
        if ev.get("dataride_id") in by_id:  # built from DataRide in the first place (older past seasons)
            out[ev["id"]] = by_id[ev["dataride_id"]]
            continue
        cands = _same_time_and_place(ev, comps)
        if ev["series"] == "nt" and ev.get("round"):
            # DataRide dates a National Trophy weekend by its Saturday; the elite races are often on the
            # Sunday. Its names carry the round number, so match on that within the same season.
            cands = [c for c in comps if c["CountryIsoCode3"] == "GBR"
                     and re.search(rf"National Trophy.*\bRound {ev['round']}\b", c["CompetitionName"], re.I)]
        # A World Cup round can come with a separate junior race at the same venue (class C1)
        if ev["series"] == "wc" and any(c.get("ClassCode") == "CDM" for c in cands):
            cands = [c for c in cands if c.get("ClassCode") == "CDM"]
        if len(cands) > 1:
            want = _tokens(" ".join(filter(None, [ev["name"], ev["place"]])))
            scored = sorted(((len(want & _tokens(c["CompetitionName"])), c) for c in cands),
                            key=lambda x: -x[0])
            cands = [scored[0][1]] if scored[0][0] > 0 and (len(scored) == 1 or scored[0][0] > scored[1][0]) else []
        if not cands:
            cands = _elsewhere_by_place(ev, comps)
            if len(cands) == 1 and cands[0]["CountryIsoCode3"]:
                # the source had the wrong country (Wikipedia flagged Heerde as Belgian): trust DataRide
                from .build import COUNTRY_TZ
                ev["country"] = cands[0]["CountryIsoCode3"]
                ev["tz"] = COUNTRY_TZ.get(ev["country"], ev["tz"])
        if len(cands) == 1:
            out[ev["id"]] = cands[0]
    return out


def _elsewhere_by_place(ev: dict, comps: list[dict]) -> list[dict]:
    """Same dates, any country, and a name sharing the place's first five letters ('Heerde', 'Heerderstrand')."""
    lo, hi = date.fromisoformat(ev["date"]), date.fromisoformat(ev["end_date"])
    want = {t[:5] for t in _tokens(ev["place"]) if len(t) >= 5}
    return [c for c in comps if _ms_date(c["StartDate"]) <= hi and _ms_date(c["EndDate"]) >= lo
            and want & {t[:5] for t in _tokens(c["CompetitionName"]) if len(t) >= 5}]


def _same_time_and_place(ev: dict, comps: list[dict]) -> list[dict]:
    tz = ZoneInfo(ev["tz"])
    lo, hi = date.fromisoformat(ev["date"]), date.fromisoformat(ev["end_date"])
    return [c for c in comps if c["CountryIsoCode3"] == ev["country"]
            and _ms_date(c["StartDate"], tz) <= hi and _ms_date(c["EndDate"], tz) >= lo]


def junior_siblings(ev: dict, main: dict, comps: list[dict]) -> list[dict]:
    """Junior races run as their own competition at the same venue and time as `main` (World Cups)."""
    if ev["series"] != "wc":
        return []
    return [c for c in _same_time_and_place(ev, comps)
            if c["CompetitionId"] != main["CompetitionId"] and re.search(r"junior", c["CompetitionName"], re.I)]


def _cap(words: str) -> str:
    """'VAN DE PUTTE' -> 'Van De Putte'; 'BAKKER-DE JONG' -> 'Bakker-De Jong'."""
    return " ".join("-".join(p.capitalize() for p in w.split("-")) for w in words.split())


def _name(r: dict) -> str:
    """DataRide gives 'SURNAME Firstname' ('VAN DE PUTTE Victor') -> 'Victor Van De Putte'."""
    raw = (r.get("DisplayName") or r.get("IndividualDisplayName") or "").strip()
    toks = raw.split()
    i = 0
    while i < len(toks) and toks[i].isupper():
        i += 1
    if 0 < i < len(toks):
        return f"{' '.join(toks[i:])} {_cap(' '.join(toks[:i]))}"
    return raw


def _secs(v: str) -> int | None:
    m = re.fullmatch(r"(?:(\d+):)?(\d{1,2}):(\d{2})", (v or "").strip())
    if not m:
        return None
    h, mi, s = (int(x) if x else 0 for x in m.groups())
    return h * 3600 + mi * 60 + s


def _fmt_gap(d: int) -> str:
    return f"+{d // 60}:{d % 60:02d}" if d < 3600 else f"+{d // 3600}:{d % 3600 // 60:02d}:{d % 60:02d}"


def races(competition_id: int, discipline: int = CX) -> list[dict]:
    """A competition's races: one per category for cyclo-cross; one per stage plus "Final Classification" on
    the road."""
    return _post("Races", {"disciplineId": discipline, "competitionId": competition_id,
                           "take": 40, "skip": 0, "page": 1, "pageSize": 40})["data"]


def events(race_id: int, discipline: int = CX) -> list[dict]:
    """A race's tables ("General Classification"; on the road also the standings after a stage)."""
    return _post("Events", {"disciplineId": discipline, "raceId": race_id})


def rows(event_id: int, discipline: int = CX) -> list[dict]:
    """Every row of one table, all pages."""
    out, skip = [], 0
    while True:
        page = _post("Results", {"disciplineId": discipline, "eventId": event_id,
                                 "take": 200, "skip": skip, "page": skip // 200 + 1, "pageSize": 200})
        out += page["data"]
        skip += 200
        if skip >= page["total"]:
            return out


def results_for(competition: dict, tz: ZoneInfo) -> list[dict]:
    """All categories for one competition, as [{category, date, riders: [...]}]."""
    races_ = races(competition["CompetitionId"])
    cats = []
    for race in races_:
        cat = CATEGORY_MAP.get(race["CategoryCode"])
        if not cat:
            continue
        evs = events(race["Id"])
        if not evs:
            continue
        ev = next((e for e in evs if "General" in (e.get("EventName") or "")), evs[0])
        rows_ = rows(ev["EventId"])
        if not rows_:
            continue
        winner_secs = _secs(rows_[0].get("ResultValue") or "")
        riders = []
        for r in rows_:
            t = (r.get("ResultValue") or "").strip()
            s = _secs(t)
            rank = int(r["Rank"]) if str(r.get("Rank") or "").strip().isdigit() else None
            team = (r.get("TeamName") or "").strip()
            riders.append({
                "rank": rank,
                "name": names.fix(_name(r), (r.get("NationName") or "").strip()),
                "nation": (r.get("NationName") or "").strip(),
                "team": (_cap(team) if team.isupper() else team) or None,
                "time": t or None,
                "gap": ("lapped" if rank and rank > 1 and not t and winner_secs is not None
                        else None if rank in (None, 1) or s is None or winner_secs is None
                        else ("s.t." if s == winner_secs else _fmt_gap(s - winner_secs))),
                "status": (r.get("Irm") or "").strip() or None,   # DNF / DNS / DSQ / LAP
            })
        cats.append({"category": cat, "date": _ms_date(race["StartDate"], tz).isoformat(),
                     "event_id": ev["EventId"], "riders": riders})
    cats.sort(key=lambda c: CATEGORY_ORDER.index(c["category"]))
    return cats
