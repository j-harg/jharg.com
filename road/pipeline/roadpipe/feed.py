"""public/road/races.ics: every race in every season as an all-day event (a stage race spans its days).

As /cx/'s race-days feed: the place where calendar apps cut titles short comes last, nothing shows as busy,
and winners stay out (people watch the replay later). Each event's UID is "road-<race>-<year>@jharg.com", so
a race keeps its event as its dates, route or name change; people subscribe, so keep the URL and UIDs stable.
DTSTAMP is the season file's generated_at, so the feed only changes when the data does.
"""
from __future__ import annotations

import json
from datetime import date, timedelta
from pathlib import Path

from cxpipe.build import _esc, _fold

SITE = "https://jharg.com"
# IOC codes -> ISO letters, for flag emoji
ISO2 = {"AUS": "AU", "BEL": "BE", "CAN": "CA", "CHN": "CN", "DEN": "DK", "ESP": "ES", "FRA": "FR", "GBR": "GB",
        "GER": "DE", "ITA": "IT", "NED": "NL", "NOR": "NO", "POL": "PL", "RWA": "RW", "SLO": "SI", "SUI": "CH",
        "SWE": "SE", "UAE": "AE"}
TERRAIN = {"flat": "flat", "hilly": "hilly", "medium-mountain": "medium mountain", "mountain": "mountain",
           "itt": "time trial", "ttt": "team time trial"}
CLASS = {"1.UWT": "Men's WorldTour", "2.UWT": "Men's WorldTour", "1.WWT": "Women's WorldTour",
         "2.WWT": "Women's WorldTour", "CM": "World Championships", "CC": "European Championships"}


def _flag(e: dict) -> str:
    if e["class"] == "CM":
        return "🌈"
    if e["class"] == "CC":
        return "🇪🇺"
    iso = ISO2.get(e["country"])
    return "".join(chr(0x1F1E6 + ord(c) - ord("A")) for c in iso) if iso else "🚲"


def _day(iso: str) -> str:
    d = date.fromisoformat(iso)
    return f"{d:%a} {d.day} {d:%b}"


def watch_line(uk: dict) -> str:
    """"TNT Sports & HBO Max (check listings); highlights on Channel 5" """
    return uk["where"] + (" (check listings)" if uk["confidence"] == "likely" else "") + \
        (f"; {uk['free']}" if uk.get("free") else "")


def render(data: Path) -> str:
    index = json.loads((data / "seasons.json").read_text())
    # No years in the name: calendar apps take it once, when someone subscribes
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//jharg.com//road//EN", "CALSCALE:GREGORIAN",
             "METHOD:PUBLISH", "X-WR-CALNAME:Road races",
             "X-WR-CALDESC:Every men's and women's WorldTour race and the World and European Championships. "
             "From jharg.com/road",
             "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H"]
    for s in sorted(index["seasons"], key=lambda s: s["year"]):
        year = s["year"]
        season = json.loads((data / "seasons" / f"{year}.json").read_text())
        stamp = season["generated_at"].replace("-", "").replace(":", "")
        for e in season["editions"]:
            page = f"{SITE}/road/races/{e['race']}/{year}/"
            stage_race = e["class"].startswith("2.")
            title = f"{_flag(e)} {e['name']}"
            if stage_race and e["stages"]:
                title += f" · {e['stages']} stages"
            elif e.get("types") == ["itt"] and "time trial" not in e["name"].lower():
                title += " · time trial"
            if e.get("day_tbc"):
                title += " (day TBC)"
            desc = [" · ".join(x for x in (e.get("tier", "").capitalize(), CLASS.get(e["class"], e["class"])) if x)]
            if uk := e.get("uk"):  # races to come: where to watch in the UK (road/config/broadcast.yaml)
                desc.append(f"UK: {watch_line(uk)}")
            if stage_race:
                ed = json.loads((data / "editions" / str(year) / f"{e['race']}.json").read_text())
                for st in ed["stages"]:
                    where = f"{st['from']} – {st['to']}" if st.get("from") and st.get("to") and st["to"] != st["from"] \
                        else st.get("from") or ""
                    bits = [x for x in (where, f"{st['km']:g} km" if st.get("km") else "",
                                        TERRAIN.get(st.get("type") or "", "")) if x]
                    desc.append(f"{st['label'] or 'Stage ' + str(st['n'])}, {_day(st['date'])}" +
                                (f": {', '.join(bits)}" if bits else ""))
                if not ed["stages"]:
                    desc.append("Route not announced yet")
            if e.get("day_tbc"):
                desc.append("The day isn't set yet: these are the championships' dates")
            desc.append(page)
            d1 = date.fromisoformat(e["start"])
            d2 = date.fromisoformat(e["end"]) + timedelta(days=1)
            loc = e.get("venue") or ""
            lines += ["BEGIN:VEVENT", f"UID:road-{e['race']}-{year}@jharg.com", f"DTSTAMP:{stamp}",
                      f"DTSTART;VALUE=DATE:{d1:%Y%m%d}", f"DTEND;VALUE=DATE:{d2:%Y%m%d}",
                      f"SUMMARY:{_esc(title)}", *([f"LOCATION:{_esc(loc)}"] if loc else []),
                      f"DESCRIPTION:{_esc(chr(10).join(desc))}", f"URL:{page}", "TRANSP:TRANSPARENT", "END:VEVENT"]
    lines.append("END:VCALENDAR")
    return "\r\n".join(_fold(l) for l in lines) + "\r\n"


def write(data: Path, out: Path) -> bool:
    ics = render(data).encode()
    if out.exists() and out.read_bytes() == ics:
        return False
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(ics)
    return True
