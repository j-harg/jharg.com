# Faster race updates

GitHub starts scheduled workflows late, often by hours (05:17 runs started at 07:44 and later in December 2026),
so with one or two runs a day, same-day winners and highlights missed the day.

## How it works (from 14 December 2026)

- `cx-update.yml` has a third schedule: every 15 minutes from 09:07 to 23:52 UTC. GitHub starts these late too, but
  with one queued every 15 minutes, a late run holds up only itself rather than the whole day.
- Such a run's first step, `python3 cx/pipeline/due.py`, takes about a second and needs no network. It goes ahead
  only when an elite race finished (its start time plus an hour) in the last 12 hours and its winner or highlights
  aren't in yet; then, up to 30 hours after the race, once an hour (a run in the first quarter of the hour) while
  its highlights still aren't in. The UCI posts World Cup highlights the next day: Glasgow's (13 December 2026) came
  18 and 22 hours after the races. Otherwise the run stops there: nothing installed, fetched or committed. Runs on a
  public repo are free.
- A run that does go ahead is an ordinary update: results from DataRide while they're incomplete, the channels'
  videos, a commit, and a deploy if anything published changed. A source that fails doesn't fail a 15-minute run
  (that would be an email every 15 minutes); the daily runs still report it.
- The daily runs (05:17, and 18:47 Friday to Sunday) are as they were and always run in full.
- A championship over two days fetches results once its first elite race is done, rather than waiting for the last day.
- `gh workflow run cx-update.yml -f timer=true` starts a run that behaves like a 15-minute one, for testing.

- Every run that goes ahead also rebuilds the rider pages (`riders/pipeline/publish.sh`), after its own results are pushed.

## Road (from 14 December 2026)

- `road-update.yml` runs every 30 minutes, any hour (races in Australia finish in the early hours UTC). Its first step,
  `python3 road/pipeline/due.py`, goes ahead only when a stage or one-day race may have finished (from 14:00 in the
  race's time zone, for 12 hours) and its result or highlights aren't in yet. Road has no start times, so 14:00 is
  the earliest a stage finishes; most finish between 15:00 and 17:30.
- Such a run passes `--quick`: the race just run is fetched fresh, and races to come keep their cached route.
- A stage race under way now has its stages raced so far (`road/SPEC.md`), so these runs show each stage the same day.
- Every half hour, not 15 minutes: a road run asks DataRide for every stage of the race, more than a cx run does.
- `gh workflow run road-update.yml -f timer=true` starts a run that behaves like a half-hourly one.

## If GitHub is still too late: Cloudflare Workers

The first race weekend shows how late the 15-minute runs start (`gh run list --workflow cx-update.yml`, comparing
each run's start with its schedule). If results still take more than half an hour or so to appear, move the timer to
Cloudflare, whose scheduled Workers run on time and are free at this size:

- A small Worker in this repo (`timer/`), deployed once with `npx wrangler deploy`, on a cron trigger every 15 minutes.
  It reads `https://jharg.com/cx/data/events.json`, makes the same check as `due.py`, and only when something is due
  asks GitHub's API to start `cx-update.yml` with `timer: true`.
- It needs a fine-grained GitHub token for this repo only (Repository permissions → Actions: Read and write),
  stored as the Worker's encrypted secret (`npx wrangler secret put GITHUB_TOKEN`), never in the repo.
- Then the 15-minute GitHub schedule can go.

We decided against small cron services (such as cron-job.org): the token would sit with a third party we don't know.

## Not yet

- **Shorts crowding the feed.** A channel's RSS feed lists its latest 15 uploads. On a World Cup day TNT posts more
  Shorts than that, so a highlights video can fall out of the feed between runs; runs every 15 minutes make that
  much less likely, and the daily gap search (the YouTube API's search, for a finished race with no race video we can
  link) finds it from the next day.
