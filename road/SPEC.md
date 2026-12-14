# Road season: plan

A road racing section at **jharg.com/road**, built the way /cx/ is: JSON in git, a Python pipeline, pages in the React app. The first version is the **finished 2026 season** (January–October 2026), built once like the older cyclocross seasons. Making it update itself for 2027 is a separate decision, listed under "Open questions".

Status (5 Dec 2026): build steps 1–6 done. All 69 races of 2026 are built (36 men's and 25 women's WorldTour races, and the Worlds and Europeans road races and time trials), with the season page, the section entry and the home page card. Every stage winner, final jersey and one-day winner agrees with Wikipedia. Next: step 6, or a live 2027 (see Open questions). Background, the source checks and earlier options are in `ideas/road-season.md` (local only).

## Decisions (Dec 2026)

| Question | Decision |
|---|---|
| Season | 2026, complete, built once by `road/pipeline/backfill.py 2026`. No daily workflow yet. |
| Races | Men's and women's WorldTour: 61 races (21 one-day 1.UWT, 15 stage 2.UWT, 15 one-day 1.WWT, 10 stage 2.WWT). Plus the elite road races and time trials at the Worlds (Montréal, September) and the Europeans (Slovenia, October). ProSeries, nationals, U23 and juniors come later. |
| Stage races | All 25 in full detail, not just the Grand Tours: they all come in the same shape, so it costs nothing extra. |
| Results | UCI DataRide, discipline 10. Every stage result and every standings table after every stage. |
| Calendar | The UCI calendar (`uci.org/api/calendar/past?discipline=ROA&year=2026`), the same source `cxpipe/ucical.py` uses for /cx/. |
| Stage details | Wikipedia race pages: date, start and finish towns, distance, terrain (flat, hilly, medium mountain, mountain, individual or team time trial) and footnotes on shortened or changed stages. |
| Riders | Key = name + nation + birth year (DataRide gives full birth dates; the date is stored too, to tell apart the rare two riders who share all three). It uses the same slug format as /cx/ (`derived.rider_id`), so the two can share rider pages later. |
| Code | The road pipeline imports `cx/pipeline/cxpipe` (`dataride`, `ucical`, `names`, `net`), with the discipline as a setting. No shared package until the two actually start to differ. |
| Not in v1 | Videos, calendar feeds, expected finish times, UK broadcasters, spoiler hiding, team classification, the mixed relay. Finish times, broadcasters and spoilers only matter for a live season. |

## What the checks found (5 Dec 2026)

**Wikipedia covers every stage race.** All 25 WorldTour stage races of 2026 have their own page, and every page has a stage table (usually captioned "Stage characteristics") with one row per stage:

```
! scope="row" |[[…#Stage 2|2]]
| 5 July
| [[Tarragona]] (Spain) to Barcelona (Spain)
| {{convert|168.5|km|abbr=on}}
| [[File:Hillystage.svg|link=|alt=|20x20px]]
| Hilly stage
| {{Flag athlete|[[Isaac del Toro]]|MEX}}
```

- **The stage count matches DataRide's exactly for all 25 races.** That includes the Tour Down Under's prologue and the Grand Tours' rest days.
- **Terrain comes from the icon file:** `Plainstage.svg`, `Hillystage.svg`, `Mediummountainstage.svg`, `Mountainstage.svg`, `Time Trial.svg` and `Team Time Trial Stage.svg`.
  - Spelling varies: some pages write `Time_Trial.svg`, so normalise spaces and underscores.
  - Only read icons inside stage-table rows: the pages also have race photos.
- **Distance is in `{{convert|…|km}}`,** written `{{Convert` on some pages, so match case-insensitively.
- **Changes are footnotes in the row** (`{{efn…}}` or `<ref>`). The 2026 Tour and Vuelta each have two, for example Tour stage 9, shortened by 30.9 km because of a heat warning. Keep the footnote text as the stage's note.
- **Page titles can't be found by search alone.**
  - Searching "2026 <UCI name>" picks the wrong page for the women's Tour Down Under and the Tour de Suisse Women, because the men's page comes first.
  - It finds nothing for "Vuelta España Femenina by Carrefour.es" (the page is "2026 La Vuelta Femenina") or "La Vuelta Ciclista a España" ("2026 Vuelta a España").
  - So the Wikipedia title goes in config for every race.
- **DataRide's stage type isn't reliable.** Itzulia's stage 1 was a 13.8 km time trial, but DataRide calls it a road race (`IRR`). Use Wikipedia's type and DataRide's results.

**Team time trials (2026 Tour, stage 1):**
- **Stage table:** rows come grouped by team. The first row of each team has the rank (the team's place) and the team name. The teammates that follow have a blank rank and blank team, and every rider has their own time to the hundredth (`21:47.87`). Fill the team down, and store the rank as the team's.
- **Overall standings:** the overall table after the stage gives each rider their own time; riders on the same team differ (Ganna +0:08, Foss +0:38). Take the standings straight from that table rather than working them out.
- **Fewer tables:** a team time trial stage has only the stage result, the overall standings and the youth standings, with no points or mountains tables.

**Team classification:** none. DataRide's final tables for the Tour are general, points, youth and mountains, and each stage has only stage-level tables. Wikipedia's race pages have a "Teams classification" table, which could fill this in later.

**The Worlds and Europeans are in DataRide 2026:**
- the Worlds as class CM, the Europeans as class CC;
- elite, U23 and junior road races and time trials, plus the mixed relay (`TTM`).

v1 takes the four elite events from each.

**UCI calendar:** `upcoming` ignores `year` and returns everything from today on, so 2026 asked for `upcoming` also brought 2027 races. For a past season use `past` only.

## Architecture

```
(by hand) uv run road/pipeline/backfill.py 2026
  ├─ calendar.py   UCI calendar, past, year 2026, classes 1.UWT 2.UWT 1.WWT 2.WWT CM CC
  │                → the race list, matched to road/config/races.yaml (our race ids, names, gender,
  │                  Wikipedia title, jersey names and colours)
  ├─ stages.py     Wikipedia race page → per stage: date, from, to, km, terrain, note
  ├─ results.py    DataRide (cxpipe.dataride with discipline=10): competition matched by class + dates
  │                + name → one race per stage + "Final Classification" → each table's rows
  │                Raw responses go to road/cache/raw/ (gitignored) so reruns work offline.
  ├─ editions.py   one file per edition: stages + every standings table after every stage, riders
  │                once per edition, rows pointing at them. Team time trial rows filled down by team.
  │                Abandons: riders in the standings after stage n-1 and not after stage n.
  │                Names tidied with cxpipe.names (and cx/config/names.yaml, shared with /cx/),
  │                then the racing name from Wikidata (wikinames.py, below);
  │                teams from capitals ("TEAM VISMA | LEASE A BIKE") via road/config/teams.yaml.
  ├─ wikinames.py  racing names: Wikidata cyclists with the rider's birth date whose name shares a surname
  │                word; the English Wikipedia title is used ("Tom Pidcock", "Jonas Vingegaard"), else the
  │                label. Answers cached by birth date in road/cache/wikidata_riders.json (committed).
  │                names.yaml still wins; DataRide's spelling stays when only case or accents differ
  │                (the one with more accents wins) or when Wikidata's only adds words.
  ├─ checks        final GC, points, mountains and youth winners against the Wikipedia infobox,
  │                stage winners against the Wikipedia stage table, stage counts against DataRide;
  │                each disagreement is a NOTE
  └─ seasons       public/road/data/seasons/2026.json (the season's editions, with winners and jerseys),
                   seasons.json (the list); writes only if the data changed
```

**Changes to /cx/ code** (cx output must not change; check with `uv run cx/pipeline/update.py --offline` and an empty `git diff`):
- `dataride.py`: take `discipline` as an argument instead of the module constant `CX`.
- `ucical.py`: the same for `_get` (`CRO` vs `ROA`).
- `names.py`: expose the function that tidies one name, so road files can use it.

**Requests:** about 165 stages × up to 8 tables, plus the one-day races: around 1,500 DataRide requests. At the client's 0.3 s pause that takes 15–20 minutes, once, so run it in the background. Wikipedia: one page per stage race. The UCI calendar: six requests.

## Files

```
road/config/races.yaml               our id, name, gender, UCI name, Wikipedia title, jerseys (written once,
                                     generated from the UCI calendar and then checked by hand)
road/config/teams.yaml               display names for teams ("UAE Team Emirates XRG")
road/config/riders.yaml              riders DataRide names alike, told apart by birth date
road/cache/                          parsed Wikipedia stage tables, the UCI calendar and the Wikidata
                                     names by birth date (committed, like cx/cache)
road/cache/raw/                      raw DataRide JSON (gitignored: about 40 fields per row, tens of MB)
public/road/data/seasons.json        list of seasons
public/road/data/seasons/2026.json   the season: one entry per edition
public/road/data/editions/2026/<race>.json   one per edition
public/road/data/riders/2026.json    every rider's season, race by race (roadpipe/season.py)
```

Race ids are stable across years and say the gender when two races share a name: `tour-de-france`, `tour-de-france-femmes`, `omloop-nieuwsblad`, `omloop-nieuwsblad-women`, `worlds-road-race-men`, `worlds-itt-women`.

### Edition file

```jsonc
{
  "id": "tour-de-france/2026", "race": "tour-de-france", "year": 2026,
  "name": "Tour de France", "gender": "men", "class": "2.UWT", "country": "FRA",
  "start": "2026-07-04", "end": "2026-07-26",
  "jerseys": {"gc": {"name": "Yellow jersey", "colour": "yellow"}, "points": {...}, "mountains": {...}, "youth": {...}},
  "riders": [{"id": "jonas-vingegaard-den-1996", "name": "Jonas Vingegaard", "nation": "DEN",
              "born": "1996-12-10", "team": 0, "bib": 11}],
  "teams": ["Team Visma | Lease a Bike", "..."],
  "fields": {"result": ["rider", "rank", "gap_s", "status"],
             "standing": ["rider", "rank", "value"]},          // value: gap in seconds, or points
  "stages": [{
    "n": 1, "label": "Stage 1", "date": "2026-07-04", "type": "ttt",  // flat hilly medium-mountain mountain itt ttt
    "from": "Barcelona", "to": "Barcelona", "km": 19.6, "note": null,
    "winner_time_s": 1307.87,                                  // hundredths when DataRide gives them
    "result": [[0, 1, 0, null], [1, 1, 27.81, null], "..."],   // gap to the winner; team time trial: rank is the team's
    "team_ranks": [[0, 1], "..."],                             // team time trial only: team, rank
    "standings": {"gc": [[0, 1, 0], "..."], "youth": [[...]]}, // a table is missing when the stage has none
    "leader_time_s": {"gc": 1307, "youth": 1323},              // the leader's total, for the time tables
    "abandons": [[57, "DNF"], [112, null]],                    // status from the stage table (DNF DNS OTL DSQ),
                                                               // null if only missing from the standings
    "derived": ["youth"]                                       // tables the pipeline worked out (see below)
  }],
  "sources": {"uci": "https://www.uci.org/competition-details/2026/ROA/76935", "dataride": 76399,
              "wikipedia": "2026 Tour de France"}
}
```

- A one-day race is an edition with one stage, which has a result and no standings.
- A Grand Tour comes to roughly 21 × (175 + 175 + 100 + 80 + 40) ≈ 12,000 rows, about 40 KB gzipped. The whole season should be a few MB.
- **What the files don't store,** because it can be worked out:
  - the points each rider won that day: the difference between two points standings;
  - bonus seconds and penalties: the change in a rider's overall gap minus their stage gap.
- The app's types go in `app/src/domains/road/types.ts`. Keep them in step with the pipeline, as for /cx/.

## Pages

- **`/road/`**, the latest season, and **`/road/2026/`**:
  - a timeline with men's and women's rows, stage races as bars and one-day races as dots;
  - a table of races with their winners;
  - a filter by gender.
- **`/road/races/<race>/2026/`**, an edition:
  - a header with dates, class and distance, then three tabs, each its own address, built around what a visitor wants in each phase of the race:
  - **Overall** (`.../<year>/`): after the race, the final podium (medals) and the other jerseys' winners; during it, the latest stage (who won, the highlights) and the next one, then who leads after stage N of M; before it, when it starts, the opening stage, the route's terrain in a line and recent winners. Then the standings, with each rider's change in place, and abandons.
  - **Stages** (`.../stages/`; "Route" before the start): the terrain strip (every stage a link; before the start all in colour, the race's shape), then one row per stage. Raced: who won, who led after it (bold with the jersey when it changed hands), the highlights. To come: date, terrain and distance, the next one marked.
  - **Story** (`.../story/`, once a stage is raced): how it unfolded, the top 10's gaps (a playable SVG chart, `StoryPlayer.tsx`) and who held each jersey, up to the latest stage; pick a stage on the strip, or press Play, to see the race as it stood after it. No visible heading: the strip comes first, 16px under the tabs, as on Stages and a stage's page, so it stays put between them. The only place the page goes back in time.
- **`/road/races/<race>/<year>/stage-<n>`** (under Stages): the race's stages as the terrain strip, this one ringed, each a link, and under it "‹ All N stages" back to the list; then who won (no medals: it's one day of many), what it did to each jersey, the highlights, the stage result and the standings after it. A stage to come says when. At the foot, the stages either side as cards (route, terrain, who won).
- **A race under way** shows the during view from its first stage's results: the pipeline writes the stages raced so far, the rest of the route planned, and `under_way` (December 2026). In `npm run dev`, `?asof=<n>` previews a finished race as if only n stages had been raced.
- **One-day races and the championships:** one result table, using the layout of /cx/ results pages.

**Wiring:**
- Routes in `app/src/main.tsx`, loaded lazily.
- A static copy of every page from `scripts/postbuild.mjs`, read from the season index: about 65 edition pages and 165 stage pages.
- An entry in `app/src/sections.ts`, and the paths in `appPaths.ts`.

**Colours:** the terrain colours are a `--road-*` palette in `road.css`; Gridline's colours keep their energy meanings. Jersey colours come from `races.yaml`: the Giro's leader wears pink and the Vuelta's red, so "yellow" can't be built in.

**Analytics:** `track()` only, for example the classification tab or the stage chosen, and nothing stored in the browser.

## Build order

1. **cxpipe changes** (discipline as a setting), with no change to /cx/ output. *Done.*
2. **`races.yaml`:** generated from the UCI calendar, with every Wikipedia title filled in and checked. *Done.*
3. **One race end to end:** the 2026 Tour de France and Tour de France Femmes. *Done 5 Dec 2026.*
   - Fetch, parse and write both edition files.
   - Build the edition and stage pages.
   - Check against Wikipedia: final jerseys, every stage winner, the team time trial on stage 1, and the stage 9 note.
4. **Look at it together** before going further: layout, how much the files weigh, and anything the model got wrong.
5. **The rest:** all 61 WorldTour races plus the Worlds and Europeans, then the season index, the season page, the section entry and the home page card. *Done 5 Dec 2026.*
6. **Season tables and rider pages:** wins, stage wins, days in the lead, per rider and team, from `public/road/data/riders/<year>.json`; a page per rider at `/road/riders/<id>/`. *Done 5 Dec 2026.*
7. **Earlier seasons, 2020–2025:** per-season race config (UCI name aliases, `seasons`, `eras`), jersey colours from each edition's infobox, the Women's WorldTour races of those years; race pages (`/road/races/`, `/road/races/<race>/`), a year picker on edition pages, a file per rider. *Done 5 Dec 2026.*
8. **The 2027 season, as a calendar:** every race with its dates from the UCI calendar, and routes from Wikipedia as they're announced; the calendar feed `public/road/races.ics`; a daily workflow adding results as races finish. *Done 5 Dec 2026.* See "Upcoming seasons" below.
9. **Later:** rider pages shared with /cx/, team classification from Wikipedia, videos, and seasons before 2020 (DataRide goes back to 2009).

## Upcoming seasons

`backfill.py <year>` also builds a season that hasn't happened yet. A race that ends today or later (or that DataRide has no results for) is written as a **planned edition** (`editions.planned`): `upcoming: true`, dates, class and country from the UCI calendar, `venue` (the UCI's, often a street address: the feed's location only), the race's jerseys from `races.yaml`, and stages without results once its Wikipedia page has a stage table. A championship event's day isn't in the UCI calendar (one entry for the whole championships), so it spans them with `day_tbc: true` until results give its day.

- For this season and the next, the UCI calendar is read again on every run (`past` and `upcoming`, rows starting in the year), as are DataRide's competitions and each upcoming race's Wikipedia page (`stages.load(refresh=True)`; no page yet is not a note). A finished race's raw DataRide answer is still kept for good.
- The season file marks those editions `upcoming` (no winner); `seasons.json` gives each season's `raced` count, and `/road/` opens on the newest season with any (`currentSeason` in `data.ts`), so it stays on 2026 until the first 2027 race has results.
- The riders file leaves upcoming races out.
- Pages: the season page lists the races with their countries, the next race and how far off it is; an edition page shows a "Starts in N days" note, the route table and the last five winners; the race and every-race pages list the edition to come with its dates. No stage pages until it's raced.
- **Daily update:** `.github/workflows/road-update.yml` (06:23 and 21:53 UTC) runs `road/pipeline/update.py`, which runs `backfill.run(year, update=True)` for each season still under way. A race already built and finished more than `RECHECK_DAYS` (3) ago is left alone; one just finished is fetched fresh each run for those 3 days (results fill in), and its Wikipedia page asked again; one DataRide has but with no results yet stays planned. A stage race under way is fetched fresh every run and built from the stages raced so far (`editions.finish_route`: the rest of the route as planned, from Wikipedia, whether or not DataRide lists those stages yet), marked `under_way`; its summary in the season file has no winner but `leader` and `raced`, and the riders' season leaves it out until it ends. Every 30 minutes a run also starts that goes ahead only when a stage (or a one-day race) may have just finished, from 14:00 in the race's time zone for 12 hours, without its result or highlights (`road/pipeline/due.py`); it passes `--quick`, so races to come keep their cached route. CI has no raw cache, so this keeps each run to the races that changed. It commits `public/road` and `road/cache` and calls `deploy.yml`. A new season is started once by hand (`backfill.py 2028`).

**2027 (5 Dec 2026):** the UCI lists all of our races already: 61 WorldTour races (36 men's, 25 women's, the same as 2026 plus the Tour de Romandie Féminin back for 2027) and the Worlds (Haute-Savoie, 24 Aug – 5 Sept) and Europeans (Denmark, 28 Sept – 3 Oct), whose events' days aren't set. Only the Tour de France and Tour de France Femmes have their routes on Wikipedia so far.

## Calendar feed

`public/road/races.ics` (`roadpipe/feed.py`, rewritten by every backfill run): every race of every season as an all-day event, a stage race across its days with its stages in the notes. Spoiler-free like /cx/'s feeds: no winners. Not busy. UIDs are `road-<race>-<year>@jharg.com` and the URL is linked from the season page's "Add to calendar" (`app/src/lib/AddToCalendar.tsx`, shared with /cx/): keep both stable.

## Highlights

One video per one-day race and per stage, linked, never embedded (the Tour and Vuelta channels turn embedding off, and about one in five TNT Sports videos only play in Europe).

- **Channels** (`road/config/videos.yaml`, in priority order): TNT Sports Cycling (nearly every race and stage since 2024, men's and women's), GCN Racing (Eurosport's, before that), then the Tour de France, Giro d'Italia, La Vuelta, Flanders Classics and UCI channels. When two have a video, the first in the list wins: one link per race or stage, not a choice.
- **Fetching** (`roadpipe/youtube.py`, YouTube Data API through `cxpipe/ytapi.py`, `YOUTUBE_API_KEY`, a repo secret): each channel's uploads playlist, newest first, and durations for the ones that look like race videos. The daily update reads the last 21 days; `videos.py` by hand reads the whole history (about 1,500 of the 10,000 daily quota units). Kept in `road/cache/youtube/` for 28 days so matching can be rerun offline. That folder is gitignored: YouTube's API policies don't allow its data to be passed on, or kept past 30 days without a refresh.
- **Weekly check** (`videos.refresh`): every published video is looked up again, its length updated, and dropped if it's gone. `road/cache/youtube_checked.json` has the date. A race older than the uploads just read keeps the video it has.
- **Matching** (`roadpipe/videos.py`): published from the stage's day to 4 days after; the title names the race (its name, UCI names or a `names` alias in `videos.yaml`), the stage ("Stage 5", "Étape 5", "Prologue"; none for a one-day race; a time trial says so), and the riders (a women's word for a women's race); highlights or final kilometres ("Last km", "Stage 2 Finish"), 45 seconds to 30 minutes (the Giro channel's highlights can be 90 seconds), not a preview, interview, replay or a U23 or junior race. Hashtag titles are split ("#TDF2020", "#ParisNice2021"). A women's race titled without a women's word still matches if the title names it more fully than any men's race ("La Course by Le Tour de France"); the UCI channel's "2021 UCI Women's WorldTour – Amstel Gold Race" counts as highlights. Then channel order, highlights over final kilometres, English over a channel's other languages, earliest. Titles aren't shown (TNT's are clickbait): pages say "Stage 5 highlights" and the channel.
- **Fixes:** `overrides` in `videos.yaml`, `"race/year/stage": "<video id>"` (or `null` for none). Each run prints a NOTE listing races and stages with no video.
- **Output:** `public/road/data/videos/<year>.json` (types `RoadVideos` in `types.ts`): `{year, channels: {id: short name}, races: {race: {"<stage n>": {id, channel, kind, s}}}}`, stage numbers as the edition counts them (a one-day race is "1").
- **Coverage (first full run, 5 Dec 2026):** 2020 117 of 144 races and stages, 2021 125 of 195, 2022 202 of 221, 2023 217 of 248, 2024 208 of 247, 2025 238 of 246, 2026 234 of 237. No channel has the Europeans (any year) or the Tour de Pologne; 2021 is thinnest (GCN Racing posted few highlights that year, so most men's week-long races and some classics have none).
- **Runs:** `uv run road/pipeline/videos.py [years] [--offline]`. The daily update runs it for seasons with a race in the last 21 days; the workflow's `videos_all` input (manual run) does every season.
- **Pages:** on a stage race, a play pill in each raced row of the Stages tab and on Overall's latest-stage card; on a stage page or one-day race, a card beside the result (thumbnail, length, "Stage 5 highlights", "TNT Sports · YouTube ↗"); the season table's Watch column (a one-day race's length, straight to the video; a stage race's "N stages" or "N of M", to its page). Clicks are `video_opened` events (`race`, `stage`, `channel`, `kind`, `from`).

## Where to watch (December 2026)

- `road/config/broadcast.yaml`: a `default` (TNT Sports & HBO Max, `likely`: shown with "check listings") and per-race
  entries where a source says more (the Grand Tours' Channel 5 highlights, the Tour of Britain Women on ITV, the
  BBC's Worlds) or nothing is known (smaller women's races: "not known yet").
- `backfill.py` copies it as `uk` into editions to come or under way, and into their season summary; finished races
  don't carry it (who showed a past race isn't kept). The feed adds a "UK: …" line to those races' descriptions.
- Pages: a line under the race's dates ("In the UK: … · how to watch"), the season page's "Next" line, and a "Watching
  in the UK" section (how to get TNT, what's free) at the bottom of both, closed until a "how to watch" link opens it;
  the same component as /cx/'s (`app/src/lib/WatchUk.tsx`). Opening it is `watch_uk_opened` with `section`.

## Open questions

- **A live 2027?** The calendar, results stage by stage while a race is on, and half-hourly runs after a stage are built (see "Upcoming seasons"); the first real test is the men's Tour Down Under, 19–24 January 2027 (the women's 22–24 January). Still open:
  - expected finish times (UK broadcasters are built: `road/config/broadcast.yaml`, December 2026);
  - spoiler hiding, which matters more than for cyclocross because people watch the Tour in the evening.

  Decide after step 4.
- **Rider names:** answered. DataRide gives full legal names ("VINGEGAARD HANSEN Jonas"); Wikidata gives the name a rider is known by, matched on birth date and surname (`wikinames.py`). `cx/config/names.yaml` is for the few it gets wrong. /cx/ doesn't use Wikidata yet, so a rider can be spelled differently on the two sections (DataRide's "Zoe Backstedt" on /cx/, "Zoe Bäckstedt" on /road/).
- **Status codes:** answered. `Irm` marks DNF, DNS and OTL on stage tables (DSQ not seen yet).
- **Where women's races sit:** answered. One season page: a timeline row each, and a Men / Women / All switch.

## Known gaps

- **The last stage's standings** are under DataRide's "Final Classification" race, not the stage; the pipeline moves them across.
- **The women's Tour has no youth table after stage 9.** The pipeline ranks the riders from the stage 8 youth standings by the final overall standings, marks the table `derived` and the page says so. It matches Wikipedia's winner (Niedermaier).
- **Bad gaps:** DataRide gives two riders on the Tour's stage 21 a gap of "+-53"; they're kept with no gap and a NOTE.

- **One-day races** come from DataRide as a single "Final Classification" race; their gaps are sometimes written "00:01:00" with no "+" (a value under the winner's time is a gap).
- **Wikipedia's Itzulia Women stage dates** are a day later than DataRide's and the UCI calendar's; left as a NOTE.
- **Team names:** national teams at the championships are named by rule (capitals, "and" in lower case); every other team is in `road/config/teams.yaml`.
- No start or finish times anywhere (DataRide gives dates only), so the feed's events are all-day.
- No team classification in DataRide.
- DataRide's stage type is wrong at least once (Itzulia stage 1), so Wikipedia decides the type.
- Wikipedia pages are edited by anyone. The checks against DataRide (stage count, stage winners) catch the obvious slips, but towns and distances aren't checked against anything.
- DataRide dates are midnight on the UCI's Swiss clock, as for /cx/: read them there.

Earlier seasons (2020–2025):
- DataRide calls the overall tables' race "Final Result" (or "Final result") before 2026; both are read.
- Some races aren't in every season: cancelled (2020–2022: the Australian, Chinese and Canadian races, Paris–Roubaix 2020…), or not in the WorldTour that year (the Giro Donne in 2021). The run notes each one missing from the calendar inside its `seasons`.
- No Wikipedia page: Simac Ladies Tour, the Vårgårda races, the 2021 women's San Sebastián, the 2020 Europeans' events and a few early women's editions. They have results but no stage routes or terrain.
- Wikipedia's stage table couldn't be read for the 2023 Tour of Chongming Island and RideLondon Classique (unusual layouts): no routes or terrain there.
- A one-day team time trial (Vårgårda 2022) is won by a team: the pages show the team, not its first rider.
- Some standings tables give the other riders' total times instead of gaps (the 2023 Giro Donne); a time without a "+" that's at least the leader's is turned into a gap.
- DataRide's youth table after stage 6 of the 2025 Giro Women holds points, not times; a youth table whose leader is faster than the overall leader is left out (with a NOTE), and the one before carries over.
