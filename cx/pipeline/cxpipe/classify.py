"""Match YouTube videos to calendar events with Claude.

Titles are messy ("NYS CANNOT BE STOPPED! 🔥 | Men's UCI Cyclo-Cross World Cup Tabor Highlights",
"Be-Mine Cross: Watch the thrilling battle…"), channels mix in road racing and Shorts, and
search results include previous seasons. A rules engine would be brittle; a model with the
candidate races in front of it is not.

Guard rails: the model only picks from candidate events dated near each video's upload
date, output is schema-constrained JSON, and every answer is re-validated here. Anything
invalid becomes "no match".
"""
from __future__ import annotations

import json
import os
from datetime import date, datetime, timedelta

MODEL = "claude-haiku-5-5"  # a narrow matching job; Haiku is the cheap, fast tier
BATCH = 40
KINDS = ["highlights", "full_race", "live_stream", "interview", "preview", "clip", "other"]
LONG_FORM = ("highlights", "full_race", "live_stream")
CATEGORIES = ["Elite Women", "Elite Men", "U23 Women", "U23 Men", "Junior Women", "Junior Men",
              "mixed", "none"]

SYSTEM = """You sort YouTube videos from official cycling channels into a cyclocross race calendar.

For each video decide:
- event_id: which candidate race the video is footage of, or "none". Only use an event_id listed in that video's candidates. Use "none" for: other disciplines (road, gravel, track, MTB); previous seasons' races (e.g. a "throwback" or an older year in the title); general features, tips, or season reviews.
- category: the race category shown. Use "mixed" if it covers several categories, and "none" if no race is shown.
- kind:
  - highlights: an edited race summary
  - full_race: a complete race replay
  - live_stream: a broadcast of the race, live or archived
  - interview: post-race reactions or podium
  - preview: a course recon or pre-race piece
  - clip: a short moment from a race (a crash, a finish, a reaction) rather than a summary
- other: anything else

Videos with "is_short": true are YouTube Shorts (vertical clips under 3 minutes). They are never highlights, full_race or live_stream; use clip, interview, preview or other.

Race names vary by language and sponsor:
- Koppenbergcross = Oudenaarde
- Bollekescross = Hamme-Zogge
- BE-Mine Cross = Beringen
- Namen = Namur
- Tabor = Tábor
- "Dwars door Vlaanderen" is a road race, not cyclocross.

A video uploaded within a day or two after a race and naming its venue is almost always that race."""

SCHEMA = {
    "type": "object",
    "properties": {
        "videos": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "video_id": {"type": "string"},
                    "event_id": {"type": "string"},
                    "category": {"type": "string", "enum": CATEGORIES},
                    "kind": {"type": "string", "enum": KINDS},
                },
                "required": ["video_id", "event_id", "category", "kind"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["videos"],
    "additionalProperties": False,
}


def candidates(video: dict, events: list[dict]) -> list[dict]:
    """Events from 10 days before to 2 days after the upload date (widened for search's fuzzy dates)."""
    pub = datetime.fromisoformat(video["published"].replace("Z", "+00:00")).date()
    fuzz = video.get("published_uncertainty_days", 0)
    lo, hi = pub - timedelta(days=10 + fuzz), pub + timedelta(days=2 + fuzz)
    return [e for e in events if e["confirmed"]
            and date.fromisoformat(e["end_date"]) >= lo and date.fromisoformat(e["date"]) <= hi]


def available() -> bool:
    return bool(os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))


def classify(videos: list[dict], events: list[dict]) -> dict[str, dict]:
    """Return {video_id: {"event_id", "category", "kind"}} for the given videos.

    Videos with no candidate events are resolved locally without calling the model.
    """
    results: dict[str, dict] = {}
    pending = []
    for v in videos:
        cands = candidates(v, events)
        if not cands:
            results[v["video_id"]] = {"event_id": None, "category": "none", "kind": "other",
                                      "why": "no race near upload date"}
        else:
            pending.append((v, cands))
    if not pending:
        return results

    import anthropic  # imported lazily so the pipeline runs without the SDK when there is no key

    client = anthropic.Anthropic()
    for i in range(0, len(pending), BATCH):
        chunk = pending[i:i + BATCH]
        ev_ids = sorted({e["id"] for _, cands in chunk for e in cands})
        ev_lookup = {e["id"]: e for e in events}
        payload = {
            "events": [{"event_id": eid, "name": ev_lookup[eid]["name"], "series": ev_lookup[eid]["series"],
                        "place": ev_lookup[eid]["place"], "country": ev_lookup[eid]["country"],
                        "date": ev_lookup[eid]["date"], "end_date": ev_lookup[eid]["end_date"]}
                       for eid in ev_ids],
            "videos": [{"video_id": v["video_id"], "channel": v["channel"], "published": v["published"][:10],
                        "title": v["title"], "description": v["description"][:300],
                        "is_short": bool(v.get("is_short")),
                        "candidates": [e["id"] for e in cands]} for v, cands in chunk],
        }
        resp = client.messages.create(  # Haiku 5.5 has no server-side fallback model
            model=MODEL,
            max_tokens=16000,
            output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}},
            system=SYSTEM,
            messages=[{"role": "user", "content": json.dumps(payload, ensure_ascii=False)}],
        )
        if resp.stop_reason in ("refusal", "max_tokens"):
            raise RuntimeError(f"classifier stopped with {resp.stop_reason} (request {resp._request_id})")
        text = next(b.text for b in resp.content if b.type == "text")
        answers = {a["video_id"]: a for a in json.loads(text)["videos"]}

        for v, cands in chunk:
            a = answers.get(v["video_id"])
            cand_ids = {e["id"] for e in cands}
            if not a:
                continue  # left unclassified; retried next run
            ok = a["event_id"] in cand_ids and a["kind"] in KINDS
            kind = a["kind"] if a["kind"] in KINDS else "other"
            if v.get("is_short") and kind in LONG_FORM:
                kind = "clip"  # belt and braces: a Short is never a race summary
            results[v["video_id"]] = {
                "event_id": a["event_id"] if ok else None,
                "category": a["category"] if a["category"] in CATEGORIES else "none",
                "kind": kind,
                "model": resp.model,
            }
    return results
