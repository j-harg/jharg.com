"""Every upload of the channels in road/config/videos.yaml, from the YouTube Data API (YOUTUBE_API_KEY).

A channel's uploads playlist is read 50 videos a call (1 quota unit each, of 10,000 a day), newest first, until
a video already cached turns up; the first run reads the whole history. Durations come from videos.list, 50 a
call, for the uploads that look like race videos only. Cached in road/cache/youtube/<channel id>.json
(committed) as [id, published (UTC), title, duration in seconds or null], newest first, so matching runs
offline and later runs only ask about new uploads.
"""
from __future__ import annotations

import json
import os
import re
import time
import urllib.parse
import urllib.request

from . import CACHE

API = "https://www.googleapis.com/youtube/v3/"
DIR = CACHE / "youtube"
# titles worth knowing the length of: highlights and finales (in the languages the channels use)
RACE_VIDEO = re.compile(r"highlight|final k|last k|résumé|resume|samenvatting|sintesi|resumen|finale|stage|étape|"
                        r"tappa|etapa|race", re.I)


def _get(method: str, **params) -> dict:
    params["key"] = os.environ["YOUTUBE_API_KEY"]
    url = API + method + "?" + urllib.parse.urlencode(params)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code < 500 or attempt == 2:
                raise RuntimeError(f"YouTube API {method}: HTTP {e.code} {e.read()[:200]!r}") from None
            time.sleep(2 * (attempt + 1))
    raise AssertionError


def _seconds(iso: str) -> int | None:
    m = re.fullmatch(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", iso or "")
    if not m:
        return None
    d, h, mi, s = (int(x) if x else 0 for x in m.groups())
    return d * 86400 + h * 3600 + mi * 60 + s


def load(cid: str) -> list[list]:
    path = DIR / f"{cid}.json"
    return json.loads(path.read_text()) if path.exists() else []


def update(cid: str, notes: list[str]) -> int:
    """Add the channel's new uploads to its cache; returns how many were new."""
    have = load(cid)
    known = {v[0] for v in have}
    new: list[list] = []
    token = None
    playlist = "UU" + cid[2:]  # a channel's uploads playlist
    while True:
        doc = _get("playlistItems", part="snippet,contentDetails", playlistId=playlist, maxResults=50,
                   **({"pageToken": token} if token else {}))
        stop = False
        for it in doc.get("items", []):
            vid = it["contentDetails"]["videoId"]
            if vid in known:
                stop = True
                break
            title = it["snippet"]["title"]
            if title in ("Private video", "Deleted video"):
                continue
            new.append([vid, it["contentDetails"].get("videoPublishedAt") or it["snippet"]["publishedAt"], title, None])
        token = doc.get("nextPageToken")
        if stop or not token:
            break
    # lengths, for the ones that could be race videos
    want = [v for v in new if RACE_VIDEO.search(v[2])]
    for i in range(0, len(want), 50):
        chunk = want[i:i + 50]
        doc = _get("videos", part="contentDetails", id=",".join(v[0] for v in chunk), maxResults=50)
        lengths = {it["id"]: _seconds(it["contentDetails"].get("duration")) for it in doc.get("items", [])}
        for v in chunk:
            v[3] = lengths.get(v[0])
    if new:
        out = sorted(new + have, key=lambda v: v[1], reverse=True)
        DIR.mkdir(parents=True, exist_ok=True)
        (DIR / f"{cid}.json").write_text("[\n" + ",\n".join(json.dumps(v, ensure_ascii=False) for v in out) + "\n]\n")
    return len(new)
