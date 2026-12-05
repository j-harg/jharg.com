import {useParams} from "react-router";
import {Breadcrumbs, EmptyState, Skeleton, Stat} from "../../gridline";
import {useTitle} from "../../shell/useTitle";
import {editionPath, useAllRoadRiders} from "./data";
import {rangeLabel, stageShort} from "./format";
import type {Kind, RiderResult} from "./types";
import "./road.css";

const ord = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");
const KIND: Record<Kind, string> = {gc: "Overall", points: "Points", mountains: "Mountains", youth: "Youth"};

function result(x: RiderResult, prologue: boolean) {
  if (x.rank != null) return `${x.rank}${ord(x.rank)}`;
  if (x.status) return x.out ? `${x.status}, ${stageShort(x.out, prologue) === "P" ? "prologue" : `stage ${stageShort(x.out, prologue)}`}` : x.status;
  return "–";
}

/** /road/riders/<id>/: a rider's seasons, race by race. */
export function RiderPage() {
  const {rider} = useParams();
  const all = useAllRoadRiders();
  const seasons = Array.isArray(all) ? all.flatMap((d) => {
    const r = d.riders.find((x) => x.id === rider);
    return r ? [{d, r}] : [];
  }) : [];
  useTitle(seasons[0]?.r.name ?? "Rider");

  if (all === "error" || (Array.isArray(all) && !seasons.length)) {
    return <EmptyState title="No such rider">There's no rider at this address. <a href="/road/">Back to the road season</a>.</EmptyState>;
  }
  if (!Array.isArray(all)) return <Skeleton variant="chart" height={320} />;
  const r = seasons[0].r;
  const res = seasons.flatMap((s) => s.r.results);
  const sum = (f: (x: RiderResult) => number) => res.reduce((n, x) => n + f(x), 0);

  return <>
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Road", href: "/road/"}, {label: r.name}]} />
      <h1 className="display-l">{r.name}</h1>
      <p className="body-l muted">{r.nation}{r.born ? ` · born ${r.born.slice(0, 4)}` : ""}</p>
    </div>
    <div className="road-leaders">
      <Stat label="Race wins" value={String(sum((x) => (x.rank === 1 ? 1 : 0)))} />
      <Stat label="Stage wins" value={String(sum((x) => x.stage_wins?.length ?? 0))} />
      <Stat label="Days in the lead" value={String(sum((x) => x.led?.gc ?? 0))} meta="Stage races overall" />
      <Stat label="Days raced" value={String(sum((x) => x.raced))} />
    </div>
    {seasons.map(({d, r: sr}) => <section key={d.year} className="road-section">
      <h2 className="heading-2">{d.year}</h2>
      <div className="gl-table-wrap road-season-wrap">
        <table className="gl-table road-table road-season-table">
          <thead><tr><th scope="col">Dates</th><th scope="col">Race</th><th scope="col">Result</th>
            <th scope="col">Stage wins</th><th scope="col">Classifications</th></tr></thead>
          <tbody>
            {sr.results.map((x) => {
              const race = d.races[x.race];
              return <tr key={x.race}>
                <td className="road-nowrap">{rangeLabel(race.start, race.end)}</td>
                <td><a href={editionPath(race.race, d.year)} className="label">{race.name}</a>
                  {x.team != null && <div className="caption muted">{d.teams[x.team]}</div>}</td>
                <td className="gl-n">{result(x, !!race.prologue)}</td>
                <td>{x.stage_wins?.map((n, i) => <span key={n}>{i ? ", " : ""}<a href={editionPath(race.race, d.year, n)}>{stageShort(n, !!race.prologue)}</a></span>)}</td>
                <td className="caption">{[
                  ...(x.jerseys ?? []).filter((k) => k !== "gc").map((k) => `Won ${KIND[k].toLowerCase()}`),
                  ...Object.entries(x.led ?? {}).map(([k, n]) => `${KIND[k as Kind]}: led ${n} day${n > 1 ? "s" : ""}`),
                ].join(" · ")}</td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
    </section>)}
    <p className="caption muted road-sources">Results from UCI DataRide. "Led" counts the stages after which the rider led
      that classification.</p>
  </>;
}
