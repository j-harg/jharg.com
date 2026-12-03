"""Collect videos from whitelisted YouTube channels.

Two ways in, no API key needed:
- Channel RSS feeds: each channel's latest 15 uploads. The main source, polled every run.
- Search results: used only to fill gaps (a finished race with no video yet, e.g. from before
  the pipeline existed). Only results from whitelisted channels are kept.

Everything seen goes into a persistent store (cx/state/videos.json), so each video is
classified once and RSS's 15-item window doesn't matter after the first sighting.
"""
from __future__ import annotations

import json
import re
import urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone

from . import net

NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015",
      "media": "http://search.yahoo.com/mrss/"}
BROWSER_UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/130 Safari/537.36")


def _video(vid: str, title: str, channel: dict, published: str, description: str = "",
           source: str = "rss", is_short: bool = False) -> dict:
    url = f"https://www.youtube.com/shorts/{vid}" if is_short else f"https://www.youtube.com/watch?v={vid}"
    return {"video_id": vid, "url": url, "title": title.strip(),
            "channel": channel["name"], "channel_id": channel["id"], "published": published,
            "description": description.strip()[:400], "source": source, "is_short": is_short}


def rss(channel: dict) -> list[dict]:
    xml = net.fetch(f"https://www.youtube.com/feeds/videos.xml?channel_id={channel['id']}")
    root = ET.fromstring(xml)
    out = []
    for e in root.findall("a:entry", NS):
        vid = e.findtext("yt:videoId", "", NS)
        desc = e.findtext("media:group/media:description", "", NS) or ""
        link = e.find("a:link[@rel='alternate']", NS)
        is_short = link is not None and "/shorts/" in link.get("href", "")
        out.append(_video(vid, e.findtext("a:title", "", NS), channel,
                          e.findtext("a:published", "", NS), desc, is_short=is_short))
    return out


_AGO = re.compile(r"(\d+)\s*(second|minute|hour|day|week|wk|month|mo|year|yr)", re.I)
_UNIT_DAYS = {"second": 0, "minute": 0, "hour": 0, "day": 1, "week": 7, "wk": 7,
              "month": 30, "mo": 30, "year": 365, "yr": 365}


def _approx_published(ago: str, now: datetime) -> tuple[str, int] | None:
    """'2 wk ago' / 'Streamed 3 days ago' -> (approximate ISO timestamp, uncertainty in days).

    "1 mo ago" means 30-59 days, so the uncertainty is one unit. Years get 0: a video a year
    old is last season's, and widening the window would only invite false matches.
    """
    m = _AGO.search(ago or "")
    if not m:
        return None
    n, unit = int(m.group(1)), m.group(2).lower()
    unit = next(k for k in _UNIT_DAYS if unit.startswith(k))
    days = _UNIT_DAYS[unit]
    ts = (now - timedelta(days=n * days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    return ts, (0 if days >= 365 else days)


def search(query: str, channels: list[dict]) -> list[dict]:
    """Scrape the YouTube search results page; keep whitelisted channels only."""
    import urllib.request

    url = "https://www.youtube.com/results?" + urllib.parse.urlencode({"search_query": query})
    req = urllib.request.Request(url, headers={"User-Agent": BROWSER_UA, "Accept-Language": "en-GB"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        page = resp.read().decode("utf-8", errors="replace")
    m = re.search(r"var ytInitialData = (\{.*?\});</script>", page, flags=re.S)
    if not m:
        raise RuntimeError("YouTube search page format changed (no ytInitialData)")
    data = json.loads(m.group(1))
    by_id = {c["id"]: c for c in channels}
    now = datetime.now(timezone.utc)
    out: list[dict] = []

    def walk(o):
        if isinstance(o, dict):
            v = o.get("videoRenderer")
            if v:
                # Owner may be one channel or a collaboration; check every listed owner.
                owners = re.findall(r'"browseId":\s*"(UC[\w-]{22})"', json.dumps(v.get("ownerText", {}))
                                    + json.dumps(v.get("longBylineText", {})))
                if not owners:
                    owners = re.findall(r'"browseId":\s*"(UC[\w-]{22})"', json.dumps(v))
                ch = next((by_id[c] for c in owners if c in by_id), None)
                if ch:
                    title = "".join(r.get("text", "") for r in v.get("title", {}).get("runs", []))
                    approx = _approx_published(v.get("publishedTimeText", {}).get("simpleText", ""), now)
                    if approx:
                        item = _video(v["videoId"], title, ch, approx[0], source="search")
                        item["published_uncertainty_days"] = approx[1]
                        length = v.get("lengthText", {}).get("simpleText", "")
                        if re.fullmatch(r"\d+(?::\d{2}){1,2}", length):
                            item["duration_s"] = sum(int(x) * 60 ** i for i, x in enumerate(reversed(length.split(":"))))
                        out.append(item)
                return
            for x in o.values():
                walk(x)
        elif isinstance(o, list):
            for x in o:
                walk(x)

    walk(data)
    return out
