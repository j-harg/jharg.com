"""Race details for World Cup rounds, from the official results PDFs (timing by ChronoRace).

The World Cup site lists every round's results at RESULTS_PAGE: one accordion per round
(location + dd/mm/yy date), then per category an <h3>Women Elite :</h3> and a "More" link to
.../storage/rankings/file_results/<id>/<id>.pdf. Each PDF is one ChronoRace results sheet.

What we take from a sheet (facts only, not the PDF itself):
- the start time, and per rider the trade team, year of birth and U23 star;
- the summary box: entries, U23 entries and nations; fastest lap (rider, time, speed);
  race configuration ("150m+5x3.2km" -> start loop, laps, lap length); distance;
  finished / lapped / DNF / DSQ / DNS; weather, temperature and average speed.

pypdf prints bold text four times over ("CASASOLA SaraCASASOLA Sara..."), so lines are
collapsed first. Every field is optional: a template change leaves gaps, not a crash.
"""
from __future__ import annotations

import io
import re
import unicodedata
from datetime import date

from . import net

RESULTS_PAGE = "https://www.ucicyclocrossworldcup.com/en/results"
CATEGORY_MAP = {"Men Elite": "Elite Men", "Women Elite": "Elite Women", "Men U23": "U23 Men",
                "Women U23": "U23 Women", "Men U19": "Junior Men", "Women U19": "Junior Women"}

_index: dict[str, dict[str, str]] | None = None


def index() -> dict[str, dict[str, str]]:
    """{ISO date: {category: pdf url}} for every round on the results page. Fetched once per run."""
    global _index
    if _index is None:
        _index = parse_index(net.fetch(RESULTS_PAGE))
    return _index


def parse_index(html: str) -> dict[str, dict[str, str]]:
    out: dict[str, dict[str, str]] = {}
    for chunk in html.split('accordion--uitslagen-location">')[1:]:
        m = re.search(r'accordion--uitslagen-date">\s*(\d{2})/(\d{2})/(\d{2})\s*<', chunk)
        if not m:
            continue
        d, mo, y = (int(x) for x in m.groups())
        cats = {}
        for part in chunk.split("<h3>")[1:]:
            name = re.match(r"\s*([^<:]+?)\s*:?\s*</h3>", part)
            link = re.search(r'href="(https://[^"]+/file_results/\d+/\d+\.pdf)', part)
            if name and link and name.group(1) in CATEGORY_MAP:
                cats[CATEGORY_MAP[name.group(1)]] = link.group(1)
        if cats:
            out[date(2000 + y, mo, d).isoformat()] = cats
    return out


_locations: dict[str, str] | None = None


def locations() -> dict[str, str]:
    """{ISO date: location} for every round on the results page ('Beekse Bergen', 'Val di Sole')."""
    global _locations
    if _locations is None:
        _locations = {}
        for chunk in net.fetch(RESULTS_PAGE).split('accordion--uitslagen-location">')[1:]:
            loc = re.match(r"\s*([^<]+?)\s*<", chunk)
            m = re.search(r'accordion--uitslagen-date">\s*(\d{2})/(\d{2})/(\d{2})\s*<', chunk)
            if loc and m:
                d, mo, y = (int(x) for x in m.groups())
                _locations[date(2000 + y, mo, d).isoformat()] = loc.group(1)
    return _locations


# ---------------------------------------------------------------------------------- the PDF

_REPEAT = re.compile(r"(.{2,}?)\1{3}")


def _text(pdf: bytes) -> list[str]:
    import pypdf  # imported here so runs without World Cup work don't need it loaded

    reader = pypdf.PdfReader(io.BytesIO(pdf))
    lines = []
    for page in reader.pages:
        for ln in (page.extract_text() or "").splitlines():
            ln = _REPEAT.sub(r"\1", ln).strip()
            if ln:
                lines.append(ln)
    return lines


_ROW = re.compile(r"^(\d+\.|DNF|DNS|DSQ|OTL|LAP)\s+(\d+)\s+(\*\s*)?(.+)$")
_TAIL = re.compile(r"(?:^|\s)([A-Z]{3})\s+(\d{4})(?:\s+(.*))?$")


def _num(s: str | None) -> float | None:
    try:
        return float(s) if s is not None else None
    except ValueError:
        return None


def _clock(s: str) -> str:
    """'0:09:11' -> '9:11'; '1:02:03' stays."""
    h, m, sec = s.split(":")
    return f"{int(h)}:{m}:{sec}" if int(h) else f"{int(m)}:{sec}"


def _team(s: str) -> str:
    """'TEAM SD WORX - PROTIME' -> 'Team SD Worx - Protime'; vowel-less short words stay capitals."""
    def word(m: re.Match) -> str:
        w = m.group(0)
        return w if len(w) <= 3 and not re.search(r"[AEIOUY]", w) else w.capitalize()
    return re.sub(r"[^\W\d_]+", word, s)


def parse(pdf: bytes) -> dict:
    """One results sheet -> {start_local, riders: [{pos, rank, name, u23, team, nation, yob, result}], race: {...}}."""
    lines = _text(pdf)
    out: dict = {"start_local": None, "riders": [], "race": {}}
    m = next((re.search(r"Start Time:\s*(\d{1,2}:\d{2})", ln) for ln in lines if "Start Time" in ln), None)
    out["start_local"] = m.group(1) if m else None

    cur: dict | None = None
    row_at = -1
    for i, ln in enumerate(lines):
        row = _ROW.match(ln)
        if row and not ln.startswith("Pos "):
            pos, _bib, star, rest = row.groups()
            cur = {"rank": int(pos[:-1]) if pos.endswith(".") else None, "status": None if pos.endswith(".") else pos,
                   "name": rest, "u23": bool(star), "team": None, "nation": None, "yob": None, "result": None}
            out["riders"].append(cur)
            row_at = i
            tail = _TAIL.search(rest)
            if tail:
                cur["name"] = rest[:tail.start()].strip()
                cur["nation"], cur["yob"], cur["result"] = tail.group(1), int(tail.group(2)), tail.group(3)
                cur = None
            continue
        if cur is None:
            continue
        tail = _TAIL.match(ln)
        if tail:
            cur["nation"], cur["yob"], cur["result"] = tail.group(1), int(tail.group(2)), tail.group(3)
            cur = None
        elif i == row_at + 1:  # the team sits on the line straight under the name
            cur["team"] = _team(ln)
        else:  # anything else means the row didn't parse; don't let it swallow later lines
            cur = None

    race = out["race"]
    for i, ln in enumerate(lines[:-1]):
        nxt = lines[i + 1]
        if ln.startswith("Entries / Nations"):
            m = re.match(r"^(\d+)(?:\s*\((\d+)\s*U23\))?\s*/\s*(\d+)\s+(.*)$", nxt)
            if m:
                race["entries"], race["u23_entries"], race["nations"] = (int(x) if x else None for x in m.groups()[:3])
                rest = m.group(4)
                fl = re.match(r"^(.+?)\s*\(([A-Z]{3})\),\s*(\d+:\d{2}:\d{2}),\s*([\d.]+)\s*km/h\s*(.*)$", rest)
                if fl:
                    race["fastest_lap"] = {"name": fl.group(1).strip(), "nation": fl.group(2),
                                           "time": _clock(fl.group(3)), "kmh": _num(fl.group(4))}
                    rest = fl.group(5)
                cfg = re.match(r"^(\S+)\s+([\d.]+)\s*km$", rest.strip())
                if cfg:
                    race["config"] = cfg.group(1)
                    race["distance_km"] = _num(cfg.group(2))
                    laps = re.search(r"(\d+)\s*x\s*([\d.]+)\s*km", cfg.group(1))
                    if laps:
                        race["laps"], race["lap_km"] = int(laps.group(1)), _num(laps.group(2))
                    start = re.match(r"^([\d.]+)\s*(m|km)\+", cfg.group(1))
                    if start:
                        v = _num(start.group(1)) or 0
                        race["start_loop_m"] = round(v * (1000 if start.group(2) == "km" else 1))
        if ln.startswith("Finished"):
            m = re.match(r"^(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(.*?)\s*(-?\d+(?:\.\d+)?)\s*°\s*c\s+([\d.]+)\s*$",
                         nxt, re.IGNORECASE)
            if m:
                for k, v in zip(("finished", "lapped", "dnf", "dsq", "dns"), m.groups()[:5]):
                    race[k] = int(v)
                race["weather"] = m.group(6).strip() or None
                race["temp_c"] = _num(m.group(7))
                race["avg_kmh"] = _num(m.group(8))
    return out


# -------------------------------------------------------------------------- joining riders

def _key(name: str) -> tuple[str, ...]:
    """Order-free, accent-free name key: 'BACKSTEDT Zoe' and 'Zoe Bäckstedt' match."""
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    return tuple(sorted(re.findall(r"[a-z]+", s)))


def merge(riders: list[dict], sheet: dict) -> int:
    """Copy team, year of birth and U23 flag from the sheet into DataRide riders. Returns matches."""
    by_name = {(_key(r["name"]), r["nation"]): r for r in sheet["riders"]}
    by_rank = {(r["rank"], r["nation"]): r for r in sheet["riders"] if r["rank"]}
    n = 0
    for r in riders:
        s = by_name.get((_key(r["name"]), r["nation"])) or (by_rank.get((r["rank"], r["nation"])) if r["rank"] else None)
        if not s:
            continue
        n += 1
        if s["team"] and not r.get("team"):
            r["team"] = s["team"]
        if s["yob"]:
            r["yob"] = s["yob"]
        if s["u23"]:
            r["u23"] = True
    return n


def details(category: dict, pdf_url: str) -> dict | None:
    """Fetch and parse one category's sheet; merge riders in place; return the `race` block."""
    sheet = parse(net.fetch_bytes(pdf_url, timeout=60))
    matched = merge(category["riders"], sheet)
    race = {"start_local": sheet["start_local"], **sheet["race"]}
    fl = race.get("fastest_lap")
    if fl:  # name them as the results table does ('SCHREIBER Marie' -> 'Marie Schreiber')
        same = next((r for r in category["riders"]
                     if _key(r["name"]) == _key(fl["name"]) and r["nation"] == fl["nation"]), None)
        if same:
            fl["name"] = same["name"]
    if not sheet["race"] and not matched:
        return None  # not a results sheet we can read
    race["timing"] = "ChronoRace"
    race["source"] = pdf_url
    return race
