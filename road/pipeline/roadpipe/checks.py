"""Check an edition against Wikipedia: every stage winner and the final jersey winners. Each disagreement is
a NOTE. Names differ between the two (DataRide has full legal names, "Jonas Vingegaard Hansen"), so a
match is a shared surname word."""
from __future__ import annotations

import re
import unicodedata

JERSEY_KEYS = {"gc": "first", "points": "points", "mountains": "mountains", "youth": "youth"}


def _words(s: str) -> set[str]:
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return {w for w in re.findall(r"[a-z]+", s) if len(w) > 2}


def same_rider(ours: str, theirs: str) -> bool:
    return bool(_words(ours) & _words(theirs))


def leader(stage: dict, kind: str) -> int | None:
    rows = (stage.get("standings") or {}).get(kind) or []
    return rows[0][0] if rows and rows[0][1] == 1 else None


def run(ed: dict, wiki: dict, notes: list[str]) -> None:
    where = ed["id"]
    riders = ed["riders"]
    for st, w in zip(ed["stages"], wiki.get("stages") or []):
        win = next((r[0] for r in st["result"] if r[1] == 1), None)
        if st["type"] == "ttt" or not w.get("winner") or win is None:
            continue
        if not same_rider(riders[win]["name"], w["winner"]):
            notes.append(f"{where} stage {st['n']}: winner is {riders[win]['name']} here, {w['winner']} on Wikipedia")
    if ed.get("under_way"):  # no final standings yet
        return
    last = ed["stages"][-1]
    if len(ed["stages"]) == 1 and "standings" not in last:  # a one-day race: its winner against the infobox
        win = next((r[0] for r in last["result"] if r[1] == 1), None)
        theirs = (wiki.get("infobox") or {}).get("first")
        if win is not None and theirs and not same_rider(riders[win]["name"], theirs):
            notes.append(f"{where}: winner is {riders[win]['name']} here, {theirs} on Wikipedia")
        return
    for kind, key in JERSEY_KEYS.items():
        theirs = (wiki.get("infobox") or {}).get(key)
        ours = leader(last, kind)
        if theirs and ours is not None and not same_rider(riders[ours]["name"], theirs):
            notes.append(f"{where}: final {kind} leader is {riders[ours]['name']} here, {theirs} on Wikipedia")
        elif theirs and ours is None and len(ed["stages"]) > 1:
            notes.append(f"{where}: no final {kind} standings (Wikipedia: {theirs})")
