import {useParams} from "react-router";
import {Breadcrumbs, EmptyState, Stat} from "../../gridline";
import {PageLoading} from "../../lib/PageLoading";
import {StackCell, StackRow, StackTable, StackTh} from "../../gridline";
import {useTitle} from "../../shell/useTitle";
import {editionPath, editionsOf, useAllRoadSeasons} from "./data";
import {raceKind, rangeLabel} from "./format";
import {Dates, isStage, Jerseys, Stages, useHiddenRace, Winner} from "./parts";
import type {EditionSummary} from "./types";
import "./road.css";

/** /road/races/<race>/: every edition of a race since our seasons begin, newest first, with its winners. */
export function RacePage() {
  const {race} = useParams();
  const all = useAllRoadSeasons();
  const listed = Array.isArray(all) && race ? editionsOf(all, race) : [];
  const latest = listed[0];
  // the counts are of editions raced; one still to come is listed, and named in the lede
  const eds = listed.filter((e) => !e.upcoming);
  const next = listed.find((e) => e.upcoming);
  const hidden = useHiddenRace();
  useTitle(latest?.name ?? "Race");

  if (all === "error" || (Array.isArray(all) && !latest)) {
    return <EmptyState title="No such race">There's no race at this address. <a href="/road/races/">Every race</a>.</EmptyState>;
  }
  if (!latest) return <PageLoading />;
  if (!eds.length) return <RaceToCome e={latest} />;

  const stage = isStage(latest);
  // the names it has gone by, oldest last: "Critérium du Dauphiné (until 2025)"
  const names = eds.reduce<{name: string; to: number; from: number}[]>((out, e) => {
    const last = out[out.length - 1];
    if (last && last.name === e.name) last.from = e.year; else out.push({name: e.name, to: e.year, from: e.year});
    return out;
  }, []);
  const wins = new Map<string, {name: string; years: number[]}>();
  for (const e of eds) {
    if (!e.winner || hidden(e)) continue;
    const w = wins.get(e.winner.id) ?? {name: e.winner.name, years: []};
    w.years.push(e.year);
    wins.set(e.winner.id, w);
  }
  const most = [...wins].filter(([, w]) => w.years.length > 1).sort((a, b) => b[1].years.length - a[1].years.length);
  const first = eds[eds.length - 1].year;
  const lastWinner = eds.find((e) => e.winner && !hidden(e))?.winner;

  return <>
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Road", href: "/road/"}, {label: "Races", href: "/road/races/"},
        {label: latest.name}]} />
      <h1 className="display-l">{latest.name}</h1>
      <p className="body-l lede">
        {raceKind(latest)}: {eds.length === 1
          ? `run once in our seasons, in ${first}` : `${eds.length} editions since ${first}`}.
        {names.length > 1 && <> Called {names.slice(1).map((n, i) => <span key={n.name + n.to}>{i ? (i === names.length - 2 ? " and " : ", ") : ""}
          {/^the /i.test(n.name) ? "" : "the "}{n.name} {n.from === n.to ? `in ${n.from}` : `${n.from}–${n.to}`}</span>)}.</>}
        {next && <> The <a href={editionPath(next.race, next.year)}>{next.year} edition</a> is {rangeLabel(next.start, next.end)}{next.day_tbc ? " (the day to be set)" : ""}.</>}
      </p>
    </div>

    <div className="road-leaders">
      <Stat label="Editions" value={String(eds.length)} meta={eds.length > 1 ? `${first}–${eds[0].year}` : String(first)} />
      <Stat label="Winners" value={String(wins.size)} meta={lastWinner ? `Latest: ${lastWinner.name}` : undefined} />
      {most.length > 0 && <Stat label="Most wins" value={String(most[0][1].years.length)}
        meta={most.filter(([, w]) => w.years.length === most[0][1].years.length).map(([, w]) => w.name).join(", ")} />}
    </div>

    <section className="road-section">
      <h2 className="heading-2">Every edition</h2>
      <StackTable wrapClassName="road-season-wrap" className="road-table road-season-table road-by-year" head={<>
          <StackTh>Year</StackTh><StackTh>Dates</StackTh>{stage && <StackTh>Stages</StackTh>}<StackTh>Winner</StackTh>{stage && <StackTh>Other jerseys</StackTh>}</>}>
        {listed.map((e) => <StackRow key={e.id}>
          <StackCell at="lead"><a href={editionPath(e.race, e.year)} className="label gl-stack-open">{e.year}</a>
            {e.name !== latest.name && <div className="caption muted road-kind">{e.name}</div>}</StackCell>
          <StackCell at="sub" className="road-nowrap"><Dates e={e} /></StackCell>
          {stage && <StackCell at="sub2"><Stages e={e} /></StackCell>}
          <StackCell at="main" className="road-winner"><Winner e={e} /></StackCell>
          {stage && <StackCell at="more"><Jerseys e={e} /></StackCell>}
        </StackRow>)}
      </StackTable>
    </section>
    <p className="caption muted road-sources">Seasons from 2020, when the WorldTour race had UCI DataRide results; a year
      missing from the list wasn't held, or wasn't a WorldTour race that year.</p>
  </>;
}

/** A race new to our seasons, not yet run: its one edition to come */
function RaceToCome({e}: {e: EditionSummary & {year: number}}) {
  return <>
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Road", href: "/road/"}, {label: "Races", href: "/road/races/"},
        {label: e.name}]} />
      <h1 className="display-l">{e.name}</h1>
      <p className="body-l lede">{raceKind(e)}: new to our seasons. The <a href={editionPath(e.race, e.year)}>{e.year} edition</a> is
        {" "}{rangeLabel(e.start, e.end)}{e.day_tbc ? " (the day to be set)" : ""}.</p>
    </div>
  </>;
}
