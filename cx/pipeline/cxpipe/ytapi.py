"""The YouTube Data API, for /cx/ and /road/ (YOUTUBE_API_KEY; 10,000 quota units a day).

The only way the pipelines look anything up on YouTube, apart from the channels' RSS feeds: its terms don't allow
reading its web pages with a script. Its API policies (developers.google.com/youtube/terms/developer-policies,
III.E.4) let us keep what the API returns for 30 days, then it has to be refreshed or deleted. So every stored
video is looked up again each REFRESH_DAYS (`due`, `mark`, `lookup`): a changed title or length is updated, and
one that's been deleted or made private is dropped.
"""
from __future__ import annotations

import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

API = "https://www.googleapis.com/youtube/v3/"
REFRESH_DAYS = 7
MAX_DAYS = 30  # the policy's limit


def available() -> bool:
    return bool(os.environ.get("YOUTUBE_API_KEY"))


def get(method: str, **params) -> dict:
    # the key goes in a header, so it can't end up in an error message with the URL
    req = urllib.request.Request(API + method + "?" + urllib.parse.urlencode(params),
                                 headers={"X-Goog-Api-Key": os.environ["YOUTUBE_API_KEY"]})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code < 500 or attempt == 2:
                raise RuntimeError(f"YouTube API {method}: HTTP {e.code} {e.read()[:200]!r}") from None
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt == 2:
                raise RuntimeError(f"YouTube API {method}: {e}") from None
        time.sleep(2 * (attempt + 1))
    raise AssertionError


def seconds(iso: str | None) -> int | None:
    """'PT9M33S' -> 573"""
    m = re.fullmatch(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", iso or "")
    if not m:
        return None
    d, h, mi, s = (int(x) if x else 0 for x in m.groups())
    return d * 86400 + h * 3600 + mi * 60 + s


def watchable(content_details: dict, country: str) -> bool:
    r = content_details.get("regionRestriction") or {}
    return country in r["allowed"] if "allowed" in r else country not in r.get("blocked", [])


def lookup(ids: list[str]) -> dict[str, dict]:
    """{id: {title, description, published, channel_id, s, uk}} for the videos that still exist (1 unit per 50).
    uk: whether it can be watched in the UK (the UCI's live streams are often blocked there)."""
    out = {}
    ids = list(dict.fromkeys(ids))
    for i in range(0, len(ids), 50):
        for it in get("videos", part="snippet,contentDetails", id=",".join(ids[i:i + 50]), maxResults=50).get("items", []):
            sn = it["snippet"]
            out[it["id"]] = {"title": sn["title"].strip(), "description": sn.get("description", ""),
                             "published": sn["publishedAt"], "channel_id": sn["channelId"],
                             "s": seconds(it["contentDetails"].get("duration")) or None,
                             "uk": watchable(it["contentDetails"], "GB")}
    return out


def gone(ids: list[str], found: dict[str, dict]) -> set[str]:
    """The ids that no longer exist. Raises if that's a suspicious share of them, rather than wipe the links."""
    missing = set(ids) - set(found)
    if len(missing) > max(10, len(set(ids)) // 5):
        raise RuntimeError(f"{len(missing)} of {len(set(ids))} stored videos not found: nothing changed, check the API")
    return missing


def _age(state: Path) -> int | None:
    """Days since the stored videos were last checked; None if never."""
    if not state.exists():
        return None
    return (date.today() - date.fromisoformat(json.loads(state.read_text())["checked"])).days


def due(state: Path) -> bool:
    age = _age(state)
    return age is None or age >= REFRESH_DAYS


def overdue(state: Path) -> str | None:
    """A message once the checks have been failing for long enough to matter."""
    age = _age(state)
    if age is not None and age > MAX_DAYS - REFRESH_DAYS:
        return f"stored YouTube data last checked {age} days ago; the API's limit is {MAX_DAYS}"
    return None


def mark(state: Path) -> None:
    state.parent.mkdir(parents=True, exist_ok=True)
    state.write_text(json.dumps({"checked": date.today().isoformat()}) + "\n")
