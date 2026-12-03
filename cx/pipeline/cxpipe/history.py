"""Calendars for past seasons, rebuilt from sources that keep their history.

The live pipeline builds the calendar from Sporza's season article, which only exists for the
season in progress. For a finished season we use:
- Wikipedia's "<season> UCI Cyclo-cross season" page: one table per series (World Cup,
  Superprestige, X²O Trofee, Exact/HG Cross, British National Trophy) for elite men and for elite
  women, with date, venue, round and winner;
- UCI DataRide's competition list for the championships (Worlds, Europeans, and the Belgian,
  British and Dutch nationals), whose winners then come from their results.
Events come out in the same shape as events.json, so the page needs nothing special.
"""
from __future__ import annotations

import re
from datetime import date
from zoneinfo import ZoneInfo

from . import dataride, net
from .build import COUNTRY_TZ, slug
from .wiki import _parse_date_range, _rows, strip_markup

# Section heading -> series key. Order matters: "British National Trophy" before the X²O "Trophy".
SECTION_SERIES = [
    ("nt", r"British National Trophy"),
    ("wc", r"World Cup"),
    ("sp", r"Superprestige"),
    ("x2o", r"Cyclo-cross Trophy|X²O|X2O|Trofee"),
    ("hg", r"Exact Cross|HG Cross|Ethias Cross"),
]
CANCELLED = "Cancelled."
GENDER_PARTS = [("Elite Men", r"Men's Elite"), ("Elite Women", r"Women's Elite")]

# DataRide championships we follow: (name pattern, ISO3 country or None, display name)
CHAMPIONSHIPS = [
    (r"World Championships", None, "UCI Cyclo-cross World Championships"),
    (r"(?i)European (?:Cyclo-cross |Continental )?Championships", None, "UEC European Championships"),
    (r"^Belgian National Championships", "BEL", "Belgian National Championships"),
    (r"^British National Championships", "GBR", "British National Championships"),
    (r"^Dutch National Championships", "NED", "Dutch National Championships"),
]


def _season_tables(wikitext: str) -> list[tuple[str, str, str]]:
    """(gender, series, table) for every followed series table on the season page."""
    out = []
    heads = list(re.finditer(r"^(=+)\s*(.+?)\s*\1\s*$", wikitext, re.M))
    gender = None
    for i, h in enumerate(heads):
        title = h.group(2)
        g = next((cat for cat, pat in GENDER_PARTS if re.search(pat, title)), None)
        if g:
            gender = g  # "Men's Elite", "National Cups Women's Elite", ...
            continue
        if gender is None or re.search(r"Rankings", title):
            continue
        series = next((k for k, pat in SECTION_SERIES if re.search(pat, title)), None)
        if not series:
            continue
        body = wikitext[h.end(): heads[i + 1].start() if i + 1 < len(heads) else len(wikitext)]
        if "{|" in body:
            out.append((gender, series, body[body.index("{|"): body.index("|}") if "|}" in body else len(body)]))
    return out


def series_rows(wikitext: str) -> list[dict]:
    """One row per series race and gender: {series, gender, date, end_date, round, place, country, winner}."""
    rows = []
    for gender, series, table in _season_tables(wikitext):
        for row in _rows(table):
            r = row.lstrip()
            if not r.startswith("|") or r.startswith("|+") or r.startswith("|}"):
                continue
            cells = [c.strip() for c in r[1:].split("||")]
            if len(cells) < 4 or not re.search(r"\d{4}", cells[0]):
                continue
            try:
                start, end = _parse_date_range(cells[0])
            except ValueError:
                continue
            course = cells[1]
            flag = re.search(r"\{\{flagicon\|(\w{3})", course)
            links = re.findall(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", course)
            rnd = re.search(r"#\s*(\d+)", course)
            place = links[-1] if links else strip_markup(course).split(",")[-1].strip()
            cancelled = bool(re.search(r"\bCancell?ed\b", r, re.I))
            rows.append({
                "series": series, "gender": gender, "date": start, "end_date": end,
                "round": int(rnd.group(1)) if rnd else None,
                "place": re.sub(r"\s*\(.*\)$", "", place).strip(),
                "country": flag.group(1) if flag else None,
                "winner": None if cancelled else (strip_markup(cells[3]) or None),
                "cancelled": cancelled,
            })
    return rows


def championship_rows(season: str, venues: dict[str, tuple[str, str]] | None = None) -> list[dict]:
    comps = dataride.competitions(dataride.season_id(season))
    venues = venues or {}
    out = []
    for c in comps:
        for pat, country, name in CHAMPIONSHIPS:
            if re.search(pat, c["CompetitionName"]) and (country is None or c.get("CountryIsoCode3") == country):
                tz = ZoneInfo(COUNTRY_TZ.get(c.get("CountryIsoCode3"), "Europe/Brussels"))
                start, end = dataride._ms_date(c["StartDate"], tz), dataride._ms_date(c["EndDate"], tz)
                venue = venues.get(name)
                out.append({"name": name, "date": start.isoformat(),
                            "end_date": max(start, end).isoformat(), "country": c.get("CountryIsoCode3"),
                            "place": venue[0] if venue else None, "competition": c["CompetitionName"]})
                break
    return out


def build(cfg: dict, season_page: str, champ_rows: list[dict]) -> list[dict]:
    """Events in events.json's shape (no start times, broadcasters or videos)."""
    cats = cfg["categories"]
    series_names = cfg["series"]
    merged: dict[tuple[str, str], dict] = {}
    for r in sorted(series_rows(season_page), key=lambda r: (r["gender"] != "Elite Men", r["date"])):
        key = (r["series"], r["date"])
        # the women's race can sit a day apart in a two-day event: join it to the same weekend's event
        if key not in merged:
            near = [k for k in merged if k[0] == r["series"] and abs(
                (date.fromisoformat(k[1]) - date.fromisoformat(r["date"])).days) <= 1
                and slug(merged[k]["place"]) == slug(r["place"])]
            key = near[0] if near else key
        ev = merged.setdefault(key, {**r, "winners": {}})
        if r["winner"]:
            ev["winners"][r["gender"]] = r["winner"]
        ev["end_date"] = max(ev["end_date"], r["end_date"])
        if ev["round"] is None:
            ev["round"] = r["round"]

    events = []
    for (series, _), r in merged.items():
        short = series_names[series]["short"]
        country = r["country"] or ("GBR" if series == "nt" else "BEL")
        ev = _event(f"{short} {r['place']}", series, r["date"], r["end_date"], r["place"], country,
                    r["round"], cats["elite"] if series != "nt" else cats["all"], r["winners"])
        if r["cancelled"]:
            ev["note"] = CANCELLED
        events.append(ev)
    for c in champ_rows:
        place = c["place"] or {"BEL": "Belgium", "GBR": "Great Britain", "NED": "Netherlands"}.get(c["country"], c["country"] or "")
        events.append(_event(c["name"], "champs", c["date"], c["end_date"], place, c["country"] or "BEL",
                             None, cats["championship"], {}))
    events.sort(key=lambda e: (e["date"], e["series"], e["name"]))
    ids = [e["id"] for e in events]
    dupes = {i for i in ids if ids.count(i) > 1}
    if dupes:
        raise RuntimeError(f"duplicate event ids: {sorted(dupes)}")
    return events


def _event(name: str, series: str, start: str, end: str, place: str, country: str, rnd: int | None,
           categories: list[str], winners: dict) -> dict:
    return {
        "id": f"{start}-{series}-{slug(place if series != 'champs' else name)}",
        "date": start, "end_date": end, "series": series, "name": name, "place": place, "country": country,
        "tz": str(ZoneInfo(COUNTRY_TZ.get(country, "Europe/Brussels"))), "round": rnd,
        "categories_confirmed": False,
        "races": [{"category": c, "start_utc": None, "time_source": None} for c in categories],
        "winners": winners, "broadcast_uk": None, "broadcast_be": [], "confirmed": True, "note": None,
    }


def races_from_results(events: list[dict], load) -> None:
    """Once results are in, list the categories actually raced (and say they're confirmed)."""
    for ev in events:
        doc = load(ev["id"])
        if doc and doc["categories"]:
            ev["races"] = [{"category": c["category"], "start_utc": None, "time_source": None} for c in doc["categories"]]
            ev["categories_confirmed"] = True


def championship_venues(season_page_text: str) -> dict[str, tuple[str, str]]:
    """{display name: (venue, ISO3)} for the Worlds and Europeans, from their own Wikipedia pages."""
    out = {}
    for title in re.findall(r"\[\[(\d{4} (?:UCI Cyclo-cross World|UEC European Cyclo-cross) Championships)\|", season_page_text):
        name = next((n for p, _, n in CHAMPIONSHIPS if re.search(p, title)), None)
        if not name:
            continue
        try:
            page = net.wiki_wikitext(title)
        except Exception:  # noqa: BLE001 - the venue is a nicety
            continue
        m = re.search(r"^\s*\|\s*(?:venue|location)\s*=\s*(.+)$", page, re.M)
        if not m:
            continue
        flag = re.search(r"\{\{flagicon\|(\w{3})", m.group(1))
        links = re.findall(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", m.group(1))
        if links:
            out[name] = (links[0], flag.group(1) if flag else "")
    return out


def venue_by_year(article: str) -> dict[int, tuple[str, str]]:
    """{year: (venue, ISO3)} from a championship's Wikipedia article ('|2019 || {{DEN}} || [[Bogense]]')."""
    try:
        page = net.wiki_wikitext(article)
    except Exception:  # noqa: BLE001 - the venue is a nicety
        return {}
    out = {}
    for r in _rows(page):
        m = re.match(r"\s*\|(?:align=center\|)?\s*(?:\[\[[^|\]]*\|)?(\d{4})\]*\s*\|\|\s*\{\{(\w{3})\}\}\s*\|\|\s*(.+)", r, re.S)
        links = re.findall(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", m.group(3)) if m else []
        if links:
            out.setdefault(int(m.group(1)), (links[0], m.group(2)))
    return out


def season_page(season: str) -> str:
    """'2025-26' -> wikitext of '2025–26 UCI Cyclo-cross season'."""
    return net.wiki_wikitext(f"{season.replace('-', '–')} UCI Cyclo-cross season")


# ------------------------------------------------------------------ calendars from DataRide
# Before 2024-25 Wikipedia has no usable season page, so the calendar comes from DataRide's
# competition list, which names most series: World Cup rounds are class CDM; Superprestige and the
# Trofee (DVV, then X²O) and the British National Trophy carry their names. The third Belgian series
# (Brico Cross, then Ethias, Exact, HG) doesn't, so its venues come from Wikipedia's "HG Cross" article.

HG_ARTICLE = "HG Cross"
# Races DataRide names by their own name rather than the town
RACE_PLACES = {
    "koppenberg": "Oudenaarde", "jaarmarkt": "Niel", "azencross": "Loenhout", "sven nys": "Baal",
    "krawatencross": "Lille", "flandriencross": "Hamme", "scheldecross": "Antwerp", "urban cross": "Kortrijk",
    "brussels universities": "Brussels", "hotondcross": "Ronse", "noordzeecross": "Middelkerke",
    "de schorre": "Boom", "aardbeiencross": "Merksplas", "duinencross": "Koksijde", "berencross": "Meulebeke",
    "rapencross": "Lokeren", "polderscross": "Kruibeke", "rouwmoer": "Essen", "bredenecross": "Bredene",
    "parkcross": "Maldegem", "vestingcross": "Hulst", "waaslandcross": "Sint-Niklaas", "stad eeklo": "Eeklo",
    "mario de clercq": "Ronse", "druivencross": "Overijse", "zilvermeercross": "Mol", "kasteelcross": "Zonnebeke",
    "kiremko": "Nijverdal", "sluitingsprijs": "Oostmalle", "plage cross": "Hofstade", "be-mine": "Beringen",
}
# Words around the town in DataRide's names: series, sponsors, regions
NAME_NOISE = re.compile(
    r"\b\d{4}\s*-\s*\d{4}\b|\b(?:telenet|uci|cyclo-?cross|cyclocross|world cup|superprestige|dvv|verzekeringen|"
    r"x[²2][0o]|badkamers|trofee|trophy|provincie|noord[- ]brabant|costa blanca|trentino|arkansas|cx)\b", re.I)


def _fold(s: str) -> str:
    import unicodedata
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()


def place_from_name(name: str) -> str | None:
    """'X2O Badkamers Trofee Krawatencross - Lille' -> 'Lille'; 'Telenet Superprestige Gieten' -> 'Gieten'."""
    f = _fold(name)
    hit = next((p for k, p in RACE_PLACES.items() if k in f), None)
    if hit:
        return hit
    rest = NAME_NOISE.sub(" ", name)
    parts = [p.strip(" ,-–:") for p in re.split(r"\s[-–,:]\s|,\s*", rest)]
    parts = [p for p in parts if p and not re.fullmatch(r"(?i)round\s*#?\d+|national|series", p)]
    if not parts:
        return None
    place = re.sub(r"\s+", " ", parts[-1 if " - " in name or "," in name else 0]).strip()
    return re.sub(r"(?i)\s+cross$", "", place) or None


def hg_venues(season: str) -> list[tuple[str, str]]:
    """[(venue, race article name)] for a season of the third Belgian series, from Wikipedia's 'HG Cross'."""
    page = net.wiki_wikitext(HG_ARTICLE)
    want = season.replace("-", "–")
    m = re.search(rf"^=+\s*\[*(?:[^|\]=]*\|)?{re.escape(want)} [^=]*=+\s*$", page, re.M)
    if not m:
        return []
    body = page[m.end():]
    body = body[:body.index("|}")] if "|}" in body else body
    out = []
    for r in _rows(body):
        cell = r.lstrip()
        if not cell.startswith("|") or cell.startswith(("|+", "|}")):
            continue
        first = cell[1:].split("||")[0]
        link = re.search(r"\[\[([^|\]]+)(?:\|([^\]]+))?\]\]", first)
        out.append((link.group(2) or link.group(1), link.group(1)) if link else (strip_markup(first).strip(), ""))
    return out


def nt_places(season_page_text: str) -> dict[int, str]:
    """{round: place} from 'National Trophy Series Round 1, [[South Shields]]' rows on a season page."""
    out = {}
    for rnd, place in re.findall(r"National Trophy Series Round #?(\d+)\]*,\s*\[\[(?:[^|\]]*\|)?([^\]]+)\]\]",
                                 season_page_text):
        out.setdefault(int(rnd), place)
    return out


def dataride_calendar(cfg: dict, season: str, warnings: list[str]) -> list[dict]:
    """Events in events.json's shape for a season with no usable Wikipedia season page."""
    comps = dataride.competitions(dataride.season_id(season))
    try:
        page = season_page(season)
    except Exception:  # noqa: BLE001 - only used for National Trophy venues
        page = ""
    nt_at = nt_places(page)
    try:
        from . import wcresults
        wc_at = wcresults.locations()
    except Exception:  # noqa: BLE001 - fall back to reading the place from DataRide's name
        wc_at = {}
    picked: list[tuple[str, dict, str | None, int | None]] = []   # (series, comp, place, round)
    used: set[int] = set()
    for c in sorted(comps, key=lambda c: c["StartDate"]):
        name, country = c["CompetitionName"], c.get("CountryIsoCode3")
        nt = re.search(r"National Trophy Series Round #?(\d+)(?::\s*(.+))?", name, re.I)
        if c.get("ClassCode") == "CDM":
            series = "wc"
        elif nt and country == "GBR":
            series = "nt"
        elif re.search(r"Superprestige", name, re.I):
            series = "sp"
        elif re.search(r"Trofee|Troph", name, re.I) and country in ("BEL", "NED"):
            series = "x2o"
        else:
            continue
        if series == "nt":
            rnd = int(nt.group(1))
            place = (nt.group(2) or "").strip() or nt_at.get(rnd)
        elif series == "wc":
            lo, hi = dataride._ms_date(c["StartDate"]), dataride._ms_date(c["EndDate"])
            rnd = None
            place = next((p for d, p in wc_at.items() if lo <= date.fromisoformat(d) <= max(lo, hi)), None) \
                or place_from_name(name)
        else:
            rnd, place = None, place_from_name(name)
        picked.append((series, c, place, rnd))
        used.add(c["CompetitionId"])

    for venue, article in hg_venues(season):
        keys = {t[:5] for t in re.findall(r"[a-z]+", _fold(f"{venue} {article}")) if len(t) >= 5}
        keys -= {"cyclo", "cross", "grote", "prijs", "grand"}
        cands = [c for c in comps if c["CompetitionId"] not in used and c.get("CountryIsoCode3") in ("BEL", "NED")
                 and keys & {t[:5] for t in re.findall(r"[a-z]+", _fold(c["CompetitionName"])) if len(t) >= 5}]
        if not cands:  # the race goes by its own name ('Hotondcross' for Ronse)
            cands = [c for c in comps if c["CompetitionId"] not in used and c.get("CountryIsoCode3") in ("BEL", "NED")
                     and place_from_name(c["CompetitionName"]) == venue]
        if len(cands) != 1:
            warnings.append(f"{cfg['series']['hg']['name']} {venue}: {len(cands)} DataRide matches "
                            f"({', '.join(c['CompetitionName'] for c in cands) or 'none'})")
            continue
        picked.append(("hg", cands[0], venue, None))
        used.add(cands[0]["CompetitionId"])

    cats = cfg["categories"]
    events, rounds = [], {}
    for series, c, place, rnd in sorted(picked, key=lambda x: x[1]["StartDate"]):
        if not place:
            warnings.append(f"no place for {c['CompetitionName']}")
            place = c["CompetitionName"]
        if rnd is None:
            rounds[series] = rounds.get(series, 0) + 1
            rnd = rounds[series]
        start, end = dataride._ms_date(c["StartDate"]), dataride._ms_date(c["EndDate"])
        country = c.get("CountryIsoCode3") or "BEL"
        ev = _event(f"{cfg['series'][series]['short']} {place}", series, start.isoformat(),
                    max(start, end).isoformat(), place, country, rnd,
                    cats["all"] if series == "nt" else cats["elite"], {})
        ev["dataride_id"] = c["CompetitionId"]
        events.append(ev)

    year = int(season[:4])
    venues = {name: v for name, article, y in (
        ("UCI Cyclo-cross World Championships", "UCI Cyclo-cross World Championships", year + 1),
        ("UEC European Championships", "UEC European Cyclo-cross Championships", year))
        if (v := venue_by_year(article).get(y))}
    for c in championship_rows(season, venues):
        place = c["place"] or {"BEL": "Belgium", "GBR": "Great Britain", "NED": "Netherlands"}.get(c["country"], c["country"] or "")
        events.append(_event(c["name"], "champs", c["date"], c["end_date"], place, c["country"] or "BEL",
                             None, cats["championship"], {}))
    events.sort(key=lambda e: (e["date"], e["series"], e["name"]))
    ids = [e["id"] for e in events]
    dupes = {i for i in ids if ids.count(i) > 1}
    if dupes:
        raise RuntimeError(f"duplicate event ids: {sorted(dupes)}")
    return events
