# Making the site work on phones

Audited 6 December 2026. All five steps are done (14 December 2026).

The approach: one site that adapts, fixing the shared piece rather than each page, and rearranging content on a phone
rather than removing it (Google indexes the phone version).

1. Done: a table layout for phones (now Gridline's `StackTable`), on the road season and cx results.
2. Done: every other table, except `/road/races/` (a real grid: it scrolls sideways with its first column fixed) and the
   short one in the pricing article.
3. Done: small shared fixes (below), with Gridline 3.1.0.
4. Done: page order and length (below).
5. Done: the table layout moved to Gridline 3.2.0 as `StackTable` (and `DataTable` columns take `at`), with tests on a
   320px phone in the gridline repo.

## Checking

`node scripts/check-phone.mjs` measures each kind of page at 375px and 320px and changes nothing; how to run it is at the
top of the file. The figures here are from 8 December 2026. It's Chrome acting as a phone: try changes on a real iPhone
too. To open the built site on a phone on the same Wi-Fi: `npm run build && npm run preview -- --host --port 4174`, then
the computer's address with `:4174` in the phone's browser. At 641px and wider nothing should change.

## Step 3, done: what to keep doing
- **Touch and width are separate.** Sizes for a finger go in `@media (pointer: coarse)`, layout in `@media (max-width: 640px)`.
- **A table too wide for a tablet** stacks there too: `StackTable stackAt="tablet"` (1000px and under), and its page's stacked-row rules use
  `@media (max-width: 1000px)` (the cx and road season calendars). Check 641–1000px with `node scripts/check-phone.mjs`'s sideways-scroll line.
- **Tables one under another** (a season each) give their columns the same `StackTh width`, so they line up whatever's in them.
  Gridline 3.1.0 does both for its own controls: 44px tall and 16px text in fields (iPhone Safari zooms in on less), a top bar
  that fits 320px, and segmented controls that scroll and fade out on the side with more.
- **A link on its own** (not in a sentence) gets the class `tap` (`shell.css`): 16px taller to a finger, no different to look at.
- **What a hover shows, a tap shows too.** On the timelines and the energy charts the first tap shows the details and a second
  opens or selects: Gridline's `SeasonTimeline` does it, and `onChartPick` (`lib/GlPlot.tsx`) does for Plot charts. Captions
  use `<Hint mouse="Hover…" touch="Tap…" />` (`lib/Hint.tsx`).
- **Nothing moves as a page loads.** `<PageLoading />` (`lib/PageLoading.tsx`) fills the screen, so the footer isn't pushed down.
  Pickers are there from the start, and charts are drawn before the first paint.

Left on purpose: riders' names in the list of abandons (a run of text), stage numbers in the list of stages (the whole row opens
the same page), and the letters inside the timelines' small pills.

## Step 4, done: page order and length
Screens of scrolling at 375px (`check-phone.mjs`), before → after: cx 15.5 → 12.1, a stage 14.0 → 5.1, one-day race 13.1 → 4.7,
race overall 12.4 → 4.5. Wide screens are unchanged.
- `/cx/`: "Latest videos" is a row to swipe (`.cx-latest`), the next card showing at the edge. In the season table, a video
  that a second channel also posted waits behind "+ n more".
- `/cx/`: "+ U23 & juniors" opens those races' start times on a tap (they were only in a hover tooltip).
- `/road/`: "The season's best" comes before the races and winners (it's short; they're screens long). Same length, but
  the summary is no longer 9 screens down.
- Results tables on a race page show the top 30 and every British rider, then "Show all n riders". A search shows every match.
- The Day/Night switch is in the footer on phones (`.shell-theme-foot`).
- Stats were already two to a row, and the podium is a third of a screen: left as they are.
- Still long, and fine for now: `/road/` 13.4 (its races table), past cx seasons 10.7 (every race has results and videos),
  DUoS 10.8 and TNUoS 9.6 (articles), a rider 10.0 (a screen per season).

## Guidance
- Tap sizes: [WCAG's 24px minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html),
  [about 48px for comfort](https://web.dev/articles/accessible-tap-targets)
- [Working at 320px](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) (data tables are exempt)
- [Tables on phones](https://www.nngroup.com/articles/mobile-tables/)
- [Google indexes the phone version](https://developers.google.com/search/docs/crawling-indexing/mobile/mobile-sites-mobile-first-indexing)
- [Speed and layout shift limits](https://web.dev/articles/defining-core-web-vitals-thresholds)
- [Asking whether a device can hover](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/hover)
