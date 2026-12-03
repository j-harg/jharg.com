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


def render_ics(events: list[dict], cfg: dict, page_url: str, stamp: str) -> str:
    view_tz = ZoneInfo(cfg["display_tz"])
    series = cfg["series"]
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//jharg.com//cyclocross//EN",
             "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
             f"X-WR-CALNAME:Cyclocross {cfg['season']}",
             "X-WR-CALDESC:Cyclocross calendar from jharg.com/cx",
             "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H"]

    def desc(ev: dict) -> str:
        parts = [series[ev["series"]]["name"] + (f" — round {ev['round']}" if ev.get("round") else "")]
        b = ev.get("broadcast_uk")
        if b:
            parts.append(f"Watch (UK): {b['where']}" + ("" if b.get("confidence") == "confirmed" else " (check listings)"))
        if ev.get("broadcast_be"):
            parts.append("Belgium: " + ", ".join(ev["broadcast_be"]) + " (geo-locked)")
        timed = [r for r in ev["races"] if r["start_utc"]]
        if timed:
            parts.append("Start times (UK): " + "; ".join(
                f"{r['category']} {datetime.fromisoformat(r['start_utc'].replace('Z', '+00:00')).astimezone(view_tz):%H:%M}"
                for r in timed))
        if ev.get("note"):
            parts.append(ev["note"])
        for v in [v for v in ev.get("videos", []) if v["kind"] in ("highlights", "full_race")][:4]:
            label = {"highlights": "Highlights", "full_race": "Full race"}[v["kind"]]
            cat = "" if v["category"] in ("none", "mixed") else f" ({v['category']})"
            parts.append(f"{label}{cat}: {v['url']}")
        parts.append(page_url)
        return "\n".join(parts)

    for ev in events:
        if not ev["confirmed"]:
            continue
        timed = [r for r in ev["races"] if r["start_utc"]]
        base = [f"DTSTAMP:{stamp}", f"LOCATION:{_esc(ev['place'] + ', ' + ev['country'])}",
                f"DESCRIPTION:{_esc(desc(ev))}", f"URL:{page_url}"]
        if timed:
            for r in timed:
                start = datetime.fromisoformat(r["start_utc"].replace("Z", "+00:00"))
                end = start + timedelta(minutes=RACE_MINUTES)
                lines += ["BEGIN:VEVENT", f"UID:{ev['id']}-{slug(r['category'])}@jharg.com",
                          f"DTSTART:{start:%Y%m%dT%H%M%SZ}", f"DTEND:{end:%Y%m%dT%H%M%SZ}",
                          f"SUMMARY:{_esc(ev['name'] + ' — ' + r['category'])}", *base,
                          "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT30M",
                          f"DESCRIPTION:{_esc(ev['name'] + ' ' + r['category'] + ' in 30 min')}",
                          "END:VALARM", "END:VEVENT"]
        else:
            d1 = date.fromisoformat(ev["date"])
            d2 = date.fromisoformat(ev["end_date"]) + timedelta(days=1)
            lines += ["BEGIN:VEVENT", f"UID:{ev['id']}@jharg.com",
                      f"DTSTART;VALUE=DATE:{d1:%Y%m%d}", f"DTEND;VALUE=DATE:{d2:%Y%m%d}",
                      f"SUMMARY:{_esc(ev['name'])}", *base, "TRANSP:TRANSPARENT", "END:VEVENT"]
    lines.append("END:VCALENDAR")
    return "\r\n".join(_fold(l) for l in lines) + "\r\n"
