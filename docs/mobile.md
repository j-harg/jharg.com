# Making the site work on phones

Audited 6 December 2026. Steps 1 and 2 are done; **step 3 is next**.

The approach: one site that adapts, fixing the shared piece rather than each page, and rearranging content on a phone
rather than removing it (Google indexes the phone version).

1. Done: a table layout for phones, `app/src/lib/PhoneTable.tsx`, on the road season and cx results.
2. Done: every other table, except `/road/races/` (a real grid: it scrolls sideways with its first column fixed) and the
   short one in the pricing article.
3. **Next: small shared fixes** (below).
4. Page order and length.
5. Move the table layout to Gridline, with tests at phone width.

## Checking

`node scripts/check-phone.mjs` measures each kind of page at 375px and 320px and changes nothing; how to run it is at the
top of the file. The figures here are from 7 December 2026. It's Chrome acting as a phone: try changes on a real iPhone
too. To open the built site on a phone on the same Wi-Fi: `npm run build && npm run preview -- --host --port 4174`, then
the computer's address with `:4174` in the phone's browser. At 641px and wider nothing should change.

## Step 3: small shared fixes

### In the gridline repo (a branch and a pull request, then `npm run sync-gridline` here)
These are faults in core's own CSS (`src/core/core.css`), so fix them there, not with overrides here. Gridline has no
width or touch rules yet: agree one phone breakpoint (the site's shell and tables use 640px).
- **Fields:** `.gl-input` text is 15px. iPhone Safari zooms the page in when a field under 16px is tapped. Make it 16px on
  touch screens; don't turn zoom off. Affects every page with a picker or search box.
- **Tap sizes:** inputs are 36px tall, segmented buttons 30px, breadcrumb links under 24px. Give them larger tap
  areas on touch screens (`@media (pointer: coarse)`): 24px is the least allowed, about 44px is comfortable.
- **Top bar:** at 320px it makes every page 326px wide. Part of the fix may be `app/src/shell/shell.css`.
- **Segmented controls:** ones too wide for the screen are cut off with no sign there's more: Show on `/cx/` (435px in 302),
  Races (420 in 300) and The season's best (369 in 341) on `/road/`, the tabs on a stage (400 in 341). Let core scroll
  them with a visible hint, then remove the stopgaps here (`.cx-control .gl-seg`, `.road-control .gl-seg`).
- **Sport's timeline:** on `/road/` a tap on a tiny dot opens the race straight away. A first tap should show the tooltip.

### Here
- **Captions that say "hover" or "click":** word them for both, or switch with `@media (hover: none)`. In
  `app/src/domains/`: `energy/duos/` BandGrid, Trends and RegionHistory; `energy/tnuos/` Trends and ZoneHistory;
  `energy/pricing/PricingPage`; `road/RoadTimeline`; `road/EditionPage` (jersey runs); `cx/SeasonTimeline`. Check a tap
  really does what each one says.
- **Small links left:** start times on `/cx/` (27), stage wins on a rider's page (60), the series checkboxes on `/cx/`, the
  grid on `/road/races/`.
- **Chart labels:** on `/cx/stats/` the years under "How close is the racing?" overlap and "Nations in the top 10" shrinks to
  8px. DUoS charts have 10px labels. The cx timeline's row labels touch the edge of their card.
- **DUoS at 320px:** `.en-calc-inputs` makes the page 351px wide.
- **Pages that jump as they load** (layout shift; 0.1 or less is good, over 0.25 poor): cx result 0.299, story 0.236,
  one-day race 0.211, stages 0.164, cx stats 0.149; most others are about 0.12, probably one shared cause (the placeholder
  shown while a section loads). Give placeholders the height of what replaces them.

### Done when
The script lists no field under 16px, no page wider than 320px, no "hover" captions shown on a touch screen, and layout
shift of 0.1 or less; and any links still under 24px are ones we chose to leave.

## Step 4: page order and length
Screens of scrolling now: cx 15.1, a stage 14.0, road 13.2, one-day race 13.1, race overall 12.4, DUoS 10.6, rider 9.6.
- `/cx/`: "Latest videos" is 8 full-width cards (about 3.5 screens) above the season: a row to swipe, or fewer. The season table
  itself came out 30% longer than the sideways one; its video buttons take the most room.
- `/road/`: "The season's best" comes after about 9 screens of races.
- Stats two across, and a compact podium.
- Phones have no Day/Night switch (`.shell-theme` is hidden at 640px and under).
- Details only in `title` tooltips, which a tap doesn't show.

## Guidance
- Tap sizes: [WCAG's 24px minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html),
  [about 48px for comfort](https://web.dev/articles/accessible-tap-targets)
- [Working at 320px](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) (data tables are exempt)
- [Tables on phones](https://www.nngroup.com/articles/mobile-tables/)
- [Google indexes the phone version](https://developers.google.com/search/docs/crawling-indexing/mobile/mobile-sites-mobile-first-indexing)
- [Speed and layout shift limits](https://web.dev/articles/defining-core-web-vitals-thresholds)
- [Asking whether a device can hover](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/hover)
