# Gridline in jharg.com: a core and two domains

Gridline is the design system. It's becoming a **core** and two **domains**, `gridline/energy` and `gridline/sport`.
The core lives in the `j-harg/gridline` repo, vendored at `vendor/gridline/`. The domains, and the pieces on their way
into core, are being built here first and will move to the gridline repo later. This file is the rules and the
ledger of what's waiting to move. **Keep the ledger current**: every piece added here, merged, or promoted.

## Where things go

| Layer | Holds | Lives | Import from |
|---|---|---|---|
| Core | No subject meaning; any domain could use it. Highest bar: docs, a11y and visual tests. | gridline repo (vendored) | `app/src/gridline` |
| Energy | Electricity's meanings: fuels, carbon, prices, the GB hex map, regions. | `energy/` here, and inside vendored core today | `app/src/gridline/energy` |
| Sport | Sport's meanings: terrain, jerseys, medals, stages, races. | `sport/` here | `app/src/gridline/sport` |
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
- the gridline repo has its TypeScript build and per-domain entry points (route step 2 below); until then the sport
  layer stays here;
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
3. Split tokens into core, energy and sport files; core gains the categorical palette. Done 6 Dec 2026 on the gridline
   branch `token-layers` (j-harg/gridline#3), synced here from it. `tokens.css` still has every layer; `core.css`, `energy.css`
   and `sport.css` have one each. One-declaration theming wasn't needed: the token files already give each colour once
   (Day and Night side by side) and the build writes the theme blocks, so sections now only assign meanings
   (`--cx-wc: var(--category-1)`) and write no palettes of their own.
4. Energy components and icons move behind `gridline/energy`; Gridline 3.0.0; docs get a section per domain.
5. Sport moves from here to the gridline repo.
6. Core gains (below) land; the section overrides go.
7. Core docs describe Gridline without the grid; each domain says what its colours mean.

## Ledger

Status: **staged** (built here, ready to move), **to stage** (still inside a section), **to move** (in vendored
core, belongs in a domain), **in gridline** (moved to the gridline repo and synced; listed until its PR is merged).

### Sport → `gridline/sport`
| Piece | Status | Where now | Notes |
|---|---|---|---|
| Terrain, medal and race tier tokens (`--terrain-*`, `--medal-*`, `--tier-classic`) | in gridline | `tokens/sport.json` | route step 3; `--tier-classic` was road's `--road-classic` |
| Terrain classes (`gs-t-*`), `TERRAIN_LABEL`, `stageShort` | staged | `sport/` | |
| Jersey colours and swatch (`gs-j-*`, `gs-jersey`) | staged | `sport/sport.css` | |
| StageRibbon (`gs-ribbon*`) | staged | `sport/StageRibbon.tsx` | road Stages list, stage page and Story, 16px under the tabs on each; links, buttons or plain |
| Podium (`gs-podium*`, `gs-medal-*`) | staged | `sport/Podium.tsx` | merged from cx results and road (one-day head, final GC) |
| SeasonTimeline (`gs-timeline*`) | staged | `sport/SeasonTimeline.tsx` | merged; cx and road map their races onto it (road with lanes and click-through) |
| HighlightLink (row, stack, chip), `PlayIcon`, `runtime`, YouTube URLs | staged | `sport/Highlight.tsx` | merged from road VideoCard and cx VideoGrid/VideoChips. Maybe core later (a media link card) |
| Mini stage strip and its key | to stage | `road/parts.tsx` Stages/StagesKey | the ribbon's small size |
| Race story chart | to stage | `road/StoryPlayer.tsx` | its SVG chart anatomy is a core gain |
| Leader cards, jersey runs | to stage | `road/EditionPage.tsx` Leaders/JerseyRuns | |

### Energy → `gridline/energy`
| Piece | Status | Where now | Notes |
|---|---|---|---|
| HexMap entry point | staged | `energy/index.ts` | re-exports vendored core for now |
| Fuel, carbon and price tokens | in gridline | `tokens/energy.json` | route step 3; the hex tokens stay core |
| Fuel icons | to move | vendored core | gridline repo work |
| HexTile, HexMap, GenerationMix, MeritOrder, FrequencyGauge, YieldStrip, Pathway | to move | vendored core | |
| ScaleLegend's carbon and price presets | to move | vendored core | ScaleLegend itself stays core |
| RegionPicker, RegionMapView, deviation steps | to stage | `energy/shared.tsx` | |

### Core, to add
| Piece | Status | Where now | Notes |
|---|---|---|---|
| Categorical palette (`--category-1` … `6`) | in gridline | `tokens/tokens.json` | route step 3; cx's series and pricing's cost layers assign their meanings over it |
| Rich tooltip (picture, edge nudge) | to stage | `road/parts.tsx` RichTip | |
| Tabs as links (`aria-current`) | to stage | `road.css .road-tabs` | restyles `gl-tab` |
| Sticky table header above positioned cells | to fix | `road.css .road-season-wrap thead th` | restyles a `gl-table` |
| Observable Plot styling | to stage | `lib/GlPlot.tsx`, `lib/glplot.css` | |
| SVG chart anatomy (axes, grid, end labels) | to stage | `road.css .road-anim-*` | |
| Visually hidden text (`.sr-only`) | to stage | `shell/shell.css` | core has none; YieldStrip inlines its own |
| Pill link | to stage | `road.css .road-pill` | road's Watch pills (with sport's PlayIcon) |
| Calendar subscribe menu | maybe | `lib/AddToCalendar.tsx` | cx and road |
| Article layout | maybe | `energy/article.css en-*` | if other sections get long-form pages |
