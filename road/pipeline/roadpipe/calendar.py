"""The UCI's road calendar for a finished season: name, dates, country, class and link for every race.

Uses the `past` listing only: `upcoming` ignores the year and returns everything from today on.
Cached in road/cache/uci_calendar_<year>.json (committed), so reruns and --offline don't need uci.org.
"""
from __future__ import annotations

import json
import re
import unicodedata

from cxpipe import ucical

from . import CACHE


def _fold(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower())


def load(year: int, classes: set[str], offline: bool = False) -> list[dict]:
    path = CACHE / f"uci_calendar_{year}.json"
    cached = json.loads(path.read_text()) if path.exists() else []
    if offline or classes <= {r["cls"] for r in cached}:
        return cached
    rows: dict[str, dict] = {r["url"]: r for r in cached}
    for cls in sorted(classes - {r["cls"] for r in cached}):
        doc = ucical._get("past", {"year": year, "raceClass": cls}, discipline="ROA")
        for month in doc.get("items", []):
            for day in month["items"]:
                for c in day["items"]:
                    url = "https://www.uci.org" + c["detailsLink"]["url"]
                    start, end = ucical._dates(c["dates"])
                    if start[:4] == str(year):
                        rows.setdefault(url, {"name": c["name"].strip(), "venue": (c.get("venue") or "").strip(),
                                              "country": c["country"], "start": start, "end": end,
                                              "cls": cls, "url": url})
    out = sorted(rows.values(), key=lambda r: (r["start"], r["name"]))
    CACHE.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    return out


def find(cal: list[dict], uci_names: list[str], cls: str) -> dict | None:
    """The calendar row for one of our races: same class, one of its names (ignoring case, accents, punctuation)."""
    want = {_fold(n) for n in uci_names}
    same = [r for r in cal if r["cls"] == cls and _fold(r["name"]) in want]
    return same[0] if len(same) == 1 else None
