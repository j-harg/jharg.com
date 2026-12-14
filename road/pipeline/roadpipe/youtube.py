"""Uploads of the channels in road/config/videos.yaml, from the YouTube Data API (cxpipe/ytapi.py, YOUTUBE_API_KEY).

A channel's uploads playlist is read 50 videos a call (1 quota unit each, of 10,000 a day), newest first, back to
`since` (the daily update: a few weeks) or to the start (all the channels: about 1,500 units). Durations come from
videos.list, 50 a call, for the uploads that look like race videos only.

Kept in road/cache/youtube/<channel id>.json so matching can be rerun offline. That folder is gitignored and a file
is thrown away KEEP_DAYS after it was first read: YouTube's API policies don't allow its data to be passed on, or
kept past 30 days without a refresh. What we publish is the video each race was matched to (videos.py).
    {"fetched": "2026-12-06", "since": "2026-11-15" or null,
     "videos": [[id, published (UTC), title, seconds or null, watchable in the UK: true, false or null], ...]}
The UK one comes with the length: some channels block a video in the UK, where the site's readers are.
"""
from __future__ import annotations

import json
import re
from datetime import date

from . import CACHE
from cxpipe import ytapi

DIR = CACHE / "youtube"
KEEP_DAYS = 28
# titles worth knowing the length of: highlights and finales (in the languages the channels use)
RACE_VIDEO = re.compile(r"highlight|final k|last k|résumé|resume|samenvatting|sintesi|resumen|finale|stage|étape|"
                        r"tappa|etapa|race", re.I)


def load(cid: str) -> dict | None:
    """The channel's kept uploads, or None if there are none or they're too old to keep (then they're deleted)."""
    path = DIR / f"{cid}.json"
    if not path.exists():
        return None
    doc = json.loads(path.read_text())
    if not isinstance(doc, dict) or (date.today() - date.fromisoformat(doc["fetched"])).days >= KEEP_DAYS:
        path.unlink()
        return None
    return doc


def covers(doc: dict | None, since: str | None) -> bool:
    return doc is not None and (doc["since"] is None or (since is not None and doc["since"] <= since))


def update(cid: str, since: str | None = None) -> int:
    """Read the channel's uploads since an ISO date (None: all of them), or just the new ones if the kept file
    already goes back that far. Returns how many were new."""
    doc = load(cid)
    if not covers(doc, since):
        doc = {"fetched": date.today().isoformat(), "since": since, "videos": []}
    known = {v[0] for v in doc["videos"]}
    new: list[list] = []
    token = None
    playlist = "UU" + cid[2:]  # a channel's uploads playlist
    while True:
        res = ytapi.get("playlistItems", part="snippet,contentDetails", playlistId=playlist, maxResults=50,
                        **({"pageToken": token} if token else {}))
        stop, in_range = False, False
        for it in res.get("items", []):
            vid = it["contentDetails"]["videoId"]
            if vid in known:
                stop = True
                break
            title = it["snippet"]["title"]
            if title in ("Private video", "Deleted video"):
                continue
            published = it["contentDetails"].get("videoPublishedAt") or it["snippet"]["publishedAt"]
            if since and not known and published[:10] < since:
                continue  # the playlist isn't strictly by date: stop after a whole page of older ones
            in_range = True
            new.append([vid, published, title, None, None])
        token = res.get("nextPageToken")
        if stop or not token or not in_range:
            break
    # lengths, and whether they can be watched in the UK, for the ones that could be race videos
    want = [v for v in new if RACE_VIDEO.search(v[2])]
    lengths = ytapi.lookup([v[0] for v in want])
    for v in want:
        v[3], v[4] = lengths.get(v[0], {}).get("s"), lengths.get(v[0], {}).get("uk")
    doc["videos"] = sorted(new + doc["videos"], key=lambda v: v[1], reverse=True)
    _save(cid, doc)
    return len(new)


def _save(cid: str, doc: dict) -> None:
    DIR.mkdir(parents=True, exist_ok=True)
    (DIR / f"{cid}.json").write_text(
        f'{{"fetched": {json.dumps(doc["fetched"])}, "since": {json.dumps(doc["since"])}, "videos": [\n'
        + ",\n".join(json.dumps(v, ensure_ascii=False) for v in doc["videos"]) + "\n]}\n")


def mark_blocked(cid: str, ids: set[str]) -> None:
    """Note in the kept uploads that these can't be watched in the UK, so matching passes them over."""
    if not ids or not (doc := load(cid)):
        return
    for v in doc["videos"]:
        if v[0] in ids:
            v[3:] = [v[3], False]
    _save(cid, doc)
