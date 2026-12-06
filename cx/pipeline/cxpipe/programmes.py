"""Race programmes: each race's start times, from its organiser's own site.

`programmes` in season.yaml says where to look for each series: a calendar page that links to every round
(World Cup, Superprestige, HG Cross), or a page per race (X²O, whose races each have their own site). Their terms
were read in December 2026 and cover tickets and entries only, and their robots.txt files allow these pages. Check
both before adding a site, and go gently: a page is read once a day at most in the fortnight before its race, once
a week before that, and once afterwards if its times were never found.

What was read is kept in cx/state/programmes.json ({event_id: {url, checked, times: {category: local HH:MM}}}), so
a page that's emptied after the race, or can't be read today, loses nothing. A programme counts only if it's for
the race's own date and has both elite races. An `overrides` entry in season.yaml wins over it.
"""
from __future__ import annotations

import html
import json
import re
import time
from datetime import date
from pathlib import Path
from urllib.parse import urljoin, urlparse
from zoneinfo import ZoneInfo

from . import net

STATE = Path(__file__).resolve().parents[2] / "state" / "programmes.json"
ELITE = ("Elite Women", "Elite Men")
ORDER = ("Elite Women", "Elite Men", "U23 Women", "U23 Men", "Junior Women", "Junior Men")
DAILY_WITHIN = 14   # days before a race when its page is read daily; weekly before that
WARN_WITHIN = 3     # a race this close with no elite times needs a person

MONTHS = {m: i % 12 + 1 for i, m in enumerate(
    "january february march april may june july august september october november december "
    "januari februari maart april mei juni juli augustus september oktober november december".split())}
DATE = re.compile(rf"\b(\d{{1,2}})\s+({'|'.join(MONTHS)})\s+(20\d\d)\b", re.I)
SHORT_DATE = re.compile(r"\b(\d\d)[/.](\d\d)[/.](?:20)?(\d\d)\b")
TIME = re.compile(r"^(\d{1,2})\s?[u:.h]\s?(\d\d)\b(?:\s*uur\b)?\s*[:–-]?\s*(.*)$", re.I)
# Things on a programme that aren't one of our races: youth, masters, para, side events
NOT_OURS = re.compile(r"(?i)no world cup|u-?1[57]|nieuweling|aspirant|master|amateur|g-sport|jeugd|opening|vip|turbo|sterren")


# ---------------------------------------------------------------- reading a page

def lines(page: str) -> list[str]:
    """The page's text, a line per block element (so '<b>11u00</b>: Vrouwen' stays together)."""
    body = re.sub(r"(?is)<head\b.*?</head>|<(script|style)\b.*?</\1>|<!--.*?-->", "", page)
    body = re.sub(r"(?i)</?(?:p|div|li|ul|ol|br|h\d|tr|td|section|article|header|footer)\b[^>]*>", "\n", re.sub(r"\s+", " ", body))
    text = html.unescape(re.sub(r"<[^>]+>", "", body))
    return [s for s in (re.sub(r"\s+", " ", raw).strip() for raw in text.split("\n")) if s]


def categories(label: str) -> list[str]:
    """'Mannen & vrouwen junioren' -> both junior races; 'Masters B' -> none."""
    if NOT_OURS.search(label) or re.search(r"(?i)\(\s*(?:aansluitend|followed|after)", label):
        return []  # 'Junioren dames (aansluitend na junioren mannen)': they start later, at no given time
    label = re.split(r"(?i)\+|aansluitend|followed by", label)[0]  # only the first of two starts has this time
    kind = next((k for k, pat in (("Elite", r"\belite\b"), ("U23", r"\bu-?23\b|\bbeloften\b"),
                                  ("Junior", r"\bu-?19\b|\bjunior(?:en|s)?\b")) if re.search(pat, label, re.I)), None)
    who = [g for g, pat in (("Women", r"\b(?:women|vrouwen|dames)\b"), ("Men", r"\b(?:men|mannen|heren)\b"))
           if re.search(pat, label, re.I)]
    return [f"{kind} {g}" for g in who] if kind else []


def _entries(text: list[str], day: str) -> list[tuple[str, str]]:
    """(HH:MM, label) for each line of a programme on `day`. Handles '13u45: Elite dames', a list of times followed
    by a list of races, and Flanders Classics' race, then time."""
    out: list[tuple[str, str]] = []
    if "Programme" in text:  # Flanders Classics: 'Programme', then 'Women Elite', '13:40', ...
        block = text[len(text) - text[::-1].index("Programme"):]
        for label, t in zip(block[::2], block[1::2]):
            m = TIME.match(t)
            if not m or m.group(3):
                break
            out.append((f"{int(m.group(1)):02d}:{m.group(2)}", label))
        return out
    on, waiting = None, []
    for s in text:
        d = DATE.search(s)
        if d:
            on, waiting = _iso(d), []
            continue
        if on not in (None, day):
            continue  # another day of the same weekend
        m = TIME.match(s)
        if m and m.group(3):
            out.append((f"{int(m.group(1)):02d}:{m.group(2)}", m.group(3)))
            waiting = []
        elif m:
            waiting.append(f"{int(m.group(1)):02d}:{m.group(2)}")
        elif waiting:
            out.append((waiting.pop(0), s))
    return out


def _iso(m: re.Match) -> str:
    return f"{m.group(3)}-{MONTHS[m.group(2).lower()]:02d}-{int(m.group(1)):02d}"


def parse(page: str, day: str) -> dict[str, str]:
    """{category: local start time} for the race on `day`. Raises ValueError, saying why, if the page has no
    programme that can be trusted."""
    text = lines(page)
    dates = {_iso(m) for m in DATE.finditer(" ".join(text))}
    if day not in dates:
        # some programme pages give no date: then it has to have been edited this season
        y = int(day[:4]) - (day[5:7] < "07")
        edited = re.search(r'article:modified_time" content="(\d{4}-\d\d-\d\d)', page)
        if dates or not edited or edited.group(1) < f"{y}-07-01":
            raise ValueError(f"isn't for {day}" + (f" (it mentions {', '.join(sorted(dates)[:3])})" if dates else ""))
    times: dict[str, str] = {}
    for t, label in _entries(text, day):
        for cat in categories(label):
            if times.setdefault(cat, t) != t:
                raise ValueError(f"has two times for {cat}")
    if not all(c in times for c in ELITE):
        raise ValueError("has no elite start times")
    if not all("08:00" <= t <= "21:30" for t in times.values()):
        raise ValueError(f"has unlikely times: {times}")
    return times


def links(page: str, base: str) -> dict[str, str]:
    """{ISO date: race page} from a series' calendar page: the first link on the same site after each date."""
    body = page[page.find("<body"):]
    marks = list(SHORT_DATE.finditer(body))
    out: dict[str, str] = {}
    for m, after in zip(marks, [*(n.start() for n in marks[1:]), len(body)]):
        for href in re.findall(r'<a\b[^>]*\bhref="([^"#]+)"', body[m.end():after]):
            url = urljoin(base, html.unescape(href))
            if urlparse(url).hostname == urlparse(base).hostname:
                out.setdefault(f"20{m.group(3)}-{m.group(2)}-{m.group(1)}", url)
                break
    return out


# ---------------------------------------------------------------- the season's races

def load() -> dict[str, dict]:
    return json.loads(STATE.read_text()) if STATE.exists() else {}


def _due(ev: dict, known: dict, today: date, force: bool) -> bool:
    days = (date.fromisoformat(ev["date"]) - today).days
    checked = known.get("checked")
    if days < 0:  # run already: one look, if its times were never found
        return not known.get("times") and (not checked or checked <= ev["date"])
    if not checked or force:
        return True
    return (today - date.fromisoformat(checked)).days >= (1 if days <= DAILY_WITHIN else 7)


def update(cfg: dict, events: list[dict], notes: list[str], force: bool = False) -> int:
    """Read the programmes that are due; returns how many pages were read."""
    state, today, n = load(), date.today(), 0
    calendars: dict[str, dict[str, str]] = {}

    def get(url: str) -> str:
        time.sleep(1)  # someone else's website: go slowly
        return net.fetch(url, retries=2)

    for ev in events:
        where = cfg["programmes"].get(ev["series"])
        known = state.get(ev["id"], {})
        if not where or not _due(ev, known, today, force):
            continue
        url = None
        try:
            if "calendar" in where:
                cal = where["calendar"]
                if cal not in calendars:
                    calendars[cal] = {}  # tried: a site that's down is asked once a run
                    calendars[cal] = links(get(cal), cal)
                url = calendars[cal].get(ev["date"]) or known.get("url")
            else:
                url = where["races"].get(ev["name"])
            if not url:
                continue
            page = get(url)
            n += 1
            times = parse(page, ev["date"])
        except ValueError as e:
            times = None
            if ev["date"] >= today.isoformat():
                notes.append(f"programme for {ev['id']}: {url} {e}")
        except Exception as e:  # noqa: BLE001 - a site being down isn't news until a race is close (see apply)
            notes.append(f"programme for {ev['id']} couldn't be read: {e}")
            if ev["date"] < today.isoformat():  # run already: that was its one look
                state[ev["id"]] = {"url": url, "times": None, **known, "checked": today.isoformat()}
            continue
        old = known.get("times")
        if times and old and times != old:
            moved = [f"{c} {old.get(c, '–')} → {times.get(c, '–')}" for c in ORDER if old.get(c) != times.get(c)]
            notes.append(f"start times changed for {ev['id']}: {', '.join(moved)} ({url})")
        state[ev["id"]] = {"url": url, "checked": today.isoformat(),
                           "times": {c: (times or old)[c] for c in ORDER if c in (times or old)} if times or old else None}
    text = json.dumps(dict(sorted(state.items())), indent=1, ensure_ascii=False) + "\n"
    if not STATE.exists() or STATE.read_text() != text:
        STATE.parent.mkdir(parents=True, exist_ok=True)
        STATE.write_text(text)
    return n


def apply(events: list[dict]) -> None:
    """Put the programmes' times on the events, adding the support races they list."""
    from .build import _utc
    state = load()
    for ev in events:
        known = state.get(ev["id"]) or {}
        if not known.get("times"):
            continue
        races = {r["category"]: r for r in ev["races"]}
        for cat, t in known["times"].items():
            race = races.setdefault(cat, {"category": cat, "start_utc": None, "time_source": None})
            if not race["start_utc"]:  # else an override has set it
                race["start_utc"], race["time_source"] = _utc(ev["date"], t, ZoneInfo(ev["tz"])), known["url"]
        ev["races"] = [races[c] for c in ORDER if c in races]
        ev["categories_confirmed"] = True


def missing(cfg: dict, events: list[dict], warnings: list[str]) -> None:
    """Warn about a race in the next few days that still has no elite start times (run after starttimes.apply)."""
    for ev in events:
        days = (date.fromisoformat(ev["date"]) - date.today()).days
        if ev["series"] in cfg["programmes"] and 0 <= days <= WARN_WITHIN \
                and not all(r["start_utc"] for r in ev["races"] if r["category"] in ELITE):
            warnings.append(f"{ev['id']} is in {days} days and has no elite start times: add them to `overrides` in "
                            "season.yaml, from the organiser's site")
