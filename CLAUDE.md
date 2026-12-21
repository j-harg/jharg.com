# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Personal website for jharg.com, published via GitHub Pages. It's one site with sections ("domains"):

- `/` home page
- `/riders/` everyone in the road and cyclocross results, with a page each
- `/energy/` UK electricity pricing pieces (DUoS, TNUoS, AAHEDC, pricing overview)
- `/cx/` self-updating cyclocross season tracker (calendar, results, videos, ICS feed); past seasons at `/cx/<season>/`; charts across seasons at `/cx/stats/`
- `/road/` road seasons since 2020: every WorldTour race (men's and women's) and the World and European Championships, stage by stage; `/road/<year>/` per season, `/road/races/` every race with each year's winner

## Stack

**React app (`app/`)**: Vite + React 18 + TypeScript + React Router. It's the whole site and builds to `dist/`.
- `app/src/main.tsx`: routes. Sections load lazily.
- `app/src/shell/`: top bar, theme switch (Day/Night/Auto), footer. `Layout.tsx` routes in-app `<a href>` clicks through the router (Gridline components render plain links); `appPaths.ts` says which paths are in-app.
- `app/src/domains/<section>/`: one folder per section (`energy/`, `cx/`).
- `app/src/sections.ts`: the list of sections shown in the nav and on the home page.
- Every app route needs a static HTML copy so deep links work on GitHub Pages. `scripts/postbuild.mjs` writes them. Add new routes there too.
- Search and link previews: `postbuild.mjs` gives each page a canonical link (its address without a query string; `/cx/<this season>/` and `/road/<this season>/` point to `/cx/` and `/road/`), Open Graph tags with its section's picture, and a line in `sitemap.xml` (named in `robots.txt`). The pictures are `public/social/*.png`, drawn by `node scripts/social-cards.mjs`: run it again if a section's name or line changes.

**Energy (`app/src/domains/energy/`)**: the landing page plus one folder per article (`duos`, `tnuos`, `aahedc`, `pricing`), listed in `pieces.ts`.
- To add an article: build it in its own folder, add its route in `main.tsx`, its entry in `pieces.ts` and a `page(...)` line in `scripts/postbuild.mjs`.
- `src/data/`: energy data files, made in the analysis projects (`docs/publishing.md`). Never edit them by hand.
- Energy data is imported at build time from `src/data` via the `@energy-data/...` alias. CSVs come in with `?raw`; `energy/neso.ts` has the parser, year labels and the Final > Draft > Forecast choice for NESO tariff files.
- Pages with a region picker keep it in the URL with `energy/useRegion.ts` (`?region=<BSC id>`), so a link keeps the region from one article to the next.
- Shared between articles: `energy/shared.tsx` (`RegionPicker`, `RegionMapView` for the hex map + ranked list, `cssVar`, `pctChange`, the price-token deviation steps) and `energy/article.css` (`en-*` layout classes: prose, region bar, stats, controls, calculator, rank list). An article's own CSS holds only what's unique to it.
- Tables on a phone: Gridline's `StackTable` (with `StackTh`, `StackRow`, `StackCell`, `StackGroup`) is a table whose rows stack at 640px and under instead of scrolling sideways; each cell says where it goes (`<StackCell at="main">`), and the row's link takes `gl-stack-open`. Use it for any new table; only `/road/races/` (a real grid) scrolls. `stackAt="tablet"` stacks it at 1000px and under, for a table too wide for a tablet; `StackTh width` fixes column widths, so tables one under another line up.
- Phones and touch, when adding anything: `docs/mobile.md` ("what to keep doing") has the rules and the pieces for them (`tap`, `<Hint>`, `onChartPick`, `<PageLoading>`).
- Charts Gridline doesn't have use Observable Plot through `app/src/lib/GlPlot.tsx`, which applies Gridline's chart styling. Gridline's `TimeSeries` can't show gaps in data, so use Plot when years or regions are missing.
- Old article URLs (`/duos/` etc.) redirect to `/energy/...` (see `scripts/postbuild.mjs`).

**Design system: Gridline**. It's vendored in `vendor/gridline/`: built files only, from the private `j-harg/gridline` repo. Refresh it with `npm run sync-gridline` (uses `../gridline` if present, else clones). Don't edit the vendored files.
- In the app, import components from `app/src/gridline` (typed via `gridline.d.ts`), never from `window`.
- Use Gridline tokens (`var(--ink)`, `var(--space-4)`, type classes like `heading-2`) rather than raw values.
- Gridline is a **core** and two **domains**, `gridline/energy` and `gridline/sport`, all vendored. New shared pieces are built here first, in `app/src/gridline/energy/` and `app/src/gridline/sport/`, and move to the gridline repo later. **Read `app/src/gridline/README.md` before adding or moving anything shared**: the rules, and the ledger of what's waiting to move.
  - Import core from `app/src/gridline`, energy pieces from `app/src/gridline/energy`, sport pieces from `app/src/gridline/sport`; never a section's code from another section, or from a domain.
  - A piece moves from a section to its domain when a second section needs it; from a domain to core when it has no subject meaning left. Restyling a `gl-*` class in a section means core is missing something: add it to the ledger.
  - Keep the ledger current in the same change: anything staged, merged or promoted. When a ledger section has five or more pieces ready, or the gridline repo is being worked on, suggest moving them (the README says how).
  - Sport's classes are `gs-*` and its tokens are named for their meaning (`--terrain-flat`, `--medal-gold`, jerseys `gs-j-*`). Gridline's fuel, carbon and price colours carry energy meanings: never use them elsewhere.

**Static files (`public/`)** are served as-is at stable URLs: the two cx calendar feeds (`public/cx/races.ics`, `public/cx/start-times.ics`), the road feed (`public/road/races.ics`), the cx data at `public/cx/data/` (fetched at runtime), and `CNAME`.

**Spoiler hiding** (`app/src/lib/spoilers.tsx`, /road/ and /cx/): a "Results: Show / Hide recent" switch, off by default and remembered in the browser (`jharg-spoilers`, on the privacy page). When on, a race finished in the last 3 days, or under way, hides its winners, standings, video titles and thumbnails until "Show result" (for that visit). Any new place that shows a result must check it: `useHiddenRace` (road), `hideRecent` (cx), `useSpoilers().hidden` elsewhere. `docs/spoilers.md` lists every place.

**Analytics: PostHog, cookieless** (EU cloud), in `app/src/lib/analytics.ts`. Nothing is stored in the visitor's browser, so there's no consent banner; keep it that way (no `identify()`, no session replay).
- Call `track("snake_case_event", {props})` or `useTrackFirstChange([...values], event, props)`; never import posthog-js elsewhere. Page views on route changes are automatic.
- Runs only on jharg.com. To test locally, open any page with `?analytics=debug` in a production preview (`npm run build && npm run preview`). Local events are flagged as test users.
- `?analytics=off` stops a browser being counted from then on (the owner's own visits; it also sets GoatCounter's `skipgc`). It's the only thing stored, and only in a browser that asked. `?analytics=on` undoes it.
- GoatCounter (`app/index.html`) still runs alongside while the two are compared.
- The weekly look: `uv run analytics/weekly.py` pulls Search Console and PostHog for last week, checks the live site, and writes a report for Claude to write up (`analytics/README.md`: keys, and what the write-up says). Its data, reports and `history.csv` stay on the owner's machine, never in git.

**Deploy:** GitHub Actions → GitHub Pages. Trigger: push to `main`. `npm run build` = `vite build` → `scripts/postbuild.mjs`.

## Other people's data

Check a source's terms before adding it, and don't scrape a site whose terms forbid it.
- YouTube: only its Data API (`cx/pipeline/cxpipe/ytapi.py`, shared by /cx/ and /road/) and channel RSS feeds, never its web pages. Its policies: refresh or delete stored data within 30 days (both pipelines re-check every stored video weekly), don't commit raw API responses, and put `<YouTubeCredit />` (`app/src/lib/`) in the sources line of any page with video links.
- NESO figures need its exact credit: `<NesoCredit />` (`app/src/domains/energy/`).
- `/privacy/` (`app/src/shell/PrivacyPage.tsx`) says what's collected and whose data is shown. Keep it true when analytics or sources change. `postbuild.mjs` copies the fonts' licences to `/licences/`.

## Data pipelines

Energy pieces come one way from the private `pricing-model` and `energymap` repos, as an agreed brief and a folder of data
files: **read `docs/publishing.md` before building or refreshing one**. This repo is public, so copy only the files an
edition lists, and work out no new figures here. The existing network charge files came from an older project, now archived.

### Cyclocross (`/cx/`)

Self-updating, and separate from the energy pipeline. See `cx/SPEC.md`.
```
cx/config/season.yaml + public sources  →  uv run cx/pipeline/update.py  →  public/cx/data/events.json, public/cx/data/results/*.json, public/cx/races.ics, public/cx/start-times.ics
```
- Start times come from the organisers' own sites (`cxpipe/programmes.py`, addresses under `programmes` in `season.yaml`), with the U23 and junior races they list; kept in `cx/state/programmes.json`. Pages are read daily in the fortnight before a race, weekly before that. An `overrides` entry wins; the run goes red if a race three days away has no elite times. Every time seen once is also kept in `cx/state/start_times.json` (`cxpipe/starttimes.py`), and a World Cup round's results sheet fills in its times too.
- Two calendar feeds, both from `build.render_ics`: `races.ics` ("Race days": one all-day event per race, every season since 2018–19 (the past ones from `public/cx/data/seasons/`), elite start times in the title once known) and `start-times.ics` ("Start times": elite races as time blocks with a 30-minute reminder). Titles put the place first, with a flag (🏆 World Cup, 🌈 Worlds, 🇪🇺 Europeans) and ▶️ once highlights are up. Neither shows as busy, and winners stay out of both. Keep their URLs and event UIDs stable: people subscribe to them.
- The calendar is the UCI's (`cxpipe/ucical.py`, uci.org's calendar JSON, cached in `cx/cache/uci_calendar.json`): `build.uci_events` picks our races by class or name, as `series.*.uci` and `championships` in `season.yaml` say. HG Cross rounds are listed there by their UCI names (the UCI doesn't mark them). `uci_names` turns the UCI's place names into ours; event ids are built from the place, so never change one for a published race. A World Cup round's place comes from its race name ("World Cup #11, Hamme"), as its venue can be a street; and if the UCI renames a published race's venue, `keep_published_ids` in `update.py` keeps its id and name and prints a NOTE (December 2026: "Hamme" became "Mirabrug"). The run goes red if a published race disappears or a listed HG round isn't found.
- Sporza was dropped in December 2026 because VRT's terms forbid scripts: don't go back to it. Check a new organiser's terms and robots.txt before adding its site to `programmes`.
- Runs daily via `.github/workflows/cx-update.yml`, which commits changed data and then calls `deploy.yml`. It also runs every 15 minutes through the day; such a run goes ahead only when an elite race finished in the last 12 hours and its winner or highlights aren't in, or hourly up to 30 hours after it while its highlights aren't (`cx/pipeline/due.py`), and stops after a second otherwise. Why, and the plan B (a Cloudflare Worker) if GitHub starts them too late: `docs/faster-updates.md`.
- The UCI calendar also fills in championships we only have as placeholders (venue "TBC" or `confirmed: false` in `extra_events`) without changing their ids, and the run prints a NOTE for a championship that disagrees or is missing, or a World Cup date Wikipedia has differently.
- Full results come from UCI DataRide, written to `public/cx/data/results/<event_id>.json`. The app renders each one at `/cx/results/<event_id>`. World Cup rounds add teams and race details from the official results PDFs (`cxpipe/wcresults.py`).
- The pipeline decides what's worth fetching each run (a falling re-check schedule after each race, quiet off-season). `--force` (or "force" on a manual workflow run) checks everything now.
- Don't hand-edit `public/cx/`, `cx/cache/` or `cx/state/` (the persistent YouTube video store and classifications, and the kept start times). Change `season.yaml` (overrides, extra events, broadcasters) and re-run.
- A video is linked only if it can be watched in the UK (`videos.check_uk`, looked at again weekly): the UCI's elite live streams are often blocked here.
- Video classification calls the Claude API (`ANTHROPIC_API_KEY`, a repo secret in CI). Without it, videos are collected but not linked.
- Seasons: `events.json` is always the current season. Past seasons are frozen in `public/cx/data/seasons/<season>.json`, listed (current first) in `public/cx/data/seasons.json`, and shown at `/cx/<season>/` with a season picker. Changing `season` in `season.yaml` archives the old one on the next run. `scripts/postbuild.mjs` writes a page per season from the index. Older seasons are built once with `uv run cx/pipeline/backfill.py <season>` (calendar from Wikipedia's season page for 2024–25 on; before that, `calendar: dataride` in `cx/config/history.yaml` builds it from DataRide's competition list, with the third Belgian series' rounds from Wikipedia's "HG Cross" article. Championships and results from DataRide; series names per season in `history.yaml`). Seasons go back to 2018–19, where the World Cup results sheets start. Its videos are World Cup and Worlds uploads from the UCI channel, matched by title with no API call (`cxpipe/ucivideos.py`); `--videos-only` looks again without refetching results.
- Riders' names: `cx/config/names.yaml` (surname particles in lower case for Dutch riders, exact spellings). Every run re-applies it to all stored results and seasons (`cxpipe/names.py`) and settles a rider spelled two ways (accents win); it prints a NOTE when it does. Fix a name there, not in the data.
- "Expected: Van der Poel, Van Aert" on races to come: calendars riders have announced, kept by hand in `riders/config/plans.yaml` (each with its source; design in `riders/SPEC.md`) and put on the events as `expected` by `cxpipe/plans.py`. A mistake there is a NOTE, never a failed run. Kept up when the owner asks ("update rider calendars").
- Cross-season tables: every run (and backfill) rebuilds `public/cx/data/derived/` from the stored results (`cxpipe/derived.py`). `results.json` is every finish as columns (races, riders, then rows pointing into both), with gaps parsed to seconds; `riders.json` is per-rider totals by season and category. Only races a season file lists are included. `/cx/stats/` (`StatsPage.tsx`, loaded with `useAllResults()` in `data.ts`) charts them. Never edit them by hand.
- The app's types for these files are in `app/src/domains/cx/types.ts`. Keep them in step with the pipeline.

### Road (`/road/`)

Being built; see `road/SPEC.md`. Finished seasons, 2020–2026, each built once; 2027 kept up to date by a daily workflow.
```
road/config/races.yaml + UCI calendar + Wikipedia + UCI DataRide  →  uv run road/pipeline/backfill.py <year>  →  public/road/data/editions/<year>/<race>.json, seasons/<year>.json, seasons.json
```
- Imports `cx/pipeline/cxpipe` (DataRide, UCI calendar, names) with the discipline as a setting (`10` / `ROA`); /cx/ output mustn't change when that code does.
- A season not yet raced builds too: a race that hasn't finished is a planned edition (`upcoming: true`, dates from the UCI calendar, stages from Wikipedia once announced, no results; a championship event whose day isn't set has `day_tbc`). This season and next re-read the UCI calendar, DataRide's competitions and upcoming races' Wikipedia pages every run. `/road/` opens on the newest season with results (`raced` in `seasons.json`).
- Daily, `.github/workflows/road-update.yml` runs `uv run road/pipeline/update.py`: `backfill --update` for each season still under way (a race upcoming or finished in the last 3 days). It fetches only races just finished (again for 3 days, as results fill in), under way, or still to come. A stage race under way has its stages raced so far and the rest of its route planned, marked `under_way` (`editions.finish_route`): the season shows who leads, and riders' season totals wait for its end. It also runs every 30 minutes; such a run goes ahead only when a stage may have just finished without its result or highlights (`road/pipeline/due.py`, from 14:00 in the race's time zone) and passes `--quick` (races to come keep their cached route). It commits `public/road` and `road/cache`, then calls `deploy.yml`. A new season is started once by hand with `backfill.py <year>`.
- Every run rewrites the calendar feed `public/road/races.ics` (`roadpipe/feed.py`): every race of every season, all-day, no winners. People subscribe: keep its URL and the `road-<race>-<year>@jharg.com` UIDs stable. The "Add to calendar" button is `app/src/lib/AddToCalendar.tsx`, shared with /cx/.
- `races.yaml` describes each race as it is now; `seasons` (the years it's one of ours: a range or a list of them), a list of `uci` names (other years' calendar names) and `eras` (per-season overrides: name, Wikipedia title, class) cover earlier seasons (`roadpipe/config.py`). Continental championships other than the Europeans share the CC class and are left out by not being listed.
- Raw DataRide responses go to `road/cache/raw/` (gitignored), so reruns and `--offline` ask DataRide nothing; parsed Wikipedia stage tables and the UCI calendar go to `road/cache/` (committed).
- Riders' names: DataRide gives legal names ("VINGEGAARD HANSEN Jonas"); `roadpipe/wikinames.py` swaps in the racing name from Wikidata (matched by birth date and surname; the English Wikipedia title, so "Tom Pidcock"), cached by birth date in `road/cache/wikidata_riders.json`. Fix a wrong one in `cx/config/names.yaml` (shared with /cx/, and it wins). Two riders DataRide names alike are told apart by birth date in `road/config/riders.yaml`. Teams' display names are in `road/config/teams.yaml`. The run prints a NOTE for any disagreement with Wikipedia (stage winners, final jerseys, stage counts and dates).
- Every run also writes `public/road/data/riders/<year>.json` (`roadpipe/season.py`): every rider's season, race by race (place, abandon, stage wins, days leading each classification, jerseys). The season page's tables are counted from it. Each run also rebuilds `public/road/data/rider/<id>.json` from all those files (a rider's seasons together, races and teams written out), which the rider page loads. Stage numbers in the data count a prologue as stage 1; pages show stages as raced (`stageShort` in `format.ts`).
- Highlights: one YouTube video per one-day race and stage, from the channels in `road/config/videos.yaml` (first listed wins: TNT Sports, then GCN Racing, then organisers). `uv run road/pipeline/videos.py` (also run by the daily update) reads the channels' uploads with the YouTube Data API (`YOUTUBE_API_KEY`, a repo secret; kept in `road/cache/youtube/`, gitignored, for four weeks) and matches them by title and date (`roadpipe/videos.py`) into `public/road/data/videos/<year>.json`. A video blocked in the UK is passed over for the next best (and dropped if it's blocked later). Fix a wrong or missing one with `overrides` in `videos.yaml`, a missed race name with `names`. Linked (play buttons on the stage strip, a card by the podium, the season table's Watch column), never embedded.
- Where to watch in the UK: `road/config/broadcast.yaml` (TNT Sports for most races, per-race exceptions), copied into races to come or under way (`uk`; also a line in the feed's descriptions). Pages show it under the race's dates and in "Watching in the UK" (`app/src/lib/WatchUk.tsx`, shared with /cx/). Keep it true as rights change.
- App: `app/src/domains/road/` (types in `types.ts`, in step with `road/pipeline/roadpipe/editions.py`). Pages: `/road/` and `/road/<year>/` (season picker, timeline, races and winners, the season's best by rider and team), `/road/races/` (every race, a column per season), `/road/races/<race>/` (every edition), `/road/riders/<id>/`, `/road/races/<race>/<year>/` (with a year picker; a stage race has three tabs, each its own address: Overall there, `.../stages/` (Route before the start) with `.../stage-<n>` under it, and `.../story/`; in `npm run dev`, `?asof=<n>` shows a finished race as if only n stages were raced, `all` to undo); `scripts/postbuild.mjs` writes them from the season and riders files. In `sections.ts`, with a home page card (the latest Grand Tours' winners).
- Terrain and medal colours are Gridline sport tokens (`--terrain-*`, `--medal-*`); jersey colours come from each edition's Wikipedia infobox, else `races.yaml` (`roadpipe/config.py` maps Wikipedia's colour words to sport's `gs-j-*` jersey classes). Monuments and other major classics are `tier: monument` / `tier: classic` in `races.yaml`, shown in `--tier-classic` (filled for a Monument, a ring for a classic) on the timeline and beside race names.

### Riders (`/riders/`)
Design and state in `riders/SPEC.md`. A page for everyone in our road and cyclocross results (cyclocross: elite or under-23), every sport they ride on one page. `/road/riders/<id>/` redirects to `/riders/<id>/` (`road` and `road_same` in `links.json`); only those left out of `/riders/` keep a road page. The headline riders (`riders/config/riders.yaml`) also get mountain bike, smaller races and earlier years from UCI DataRide's rankings. `uv run riders/pipeline/update.py` (`--offline` asks DataRide nothing) writes `public/riders/data/` and prints a NOTE when a place differs; both sports' workflows end with it (`riders/pipeline/publish.sh`). A cx rider's name is always shown with `<CxRider>` (`app/src/lib/RiderLink.tsx`), which links only people who have a page. Anyone who is or may be under 18 is left out (`maybe_under_18`). Page addresses are fixed in `riders/state/ids.json`: never change one. `/riders/` lists everyone in our road and cyclocross results (`everyone.json`; people under two names are joined in `riders/config/matches.yaml`). Pages: `app/src/domains/riders/`.

## Ideas

`docs/todo.md` is the list of what's next: keep it current (take an item off when it's done, add one when it comes up).
`ideas/` holds local notes on possible future work (gitignored, never committed). For example, `ideas/cx-youtube-shorts.md` is about Shorts made from the cx data. Check it before starting something similar.

## Dev

```bash
npm run dev        # app on localhost:3000
npm run typecheck  # tsc for app/
npm run build      # full build to dist/
```

Phones: `docs/mobile.md` has what was done and what to keep doing. `node scripts/check-phone.mjs` measures each kind of page.

**A new machine:** Node 22, `uv` (pipelines) and `gh` signed in. Clone this repo and `j-harg/gridline` side by side and run `npm install` in each; the site then runs. Not in git: `ideas/`, the pipelines' API keys (`YOUTUBE_API_KEY`, `ANTHROPIC_API_KEY`: only needed to run pipelines by hand, CI has its own) and the raw caches in `road/cache/` (refetched when needed). Pull before starting: the data jobs commit to `main` daily.
