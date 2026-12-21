# The weekly look at jharg.com

Once a week: what people searched for and found the site by (Google Search Console), what visitors did (PostHog), and
whether the site is set up so Google can find it. Then a short write-up of what it means and what to try, as a draft
email.

```bash
uv run analytics/weekly.py     # the last full week, Monday to Sunday
```

It writes, all kept off git (`.gitignore`; the repo is public and these are the owner's figures, only on this machine):

- `analytics/data/<week end>/`: everything pulled, as it came (`search.json`, `visits.json`, `health.json`)
- `analytics/reports/<week end>.md`: the week in tables, last week beside it
- `analytics/history.csv`: one line a week (clicks, impressions, position, views, visits, share of sampled pages indexed)

Search Console and PostHog keep their own history for 16 months and a year, so nothing is lost if these go.

## The two tools, briefly

- **Search Console** is Google's view of the site: every time a page was *shown* in Google's results (an impression),
  for which search, at what position, and whether it was clicked. It also says whether Google has *indexed* a page
  (taken it into its results at all). Figures arrive two or three days late, and the newest days can still move.
- **PostHog** counts what happens on the site: page views, where a visit started and came from, and the site's own
  events (`track()` in `app/src/lib/analytics.ts`: a calendar added, a video opened, a region picked...). It runs
  without cookies, so a "visitor" is one person on one day: nobody can be followed from one day to the next, and
  "returning visitors" can't be known. Adding a calendar feed is the best sign of someone coming back.

## Keys (once, by the owner)

Both go in `~/.zshrc` (or a file it reads), never in the repo, and are read-only.

**PostHog**
1. eu.posthog.com → your avatar → Settings → **Personal API keys** → Create.
2. Scope: **Query: Read** only, limited to this project. Copy the key.
3. The project's number is in the address bar: `eu.posthog.com/project/<number>/...`.
4. `export POSTHOG_PERSONAL_API_KEY=...` and `export POSTHOG_PROJECT_ID=<number>`.

**Search Console** (a Google Cloud "service account": a robot login that can only read this one property)
1. console.cloud.google.com → create a project (e.g. "jharg-analytics"; no billing needed).
2. APIs & Services → Library → **Google Search Console API** → Enable.
3. IAM & Admin → Service accounts → Create (name "search-console-reader"; no roles). Open it → Keys → Add key →
   JSON. Save the file as `~/.config/jharg/search-console-key.json` (`chmod 600` it).
4. Search Console → Settings → **Users and permissions** → Add user: the service account's email
   (`...@...iam.gserviceaccount.com`), permission **Restricted**.
5. Another place for the key: `export GSC_KEY_FILE=/path/to/key.json`.

A source with no key is left out of the report, with a line saying so; the site checks always run.

## The write-up

After the script, Claude reads the report (and last weeks' in `analytics/reports/`, and `history.csv`) and replaces
"What it means" at the end of the report with, in plain words for someone new to both tools:

1. **The week in three lines**: up, down, or too few to say (under ~50 visits a week, say so rather than read trends
   into noise).
2. **What people came for**: the searches and pages that brought them, and what they did once here.
3. **Try this week**: one to three concrete changes, each tied to a figure (a search nearly on page one and the page
   it should land on; an action nobody uses; a page that's slow or where people click dead things).
4. **Is the site set up well**: indexing, sitemap, errors, speed. One line if all's well.
5. **Worth watching**: anything that needs another week or two before it means something.

Then it puts the write-up in a draft email to the owner (Gmail), subject "jharg.com: week to <date>", and doesn't
send it. Ideas that keep coming up go in `docs/todo.md` or `ideas/` once the owner agrees.

## Later

Proper scheduling (a GitHub Action, or a scheduled run on this machine) once it's earned its keep; for now a weekly
reminder runs it.
