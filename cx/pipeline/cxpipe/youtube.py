"""Collect videos from whitelisted YouTube channels.

Two ways in:
- Channel RSS feeds: each channel's latest 15 uploads, no key needed. The main source, polled every run. When a
  feed fails (YouTube sometimes answers 503 for hours), the same 15 come from the Data API instead (uploads()).
- The YouTube Data API's search (ytapi.py, YOUTUBE_API_KEY): used only to fill gaps (a finished race with no
  video yet, e.g. from before the pipeline existed). Only results from whitelisted channels are kept.

Everything seen goes into a store (cx/state/videos.json), so each video is classified once and RSS's
15-item window doesn't matter after the first sighting. Stored videos are re-checked weekly (videos.refresh).
"""
from __future__ import annotations

import xml.etree.ElementTree as ET

from . import net, ytapi

NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015",
      "media": "http://search.yahoo.com/mrss/"}


def _video(vid: str, title: str, channel: dict, published: str, description: str = "",
           source: str = "rss", is_short: bool | None = False) -> dict:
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


def uploads(channel: dict, n: int = 15) -> list[dict]:
    """A channel's latest uploads from the Data API (its uploads playlist, 1 quota unit, plus 1 for lengths)."""
    playlist = "UU" + channel["id"][2:]
    res = ytapi.get("playlistItems", part="contentDetails", playlistId=playlist, maxResults=n)
    ids = [it["contentDetails"]["videoId"] for it in res.get("items", [])]
    out = []
    for vid, v in ytapi.lookup(ids).items():
        # the API doesn't say which are Shorts: left unknown, for the feed to fill in when it's back (videos._add)
        item = _video(vid, v["title"], channel, v["published"], v["description"], source="api", is_short=None)
        if v["s"]:
            item["duration_s"] = v["s"]
        out.append(item)
    return out


def search(query: str, channels: list[dict], *, after: str | None = None, before: str | None = None) -> list[dict]:
    """Search YouTube (100 quota units, plus 1 for dates and lengths); keep whitelisted channels only.
    after, before: ISO dates the upload must fall between. With one channel, only it is searched."""
    params = {"part": "snippet", "type": "video", "maxResults": 50, "q": query}
    if len(channels) == 1:
        params["channelId"] = channels[0]["id"]
    if after:
        params["publishedAfter"] = f"{after}T00:00:00Z"
    if before:
        params["publishedBefore"] = f"{before}T00:00:00Z"
    by_id = {c["id"]: c for c in channels}
    ids = [it["id"]["videoId"] for it in ytapi.get("search", **params).get("items", [])
           if it["snippet"]["channelId"] in by_id]
    out = []
    for vid, v in ytapi.lookup(ids).items():
        item = _video(vid, v["title"], by_id[v["channel_id"]], v["published"], v["description"], source="search")
        if v["s"]:
            item["duration_s"] = v["s"]
        out.append(item)
    return out
