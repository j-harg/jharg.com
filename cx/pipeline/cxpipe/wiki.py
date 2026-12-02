"""Parse Wikipedia wikitext: World Cup calendar (rounds, categories) and the National Trophy table."""
from __future__ import annotations

import re

MONTHS = {m: i for i, m in enumerate(
    "January February March April May June July August September October November December".split(), 1)}


def strip_markup(s: str) -> str:
    s = re.sub(r"<ref[^>]*/>|<ref.*?</ref>", "", s, flags=re.S)
    s = re.sub(r"\{\{flagathlete\|\[\[(?:[^|\]]*\|)?([^\]]+)\]\]\|\w+\}\}", r"\1", s)
    s = re.sub(r"\{\{flagicon\|\w+\}\}", "", s)
    s = re.sub(r"\{\{[^{}]*\}\}", "", s)
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", r"\1", s)
    s = re.sub(r"<s>.*?</s>", "", s)
    s = re.sub(r"'''?|<[^>]+>", "", s)
    return re.sub(r"\s+", " ", s).strip()


def _rows(table: str) -> list[str]:
    return [r for r in re.split(r"\n\|-[^\n]*\n", table) if r.strip()]


def world_cup(wikitext: str) -> list[dict]:
    """Rows of the ==Calendar== table: round, date, race, location, categories ('Elite' | 'All')."""
    sec = wikitext.split("==Calendar==", 1)[1]
    table = sec[sec.index("{|"): sec.index("|}")]
    out = []
    for row in _rows(table):
        m = re.search(r"\{\{start date\|(\d{4})\|(\d{1,2})\|(\d{1,2})", row)
        if not m:
            continue
        y, mo, d = (int(x) for x in m.groups())
        cells = [c.strip() for c in re.split(r"\n\||\|\|", "\n" + row) if c.strip()]
        rnd = int(re.sub(r"\D", "", cells[0]) or 0)
        links = re.findall(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", row)
        out.append({
            "round": rnd,
            "date": f"{y:04d}-{mo:02d}-{d:02d}",
            "race": links[0] if links else None,
            "location": links[1] if len(links) > 1 else None,
            "categories": "All" if re.search(r"\|\s*All\s*$", row.strip(), flags=re.M) else "Elite",
        })
    return out


def _parse_date_range(s: str) -> tuple[str, str]:
    """'17–18 October 2026' -> (2026-10-17, 2026-10-18); '23 January 2027' -> same day twice."""
    s = strip_markup(s).replace("-", "–")
    m = re.match(r"(\d{1,2})(?:–(\d{1,2}))?\s+([A-Z][a-z]+)\s+(\d{4})", s)
    if not m:
        raise ValueError(f"unparsed date: {s!r}")
    d1, d2, mon, y = m.groups()
    mo = MONTHS[mon]
    start = f"{int(y):04d}-{mo:02d}-{int(d1):02d}"
    end = f"{int(y):04d}-{mo:02d}-{int(d2 or d1):02d}"
    return start, end


def national_trophy(season_wikitext: str, section_title: str) -> list[dict]:
    i = season_wikitext.find(section_title)
    if i < 0:
        raise RuntimeError(f"section not found: {section_title}")
    sec = season_wikitext[i:]
    table = sec[sec.index("{|"): sec.index("|}")]
    out = []
    for row in _rows(table):
        if not row.lstrip().startswith("|") or row.lstrip().startswith("|+"):
            continue
        cells = [c.strip() for c in row.lstrip()[1:].split("||")]
        if len(cells) < 3 or not re.search(r"\d{4}", cells[0]):
            continue
        start, end = _parse_date_range(cells[0])
        course = cells[1]
        links = re.findall(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", course)
        rnd = re.search(r"#(\d+)", course)
        winner = strip_markup(cells[3]) if len(cells) > 3 else ""
        out.append({
            "date": start, "end_date": end,
            "round": int(rnd.group(1)) if rnd else None,
            "place": links[-1] if links else strip_markup(course),
            "winner_men": winner or None,
        })
    return out
