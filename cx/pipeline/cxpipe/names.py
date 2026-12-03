"""Riders' names, spelled one way everywhere. Rules live in cx/config/names.yaml.

- `fix(name, nation)`: the case of surname particles ("Mathieu Van Der Poel" -> "Mathieu van der Poel"
  for a Dutch rider) and any exact spelling from the config. Used as names come in from DataRide.
- `normalize(notes)`: re-applies the rules to every stored results file and season, and makes one
  rider spelled two ways ("Mathéo Devallée" / "Matheo Devallee") the same everywhere. Run every time,
  so a config change reaches old data without refetching. Writes only files that change.
"""
from __future__ import annotations

import json
import re
import unicodedata
from collections import Counter, defaultdict
from functools import cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
CONFIG = ROOT / "cx" / "config" / "names.yaml"
DATA = ROOT / "public" / "cx" / "data"


@cache
def _config() -> tuple[dict[str, set[str]], dict[str, str]]:
    import yaml

    cfg = yaml.safe_load(CONFIG.read_text()) if CONFIG.exists() else {}
    particles = {nat: {p.lower() for p in words} for nat, words in (cfg.get("particles") or {}).items()}
    return particles, dict(cfg.get("riders") or {})


def fix(name: str, nation: str | None) -> str:
    """First name first, as the site shows it. Particles between the first name and the last word only."""
    particles, riders = _config()
    if name in riders:
        return riders[name]
    words = name.split(" ")
    low = particles.get(nation or "", set())
    if low and len(words) > 2:
        words = [words[0]] + [w.lower() if w.lower() in low else w for w in words[1:-1]] + [words[-1]]
    out = " ".join(words)
    return riders.get(out, out)


def key(name: str) -> tuple[str, ...]:
    """Same letters, ignoring accents, case and order: 'Mathéo Devallée' and 'Matheo Devallee' match."""
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    return tuple(sorted(re.findall(r"[a-z]+", s)))


def _pick(spellings: Counter) -> str:
    """The spelling from the config, else the one with accents, else the most common."""
    _, riders = _config()
    chosen = [riders[s] for s in spellings if s in riders]
    if chosen:
        return chosen[0]
    return max(spellings, key=lambda s: (sum(ord(c) > 127 for c in s), spellings[s], s))


def normalize(notes: list[str]) -> int:
    """Apply the rules to all results files and season files. Returns files rewritten."""
    files = sorted((DATA / "results").glob("*.json"))
    docs = {f: json.loads(f.read_text()) for f in files}

    def riders(doc):
        for c in doc["categories"]:
            yield from c["riders"]

    seen: dict[tuple, Counter] = defaultdict(Counter)
    for doc in docs.values():
        for r in riders(doc):
            seen[(key(r["name"]), r["nation"])][fix(r["name"], r["nation"])] += 1
    canonical = {k: _pick(v) for k, v in seen.items()}
    for (_, nation), v in seen.items():
        if len(v) > 1:
            pick = canonical[(_, nation)]
            if any(s != pick for s in v):
                notes.append(f"names: {' / '.join(sorted(v))} ({nation}) -> {pick}; "
                             f"add to cx/config/names.yaml if that's wrong")

    renamed: dict[str, str] = {}
    written = 0
    for f, doc in docs.items():
        before = json.dumps(doc, ensure_ascii=False)
        for r in riders(doc):
            new = canonical[(key(r["name"]), r["nation"])]
            if new != r["name"]:
                renamed[r["name"]] = new
                r["name"] = new
        for c in doc["categories"]:
            fl = (c.get("race") or {}).get("fastest_lap")
            if fl and (key(fl["name"]), fl["nation"]) in canonical:
                fl["name"] = canonical[(key(fl["name"]), fl["nation"])]
        if json.dumps(doc, ensure_ascii=False) != before:
            f.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
            written += 1

    # Winners and podiums in the season files come from the results: rename them the same way
    for f in [DATA / "events.json", *sorted((DATA / "seasons").glob("*.json"))]:
        if not f.exists() or not renamed:
            continue
        doc = json.loads(f.read_text())
        before = json.dumps(doc, ensure_ascii=False)
        for ev in doc.get("events", []):
            ev["winners"] = {c: renamed.get(w, w) for c, w in (ev.get("winners") or {}).items()}
            res = ev.get("results") or {}
            for c, pod in (res.get("podiums") or {}).items():
                res["podiums"][c] = [renamed.get(n, n) for n in pod]
        if json.dumps(doc, ensure_ascii=False) != before:
            f.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
            written += 1
    return written
