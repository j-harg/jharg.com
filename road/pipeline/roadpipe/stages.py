"""Stage details from a race's Wikipedia page: date, start and finish, distance, terrain and any note on a
changed stage, from the "Stage characteristics" table. Also the infobox winners, for checking the results.

A row looks like:
    ! scope="row" |[[2026 Tour de France, Stage 1 to Stage 11#Stage 2|2]]
    | 5 July
    | [[Tarragona]] (Spain) to Barcelona (Spain)
    | {{convert|168.5|km|abbr=on}}{{efn-ua|name=S9|The stage was shortened ...}}
    | [[File:Hillystage.svg|link=|alt=|20x20px]]
    | Hilly stage
    | {{Flag athlete|[[Isaac del Toro]]|MEX}}

Terrain comes from the icon's file name. Parsed pages are cached in road/cache/wiki/<year>/<race>.json
(committed), so --offline and later runs don't need Wikipedia.
"""
from __future__ import annotations

import json
import re

from cxpipe import net

from . import CACHE

MONTHS = {m: i for i, m in enumerate(
    "January February March April May June July August September October November December".split(), 1)}
TERRAIN = {"plainstage": "flat", "hillystage": "hilly", "mediummountainstage": "medium-mountain",
           "mountainstage": "mountain", "timetrial": "itt", "teamtimetrialstage": "ttt"}
JERSEYS = ("first", "points", "mountains", "youth")


def _templates(s: str, names: tuple[str, ...]) -> tuple[str, list[str]]:
    """Take out every {{name|...}} (nested braces allowed); return the text without them and their bodies."""
    out, bodies, i = [], [], 0
    pat = re.compile(r"\{\{\s*(?:" + "|".join(names) + r")\s*\|", re.I)
    while True:
        m = pat.search(s, i)
        if not m:
            out.append(s[i:])
            return "".join(out), bodies
        out.append(s[i:m.start()])
        depth, j = 0, m.start()
        while j < len(s):
            if s.startswith("{{", j):
                depth, j = depth + 1, j + 2
            elif s.startswith("}}", j):
                depth, j = depth - 1, j + 2
                if depth == 0:
                    break
            else:
                j += 1
        bodies.append(s[m.end():j - 2])
        i = j


def plain(s: str) -> str:
    """Wikitext to plain text: references dropped, links and the convert template as their text."""
    s = re.sub(r"<ref[^>]*/>|<ref.*?</ref>", "", s, flags=re.S)
    s = re.sub(r"\{\{nowrap\|((?:[^{}]|\{\{[^{}]*\}\})*)\}\}", r"\1", s, flags=re.I)
    s = re.sub(r"\{\{convert\|([\d.]+)\|(\w+)[^{}]*\}\}", r"\1 \2", s, flags=re.I)
    s = re.sub(r"\{\{flag\w*? ?athlete\|\[\[(?:[^|\]]*\|)?([^\]]+)\]\]\|\w+\}\}", r"\1", s, flags=re.I)
    s = re.sub(r"\{\{[^{}]*\}\}", "", s)
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", r"\1", s)
    s = re.sub(r"'''?|<[^>]+>", "", s)
    return re.sub(r"\s+", " ", s).strip()


def _cell(line: str) -> str:
    """'| style="text-align:center;" | value' -> 'value' (the attributes before a lone '|' go)."""
    body = line[1:]
    depth, cut = 0, None
    for k, ch in enumerate(body):
        if body.startswith(("[[", "{{"), k):
            depth += 1
        elif body.startswith(("]]", "}}"), k):
            depth -= 1
        elif ch == "|" and depth == 0 and not body.startswith("||", k):
            cut = k
            break
    return (body[cut + 1:] if cut is not None and "=" in body[:cut] else body).strip()


def _stage_table(text: str) -> str:
    m = re.search(r"Stage characteristics|\|\+\s*(?:List of stages|Stage schedule)", text)
    if not m:  # else the first table under a "Route" heading (older pages)
        m = re.search(r"^==\s*Route\s*==\s*\n\{\|", text, re.M)
    if not m:
        raise ValueError("no stage table")
    return text[m.start():text.find("\n|}", m.start())]


def parse(text: str, year: int) -> dict:
    """{stages, infobox}. A one-day race's page has no stage table: stages is then empty."""
    stages = []
    try:
        table = _stage_table(text)
    except ValueError:
        table = ""
    for row in re.split(r"\n\|-[^\n]*", table)[1:]:
        cells = [l for l in row.strip().split("\n") if l.startswith(("|", "!")) and not l.startswith("|-")]
        if "sortbottom" in row or all(l.startswith("!") for l in cells) or "Total" in row.split("\n", 2)[1]:
            continue  # the header row (only ! cells; some pages start it with |-), and the total at the bottom
        row, notes = _templates(row, ("efn-ua", "efn-la", "efn", "refn"))
        lines = [l for l in row.strip().split("\n") if l.startswith(("|", "!"))]
        if len(lines) < 6:
            continue
        head, cells = plain(_cell(lines[0])), [_cell(l) for l in lines[1:]]
        icon = next((re.search(r"(?:File|Image):([^|\]]+)", c).group(1) for c in cells
                     if re.search(r"(?:File|Image):", c)), "")
        terrain = TERRAIN.get(re.sub(r"[^a-z]", "", icon.lower().removesuffix(".svg")))
        when = re.match(r"(\d{1,2}) ([A-Z][a-z]+)", plain(cells[0]))
        if not when or when.group(2) not in MONTHS:
            continue
        day, month = when.groups()
        course = re.sub(r"\s*\([^)]*\)", "", plain(cells[1]))
        a, _, b = course.partition(" to ")
        km = re.search(r"\{\{convert\|([\d.]+)\|km", cells[2], re.I)
        note_texts = [plain(re.sub(r"^\s*name\s*=\s*[^|]*\|", "", n)) for n in notes]
        winner = plain(cells[-1])
        stages.append({
            "label": head, "date": f"{year}-{MONTHS[month]:02d}-{int(day):02d}",
            "from": a.strip(), "to": (b or a).strip(), "km": float(km.group(1)) if km else None,
            "type": terrain, "type_text": plain(cells[4]) if len(cells) > 4 else None,
            "note": " ".join(n for n in note_texts if n) or None,
            # a team time trial's winner is a team code template, which plain() drops
            "winner": winner or None,
        })
    infobox = {}
    for j in JERSEYS:
        f = "points|sprints" if j == "points" else j  # the Tour Down Under calls its points jersey "sprints"
        m = re.search(rf"^\|[ \t]*(?:{f})[ \t]*=[ \t]*(.+)$", text, re.M)
        infobox[j] = plain(m.group(1)) if m else None
        c = re.search(rf"^\|[ \t]*(?:{f})_colou?r[ \t]*=[ \t]*(.+)$", text, re.M)
        infobox[f"{j}_colour"] = plain(c.group(1)).lower() or None if c else None
    d = re.search(r"^\|[ \t]*distance[ \t]*=[ \t]*([\d.,]+)", text, re.M)
    infobox["distance_km"] = float(d.group(1).replace(",", "")) if d else None
    return {"stages": stages, "infobox": infobox}


def load(race: str, title: str, year: int, offline: bool = False, refresh: bool = False) -> dict:
    """The parsed page, from the cache when there. refresh (a race not yet run, or just run: its route is still
    being announced or corrected) asks Wikipedia again, keeping the cached copy if that fails; {} if there's no
    page yet."""
    path = CACHE / "wiki" / str(year) / f"{race}.json"
    if offline or (path.exists() and not refresh):
        return json.loads(path.read_text()) if path.exists() else {}
    try:
        text = net.wiki_wikitext(title)
    except Exception as e:  # noqa: BLE001
        if refresh and path.exists():
            return json.loads(path.read_text())
        if refresh and "not found" in str(e):
            return {}
        raise
    doc = {"title": title, **parse(text, year)}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
    return doc
