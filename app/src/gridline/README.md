# Gridline in jharg.com: a core and two domains

Gridline is the design system: a **core** and two **domains**, `gridline/energy` and `gridline/sport`. All three live
in the `j-harg/gridline` repo, vendored at `vendor/gridline/`. New shared pieces are built here first, in the domain's
folder, and move to the gridline repo later. This file is the rules and the ledger of what's waiting to move. **Keep the ledger current**: every piece added here, merged, or promoted.

## Where things go

| Layer | Holds | Lives | Import from |
|---|---|---|---|
| Core | No subject meaning; any domain could use it. Highest bar: docs, a11y and visual tests. | gridline repo (vendored) | `app/src/gridline` |
| Energy | Electricity's meanings: fuels, carbon, prices, the GB hex map, regions. | gridline repo (vendored); new pieces in `energy/` here | `app/src/gridline/energy` |
| Sport | Sport's meanings: terrain, jerseys, medals, stages, races. | gridline repo (vendored); new pieces in `sport/` here | `app/src/gridline/sport` |
| Section | One page's own pieces, data, routing, analytics. | `app/src/domains/<section>/` | (itself) |

Rules:
- **Promote** a section's piece to its domain when a second section needs it (cx and road both do). Promote a
  domain's piece to core when it has no subject meaning left and another domain could use it.
- A domain uses only core and itself, never a section: components take small data shapes (a stage is
  `{n, label, type}`), and anything a section knows (dates, URLs, analytics) comes in as props.
- A domain composes core; it never restyles `gl-*` classes. **A section restyling `gl-*` is a bug report against
  core**: list it under "Core, to add" below.
- Colours are tokens in the gridline repo's token files (core `tokens.json`, `energy.json`, `sport.json`), each with
  Day and Night values and the same contrast checks as core. Sections write no palettes: they name meanings over
  tokens (`--cost-network: var(--category-2)`) on `:root, [data-theme]`, so a nested theme follows. A new colour a
  section needs goes into a token file first (stage it in a section's CSS only until the next gridline change).
- Class prefixes: core `gl-`, energy `ge-`, sport `gs-`. Tokens are named for their meaning (`--terrain-flat`,
  `--medal-gold`, `--fuel-wind`), not their layer.
- Pages import a layer from its entry point (`gridline`, `gridline/energy`, `gridline/sport`), so moving a piece
  between repos only changes the entry file.

## When to promote to the gridline repo

Do it as one piece of work, in the gridline repo, when any of these is true:
- a ledger section below has five or more items ready;
- someone is about to work in the gridline repo anyway.

Each promotion: move the code and its CSS, add its README and example to the gridline docs, run the a11y and visual
tests, bump the version, `npm run sync-gridline` here, point the entry file at the vendored copy, delete the staged
copy, and update this ledger.

## Route

1. Boundaries agreed (6 Dec 2026). Name stays Gridline; `current` and `flare` keep their names.
2. Gridline repo: TypeScript source and a build emitting ES modules per entry point (`gridline`, `gridline/energy`,
   `gridline/sport`) plus the `window` bundle its docs site uses. Done 6 Dec 2026 (j-harg/gridline#2), synced here.
   jharg.com still loads the `window` bundle; `vendor/gridline/dist/esm` is there for when imports switch to it.
3. Split tokens into core, energy and sport files; core gains the categorical palette. Done 6 Dec 2026
   (j-harg/gridline#3), synced here. Moved: sport's terrain, medal and race tier tokens (`--tier-classic` was road's
   `--road-classic`) into `sport.json`; fuel, carbon and price into `energy.json` (hex tokens stay core); new
   `--category-1` … `6` in core. `tokens.css` still has every layer; `core.css`, `energy.css` and `sport.css` have one
   each. One-declaration theming wasn't needed: the token files already give each colour once
   (Day and Night side by side) and the build writes the theme blocks, so sections now only assign meanings
   (`--cx-wc: var(--category-1)`) and write no palettes of their own.
4. Energy components and icons moved behind `gridline/energy`: Gridline 3.0.0, with a docs section per domain. Core
   names no fuel or scale (its tests check). Energy's classes are `ge-*`.
5. Sport moved from here to the gridline repo, in the same release (both 6 Dec 2026,
   j-harg/gridline#4), synced here. `SeasonTimeline` became plain SVG
   on the way, so Gridline needs only React and the calendar pages no longer load Plot. jharg.com still loads the
   `window` bundle, which has every layer; `sport/index.ts` and `energy/index.ts` pick out theirs.
6. Core gains (below) land; the section overrides go.
7. Core docs describe Gridline without the grid; each domain says what its colours mean.

Promoted: the table that stacks on a phone, jharg.com's `lib/PhoneTable`, is core's `StackTable` in Gridline 3.2.0 (j-harg/gridline#6)
(14 Dec 2026), with `DataTable` columns taking `at`. Its classes are `gl-stack*` and `gl-at-<slot>`.
Gridline 3.3.0 (18 Dec 2026, from the table audit; branch `tables-tablet-widths` in the gridline repo): `StackTable stackAt="tablet"`
(stacks at 1000px and under: the cx and road season calendars), `StackTh width` (fixed widths, so tables one under another
line up: road rider pages), and number column headings in the headings' font, not the numbers'.

## Ledger

Status: **staged** (built here, ready to move), **to stage** (still inside a section), **to move** (in vendored
core, belongs in a domain).
A piece leaves the ledger once it's merged in the gridline repo and synced here; the route says what each step moved.

### Sport → `gridline/sport`
| Piece | Status | Where now | Notes |
|---|---|---|---|
| Mini stage strip and its key | to stage | `road/parts.tsx` Stages/StagesKey | the ribbon's small size |
| Race story chart | to stage | `road/StoryPlayer.tsx` | its SVG chart anatomy is a core gain |
| Leader cards, jersey runs | to stage | `road/EditionPage.tsx` Leaders/JerseyRuns | |
| HighlightLink without a thumbnail | to add | `lib/spoilers.tsx` BLANK_THUMB | a hidden result's video passes a transparent `thumb`; sport could take `thumb={null}` (a plain tile with the play button) |
| Spoiler switch and "Show result" | maybe | `lib/spoilers.tsx`, `lib/spoilers.css` | cx and road; sport if another sport section wants it |

### Energy → `gridline/energy`
| Piece | Status | Where now | Notes |
|---|---|---|---|
| RegionPicker, RegionMapView, deviation steps | to stage | `energy/shared.tsx` | |

### Core, to add
| Piece | Status | Where now | Notes |
|---|---|---|---|
| TimeSeries without settlement periods | to fix | gridline repo, `src/core/charts.ts` | 48 values read as `SP 34 · 16:30`: energy's wording, still in core |
| Rich tooltip (picture, edge nudge) | to stage | `road/parts.tsx` RichTip | |
| Tabs as links (`aria-current`) | to stage | `road.css .road-tabs` | restyles `gl-tab` |
| Sticky table header above positioned cells | to fix | `road.css .road-season-wrap thead th` | restyles a `gl-table` |
| Observable Plot styling | to stage | `lib/GlPlot.tsx`, `lib/glplot.css` | with `onChartPick` (a first tap shows the tooltip, a second picks) |
| Link with a larger tap area (`.tap`), hover or tap wording | to stage | `shell/shell.css`, `lib/Hint.tsx` | |
| SVG chart anatomy (axes, grid, end labels) | to stage | `road.css .road-anim-*` | |
| Visually hidden text (`.sr-only`) | to stage | `shell/shell.css` | core has none; YieldStrip inlines its own |
| Card row that swipes on a phone | to stage | `cx.css .cx-latest` | restyles sport's `gs-video-grid` at 640px and under; any card grid could do it |
| Pill link | to stage | `road.css .road-pill` | road's Watch pills (with sport's PlayIcon) |
| Calendar subscribe menu | maybe | `lib/AddToCalendar.tsx` | cx and road |
| Article layout | maybe | `energy/article.css en-*` | if other sections get long-form pages |
