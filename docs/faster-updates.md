# Faster race updates: the outside timer

GitHub starts scheduled workflows late, often by hours (05:17 runs started at 07:44 and later in December 2026),
so same-day winners and highlights missed the day. An outside timer that keeps time starts the cyclocross update
every 15 minutes instead, and the run itself decides whether there's anything to do.

## How it works

- The timer (cron-job.org) asks GitHub's API to start `cx-update.yml` with `timer: true`, every 15 minutes.
- The run's first step, `python3 cx/pipeline/due.py`, takes about a second and needs no network. It goes ahead only
  when an elite race finished (its start time plus an hour) in the last 12 hours and its winner or highlights aren't
  in yet. Otherwise the run stops there: nothing installed, fetched or committed.
- A timer run that does go ahead is an ordinary update: results from DataRide while they're incomplete, the
  channels' videos, a commit and a deploy if anything published changed. A source that fails doesn't fail a timer
  run (that would be an email every 15 minutes); the daily runs still report it.
- GitHub's own schedule (05:17 daily, 18:47 Friday to Sunday) stays as it was, as the fallback.
- A championship over two days fetches results once its first elite race is done, rather than waiting for the last day.

## Setting it up (once)

1. **A GitHub token for this repo only.** github.com → Settings → Developer settings → Personal access tokens →
   Fine-grained tokens → Generate new token.
   - Name: `jharg timer`. Expiration: a year (put a reminder in the calendar to renew it).
   - Repository access: Only select repositories → `j-harg/jharg.com`.
   - Permissions → Repository permissions → **Actions: Read and write**. Nothing else.
   - Copy the token: it's shown once.
2. **The timer.** Sign up at cron-job.org (free), then Create cronjob:
   - Title: `jharg cx update`.
   - URL: `https://api.github.com/repos/j-harg/jharg.com/actions/workflows/cx-update.yml/dispatches`
   - Execution schedule: every 15 minutes, from 10:00 to 23:45, every day, time zone Europe/London.
   - Advanced → Request method: **POST**.
   - Headers:
     - `Accept: application/vnd.github+json`
     - `Authorization: Bearer <the token>`
     - `X-GitHub-Api-Version: 2022-11-28`
   - Request body: `{"ref":"main","inputs":{"timer":"true"}}`
   - Save, then "Test run": GitHub answers **204** and a "Cyclocross data update" run appears under Actions.
3. **Check it.** `gh run list --workflow cx-update.yml` shows a run every 15 minutes. Off race days each one takes a
   few seconds and its "Anything due?" step prints `nothing due`.

If the token expires or is revoked, the timer gets 401s (cron-job.org can email on failures) and the site falls back
to GitHub's own schedule. Nothing else breaks.

## Not yet

- **Road.** A race under way stays planned until it's over (`road/SPEC.md`), so more runs wouldn't show stage
  results sooner. Doing that means a due check like `due.py` and fetching a stage race's finished stages while it's
  still on.
- **Shorts crowding the feed.** A channel's RSS feed lists its latest 15 uploads. On a World Cup day TNT posts more
  Shorts than that, so a highlights video can fall out of the feed between runs; runs every 15 minutes make that
  much less likely, and the daily gap search (the YouTube API's search, for a finished race with no race video we can
  link) finds it from the next day.
