"""road/config/races.yaml, read for one season.

A race's entry describes it as it is now. Earlier seasons can differ, so an entry may also have:
  uci:      a list of names instead of one (the race's name in other years' UCI calendars); "{year}" is filled in
  seasons:  the seasons it's a WorldTour race (or a championship we follow), e.g. "2021-2024" or "2023-", or a
            list of them (["2022-2025", "2027-"]); outside them it isn't looked for. Absent: every season.
  eras:     overrides by season, e.g. {"2020-2025": {name: "Critérium du Dauphiné", wikipedia: "..."}}; any key
            of the entry can be overridden. Keys are a season ("2021") or a range ("2020-2022", "-2025", "2023-").
"""
from __future__ import annotations

import re

import yaml

from . import ROOT


def _span(s: str | int) -> tuple[int, int]:
    s = str(s).strip()
    if "-" not in s:
        return int(s), int(s)
    a, b = s.split("-", 1)
    return int(a) if a else 0, int(b) if b else 9999


def _in(year: int, span: str | int) -> bool:
    a, b = _span(span)
    return a <= year <= b


def load() -> dict[str, dict]:
    return yaml.safe_load((ROOT / "road" / "config" / "races.yaml").read_text())["races"]


_broadcast: dict | None = None


def broadcast(race_id: str) -> dict:
    """Where to watch the race in the UK now (road/config/broadcast.yaml): {where, confidence, source?, free?}"""
    global _broadcast
    if _broadcast is None:
        _broadcast = yaml.safe_load((ROOT / "road" / "config" / "broadcast.yaml").read_text())
    return dict((_broadcast.get("races") or {}).get(race_id) or _broadcast["default"])


def for_year(rc: dict, year: int) -> dict | None:
    """The race as it was in that season (None if it wasn't one of ours), with `uci` always a list."""
    spans = rc.get("seasons")
    if spans is not None and not any(_in(year, s) for s in (spans if isinstance(spans, list) else [spans])):
        return None
    out = {k: v for k, v in rc.items() if k not in ("eras", "seasons")}
    for span, over in (rc.get("eras") or {}).items():
        if _in(year, span):
            out.update(over)
    uci = out["uci"] if isinstance(out["uci"], list) else [out["uci"]]
    out["uci"] = [u.format(year=year) for u in uci]
    return out


# Wikipedia infobox jersey colours ("dark green", "blue polkadot", "white dots on light blue", "violet",
# "green lines volta", "yellow-whitebar") -> road.css's jersey classes
_WORDS = [("yellow", "yellow"), ("orange", "orange"), ("pink", "pink"), ("rosa", "pink"), ("violet", "purple"),
          ("purple", "purple"), ("cyclamen", "purple"), ("turquoise", "cyan"), ("teal", "cyan"), ("cyan", "cyan"),
          ("light blue", "cyan"), ("sky", "cyan"), ("blue", "blue"), ("azure", "cyan"), ("red", "red"),
          ("granate", "red"), ("maroon", "red"), ("burgundy", "red"), ("green", "green"), ("black", "black"),
          ("white", "white")]
_NAMES = {"yellow": "Yellow", "orange": "Orange", "pink": "Pink", "purple": "Purple", "cyan": "Light blue",
          "blue": "Blue", "red": "Red", "green": "Green", "black": "Black", "white": "White"}


def jersey_colour(wiki: str | None) -> str | None:
    if not wiki:
        return None
    s = wiki.lower()
    if re.search(r"polka|dot", s):
        rest = re.sub(r"white|polka-?dots?|dots?", " ", s)
        if "blue" in rest:
            return "polkadot-blue"
        if "green" in rest:
            return "polkadot-green"
        return "polkadot"
    # the first colour named (later words are bars, lines and trims)
    hits = [(s.find(w), cls) for w, cls in _WORDS if w in s]
    return min(hits)[1] if hits else None


def jersey_name(colour: str) -> str:
    if colour.startswith("polkadot"):
        return {"polkadot": "Polka-dot jersey", "polkadot-blue": "Blue polka-dot jersey",
                "polkadot-green": "Green polka-dot jersey"}[colour]
    return f"{_NAMES[colour]} jersey"
