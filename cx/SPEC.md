# Cyclocross tracker: spec

A self-updating cyclocross page at **jharg.com/cx**. The goal is near-zero upkeep: about one config edit a season, everything else scheduled.

## Decisions (Dec 2026)

| Question | Decision |
|---|---|
| Hosting | Static site (Vite + React app on GitHub Pages) plus a scheduled GitHub Action. No server and no database. |
| "Database" | JSON in git. `public/cx/data/events.json` is the published data and `cx/cache/*.json` holds the last good parse of each source. Git history doubles as the audit log. |
| Coverage | UCI World Cup, Superprestige, X²O Trofee, HG Cross (formerly Exact Cross), championships (Worlds, Europeans, BE/NL/GB nationals), British National Trophy. One-off races ("losse crossen") are excluded. |
| Categories | All categories are tracked. Elite times exist now; U23 and junior times come in phase 2. |
| Viewer | UK: times shown in Europe/London, UK broadcasters first, Belgian broadcasters marked geo-locked. |
| Reminders | Two ICS feeds: `/cx/races.ics` (Race days: an all-day event per race, every season since 2018–19, elite UK start times in the title) and `/cx/start-times.ics` (Start times: elite races as time blocks with a 30-minute alarm; Google ignores alarms in subscribed calendars). Push notifications come in phase 3. |
| LLM | Claude (`claude-haiku-5-5`, low effort, structured JSON output) matches YouTube videos to races. That's the only LLM job. It picks only from races dated near each upload, and every answer is re-validated. Cost is pennies a day. |
| Video | Official channels only (whitelist in `season.yaml`), so no re-uploads. RSS every run, plus a YouTube Data API search to fill gaps for finished races with no video. Stored videos are looked up again weekly (YouTube's API policies: refresh or delete within 30 days). |

## Architecture

```
GitHub Action cx-update.yml  (daily 05:17 UTC + Fri–Sun 18:47 UTC; "force" on a manual run)
  └─ uv run cx/pipeline/update.py   (off-season, with no race within 21 days: Mondays only)
       ├─ sources (each wrapped in net.with_cache: on failure, reuse last good parse)
       │    ├─ sporza.py  Sporza season-calendar article → dates, places, series, BE broadcasters,
       │    │             elite start times (Belgian clock), winners. PAUSED since 6 Dec 2026 (sporza_paused in
       │    │             season.yaml): not fetched, the copy in cx/cache/sporza.json stands
       │    └─ wiki.py    Wikipedia WC page → round numbers, categories (Elite vs All)
       │                  Wikipedia season page → National Trophy rounds + men's winners
       ├─ build.py    merge + cx/config/season.yaml (series, UK broadcasters, extra events, overrides)
       ├─ ucical.py   the UCI's calendar (uci.org/api/calendar, discipline CRO): venue and dates for placeholder
       │              championships; NOTEs where our calendar and the UCI's disagree (missing, moved, extra)
       ├─ videos.py   youtube.py: channel RSS (latest 15/channel) + gap-fill search (ytapi.py: the Data API, YOUTUBE_API_KEY; whitelisted channels;
       │              less often as a race ages: video_search.retry_after_days in season.yaml)
       │              → store in cx/state/videos.json (each video seen and classified once); weekly, every stored
       │              video, past seasons' too, is looked up again and dropped if it's gone (videos.refresh)
       │              classify.py: new videos → Claude → {event_id, category, kind}
       │              → attach to events (highlights / full race / replay / interviews)
       │              → events.json, races.ics + start-times.ics (highlight and results links in the event notes)
       ├─ results.py  dataride.py: UCI DataRide (the JSON behind uci.org results) → every category,
       │              every rider → public/cx/data/results/<event_id>.json (one page each
       │              at /cx/results/<event_id>, rendered by the React app). Matched by country + dates.
       │              Until found: every run for 2 days, then daily (up to 30 days). Once found:
       │              re-checked 1, 2, 3, 5, 7, 10 and 14 days after (corrections), then final.
       │              Last checks in cx/state/results.json.
       │              wcresults.py: World Cup rounds also get the official results PDFs (ChronoRace,
       │              linked from ucicyclocrossworldcup.com/en/results) → per category `race`
       │              (course, laps, distance, weather, fastest lap, field) + per rider team,
       │              year of birth, U23. Fetched once per category, retried daily while missing.
       │              Podiums + missing elite winners are copied into events.json.
       ├─ names       cx/config/names.yaml re-applied to every results and season file each run: Dutch
       │              particles in lower case, one spelling per rider (accents win), exact overrides
       ├─ derived.py  public/cx/data/derived/results.json (every finish, stored by column) and riders.json
       │              (per-rider totals by season), rebuilt from the stored results for /cx/stats/
       ├─ seasons     on a new season in season.yaml, the old events.json is kept as
       │              public/cx/data/seasons/<season>.json; seasons.json lists them all
  └─ (by hand) uv run cx/pipeline/backfill.py 2024-25   older seasons: history.py builds the calendar
       from Wikipedia's "<season> UCI Cyclo-cross season" page (series tables, both elite categories)
       and DataRide's championships, then results.py fetches results and World Cup details as usual.
       Before 2024-25 there's no usable season page (`calendar: dataride` in history.yaml): the calendar is
       DataRide's competition list (World Cup = class CDM; Superprestige, Trofee and National Trophy by name;
       Brico/Ethias/Exact Cross venues from Wikipedia's "HG Cross" article; World Cup places from the
       official results page; championship venues from the Worlds and Europeans articles).
       Videos: ucivideos.py searches the UCI channel for each World Cup round and the Worlds and
       matches uploads by title (season, place, category, kind); no Claude call. --videos-only redoes just that.
       └─ writes only if the data changed (so no empty commits)
  └─ commit → calls deploy.yml if public/cx changed (a push from GITHUB_TOKEN can't trigger it by itself)
```

- `public/` is served as-is (Vite's public dir), so the ICS and the data files keep stable, unhashed URLs.
- The pages are the React app's `app/src/domains/cx/` (see the root `CLAUDE.md`). They fetch the data files at runtime.
- A source failure turns the run red (and GitHub sends an email), but cached data is still published.

## Event model (`events.json`)

```jsonc
{
  "id": "2026-12-13-wc-glasgow",          // date-series-place: stable, used as ICS UID
  "date": "2026-12-13", "end_date": "2026-12-13",
  "series": "wc", "round": 3,
  "name": "World Cup Glasgow", "place": "Glasgow", "country": "GBR", "tz": "Europe/London",
  "categories_confirmed": true,
  "races": [{"category": "Elite Women", "start_utc": "2026-12-13T12:40:00Z", "time_source": "…"}],
  "winners": {"Elite Women": "…", "Elite Men": "…"},
  "broadcast_uk": {"where": "TNT Sports / HBO Max", "confidence": "likely", "source": "…"},
  "broadcast_be": ["Play Sports", "Pickx+ Sports"],
  "confirmed": true, "note": null
}
```

## Yearly upkeep (each August/September)

1. Update `cx/config/season.yaml`: the `season` field, a calendar source (Sporza is paused: see Known gaps), Wikipedia page titles, `broadcast_uk`, and `extra_events`.
2. Run `uv run cx/pipeline/update.py` and check the page. The first run archives last season (it stays at `/cx/<old season>/`).

Phase 2 could automate step 1 with an LLM job that finds the new URLs and opens a PR.

## Known gaps

- YouTube RSS only holds a channel's latest 15 uploads (about 3 days for TNT and UCI), so the daily run must keep going in season. A missed week is recovered by gap-fill search.
- **Sporza is paused** (6 Dec 2026). VRT's terms forbid scripts reading its sites without written permission. The 2026–27 calendar and start times are its last copy, so a time that changes needs an `overrides` entry from the organiser's site, and dates that move show up as the UCI calendar's NOTEs. Winners come from DataRide. 2027–28 needs VRT's permission or another source (the UCI calendar for dates, the organisers for times); the run stops with a message if the season changes without one.
- Gap-fill search costs 100 of the API's 10,000 daily quota units a race (`max_searches_per_run`). It's best-effort and logs a note rather than failing the run.
- Start times for non-elite categories, Worlds/Euros/nationals, and the National Trophy are missing.
- Sporza lists a race's start times only until it's run. Since 5 Dec 2026 a time seen once is kept in `cx/state/start_times.json` (`cxpipe/starttimes.py`) and put back on later runs, so past races keep their times in both feeds. World Cup results sheets fill in their rounds' times too. The 2026–27 races before that date (other than the World Cup rounds) lost theirs.
- The National Trophy has no results page or women's winners. It isn't UCI-classed this season, so it's not in DataRide, and British Cycling's site blocks bots.
- Teams and race details exist only for World Cup rounds (DataRide sends no teams). The PDFs leave out riders who didn't finish.
- DataRide dates are midnight on the UCI's Swiss clock, whatever the venue (read them there, or British and Irish races land a day early). It lists a season's races only once they've been run.
- DataRide lists a race only after results are posted (usually the same evening). Until then, the page says "results soon".
- The British and Dutch national championships start as placeholders (`confirmed: false` in `extra_events`) until the UCI calendar lists them; ucical.py then fills in venue and dates.
- UK broadcasters are set per series, not per round.
- Sources sometimes disagree on times. Glasgow is overridden in config; see the `overrides` section.
- On public repos, GitHub disables scheduled workflows after 60 days with no repo activity. The bot's data commits should keep it alive during the season, but check in the off-season (the season starts in October).

## Phases

1. **Done:** calendar, elite times, UK where-to-watch, winners from Sporza, ICS feed, daily auto-update.
2. **Video (built Dec 2026):** RSS + gap-fill search → Claude classification → links on the page and in the ICS. The run log lists races with no video. Needs the `ANTHROPIC_API_KEY` repo secret.
   - **Results (built Dec 2026):** full results for every category on per-race subpages (`/cx/results/<event_id>`), from UCI DataRide. No key needed.
3. **Push notifications:** ntfy.sh or a Telegram bot for "full race now on YouTube" and "results are in", plus a morning-of-race digest.
4. **Riders:** profiles, season form, head-to-heads, and LLM-written bios refreshed rarely.

## Still to do (as of 2 Dec 2026)

From the original brief, these are left:

- **Push reminders** (phase 3). The ICS feed already gives a calendar alert 30 minutes before each race. Still missing: pushes to a phone, e.g. "results are in" or "full race now on YouTube", and a morning-of-race digest.
- **Rider bios and performance tracking** (phase 4). DataRide results are now stored for every race and category, which gives the raw data for rider pages, season form and head-to-heads.

Smaller follow-ups:

- **Automate the yearly upkeep.** An LLM job would find next season's Sporza article and Wikipedia pages, then open a PR against `season.yaml`.
- **Fill data gaps.** Start times for non-elite categories, the Worlds, Euros, nationals and the National Trophy; National Trophy results. (The UCI calendar's race pages also give each race's categories by day, which could set `categories_confirmed`.)
- **Per-round UK broadcasters.** At the moment they're set per series.
