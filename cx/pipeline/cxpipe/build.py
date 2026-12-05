"""Merge source rows into one event list, and render the ICS feed."""
from __future__ import annotations

import re
import unicodedata
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

COUNTRY_TZ = {"BEL": "Europe/Brussels", "NED": "Europe/Amsterdam", "CZE": "Europe/Prague",
              "GBR": "Europe/London", "FRA": "Europe/Paris", "ESP": "Europe/Madrid",
              "ITA": "Europe/Rome", "LUX": "Europe/Luxembourg", "GER": "Europe/Berlin",
              "SUI": "Europe/Zurich", "IRL": "Europe/Dublin", "USA": "America/Chicago",
              "DEN": "Europe/Copenhagen", "POL": "Europe/Warsaw"}
BELGIAN_CLOCK = ZoneInfo("Europe/Brussels")
RACE_MINUTES = 75  # elite race ~60 min plus a little either side


def slug(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def _utc(day: str, hhmm: str, tz: ZoneInfo) -> str:
    h, m = (int(x) for x in hhmm.split(":"))
    y, mo, d = (int(x) for x in day.split("-"))
    return datetime(y, mo, d, h, m, tzinfo=tz).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _group_multiday(rows: list[dict]) -> list[dict]:
    """Merge consecutive-day rows of the same competition at the same place (championships)."""
    out: list[dict] = []
    for r in sorted(rows, key=lambda r: r["date"]):
        prev = out[-1] if out else None
        if (prev and prev["competition"] == r["competition"] and prev["place"] == r["place"]
                and date.fromisoformat(r["date"]) - date.fromisoformat(prev.get("end_date", prev["date"]))
                == timedelta(days=1)):
            prev["end_date"] = r["date"]
            continue
        out.append(dict(r))
    return out


def build_events(cfg: dict, sporza_rows: list[dict], wc_rows: list[dict], nt_rows: list[dict]) -> list[dict]:
    series_by_sporza = {v["sporza"]: k for k, v in cfg["series"].items() if v.get("sporza")}
    champs = cfg["championships"]
    cats = cfg["categories"]
    bc = cfg["broadcast_uk"]
    wc_by_date = {r["date"]: r for r in wc_rows}
    events: list[dict] = []

    for r in _group_multiday(sporza_rows):
        comp = r["competition"]
        if comp in series_by_sporza:
            series = series_by_sporza[comp]
            short = cfg["series"][series]["short"]
            name = r.get("race_name") if series in ("x2o", "hg") and r.get("race_name") else f"{short} {r['place']}"
            if series == "hg" and r.get("race_name") and r["race_name"] in (r["place_nl"], r["place"]):
                name = f"HG Cross {r['place']}"
            categories, cat_known = cats["elite"], False
            if series == "wc" and r["date"] in wc_by_date:
                categories = cats["all"] if wc_by_date[r["date"]]["categories"] == "All" else cats["elite"]
                cat_known = True
            broadcast = bc.get(series)
        elif comp in champs:
            series, name = "champs", champs[comp]["name"]
            categories, cat_known = cats["championship"], True
            broadcast = bc.get("worlds") if comp == "WK" else bc.get("champs")
        else:
            continue  # one-off races not in a followed series

        tz = ZoneInfo(COUNTRY_TZ.get(r["country"], "Europe/Brussels"))
        races = []
        for cat in categories:
            t = r.get("times_be", {}).get(cat)
            races.append({
                "category": cat,
                "start_utc": _utc(r["date"], t, BELGIAN_CLOCK) if t else None,
                "time_source": "Sporza (Belgian time)" if t else None,
            })
        wc = wc_by_date.get(r["date"]) if series == "wc" else None
        ev = {
            "id": f"{r['date']}-{series}-{slug(r['place'])}",
            "date": r["date"],
            "end_date": r.get("end_date", r["date"]),
            "series": series,
            "name": name,
            "place": r["place"],
            "country": r["country"],
            "tz": str(tz),
            "round": wc["round"] if wc else None,
            "categories_confirmed": cat_known,
            "races": races,
            "winners": r.get("winners", {}),
            "broadcast_uk": broadcast,
            "broadcast_be": r.get("live_be", []),
            "confirmed": True,
            "note": None,
        }
        events.append(ev)

    # Number series rounds by date where no source gives a round number
    for s in ("sp", "x2o", "hg"):
        for i, ev in enumerate(sorted((e for e in events if e["series"] == s), key=lambda e: e["date"]), 1):
            ev["round"] = i

    for r in nt_rows:
        tz = ZoneInfo("Europe/London")
        winners = {"Elite Men": r["winner_men"]} if r.get("winner_men") else {}
        events.append({
            "id": f"{r['date']}-nt-{slug(r['place'])}",
            "date": r["date"], "end_date": r["end_date"], "series": "nt",
            "name": f"National Trophy {r['place']}", "place": r["place"], "country": "GBR",
            "tz": str(tz), "round": r["round"], "categories_confirmed": False,
            "races": [{"category": c, "start_utc": None, "time_source": None} for c in cats["all"]],
            "winners": winners, "broadcast_uk": bc.get("nt"), "broadcast_be": [],
            "confirmed": True, "note": None,
        })

    for x in cfg.get("extra_events", []):
        country = x.get("country", "GBR")
        events.append({
            "id": f"{x['date']}-{x['series']}-{slug(x['name'])}",
            "date": x["date"], "end_date": x.get("end_date", x["date"]), "series": x["series"],
            "name": x["name"], "place": x.get("place", "TBC"), "country": country,
            "tz": COUNTRY_TZ.get(country, "Europe/London"), "round": None,
            "categories_confirmed": False,
            "races": [{"category": c, "start_utc": None, "time_source": None}
                      for c in cats[x.get("categories", "elite")]],
            "winners": {}, "broadcast_uk": bc.get(x["series"]), "broadcast_be": [],
            "confirmed": bool(x.get("confirmed", False)), "note": x.get("note"),
        })

    for eid, ov in (cfg.get("overrides") or {}).items():
        ev = next((e for e in events if e["id"] == eid), None)
        if ev is None:
            continue
        for cat, hhmm in (ov.get("times_local") or {}).items():
            for race in ev["races"]:
                if race["category"] == cat:
                    race["start_utc"] = _utc(ev["date"], hhmm, ZoneInfo(ev["tz"]))
                    race["time_source"] = ov.get("time_source", "override")
        if ov.get("note"):
            ev["note"] = ov["note"]

    events.sort(key=lambda e: (e["date"], e["series"], e["name"]))
    ids = [e["id"] for e in events]
    dupes = {i for i in ids if ids.count(i) > 1}
    if dupes:
        raise RuntimeError(f"duplicate event ids: {sorted(dupes)}")
    return events


# ---------------------------------------------------------------- ICS


def _esc(s: str) -> str:
    return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def _fold(line: str) -> str:
    """RFC 5545 line folding at 75 octets."""
    b = line.encode()
    if len(b) <= 75:
        return line
    parts, cur = [], b""
    for ch in line:
        e = ch.encode()
        if len(cur) + len(e) > (75 if not parts else 74):
            parts.append(cur.decode())
            cur = b""
        cur += e
    parts.append(cur.decode())
    return "\r\n ".join(parts)


ELITE = ("Elite Women", "Elite Men")
# IOC codes (ours) -> ISO letters, for flag emoji
ISO2 = {"BEL": "BE", "NED": "NL", "CZE": "CZ", "GBR": "GB", "FRA": "FR", "ESP": "ES", "ITA": "IT", "LUX": "LU",
        "GER": "DE", "SUI": "CH", "IRL": "IE", "USA": "US", "DEN": "DK", "POL": "PL"}
WATCH = ("highlights", "full_race")


def _flag(country: str) -> str:
    iso = ISO2.get(country)
    return "".join(chr(0x1F1E6 + ord(c) - ord("A")) for c in iso) if iso else "🚲"


def _title(ev: dict, series: dict) -> tuple[str, str]:
    """(mark, title) for an event: 'Overijse · Superprestige', 'Benidorm · World Cup R7', 'Worlds · Ostend'.
    The place comes first because calendar apps cut titles short."""
    s, name, place = ev["series"], ev["name"], ev["place"]
    if s == "champs":
        if "World" in name:
            return "🌈", f"Worlds · {place}"
        if "European" in name:
            return "🇪🇺", f"Europeans · {place}"
        return _flag(ev["country"]), f"Nationals · {place}"
    short = series[s]["short"]
    head = place if name.startswith(short) or name.endswith(place) else name  # X²O races go by their own names
    label = f"{short} R{ev['round']}" if s in ("wc", "nt") and ev.get("round") else short
    return ("🏆" if s == "wc" else _flag(ev["country"])), f"{head} · {label}"


def _start(r: dict) -> datetime:
    return datetime.fromisoformat(r["start_utc"].replace("Z", "+00:00"))


def _timed(ev: dict, elite_only: bool = False) -> list[dict]:
    return sorted((r for r in ev["races"] if r["start_utc"] and (r["category"] in ELITE or not elite_only)), key=_start)


def _clock(r: dict, tz: ZoneInfo, ev: dict) -> str:
    """'15:10', or 'Sun 15:10' for a race at an event over several days."""
    t = _start(r).astimezone(tz)
    return f"{t:%a %H:%M}" if ev["end_date"] != ev["date"] else f"{t:%H:%M}"


def _has_video(ev: dict, category: str | None = None) -> bool:
    return any(v["kind"] in WATCH and (category is None or v["category"] == category) for v in ev.get("videos", []))


def render_ics(events: list[dict], cfg: dict, page_url: str, stamp: str, kind: str = "days",
               past: list[dict] | None = None) -> str:
    """The calendar feeds. kind="days" (races.ics): one all-day event per race, the elite start times in its
    title once they're known, and every past season's races too (`past`: the season files, each with its own
    series names; an event keeps its UID when its season is archived). kind="times" (start-times.ics): this
    season's elite races with known start times as time blocks, with a reminder. Neither shows as busy.
    Winners stay out of both (people watch the replay later)."""
    view_tz = ZoneInfo(cfg["display_tz"])
    site = page_url.split("/cx/")[0]
    today = datetime.now(timezone.utc).date().isoformat()
    # No season in the names: Google and Apple take a calendar's name once, when someone subscribes, and the
    # feeds carry on from one season to the next
    head = {"days": ("Cyclocross race days", "Every cyclocross race day since 2018–19, with the UK start times. "
                                              "From jharg.com/cx"),
            "times": ("Cyclocross start times", "The elite cyclocross races as time blocks. From jharg.com/cx")}[kind]
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//jharg.com//cyclocross//EN",
             "CALSCALE:GREGORIAN", "METHOD:PUBLISH", f"X-WR-CALNAME:{head[0]}", f"X-WR-CALDESC:{head[1]}",
             "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H"]

    def desc(ev: dict, mark: str, series: dict, page_url: str) -> str:
        parts = [f"{mark} {series[ev['series']]['name']}" + (f" — round {ev['round']}" if ev.get("round") else "")]
        timed = _timed(ev)
        if timed:
            parts.append("⏱ Start times (UK): " + " · ".join(f"{r['category']} {_clock(r, view_tz, ev)}" for r in timed))
        elif ev["end_date"] >= today:
            parts.append("⏱ Start times: not out yet")
        b = ev.get("broadcast_uk")
        if b:
            unsure = b.get("confidence") != "confirmed" and not b["where"].lower().startswith("check")
            parts.append(f"📺 UK: {b['where']}" + (" (check listings)" if unsure else ""))
        if ev.get("broadcast_be"):
            parts.append("🇧🇪 Belgium: " + ", ".join(ev["broadcast_be"]) + " (geo-locked)")
        if ev.get("note"):
            parts.append(f"📝 {ev['note']}")
        seen = set()
        for v in ev.get("videos", []):
            key = (v["kind"], v["category"])
            if v["kind"] not in WATCH or key in seen:
                continue
            seen.add(key)
            cat = "" if v["category"] in ("none", "mixed") else f" ({v['category']})"
            parts.append(f"🎬 {'Highlights' if v['kind'] == 'highlights' else 'Full race'}{cat}: {v['url']}")
        if ev.get("results"):
            parts.append(f"📊 Results: {site}{ev['results']['page']}")
        parts.append(page_url)
        return "\n".join(parts)

    # (event, its season's series names, its season's page): past seasons first, oldest first, then this one
    rows = [(ev, doc["series"], f"{site}/cx/{doc['season']}/")
            for doc in sorted(past or [], key=lambda d: d["season"]) if kind == "days" for ev in doc["events"]]
    rows += [(ev, cfg["series"], page_url) for ev in events]
    for ev, series, season_url in rows:
        if not ev["confirmed"]:
            continue
        mark, title = _title(ev, series)
        url = f"{site}{ev['results']['page']}" if ev.get("results") else season_url
        base = [f"DTSTAMP:{stamp}", f"LOCATION:{_esc(ev['place'] + ', ' + ev['country'])}",
                f"DESCRIPTION:{_esc(desc(ev, mark, series, season_url))}", f"URL:{url}", "TRANSP:TRANSPARENT"]
        if kind == "days":
            elite = _timed(ev, elite_only=True)
            times = " ".join(f"{r['category'].split()[-1][0]} {_clock(r, view_tz, ev)}" for r in elite)
            summary = f"{mark} {title}" + (f" · {times}" if times else "") + (" ▶️" if _has_video(ev) else "")
            d1 = date.fromisoformat(ev["date"])
            d2 = date.fromisoformat(ev["end_date"]) + timedelta(days=1)
            lines += ["BEGIN:VEVENT", f"UID:{ev['id']}@jharg.com",
                      f"DTSTART;VALUE=DATE:{d1:%Y%m%d}", f"DTEND;VALUE=DATE:{d2:%Y%m%d}",
                      f"SUMMARY:{_esc(summary)}", *base, "END:VEVENT"]
            continue
        place = title.split(" · ")[0] if ev["series"] != "champs" else title
        for r in _timed(ev, elite_only=True):
            start = _start(r)
            end = start + timedelta(minutes=RACE_MINUTES)
            summary = f"{mark} {place} · {r['category']}" + (" ▶️" if _has_video(ev, r["category"]) else "")
            lines += ["BEGIN:VEVENT", f"UID:{ev['id']}-{slug(r['category'])}@jharg.com",
                      f"DTSTART:{start:%Y%m%dT%H%M%SZ}", f"DTEND:{end:%Y%m%dT%H%M%SZ}",
                      f"SUMMARY:{_esc(summary)}", *base,
                      "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT30M",
                      f"DESCRIPTION:{_esc(place + ' ' + r['category'] + ' in 30 minutes')}",
                      "END:VALARM", "END:VEVENT"]
    lines.append("END:VCALENDAR")
    return "\r\n".join(_fold(l) for l in lines) + "\r\n"
