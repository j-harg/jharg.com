# Publishing from an analysis project

How work in `pricing-model` and `energymap` (private, checked out beside this repo) becomes a page here. Written
17 December 2026; not used yet, so change it once the first piece has been through.

**The split.** The analysis project decides what's true and what may be published. This repo decides how it's shown. What
passes between them is an **edition**: a small folder with a brief and data files. A page never reads an analysis
project any other way, and an analysis session never edits this repo.

```
analysis project                                                        jharg.com
0 explore → 1 brief → owner agrees → 2 edition  ──(listed files)──→   3 page → owner agrees → 4 push
                          ↑                                                │
                          └────────── "the page needs this figure" ────────┘
```

This repo is **public**, and so is everything in its history. A file copied here is published, page or no page.

## Start here: you've been asked to publish something
Work out where it has got to, say so in a line, and do the next step only.

| You're in | What's there | Do |
|---|---|---|
| the analysis project | no `publish/<piece>/brief.md` | Find the page or work they mean and the code and data behind it. Write the brief and port list (Part 1), then stop for the owner to agree it |
| the analysis project | a brief the owner has agreed | Build the edition, run its checks, show the figures, then give the owner the prompt to use in jharg.com |
| the analysis project | an edition already | It's a refresh, or a change the page asked for: rebuild it and show what changed |
| jharg.com | an edition | Build or update the page (Part 2) |
| jharg.com | no edition | Stop: it starts in the analysis project |

Write `Agreed: <date>` at the top of the brief when the owner agrees it. If it isn't clear which work they mean, ask.

## Part 1: in the analysis project

Everything for a piece goes in `publish/<piece>/`, committed there: `brief.md`, the script that makes the data, and `out/`.

### Exploring on the project's own site (optional)
Each project can have a private site for working ideas out, free to use its database, Python and a local server. A page
there can be the **draft** of a page here. It's a draft of the idea, not code to copy: the page is rebuilt here in React.
Nothing is required of an exploring page, but these make one easy to move:
- **Gridline**, its built files copied from `../jharg.com/vendor/gridline/` and never edited: tokens and components rather
  than its own colours and controls. Check `VERSION` matches when the move starts.
- **Fetching, working out and drawing kept apart**: the page gets plain JSON from one place, and calculations are
  functions that take values and return values, with no database or page in them.
- **Figures in the text come from the data**, not typed in.

### The brief (first, and the owner agrees it before any data is made)
1. **The question**, in one sentence, and who is asking it.
2. **What we found**: three to six findings, most important first, each with its figure, unit, date and where it comes from.
3. **What the reader can do**: look up, compare, filter, calculate. Leave out anything the data can't support.
4. **Gaps and limits**: what's missing, uncertain or out of date, in words that can go on the page.
5. **May we publish it?** A line per source: its terms (with a link and the date read), the credit it wants, and yes, no or
   not known. "Not known" stays out of the edition. Personal data never goes in.
6. **How often it changes**, and what a refresh takes.
7. **What has to move** (the port list), if there's a draft or any code behind the piece. See below.

It says what the page must get across. If there's a draft, link to it and say which parts matter and which were only for
exploring; the final charts and layout are decided here.

### The port list
jharg.com is files only: no server, database or Python. So go through everything the draft does, one row each, and say
what becomes of it. The analysis session writes this, as it knows the code; the jharg.com session checks it before building.

| The draft… | On jharg.com |
|---|---|
| shows the result of a fixed query | The result, as a file in the edition |
| queries again when a region, year or supplier is picked | One table filtered in the browser if it's small (under about 500 KB compressed), otherwise a file per choice |
| lets you ask anything of the database | Leave it out, or pick the few questions worth a page |
| runs Python on what the visitor types (a bill, say) | Rewritten in TypeScript as plain functions. Python stays the reference: `cases.json` proves they agree |
| runs Python that's slow | Worked out beforehand for a set of typical cases, or left out |
| uses data we can't publish | Left out, results included, unless the source's terms allow publishing results |
| fetches from someone else's API as you use it | A copy in the edition, if its terms allow. Fetching from the visitor's browser needs the owner's yes |
| draws with Gridline | The same component here |
| draws its own chart or control | Gridline's nearest, or a new piece built here (`app/src/gridline/README.md`) |

For each file it creates, list the fields: name, unit, what it means, and whether it can be unknown. **Shape files for
the page, not like the database**: tables already joined, names instead of internal codes, one row per thing shown.
For each function to rewrite: where it is, its inputs and outputs, the rules it depends on (tax, rounding, dates), and the
awkward cases `cases.json` must include.

### The edition
- One script rebuilds `out/` from the project's own data with one command. Nothing in `out/` is edited by hand.
- `out/edition.json` describes the rest:
  ```json
  {"piece": "…", "schema": 1, "made": "2026-12-17", "data_to": "2026-12-16", "commit": "abc1234",
   "credits": ["…"], "files": {"products.json": "one row per product on sale"}, "figures": {"suppliers": 22}}
  ```
  `figures` holds every number the page's text quotes, so a refresh changes the words too. `schema` goes up when a field
  changes meaning, is renamed or is removed. `commit` is the analysis project's.
- Only the fields the page needs: no internal notes, keys or file paths. Units in the field name (`unit_rate_p_per_kwh`),
  and whether a price includes VAT. A value we don't know is `null`, never a guess or a blank that looks like "no".
- The script stops if a check fails: row counts, totals against the source, anything past its check-by date.
- A calculator also gets `cases.json`: worked inputs and answers from the project's own code, which the page must match.

## Part 2: in this repo

1. **Read the brief, its port list and `edition.json`**, and look at the draft if there is one (read it; change nothing
   there). Say what's unclear, missing or would work better another way before building.
2. **Copy only the files it lists**: to `src/data/<piece>/` (bundled with the page) if they're under about 200 KB together,
   otherwise to `public/energy/data/<piece>/` (fetched, split so a page loads only what it needs). Show the owner what changed.
3. **Port calculations first**, as plain functions with no React in them, and run them against `cases.json` before drawing
   anything. A difference is settled in the analysis project, never adjusted here.
4. **Build the article** as `CLAUDE.md` says ("To add an article"). Types for the data go beside the page, with the schema
   number they expect.
5. **No new facts here.** A page may filter, sort, round and format. If it needs another figure, that's a change to the
   edition: end with a list of changes wanted, for the owner to take to the analysis session.
6. **On the page**: the date the data was checked, the gaps from the brief, the credits. New sources go on `/privacy/` too.
7. **Check**: every figure in the text against `figures`, a calculator against `cases.json`, a phone (`docs/mobile.md`),
   then the typecheck and build. The owner sees it before it's committed.

## Refreshing a piece
Rebuild the edition, look at what changed in `out/`, copy it across, and read the page's text against the new figures. By
hand until a piece has been refreshed a few times without surprises. If the schema went up, change the page in the same commit.

## Prompts

In the analysis project:
> Prepare a piece for jharg.com: **[topic]**. Follow Part 1 of `../jharg.com/docs/publishing.md`. Write the brief only, then
> stop for me to agree it. Don't change anything in jharg.com.

Or, when there's already a page on the project's own site:
> I want to publish **[page]** on jharg.com. Follow Part 1 of `../jharg.com/docs/publishing.md`. Go through everything the page
> does and the code behind it, and write the brief with its port list: what becomes a file, what has to be rewritten in
> TypeScript, and what to leave behind. Then stop for me to agree it. Don't change anything in jharg.com.

When the brief is agreed, in the same session:
> The brief is agreed. Build the edition, run its checks, and show me the figures and what's in each file.

In this repo:
> Build the page for **[piece]** from `../[project]/publish/[piece]/`. Follow Part 2 of `docs/publishing.md`. Start by telling
> me how you'd lay it out, and show me it running before you commit.

To refresh, in the analysis project and then here:
> Refresh **[piece]**: follow "Refreshing a piece" in jharg.com's `docs/publishing.md`, and show me what changed.

## What's there already
- The DUoS, TNUoS and AAHEDC articles predate this. Their files in `src/data/` came from a script in an older project, now archived;
  the next time one needs new figures, make it a proper piece in `pricing-model` first.
- energymap's own plan (`docs/publish.md` there) has the same shape, with stricter checks and its own list of what is never
  published. Those rules stand.
