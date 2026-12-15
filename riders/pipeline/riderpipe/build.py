"""One rider's results in one list: our own races first, the UCI's rankings filling in the rest.

Every race is one row. A stage race is one row too, with its stages inside. Where a race is in both, the row is ours
and the two places are compared: a NOTE for any that differ, and for a result in a race we track that we don't have.
A rider is in one race a day, so the two are matched on discipline and date. See riders/SPEC.md.
"""
from __future__ import annotations

import json
import re
from collections import defaultdict
from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path

import yaml

from . import championships

ROOT = Path(__file__).resolve().parents[3]
ROAD = ROOT / "public" / "road" / "data"
CX = ROOT / "public" / "cx" / "data"

GRAND_TOURS = {"tour-de-france", "giro-d-italia", "vuelta-a-espana", "tour-de-france-femmes", "giro-d-italia-women",
               "la-vuelta-femenina"}
JERSEYS = {"points": "points", "mountain": "mountains", "young": "youth", "youth": "youth"}
DISC = {"road": "road", "cx": "cyclocross", "mtb": "mountain bike"}
ADJECTIVE = {"AUS": "Australian", "AUT": "Austrian", "BEL": "Belgian", "CAN": "Canadian", "CZE": "Czech", "DEN": "Danish",
             "ESP": "Spanish", "FRA": "French", "GBR": "British", "GER": "German", "HUN": "Hungarian", "IRL": "Irish",
             "ITA": "Italian", "LUX": "Luxembourg", "NED": "Dutch", "NOR": "Norwegian", "POL": "Polish", "SLO": "Slovenian",
             "SUI": "Swiss", "USA": "US"}


def _load(p: Path):
    return json.loads(p.read_text())


# ---------------------------------------------------------------- our own races

def road_rows(rid: str) -> list[dict]:
    path = ROAD / "rider" / f"{rid}.json"
    out = []
    for s in (_load(path)["seasons"] if path.exists() else []):
        for x in s["results"]:
            r = x["race"]
            base = f"/road/races/{r['race']}/{s['year']}/"
            row = {"d": "road", "season": s["year"], "date": r["start"], "end": r["end"],
                   "name": re.sub(r", (men|women)$", "", r["name"]), "class": r["class"], "race": r["race"], "kind": "stages" if r["stages"] > 1 else "day", "level": "elite", "rank": x["rank"],
                   "status": x.get("status"), "out": x.get("out"), "team": x.get("team"), "tier": r.get("tier"), "url": base,
                   "key": f"road:{r['race']}/{s['year']}", "jerseys": [j for j in x.get("jerseys", []) if j != "gc"], "led": x.get("led"),
                   "src": "site"}
            ed = _edition(s["year"], r["race"])
            me = next((i for i, y in enumerate(ed["riders"]) if y["id"] == rid), None) if ed else None
            if ed and row["kind"] == "stages":
                row["total"] = len(ed["stages"])
                row["stages"] = []
                for st in ed["stages"]:
                    hit = next((y for y in st.get("result") or [] if y[0] == me), None)
                    if hit:
                        row["stages"].append({"n": st["n"], "label": st["label"], "date": st["date"], "rank": hit[1], "gap_s": hit[2],
                                              "status": hit[3], "url": f"{base}stage-{st['n']}", **({"team": True} if st["type"] == "ttt" else {})})
            elif ed:
                st = ed["stages"][0]
                hit = next((y for y in st.get("result") or [] if y[0] == me), None)
                row["gap_s"] = hit[2] if hit else None
                if st["type"] == "itt":
                    row["event"] = "Time trial"
            out.append(row)
    return out


@lru_cache(maxsize=None)
def _edition(year: int, race: str) -> dict | None:
    p = ROAD / "editions" / str(year) / f"{race}.json"
    return _load(p) if p.exists() else None


@lru_cache
def _cx() -> dict:
    return _load(CX / "derived" / "results.json")


@lru_cache
def _cx_finishes() -> dict[str, list[tuple]]:
    """Each rider's finishes, by their id in the cx results."""
    doc, out = _cx(), defaultdict(list)
    rows = doc["rows"]
    for race, rider, *rest in zip(rows["race"], rows["rider"], rows["rank"], rows["gap_s"], rows["status"]):
        out[doc["riders"][rider]["id"]].append((race, *rest))
    return out


def cx_rows(cx_ids: list[str]) -> list[dict]:
    out = []
    for race, rank, gap, status in (f for c in cx_ids for f in _cx_finishes().get(c, [])):
        r = _cx()["races"][race]
        out.append({"d": "cx", "season": int(r["season"][:4]) + 1, "date": r["date"], "name": r["name"], "place": r["place"],
                    "country": r["country"], "series": r["series"], "class": _cx_class(r), "kind": "day",
                    "level": championships.level(r["category"]), "rank": rank, "gap_s": gap, "status": status,
                    "field": r["finishers"], "url": f"/cx/results/{r['event']}", "key": f"cx:{r['event']}", "src": "site"})
    return out


def _cx_class(r: dict) -> str | None:
    if r["series"] == "wc":
        return "CDM"
    if r["series"] != "champs":
        return None
    return "CM" if "World" in r["name"] else "CC" if "European" in r["name"] else "CN"


# ---------------------------------------------------------------- the rankings

def ranking_results(cache: dict) -> list[dict]:
    """Every result once. A ranking covers the last 52 weeks, so most are in two seasons' lists."""
    seen: dict[int, dict] = {}
    for k, rs in cache["seasons"].items():
        for r in rs:
            seen.setdefault(r["id"], {**r, "d": k.split()[0]})
    return sorted(seen.values(), key=lambda r: (r["date"], r["id"]))


def season_of(d: str, iso: str) -> int:
    """A cyclocross season takes the year it ends in, as the UCI does."""
    y = int(iso[:4])
    return y + 1 if d == "cx" and iso[5:] >= "07-01" else y


@lru_cache
def _road_names() -> dict[tuple[str, str], dict]:
    """(men or women, the UCI's name for a race) -> our race, for the years before we have its pages."""
    out = {}
    for rid, rc in yaml.safe_load((ROOT / "road" / "config" / "races.yaml").read_text())["races"].items():
        for n in [rc["name"], *(rc["uci"] if isinstance(rc["uci"], list) else [rc["uci"]])]:
            out.setdefault((rc["gender"], _key(n)), {"race": rid, "name": rc["name"], "tier": rc.get("tier")})
    return out


def _key(name: str) -> str:
    return re.sub(r"[^a-z]+", " ", re.sub(r"\{year\}|\b20\d\d\b", "", name.lower())).strip()


def _tidy(name: str) -> str:
    """The UCI's race names without edition numbers, years and stray spaces."""
    name = re.sub(r"\s+", " ", name).strip()
    name = re.sub(r"^\d+(st|nd|rd|th) |^20\d\d | 20\d\d$", "", name)
    return re.sub(r"(\w) - (\w)", r"\1 – \2", name)


def _mtb_name(r: dict, where: str | None) -> str:
    of = {"CDM": "World Cup", "CM": "World Championships", "CC": "European Championships", "JO": "Olympic Games"}.get(r["class"])
    if of:
        return f"{of} {where}" if where and r["class"] == "CDM" else of
    if r["class"] == "CN":
        return "National Championships"
    return _tidy(re.sub(r"\s*(-|–|\+)\s*(XC[OCM]|UCI (XCO )?Junior Series|DHI).*$", "", r["competition"]))


def _mtb_event(race: str) -> str:
    s = race.lower()
    return next((v for k, v in (("short", "Short track"), ("marathon", "Marathon"), ("stage", "Stage race"), ("relay", "Team relay"),
                                ("olympic", "Cross-country")) if k in s), "Cross-country")


def _other_name(r: dict, nation: str) -> str:
    """Road and cyclocross races we have no page for."""
    if r["class"] in ("CM", "CC", "JO", "CN"):
        of = {"CM": "World Championships", "CC": "European Championships", "JO": "Olympic Games",
              "CN": f"{ADJECTIVE.get(nation, '')} National Championships".strip()}[r["class"]]
        return of
    if r["d"] == "cx":
        if r["class"] == "CDM":
            return "World Cup " + re.sub(r" Provincie.*$", "", r["competition"].split(",")[-1].strip())
        name = re.sub(r"^(Telenet|Hansgrohe|Soudal|IKO) (?=Super)", "", r["competition"])
        return _tidy(re.sub(r"^DVV verzekeringen trofee", "DVV Trofee", name, flags=re.I))
    return _tidy(r["competition"])


def _uci_day(r: dict, nation: str) -> dict:
    """A one-day result from the rankings as a row."""
    row = {"d": r["d"], "season": season_of(r["d"], r["date"]), "date": r["date"], "name": _other_name(r, nation), "class": r["class"],
           "kind": "day", "level": championships.level(r["race"]), "rank": r["rank"], "points": r["points"], "src": "uci"}
    if r["d"] == "mtb":
        m = championships.meeting(r)
        row |= {"date": m.get("date") or r["date"], "approx": True, "name": _mtb_name(r, _place(m.get("venue"))),
                "place": _place(m.get("venue")), "country": m.get("country"), "event": _mtb_event(r["race"])}
    elif r["d"] == "road" and "Time Trial" in r["race"]:
        row["event"] = "Team time trial" if re.search("team|relay", r["race"], re.I) else "Time trial"
    return row


def _place(v: str | None) -> str | None:
    """"Nove Mesto na Morave" -> "Nové Město" : the spellings people know."""
    if not v:
        return None
    v = re.split(r",| / | - ", v)[0].strip()
    known = next((name for start, name in (("nove mesto", "Nové Město"), ("nové město", "Nové Město"), ("saalfelden", "Leogang"),
                  ("leogang", "Leogang"), ("val di sole", "Val di Sole"), ("vallnord pal", "Pal Arinsal"), ("glasgow", "Glasgow")) if v.lower().startswith(start)), None)
    return known or (v.title() if v.isupper() else v)


def uci_road_rows(results: list[dict], nation: str, gender: str) -> list[dict]:
    """Road results from the rankings as rows: a stage race's overall and stage results are one."""
    out, races = [], {}
    for r in results:
        if not r["class"].startswith("2."):
            if r["event"] == "General Classification":
                row = _uci_day(r, nation)
                ours = _road_names().get((gender, _key(r["competition"]))) if r["class"].startswith("1.") and "U" != r["class"][-1] else None
                out.append(row | ({"name": ours["name"], "race": ours["race"], "tier": ours["tier"]} if ours else {}))
            continue
        k = (r["competition"], r["date"][:4])
        x = races.setdefault(k, {"d": "road", "season": int(r["date"][:4]), "date": r["date"], "end": r["date"], "name": _tidy(r["competition"]),
                                 "class": r["class"], "kind": "stages", "level": "elite", "rank": None, "points": 0.0, "stages": [],
                                 "led": {}, "jerseys": [], "src": "uci"})
        x["date"], x["end"] = min(x["date"], r["date"]), max(x["end"], r["date"])
        x["points"] = round(x["points"] + (r["points"] or 0), 2)
        if r["event"] == "General Classification" and r["race"].startswith("Final"):
            x["rank"] = r["rank"]
        elif r["event"] == "Stage Classification":
            n = re.search(r"\d+", r["race"])
            x["stages"].append({"n": int(n.group()) if n else 0, "label": r["race"].split(" - ")[0], "date": r["date"], "rank": r["rank"],
                                **({"team": True} if "team" in r["race"].lower() else {})})
        elif r["event"] == "Stage General Classification" and r["rank"] == 1:
            x["led"]["gc"] = x["led"].get("gc", 0) + 1
        elif r["race"].startswith("Final") and r["rank"] == 1:
            j = next((v for w, v in JERSEYS.items() if w in r["event"].lower()), None)
            if j:
                x["jerseys"].append(j)
    for x in races.values():
        ours = _road_names().get((gender, _key(x["name"]))) if x["class"].endswith("WT") else None
        out.append(x | ({"name": ours["name"], "race": ours["race"], "tier": ours["tier"]} if ours else {}))
    return out


def older_rows(found: list[dict], nation: str) -> list[dict]:
    out = []
    for r in found:
        x = {"d": r["disc"], "class": r["class"], "race": r["race"], "competition": r["competition"]}
        place = _place(r["venue"])
        row = {"d": r["disc"], "season": season_of(r["disc"], r["date"]), "date": r["date"], "name": _other_name(x, nation), "place": place,
               "country": r["country"], "class": r["class"], "kind": "day", "level": championships.level(r["category"]), "rank": r["rank"],
               "status": r["status"], "src": "sheet"}
        if r["disc"] == "mtb":
            row["event"] = _mtb_event(r["race"])
        elif "Time Trial" in r["race"]:
            row["event"] = "Time trial"
        out.append(row)
    return out


# ---------------------------------------------------------------- joining

def _days(row: dict, slack: int = 0) -> tuple[str, str]:
    a, b = date.fromisoformat(row["date"]), date.fromisoformat(row.get("end") or row["date"])
    return (a - timedelta(days=slack)).isoformat(), (b + timedelta(days=slack)).isoformat()


def join(rid: str, ours: list[dict], uci: list[dict], notes: list[str]) -> tuple[list[dict], dict]:
    """Our rows, with the rankings' races that aren't among them added; and how the places compared."""
    rows, tally = list(ours), {"both": 0, "differ": 0, "added": 0}
    for u in uci:
        a, b = _days(u)
        hits = [o for o in ours if o["d"] == u["d"] and _days(o)[0] <= b and _days(o)[1] >= a]
        if len(hits) > 1:  # a championships' time trial and road race, or an under-23 race the same weekend
            hits = [o for o in hits if o["kind"] == u["kind"] and o["date"] == u["date"]] or hits
        if not hits:
            near = [o for o in ours if o["d"] == u["d"] and o["kind"] == u["kind"] == "day" and o["rank"] == u["rank"]
                    and (o["class"] or u["class"]) == u["class"] and _days(o, 1)[0] <= a <= _days(o, 1)[1]]
            if len(near) == 1:  # the same result, a day out
                hits = near
        if not hits:
            rows.append(u)
            tally["added"] += 1
            continue
        o = hits[0]
        o["points"] = round((o.get("points") or 0) + (u.get("points") or 0), 2)
        checks = [(o["name"], o["rank"], u["rank"])] if u["rank"] is not None else []
        for s in u.get("stages") or []:
            mine = next((x for x in o.get("stages") or [] if x["date"] == s["date"] and (x["label"] == s["label"] or
                         sum(y["date"] == s["date"] for y in o["stages"]) == 1)), None)
            if mine and not mine.get("team"):
                checks.append((f"{o['name']}, {mine['label']}", mine["rank"], s["rank"]))
        for what, mine, theirs in checks:
            tally["both"] += 1
            if mine != theirs:
                tally["differ"] += 1
                notes.append(f"{rid}: {o['season']} {what}: we have {mine or o.get('status')}, the rankings {theirs}")
    return rows, tally


# ---------------------------------------------------------------- what a win is

def honour(row: dict, nation: str) -> list | None:
    """[importance, what it's called] for a win, 1 the biggest: a fixed ladder, not UCI points, which can't be compared
    between disciplines. Wins with no line of their own (None) are only in the totals."""
    if row["rank"] != 1 or row.get("event") in ("Team time trial", "Team relay"):
        return None
    c, d, ev = row["class"] or "", row["d"], row.get("event")
    what = {"Time trial": "time trial", "Short track": "mountain bike short track", "Marathon": "mountain bike marathon"}.get(
        ev or "", "road race" if d == "road" else DISC[d])
    if c == "JO":
        return [1, f"Olympic champion, {what}"]
    if c == "CM":
        return [1, f"World champion, {what}"]
    if row.get("race") in GRAND_TOURS:
        return [2, f"{row['name']}, overall"]
    if row.get("tier") == "monument":
        return [3, row["name"]]
    if c == "CC":
        return [5, f"European champion, {what}"]
    if c == "CDM":
        return [6, {"cx": "Cyclocross World Cup rounds", "mtb": "Mountain bike World Cup short tracks" if ev == "Short track"
                    else "Mountain bike World Cup rounds"}.get(d, row["name"])]
    if row.get("tier") == "classic":
        return [6, row["name"]]
    if c.endswith("WT"):
        return [7, f"{row['name']}, overall" if row["kind"] == "stages" else row["name"]]
    if c == "CN":
        return [8, f"{ADJECTIVE.get(nation, 'National')} champion, {what}"]
    if d == "cx":  # the two old Belgian series, under whichever sponsor's name
        return next(([9, label] for start, label in (("Superprestige", "Superprestige rounds"), ("X²O Trofee", "X²O Trofee rounds"),
                                                     ("DVV Trofee", "X²O Trofee rounds")) if row["name"].startswith(start) or
                     row.get("series") == {"S": "sp", "X": "x2o", "D": "x2o"}[start[0]]), None)
    return None


def stage_honour(row: dict) -> list | None:
    n = sum(1 for s in row.get("stages") or [] if s["rank"] == 1 and not s.get("team"))
    if not n:
        return None
    return [4 if row.get("race") in GRAND_TOURS else 7, f"{row['name']} stages", n] if row["class"].endswith("WT") else None


@lru_cache
def _events() -> dict:
    return _load(CX / "events.json")


def plan(rid: str) -> dict | None:
    """The calendar the rider has announced for this cyclocross season (riders/config/plans.yaml, through /cx/'s events)."""
    doc = _events()
    races = [(e, x) for e in doc["events"] for x in e.get("expected") or [] if x["id"] == rid]
    if not races:
        return None
    return {"season": doc["season"], "announced": races[0][1]["announced"], "source": races[0][1]["source"],
            "races": [{"id": e["id"], "date": e["date"], "end": e["end_date"], "name": e["name"], "place": e["place"], "country": e["country"],
                       "unsure": x["unsure"]} for e, x in races]}


def rider(p: dict, cache: dict | None, notes: list[str]) -> tuple[dict, dict]:
    """One person's page (`p` from everyone.people). `cache`: their rankings, for the headline riders only."""
    nation, gender = p["nation"], "women" if p["women"] else "men"
    rows, tally = (road_rows(p["road"]) if p["road"] else []) + cx_rows(p["cx"]), {}
    if cache:
        ranked = ranking_results(cache)
        uci = uci_road_rows([r for r in ranked if r["d"] == "road"], nation, gender)
        uci += [_uci_day(r, nation) for r in ranked if r["d"] != "road" and r["event"] == "General Classification"]
        rows, tally = join(p["id"], rows, uci, notes)
        rows += older_rows(championships.older_for(p["date_born"], p["name"].split()[-1]), nation)
    for r in rows:
        if r["level"] == "elite":
            r["honour"], r["stage_honour"] = honour(r, nation), stage_honour(r)
        elif r["class"] in ("CM", "CC", "JO"):
            r["honour"] = honour(r, nation)
    rows.sort(key=lambda r: (r.get("end") or r["date"], r["d"]), reverse=True)
    rows = [{k: v for k, v in r.items() if v not in (None, [], {}) or k == "rank"} for r in rows]
    first = min((r["date"] for r in rows if r["src"] != "sheet"), default=None)
    return {"id": p["id"], "name": p["name"], "nation": nation, "born": p["date_born"] or (str(p["born"]) if p["born"] else None),
            "gender": gender, "uci_id": cache.get("uci_id") if cache else None, "since": first, "plan": plan(p["road"] or p["id"]),
            "results": rows}, tally
