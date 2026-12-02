"""Parse Sporza's season calendar article.

The article has one calendar table (date | place | competition | live on) followed by one
table per series (date | race | men's winner | women's winner). For races not yet run, the
winner cells hold the elite start times on the Belgian clock instead of names.
"""
from __future__ import annotations

import html
import re

TIME_RE = re.compile(r"^(\d{1,2}):(\d{2})")

# Country hints Sporza puts in brackets after the place; no hint means Belgium.
COUNTRY_HINTS = {"Ned": "NED", "Tsj": "CZE", "Sch": "GBR", "Eng": "GBR", "Fra": "FRA",
                 "Spa": "ESP", "Ita": "ITA", "Lux": "LUX", "Dui": "GER", "Zwi": "SUI"}

# Dutch exonyms -> English place names
PLACE_EN = {"Namen": "Namur", "Antwerpen": "Antwerp", "Brussel": "Brussels",
            "Oostende": "Ostend", "Tabor": "Tábor", "Rijsel": "Lille"}


def _cells(row_html: str) -> list[str]:
    cells = re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", row_html, flags=re.S)
    out = []
    for c in cells:
        c = re.sub(r"<br\s*/?>|</p>|</li>|</div>", "\n", c)
        c = html.unescape(re.sub(r"<[^>]+>", "", c))
        out.append("\n".join(s.strip() for s in c.splitlines() if s.strip()))
    return out


def _tables(page: str) -> list[list[list[str]]]:
    tables = []
    for t in re.findall(r"<table.*?</table>", page, flags=re.S):
        rows = [_cells(r) for r in re.findall(r"<tr.*?</tr>", t, flags=re.S)]
        tables.append([r for r in rows if r])
    return tables


def _iso(ddmm: str, season_start_year: int) -> str:
    d, m = (int(x) for x in ddmm.strip().split("/"))
    year = season_start_year if m >= 7 else season_start_year + 1
    return f"{year:04d}-{m:02d}-{d:02d}"


def _place(raw: str) -> tuple[str, str, str | None]:
    """'Ostrava (Tsj)' -> ('Ostrava', 'CZE', None); 'Oudenaarde (Koppenberg)' -> ('Oudenaarde', 'BEL', 'Koppenberg')."""
    m = re.match(r"^(.*?)\s*\((.*?)\)\s*$", raw)
    name, hint = (m.group(1), m.group(2)) if m else (raw.strip(), None)
    country, extra = "BEL", None
    if hint:
        if hint in COUNTRY_HINTS:
            country = COUNTRY_HINTS[hint]
        else:
            extra = hint
    return PLACE_EN.get(name, name), country, extra


def parse(page: str, season_start_year: int) -> list[dict]:
    tables = _tables(page)
    if not tables:
        raise RuntimeError("no tables found in Sporza article")

    # Calendar table: the one whose header row starts with 'datum' and has a 'criterium' column.
    cal = next(t for t in tables if len(t[0]) >= 3 and "criterium" in " ".join(t[0]).lower()
               or (len(t) > 1 and "criterium" in " ".join(t[1]).lower()))
    rows: list[dict] = []
    for r in cal:
        if len(r) < 3 or not re.match(r"^\d{1,2}/\d{1,2}$", r[0]):
            continue
        place, country, extra = _place(r[1])
        rows.append({
            "date": _iso(r[0], season_start_year),
            "place": place,
            "place_nl": r[1].split(" (")[0].strip(),
            "place_extra": extra,
            "country": country,
            "competition": r[2].strip(),
            # live broadcasters only ("Samenvatting bij Sporza" = highlights package)
            "live_be": [s for s in (r[3].split("\n") if len(r) > 3 else [])
                        if s and s != "-" and not s.lower().startswith("samenvatting")],
        })

    # Series tables: date | race | men | women -> attach race name, times or winners by date.
    by_date: dict[str, list[dict]] = {}
    for row in rows:
        by_date.setdefault(row["date"], []).append(row)
    for t in tables:
        if t is cal:
            continue
        for r in t:
            if len(r) < 4 or not re.match(r"^\d{1,2}/\d{1,2}$", r[0]):
                continue
            iso = _iso(r[0], season_start_year)
            targets = by_date.get(iso, [])
            if len(targets) != 1:
                continue  # ambiguous or unknown date; skip rather than guess
            target = targets[0]
            target["race_name"] = re.sub(r"^WB\s+", "", r[1]).strip()
            for cat, cell in (("Elite Men", r[2]), ("Elite Women", r[3])):
                m = TIME_RE.match(cell)
                if m:
                    target.setdefault("times_be", {})[cat] = f"{int(m.group(1)):02d}:{m.group(2)}"
                elif cell.strip():
                    target.setdefault("winners", {})[cat] = cell.strip()
    return rows
