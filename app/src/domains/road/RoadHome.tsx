import {useState} from "react";
import {useParams} from "react-router";
import {Breadcrumbs, EmptyState, SegmentedControl, Skeleton} from "../../gridline";
import {useTrackFirstChange} from "../../lib/analytics";
import {useTitle} from "../../shell/useTitle";
import {editionPath, riderPath, useRoadRiders, useRoadSeason, useRoadSeasons} from "./data";
import {Leaderboards} from "./Leaderboards";
import {RoadTimeline} from "./RoadTimeline";
import {raceKind, rangeLabel, surname, TERRAIN_LABEL} from "./format";
import type {EditionSummary, Gender, Kind, Tier} from "./types";
import {RaceMark} from "./RoadTimeline";
import "./road.css";

type Sort = "all" | "stage" | "oneday" | "classics" | "champs";
type Classed = {class: string; tier?: Tier};
const isChamps = (e: Classed) => e.class === "CM" || e.class === "CC";
const isStage = (e: Classed) => e.class.startsWith("2.");
const SORTS: Record<Sort, (e: Classed) => boolean> = {
  all: () => true, stage: isStage, oneday: (e) => e.class.startsWith("1."), classics: (e) => !!e.tier, champs: isChamps,
};
const GENDERS: {value: Gender; label: string}[] = [{value: "men", label: "Men"}, {value: "women", label: "Women"}];

const t = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** The winner as a line: "Tadej Pogačar" with the team (a championship: the nation) under it. */
function Winner({e}: {e: EditionSummary}) {
  if (!e.winner) return null;
  return <><a href={riderPath(e.winner.id)} className="label">{e.winner.name}</a>
    <div className="caption muted">{isChamps(e) ? e.winner.nation : e.winner.team ?? e.winner.nation}</div></>;
}

const JERSEY_KINDS: Exclude<Kind, "gc">[] = ["points", "mountains", "youth"];

function Jerseys({e}: {e: EditionSummary}) {
  const ks = JERSEY_KINDS.filter((k) => e.leaders[k]);
  if (!ks.length) return null;
  return <ul className="road-season-jerseys">
    {ks.map((k) => <li key={k} title={`${e.jerseys[k]?.name ?? k}: ${e.leaders[k]!.name}`}>
      <span className={`road-jersey road-j-${e.jerseys[k]?.colour ?? "none"}`} role="img" aria-label={e.jerseys[k]?.name ?? k} />
      <a href={riderPath(e.leaders[k]!.id)} className="caption">{surname(e.leaders[k]!.name)}</a>
    </li>)}
  </ul>;
}

/** /road/ (the latest season) and /road/<year>/: the season on a timeline, then every race with its winners. */
export function RoadHome() {
  const {year} = useParams();
  const index = useRoadSeasons();
  const y = year ?? (index ? String(index.seasons[0]?.year ?? "") : null);
  const res = useRoadSeason(y || null);
  const riders = useRoadRiders(y || null);
  const [gender, setGender] = useState<"all" | Gender>("all");
  const [sort, setSort] = useState<Sort>("all");
  useTitle(y ? `Road ${y}` : "Road");
  useTrackFirstChange([gender, sort], "road_season_filtered", {gender, sort});

  if (res.status === "error" || (year && !/^\d{4}$/.test(year))) {
    return <EmptyState title="No such season">There's no road season at this address. <a href="/road/">The latest season</a>.</EmptyState>;
  }
  if (res.status !== "ready") return <Skeleton variant="chart" height={320} />;
  const season = res.data;
  const eds = season.editions.filter((e) => (gender === "all" || e.gender === gender) && SORTS[sort](e));
  const genders = gender === "all" ? GENDERS.map((g) => g.value) : [gender];
  const stageDays = season.editions.reduce((n, e) => n + (isStage(e) ? e.stages : 1), 0);
  let month = "";

  return <>
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Road", href: "/road/"}, {label: String(season.year)}]} />
      <h1 className="display-l">Road {season.year}</h1>
      <p className="body-l muted">The {season.year} men's and women's WorldTour, with the World and European Championships:
        {" "}{season.editions.length} races and {stageDays} days of racing. Every stage race has every stage, the standings after
        each one and who wore which jersey.</p>
    </div>

    <div className="road-controls">
      <SegmentedControl label="Riders" value={gender} onChange={(v) => setGender(v as "all" | Gender)}
        options={[{value: "all", label: "All"}, ...GENDERS]} />
      <SegmentedControl label="Races" value={sort} onChange={(v) => setSort(v as Sort)}
        options={[{value: "all", label: "All"}, {value: "stage", label: "Stage races"}, {value: "oneday", label: "One-day"}, {value: "classics", label: "Classics"},
          {value: "champs", label: "Championships"}]} />
    </div>

    <RoadTimeline eds={eds} year={season.year} genders={genders} />

    <section className="road-section">
      <h2 className="heading-2">Races and winners</h2>
      {eds.length === 0 ? <p className="body muted">No races match.</p> : <div className="gl-table-wrap road-season-wrap">
        <table className="gl-table road-table road-season-table">
          <thead><tr><th scope="col">Dates</th><th scope="col">Race</th><th scope="col">Stages</th>
            <th scope="col">Winner</th><th scope="col">Other jerseys</th></tr></thead>
          <tbody>
            {eds.flatMap((e) => {
              const m = new Date(t(e.start)).toLocaleDateString("en-GB", {month: "long", timeZone: "UTC"});
              const head = m !== month ? [<tr key={`m-${m}`} className="road-month"><td colSpan={5} className="overline">{m}</td></tr>] : [];
              month = m;
              return [...head, <tr key={e.id}>
                <td className="road-nowrap">{rangeLabel(e.start, e.end)}</td>
                <td><span className="road-race-name"><RaceMark e={e} /><a href={editionPath(e.race, season.year)} className="label">{e.name}</a></span>
                  <div className="caption muted">{raceKind(e)}</div></td>
                <td>{isStage(e) ? <>
                  <span className="road-mini" aria-label={e.types.map((x) => (x ? TERRAIN_LABEL[x] : "Stage")).join(", ")}>
                    {e.types.map((x, i) => <span key={i} className={`road-t-${x ?? "none"}`} />)}
                  </span>
                  <span className="caption muted"> {e.stages}</span></> : <span className="caption muted">
                  {e.types[0] === "itt" ? "Time trial" : "One day"}</span>}</td>
                <td><Winner e={e} /></td>
                <td><Jerseys e={e} /></td>
              </tr>];
            })}
          </tbody>
        </table>
      </div>}
    </section>

    {riders.status === "ready" && <Leaderboards data={riders.data} genders={genders}
      keep={(r) => (gender === "all" || r.gender === gender) && SORTS[sort](r)} />}
  </>;
}
