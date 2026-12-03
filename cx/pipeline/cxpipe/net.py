"""HTTP fetching and last-good caching for source parsers."""
from __future__ import annotations

import json
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Callable

USER_AGENT = "jharg.com-cx-calendar/0.1 (+https://jharg.com/cx/)"
CACHE_DIR = Path(__file__).resolve().parents[2] / "cache"


def fetch(url: str, *, retries: int = 3, timeout: int = 30) -> str:
    return fetch_bytes(url, retries=retries, timeout=timeout).decode("utf-8", errors="replace")


def fetch_bytes(url: str, *, retries: int = 3, timeout: int = 30) -> bytes:
    last: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except Exception as e:  # noqa: BLE001 - retry on anything network-ish
            last = e
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"fetch failed after {retries} attempts: {url}: {last}")


def wiki_wikitext(title: str) -> str:
    q = urllib.parse.urlencode({
        "action": "parse", "page": title, "prop": "wikitext",
        "redirects": 1, "format": "json", "formatversion": 2,
    })
    data = json.loads(fetch(f"https://en.wikipedia.org/w/api.php?{q}"))
    if "parse" not in data:
        raise RuntimeError(f"wikipedia page not found: {title}: {data.get('error')}")
    return data["parse"]["wikitext"]


def with_cache(name: str, produce: Callable[[], list[dict]], *, min_rows: int = 1,
               warnings: list[str]) -> list[dict]:
    """Run a source parser; on failure (or suspiciously few rows) fall back to the last good result.

    The cache lives in cx/cache/ and is committed, so a broken source never blanks the site.
    """
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    path = CACHE_DIR / f"{name}.json"
    try:
        rows = produce()
        if len(rows) < min_rows:
            raise RuntimeError(f"only {len(rows)} rows (expected >= {min_rows})")
        path.write_text(json.dumps(rows, indent=1, ensure_ascii=False) + "\n")
        return rows
    except Exception as e:  # noqa: BLE001
        warnings.append(f"{name}: {e}")
        if path.exists():
            return json.loads(path.read_text())
        raise
