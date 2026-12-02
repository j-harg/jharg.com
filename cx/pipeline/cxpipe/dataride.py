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

from . import net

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


def _ms_date(s: str, tz: ZoneInfo) -> date:
    ms = int(re.search(r"-?\d+", s).group())
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).astimezone(tz).date()


def season_id(season: str) -> int:
    """'2026-27' -> DataRide season id (DataRide names a season by its end year)."""
    end_year = int(season[:4]) + 1
    seasons = json.loads(net.fetch(f"{BASE}/GetDisciplineSeasons/?disciplineId={CX}"))
    return next(s["Id"] for s in seasons if s["Year"] == end_year)


def competitions(sid: int) -> list[dict]:
    out, skip = [], 0
    while True:
        page = _post("Competitions", {
            "disciplineId": CX, "take": 200, "skip": skip, "page": skip // 200 + 1, "pageSize": 200,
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
    for ev in events:
        if not ev["confirmed"] or ev["series"] == "nt":
            continue
        tz = ZoneInfo(ev["tz"])
        lo, hi = date.fromisoformat(ev["date"]), date.fromisoformat(ev["end_date"])
        cands = [c for c in comps if c["CountryIsoCode3"] == ev["country"]
                 and _ms_date(c["StartDate"], tz) <= hi and _ms_date(c["EndDate"], tz) >= lo]
        if len(cands) > 1:
            want = _tokens(" ".join(filter(None, [ev["name"], ev["place"]])))
            scored = sorted(((len(want & _tokens(c["CompetitionName"])), c) for c in cands),
                            key=lambda x: -x[0])
            cands = [scored[0][1]] if scored[0][0] > 0 and (len(scored) == 1 or scored[0][0] > scored[1][0]) else []
        if len(cands) == 1:
            out[ev["id"]] = cands[0]
    return out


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


def results_for(competition: dict, tz: ZoneInfo) -> list[dict]:
    """All categories for one competition, as [{category, date, riders: [...]}]."""
    races = _post("Races", {"disciplineId": CX, "competitionId": competition["CompetitionId"],
                            "take": 40, "skip": 0, "page": 1, "pageSize": 40})["data"]
    cats = []
    for race in races:
        cat = CATEGORY_MAP.get(race["CategoryCode"])
        if not cat:
            continue
        evs = _post("Events", {"disciplineId": CX, "raceId": race["Id"]})
        if not evs:
            continue
        ev = next((e for e in evs if "General" in (e.get("EventName") or "")), evs[0])
        rows, skip = [], 0
        while True:
            page = _post("Results", {"disciplineId": CX, "eventId": ev["EventId"],
                                     "take": 200, "skip": skip, "page": skip // 200 + 1, "pageSize": 200})
            rows += page["data"]
            skip += 200
            if skip >= page["total"]:
                break
        if not rows:
            continue
        winner_secs = _secs(rows[0].get("ResultValue") or "")
        riders = []
        for r in rows:
            t = (r.get("ResultValue") or "").strip()
            s = _secs(t)
            rank = int(r["Rank"]) if str(r.get("Rank") or "").strip().isdigit() else None
            team = (r.get("TeamName") or "").strip()
            riders.append({
                "rank": rank,
                "name": _name(r),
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
