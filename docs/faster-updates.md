# Faster race updates

GitHub starts scheduled workflows late, often by hours (05:17 runs started at 07:44 and later in December 2026),
so with one or two runs a day, same-day winners and highlights missed the day.

## How it works (from 14 December 2026)

- `cx-update.yml` has a third schedule: every 15 minutes from 09:07 to 23:52 UTC. GitHub starts these late too, but
  with one queued every 15 minutes, a late run holds up only itself rather than the whole day.
- Such a run's first step, `python3 cx/pipeline/due.py`, takes about a second and needs no network. It goes ahead
  only when an elite race finished (its start time plus an hour) in the last 12 hours and its winner or highlights
  aren't in yet. Otherwise the run stops there: nothing installed, fetched or committed. Runs on a public repo are
  free.
- A run that does go ahead is an ordinary update: results from DataRide while they're incomplete, the channels'
  videos, a commit, and a deploy if anything published changed. A source that fails doesn't fail a 15-minute run
  (that would be an email every 15 minutes); the daily runs still report it.
- The daily runs (05:17, and 18:47 Friday to Sunday) are as they were and always run in full.
- A championship over two days fetches results once its first elite race is done, rather than waiting for the last day.
- `gh workflow run cx-update.yml -f timer=true` starts a run that behaves like a 15-minute one, for testing.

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

- **Road.** A race under way stays planned until it's over (`road/SPEC.md`), so more runs wouldn't show stage
  results sooner. Doing that means a due check like `due.py` and fetching a stage race's finished stages while it's
  still on.
- **Shorts crowding the feed.** A channel's RSS feed lists its latest 15 uploads. On a World Cup day TNT posts more
  Shorts than that, so a highlights video can fall out of the feed between runs; runs every 15 minutes make that
  much less likely, and the daily gap search (the YouTube API's search, for a finished race with no race video we can
  link) finds it from the next day.
