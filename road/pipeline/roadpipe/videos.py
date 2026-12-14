"""Highlights: one video per one-day race and per stage, matched from the recent uploads (youtube.py) of the
channels in road/config/videos.yaml. Writes public/road/data/videos/<year>.json:

    {"year": 2026, "channels": {"<id>": "TNT Sports", ...},
     "races": {"tour-de-france": {"5": {"id": "...", "channel": "<id>", "kind": "highlights", "s": 573}}}}

keyed by stage number as the edition counts them (a one-day race is "1"). A video is a match when:
  - it was published from the day of the stage to WINDOW_DAYS after it (the channels post the same evening);
  - its title names the race (its name, UCI calendar names or a `names` entry in videos.yaml), the right
    stage ("Stage 5", "Étape 5", "Prologue"...; none at all for a one-day race) and the right riders (a women's
    word for a women's race, none for a men's; a women's race no men's race shares a name with can do without);
  - it's highlights or the final kilometres, 2 to 30 minutes long, and not a preview, interview and so on;
  - it can be watched in the UK (some channels block their videos there).
Of several, the first channel in videos.yaml wins, then highlights over final kilometres, then English over a
channel's other languages, then the earliest.
`overrides` in videos.yaml fix the rest.

A race from before the uploads we have (the daily update reads a few weeks) keeps the video it has. Every video in
these files is looked up again weekly (`refresh`), as YouTube's API policies ask: see cxpipe/ytapi.py.
"""
from __future__ import annotations

import json
import re
import unicodedata
from datetime import date, datetime, timedelta, timezone

import yaml

from . import CACHE, DATA, ROOT, config, youtube
from cxpipe import ytapi

CHECKED = CACHE / "youtube_checked.json"  # when the published videos were last looked up again

WINDOW_DAYS = 4
MIN_S, MAX_S = 45, 1800  # the organisers' highlights can be 90 seconds, their last kilometre 58
WOMEN = {"women", "womens", "woman", "femmes", "feminin", "feminine", "femenina", "femminile", "donne", "ladies",
         "dames", "vrouwen", "frauen", "feminas", "wwt", "uciwwt"}  # WWT: the UCI channel's "2023 UCIWWT Tour de Romandie"
# words that don't identify a race (and the riders, which are checked apart)
STOP = {"de", "la", "le", "du", "des", "di", "del", "della", "d", "the", "of", "a", "by", "and", "en", "van", "s",
        "men", "mens", "elite", "uci", "worldtour", "wwt", "uwt"} | WOMEN
NOT_RACE = re.compile(r"preview|interview|reaction|press conference|presentation|route reveal|the route|"
                      r"#shorts|podium ceremony|post[- ]race|analysis|full race|\blive\b|\breplay\b|\bstream|"
                      r"mixed relay|team relay|para[- ]?cycling|recon|training|documentary|explained|"
                      r"\bvlog\b|top \d+|best of", re.I)
HIGHLIGHTS = re.compile(r"highlight|résumé|resume|samenvatting|sintesi|resumen|recap|zusammenfassung|summary|"
                        r"\buciwwt\b|uci women.?s worldtour", re.I)  # the UCI channel's women's races: "2021 UCI Women's WorldTour – Amstel Gold Race"
FINAL_KM = re.compile(r"final k|last k|final \d+ ?k|finale|ultimi|últimos|ultimos|derniers|\bfinish\b", re.I)
STAGE = re.compile(r"\b(?:stage|etape|tappa|etapa|etappe|rit)\s*(\d{1,2})\b|\b(\d{1,2})(?:st|nd|rd|th)? stage\b")
PROLOGUE = re.compile(r"\bprolog(?:ue|o)?\b|\bproloog\b")
# a channel's French, Spanish, Italian... version of the same video: English wins
FOREIGN = re.compile(r"résumé|resume|resumen|sintesi|samenvatting|zusammenfassung|étape|etape|etapa|tappa|etappe|"
                     r"derniers|últimos|ultimos|ultimi", re.I)
TTT = re.compile(r"team time trial|ttt\b")


def fold(s: str) -> str:
    # hashtags: "#TDF2020" -> "TDF 2020", "#ParisNice2021" -> "Paris Nice 2021"
    s = re.sub(r"([A-Za-z])((?:19|20)\d\d)\b", r"\1 \2", re.sub(r"(?<=[a-z])(?=[A-Z][a-z])", " ", s))
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s.replace("'", "")).strip()


def _key(words: str) -> frozenset[str]:
    return frozenset(w for w in fold(words).split() if w not in STOP and not re.fullmatch(r"\d{4}", w))


def load_config() -> dict:
    return yaml.safe_load((ROOT / "road" / "config" / "videos.yaml").read_text())


def _aliases(race_id: str, rc: dict, cfg: dict) -> list[frozenset[str]]:
    names = [rc["name"], *rc["uci"], *(cfg.get("names") or {}).get(race_id, [])]
    keys = {_key(n) for n in names}
    return [k for k in keys if k]


def _stage_of(title: str) -> int | str | None:
    """The stage a title names: a number, "P" for a prologue, None for none."""
    t = fold(title)
    if PROLOGUE.search(t):
        return "P"
    m = STAGE.search(t)
    return int(m.group(1) or m.group(2)) if m else None


YOUTH = re.compile(r"u23|under 23|junior", re.I)


def _kind(title: str) -> str | None:
    # "Women Elite / U23 Road Race" is ours; "Women U23" isn't
    if NOT_RACE.search(title) or (YOUTH.search(title) and not re.search(r"elite", title, re.I)):
        return None
    if HIGHLIGHTS.search(title):
        return "highlights"
    if FINAL_KM.search(fold(title)) or FINAL_KM.search(title):
        return "final_km"
    return None


def candidates(cfg: dict) -> list[dict]:
    """Every upload we have that could be race highlights, with its channel's rank."""
    out = []
    for rank, ch in enumerate(cfg["channels"]):
        for vid, published, title, secs, *uk in (youtube.load(ch["id"]) or {"videos": []})["videos"]:
            kind = _kind(title)
            if not kind or (secs is not None and not MIN_S <= secs <= MAX_S) or uk[:1] == [False]:
                continue  # uk False: blocked in the UK, so the next best video is matched instead
            words = set(fold(title).split())
            out.append({"id": vid, "channel": ch["id"], "rank": rank, "kind": kind, "s": secs, "title": title,
                        "day": datetime.fromisoformat(published.replace("Z", "+00:00")).astimezone(timezone.utc).date(),
                        "words": words, "women": bool(words & WOMEN), "stage": _stage_of(title),
                        "ttt": bool(TTT.search(fold(title))),
                        "foreign": bool(FOREIGN.search(title)) and not re.search(r"highlight|final k|last k", title, re.I), "tt": "time trial" in fold(title)})
    return out


def _wanted_stage(st: dict, prologue: bool) -> int | str:
    """How a stage is named in titles: "P" for a prologue, else its number as raced."""
    if st["label"] == "Prologue":
        return "P"
    m = re.search(r"(\d+)", st["label"] or "")
    return int(m.group(1)) if m else (st["n"] - 1 if prologue else st["n"])


def match_edition(ed: dict, rc: dict, aliases: list[frozenset[str]], cands: list[dict],
                  men: list[frozenset[str]] = ()) -> dict[str, dict]:
    """men: every men's race's names that season. A women's race whose name no men's race shares (the Classic
    Lorient Agglomération, La Course) is often titled without "Women's"."""
    women = ed["gender"] == "women"
    one_day = ed["class"].startswith("1.") or ed["class"] in ("CM", "CC")
    prologue = bool(ed["stages"]) and ed["stages"][0]["label"] == "Prologue"
    out = {}
    for st in ed["stages"]:
        day = date.fromisoformat(st["date"])
        want = None if one_day else _wanted_stage(st, prologue)
        hits = []
        for c in cands:
            if not day <= c["day"] <= day + timedelta(days=WINDOW_DAYS):
                continue
            mine = max((len(a) for a in aliases if a <= c["words"]), default=0)
            if not mine:
                continue
            # no women's word: still a women's race if the title names it more fully than any men's race
            # ("La Course by Le Tour de France" against the Tour de France)
            if c["women"] != women and not (women and mine > max((len(a) for a in men if a <= c["words"]), default=0)):
                continue
            if one_day:
                # a championships' road race and time trial share names: the time trial says so
                if c["stage"] is not None or c["tt"] != (st.get("type") in ("itt", "ttt")):
                    continue
            elif c["stage"] != want:
                continue
            hits.append(c)
        if hits:
            best = min(hits, key=lambda c: (c["rank"], c["kind"] != "highlights", c["foreign"], c["day"], c["id"]))
            out[str(st["n"])] = {"id": best["id"], "channel": best["channel"], "kind": best["kind"], "s": best["s"]}
    return out


def build(year: int, notes: list[str], write) -> int:
    """public/road/data/videos/<year>.json from the uploads we have; returns files written (0 or 1)."""
    cfg = load_config()
    races = config.load()
    for rid in list(cfg.get("names") or {}):
        if rid not in races:
            notes.append(f"videos.yaml: names for unknown race {rid}")
    uploads = {c["id"]: youtube.load(c["id"]) for c in cfg["channels"]}
    if absent := [c["name"] for c in cfg["channels"] if not uploads[c["id"]]]:
        # a match depends on every channel (the first listed wins), so without one leave the file as it is
        print(f"videos {year}: kept as they are (no uploads for {', '.join(absent)})")
        return 0
    since = max((d["since"] for d in uploads.values() if d["since"]), default="")
    path = DATA / "videos" / f"{year}.json"
    old = json.loads(path.read_text())["races"] if path.exists() else {}
    cands = candidates(cfg)
    men = [a for rid, v in races.items() if (rc := config.for_year(v, year)) and rc["gender"] == "men"
           for a in _aliases(rid, rc, cfg)]
    found, total, out = 0, 0, {}
    missing = []
    for f in sorted((DATA / "editions" / str(year)).glob("*.json")):
        ed = json.loads(f.read_text())
        if ed.get("upcoming"):
            continue
        rc = config.for_year(races[ed["race"]], year) if ed["race"] in races else None
        if not rc:
            continue
        got = match_edition(ed, rc, _aliases(ed["race"], rc, cfg), cands, men)
        kept = old.get(ed["race"], {})
        for st in ed["stages"]:  # raced before our uploads start
            n = str(st["n"])
            if st["date"] < since:
                got.pop(n, None)
                if n in kept:
                    got[n] = kept[n]
            elif n in got and n in kept and got[n]["s"] is None and got[n]["id"] == kept[n]["id"]:
                got[n]["s"] = kept[n]["s"]  # the weekly check knows every length
        for st in ed["stages"]:
            key = f"{ed['race']}/{year}/{st['n']}"
            if key in (cfg.get("overrides") or {}):
                vid = cfg["overrides"][key]
                if vid is None:
                    got.pop(str(st["n"]), None)
                else:
                    c = next((c for c in [*cands, *kept.values()] if c["id"] == vid), None)
                    got[str(st["n"])] = {"id": vid, "channel": c["channel"] if c else None,
                                         "kind": c["kind"] if c else "highlights", "s": c["s"] if c else None}
        total += len(ed["stages"])
        found += len(got)
        if len(got) < len(ed["stages"]):
            missing.append(f"{ed['race']}" + (f" ({len(ed['stages']) - len(got)} of {len(ed['stages'])})"
                                              if len(ed["stages"]) > 1 else ""))
        if got:
            out[ed["race"]] = dict(sorted(got.items(), key=lambda kv: int(kv[0])))
    used = {v["channel"] for r in out.values() for v in r.values()}
    doc = {"year": year, "channels": {c["id"]: c["short"] for c in cfg["channels"] if c["id"] in used},
           "races": dict(sorted(out.items()))}
    print(f"videos {year}: {found} of {total} races and stages")
    if missing:
        notes.append(f"videos {year}: none for {', '.join(missing[:20])}{' …' if len(missing) > 20 else ''}")
    return write(path, doc)


def update_channels(notes: list[str], since: str | None = None) -> None:
    """Ask the API for each channel's uploads since a date, or all of them (needs YOUTUBE_API_KEY)."""
    for ch in load_config()["channels"]:
        try:
            n = youtube.update(ch["id"], since)
            print(f"youtube {ch['name']}: {n} new uploads")
        except Exception as e:  # noqa: BLE001 - videos are an extra: keep the rest of the run going
            notes.append(f"youtube {ch['name']}: {e}")


def refresh(notes: list[str], write) -> int:
    """When it's due, look up every published video again: new lengths, and drop the ones that are gone or can't
    be watched in the UK any more. Returns files written."""
    if not ytapi.due(CHECKED):
        return 0
    docs = {p: json.loads(p.read_text()) for p in sorted((DATA / "videos").glob("*.json"))}
    ids = [v["id"] for d in docs.values() for r in d["races"].values() for v in r.values()]
    try:
        if not ytapi.available():
            raise RuntimeError("set YOUTUBE_API_KEY")
        found = ytapi.lookup(ids)
        lost = ytapi.gone(ids, found)
        blocked = {v for v in ids if v in found and not found[v]["uk"]}
    except Exception as e:  # noqa: BLE001 - the links we have still work: try again next run
        notes.append(f"published videos not re-checked: {e}")
        if late := ytapi.overdue(CHECKED):
            notes.append(late)
        return 0
    written = 0
    for path, doc in docs.items():
        races = {rid: {n: {**v, "s": found[v["id"]]["s"] or v["s"]} for n, v in r.items()
                       if v["id"] not in lost | blocked}
                 for rid, r in doc["races"].items()}
        races = {rid: r for rid, r in races.items() if r}
        used = {v["channel"] for r in races.values() for v in r.values()}
        written += write(path, {**doc, "channels": {c: n for c, n in doc["channels"].items() if c in used}, "races": races})
    ytapi.mark(CHECKED)
    print(f"videos: {len(set(ids))} checked, {len(lost)} gone from YouTube")
    if lost:
        notes.append(f"videos gone from YouTube, dropped: {', '.join(sorted(lost)[:10])}")
    for cid in {v["channel"] for d in docs.values() for r in d["races"].values() for v in r.values() if v["id"] in blocked}:
        youtube.mark_blocked(cid, blocked)  # so tomorrow's matching doesn't pick them again
    if blocked:
        notes.append(f"videos now blocked in the UK, dropped: {', '.join(sorted(blocked)[:10])}")
    return written
