import {Navigate, useParams} from "react-router";
import {Breadcrumbs, EmptyState, Stat} from "../../gridline";
import {PageLoading} from "../../lib/PageLoading";
import {StackCell, StackRow, StackTable, StackTh} from "../../gridline";
import {useMovedRider} from "../../lib/RiderLink";
import {useTitle} from "../../shell/useTitle";
import {editionPath, useRoadRider} from "./data";
import {rangeLabel, stageShort} from "./format";
import {RaceMark} from "./RoadTimeline";
import type {Kind, RiderFileResult} from "./types";
import "./road.css";

const ord = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");
const KIND: Record<Kind, string> = {gc: "Overall", points: "Points", mountains: "Mountains", youth: "Youth"};

function result(x: RiderFileResult, prologue: boolean) {
  if (x.rank != null) return `${x.rank}${ord(x.rank)}`;
  if (x.status) return x.out ? <>{x.status}<span className="road-out">, {stageShort(x.out, prologue) === "P" ? "prologue" : `stage ${stageShort(x.out, prologue)}`}</span></> : x.status;
  return "–";
}
const classifications = (x: RiderFileResult) => [
  ...(x.jerseys ?? []).filter((k) => k !== "gc").map((k) => `Won ${KIND[k].toLowerCase()}`),
  ...Object.entries(x.led ?? {}).map(([k, n]) => `${KIND[k as Kind]}: led ${n} day${n > 1 ? "s" : ""}`),
].join(" · ");

/** /road/riders/<id>/: redirects to /riders/<id>/. Only riders left out of /riders/ (may be under 18) are shown here. */
export function RiderPage() {
  const {rider} = useParams();
  const moved = useMovedRider(rider);
  const res = useRoadRider(rider);
  const r = res.status === "ready" ? res.data : null;
  useTitle(r?.name ?? "Rider");

  if (moved) return <Navigate to={moved} replace />;
  if (moved === undefined) return <PageLoading />;
  if (res.status === "error") {
    return <EmptyState title="No such rider">There's no rider at this address. <a href="/road/">Back to the road season</a>.</EmptyState>;
  }
  if (!r) return <PageLoading />;
  const res_ = r.seasons.flatMap((s) => s.results);
  const sum = (f: (x: RiderFileResult) => number) => res_.reduce((n, x) => n + f(x), 0);
  const years = r.seasons.map((s) => s.year);
  const span = years.length > 1 ? `${years[years.length - 1]}–${years[0]}` : String(years[0]);
  // a column empty in every season is left out, so every season's table keeps the same columns and they line up
  const wins = res_.some((x) => x.stage_wins?.length), classes = res_.some((x) => classifications(x));

  return <>
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Riders", href: "/riders/"}, {label: r.name}]} />
      <h1 className="display-l">{r.name}</h1>
      <p className="body-l lede">{r.nation}{r.born ? ` · born ${r.born.slice(0, 4)}` : ""} · {res_.length} WorldTour
        {res_.length > 1 ? " races" : " race"}{years.length > 1 ? ` in ${years.length} seasons, ${span}` : ` in ${span}`}</p>
    </div>
    <div className="road-leaders">
      <Stat label="Race wins" value={String(sum((x) => (x.rank === 1 ? 1 : 0)))} meta={years.length > 1 ? `Since ${years[years.length - 1]}` : undefined} />
      <Stat label="Stage wins" value={String(sum((x) => x.stage_wins?.length ?? 0))} />
      <Stat label="Days in the lead" value={String(sum((x) => x.led?.gc ?? 0))} meta="Stage races overall" />
      <Stat label="Days raced" value={String(sum((x) => x.raced))} />
    </div>
    {r.seasons.map((sr) => <section key={sr.year} className="road-section">
      <h2 className="heading-2"><a href={`/road/${sr.year}/`} className="road-quiet">{sr.year}</a></h2>
      <StackTable wrapClassName="road-season-wrap" className="road-table road-season-table" label={`${r.name}, ${sr.year}`} head={<>
          <StackTh width="8.5em">Dates</StackTh><StackTh>Race</StackTh><StackTh width="9em">Result</StackTh>
          {wins && <StackTh width="8em">Stage wins</StackTh>}{classes && <StackTh width="36%">Classifications</StackTh>}</>}>
        {sr.results.map((x) => {
          const race = x.race;
          return <StackRow key={race.race}>
            <StackCell at="lead" className="road-nowrap road-when">{rangeLabel(race.start, race.end)}</StackCell>
            <StackCell at="main"><span className="road-race-name"><RaceMark e={race} /><a href={editionPath(race.race, sr.year)} className="label gl-stack-open">{race.name}</a></span>
              {x.team != null && <div className="caption muted">{x.team}</div>}</StackCell>
            <StackCell at="end" className="gl-n">{result(x, !!race.prologue)}</StackCell>
            {wins && <StackCell at="more" label={x.stage_wins?.length === 1 ? "Stage win" : "Stage wins"} className="road-stage-wins">{x.stage_wins?.map((n, i) => <span key={n}>{i ? <span className="road-comma">, </span> : ""}<a href={editionPath(race.race, sr.year, n)}>{stageShort(n, !!race.prologue)}</a></span>)}</StackCell>}
            {classes && <StackCell at="more2" className="caption">{classifications(x) || null}</StackCell>}
          </StackRow>;
        })}
      </StackTable>
    </section>)}
    <p className="caption muted road-sources">Results from UCI DataRide. "Led" counts the stages after which the rider led
      that classification.</p>
  </>;
}
