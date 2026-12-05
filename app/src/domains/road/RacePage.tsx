import {useParams} from "react-router";
import {Breadcrumbs, EmptyState, Skeleton, Stat} from "../../gridline";
import {useTitle} from "../../shell/useTitle";
import {editionPath, editionsOf, useAllRoadSeasons} from "./data";
import {raceKind, rangeLabel} from "./format";
import {isStage, Jerseys, Winner} from "./parts";
import {RaceMark} from "./RoadTimeline";
import "./road.css";

/** /road/races/<race>/: every edition of a race since our seasons begin, newest first, with its winners. */
export function RacePage() {
  const {race} = useParams();
  const all = useAllRoadSeasons();
  const eds = Array.isArray(all) && race ? editionsOf(all, race) : [];
  const latest = eds[0];
  useTitle(latest?.name ?? "Race");

  if (all === "error" || (Array.isArray(all) && !latest)) {
    return <EmptyState title="No such race">There's no race at this address. <a href="/road/races/">Every race</a>.</EmptyState>;
  }
  if (!latest) return <Skeleton variant="chart" height={320} />;

  const stage = isStage(latest);
  // the names it has gone by, oldest last: "Critérium du Dauphiné (until 2025)"
  const names = eds.reduce<{name: string; to: number; from: number}[]>((out, e) => {
    const last = out[out.length - 1];
    if (last && last.name === e.name) last.from = e.year; else out.push({name: e.name, to: e.year, from: e.year});
    return out;
  }, []);
  const wins = new Map<string, {name: string; years: number[]}>();
  for (const e of eds) {
    if (!e.winner) continue;
    const w = wins.get(e.winner.id) ?? {name: e.winner.name, years: []};
    w.years.push(e.year);
    wins.set(e.winner.id, w);
  }
  const most = [...wins].filter(([, w]) => w.years.length > 1).sort((a, b) => b[1].years.length - a[1].years.length);
  const first = eds[eds.length - 1].year;

  return <>
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Road", href: "/road/"}, {label: "Races", href: "/road/races/"},
        {label: latest.name}]} />
      <h1 className="display-l"><span className="road-race-name"><RaceMark e={latest} />{latest.name}</span></h1>
      <p className="body-l lede">
        {raceKind(latest)}: {eds.length === 1
          ? `run once in our seasons, in ${first}` : `${eds.length} editions since ${first}`}.
        {names.length > 1 && <> Called {names.slice(1).map((n, i) => <span key={n.name + n.to}>{i ? (i === names.length - 2 ? " and " : ", ") : ""}
          {/^the /i.test(n.name) ? "" : "the "}{n.name} {n.from === n.to ? `in ${n.from}` : `${n.from}–${n.to}`}</span>)}.</>}
      </p>
    </div>

    <div className="road-leaders">
      <Stat label="Editions" value={String(eds.length)} meta={eds.length > 1 ? `${first}–${latest.year}` : String(first)} />
      <Stat label="Winners" value={String(wins.size)} meta={latest.winner ? `Latest: ${latest.winner.name}` : undefined} />
      {most.length > 0 && <Stat label="Most wins" value={String(most[0][1].years.length)}
        meta={most.filter(([, w]) => w.years.length === most[0][1].years.length).map(([, w]) => w.name).join(", ")} />}
    </div>

    <section className="road-section">
      <h2 className="heading-2">Every edition</h2>
      <div className="gl-table-wrap road-season-wrap">
        <table className="gl-table road-table road-season-table">
          <thead><tr><th scope="col">Year</th><th scope="col">Dates</th>{stage && <th scope="col">Stages</th>}
            <th scope="col">Winner</th>{stage && <th scope="col">Other jerseys</th>}</tr></thead>
          <tbody>
            {eds.map((e) => <tr key={e.id}>
              <td><a href={editionPath(e.race, e.year)} className="label">{e.year}</a>
                {e.name !== latest.name && <div className="caption muted">{e.name}</div>}</td>
              <td className="road-nowrap">{rangeLabel(e.start, e.end)}</td>
              {stage && <td className="gl-n">{e.stages}</td>}
              <td><Winner e={e} /></td>
              {stage && <td><Jerseys e={e} /></td>}
            </tr>)}
          </tbody>
        </table>
      </div>
    </section>
    <p className="caption muted road-sources">Seasons from 2020, when the WorldTour race had UCI DataRide results; a year
      missing from the list wasn't held, or wasn't a WorldTour race that year.</p>
  </>;
}
