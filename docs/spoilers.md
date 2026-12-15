# Spoiler hiding

Built December 2026 for /road/ and /cx/: results now go up the same day, so someone watching a race in the evening
would otherwise see who won first.

## How it works
- A switch, "Results: Show / Hide recent" (`SpoilerSwitch` in `app/src/lib/spoilers.tsx`). Off by default; when on it's
  remembered in the browser (`localStorage["jharg-spoilers"] = "hide"`, said on `/privacy/`).
- When on, a race's result is hidden if it finished in the last `FRESH_DAYS` (3) days (today and the three before, in
  the visitor's time zone), or is under way. A stage race hides only its recent stages.
- "Show result" reveals one race, every stage of it, everywhere, for that visit (in memory; a reload hides it again).
- Keys: `road:<race>/<year>`, `cx:<event id>`.
- Analytics: `spoilers_switched` (`hide`, `section`), `spoiler_revealed` (`section`).

## Where the switch is
On a page with a recent result (or anywhere once it's on): `/road/<year>/`, a road race's page, `/cx/`, a cx results page.

## What each page hides
**Road** (`useHiddenRace` in `road/parts.tsx`, race pages through `useHiding` in `EditionPage.tsx`):
- Season table: winner (and leader) and jerseys become "Show result"; the season's best leaves hidden races out.
- Timeline tooltip: "Result hidden".
- `/road/races/`: the cell says "Hidden". A race's every-year page: its winner, and it isn't counted in the stats.
- Race page: the recent stages are cut as if not raced (the `?asof` cut), with a note naming them and "Show them".
  The stage list marks them "Results hidden"; a hidden stage's page says "Result hidden" with its highlights card
  without the thumbnail (`VideoCard blank`). A one-day race shows only the note and the highlights card.
- Home page: the Grand Tours card says "Result hidden".

**Riders** (`/riders/<id>/`, a trial): a recent race's place and stages become "Show result", and it's left out of the wins
and titles. Keys are the race's own, or `rider:<discipline>:<date>:<race>` for one we have no page for.
`/riders/` shows only race and win totals, with no race named, so it has no switch; a total does include a fresh win.

**Cx** (`hideRecent` in `cx/data.ts` takes the winners off hidden races, so the table, timeline and win counts drop them):
- Season table: "Show result"; video links lose their titles (the tooltip).
- Latest videos: no title tooltip, no thumbnail.
- Results page: only the note, and the video chips without titles or thumbnails.
- Home page: the latest results card says "Result hidden".

## Not covered
- Rider pages (`/road/riders/<id>/`) and `/cx/stats/` show everything: you go there to look a rider or a season up.
- Page titles, link previews and the calendar feeds never name winners, so need nothing.
