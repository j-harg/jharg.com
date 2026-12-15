# To do

What's next, roughly in order. Private notes are in `ideas/` (gitignored); this list only points to them. Take an item
off when it's done (the commit says what was done).

## Road, before the 2027 season (Tour Down Under, 19 January)
- **Expected finish times**: road has no start times. Organisers publish timetables, each its own way.
- **Where to watch, per race**: `road/config/broadcast.yaml` is TNT for most races from one general source; check
  each spring classic and the smaller women's races (now "not known yet") against TNT's schedule as the season
  starts, and the Giro Women's UK rights. `/road/` opens on 2026 until the first 2027 result, so it has no "Next"
  line or "Watching in the UK" until then (`/road/2027/` has both).
- **Stage wins while a race is on**: the season's "Stage wins" table counts a race only once it's over
  (`roadpipe/season.py` leaves out `under_way` editions), so it lags during a Grand Tour.

## Riders (`riders/SPEC.md`)
- **Step 2, a trial**: Pidcock, Van der Poel and Pieterse at `/riders/<id>/`, everyone in our results at `/riders/`, and a page for each cyclocross rider,
  built 15 December 2026 and not linked from anywhere: settle the layout. **Step 3**: the headline list, a workflow, static pages and the menu, then cx and
  road rider pages all under `/riders/`, with riders' names linked everywhere; road plans from January.
- **Update rider calendars**: cx in November and December; road at the January team camps.

## Checks on dates
- **cx, after HG Cross Mol (17 December 2026)**: how late the 15-minute runs started and how soon results and
  highlights went up (`docs/faster-updates.md`). Cloudflare Worker only if GitHub is still too slow.
- **Road, at the Tour Down Under (19–24 January 2027)**: stage results the same day; DataRide's layout mid-race as
  `editions.finish_route` expects (built before any 2027 race was in DataRide).

## Smaller
- **SEO**: structured data (schema.org events and results); prerendering pages' text. List in `ideas/seo.md`.
  Google Search Console for jharg.com, and submit the sitemap (the owner's to set up).
- **Past cx seasons**: "+ n more" for a video a second channel also posted, as the current season has.
- **Shorts crowding the RSS feed**: a channel's feed lists 15 uploads (`docs/faster-updates.md`).
- **Gridline**: run "Visual baselines" in the gridline repo for the new `StackTable` example, and merge its branch.
- **Still long on a phone**: `/road/`'s races table, a past cx season (`docs/mobile.md`).

## Waiting, or parked
- **JK 2031 note**: waiting on details (`ideas/jk-2031.md`).
- **Affiliate links**: parked.
