import {useLayoutEffect, useRef, useState} from "react";
import {useNavigate, useParams} from "react-router";
import {Breadcrumbs, EmptyState, SegmentedControl, Select, Skeleton} from "../../gridline";
import {track} from "../../lib/analytics";
import {useTitle} from "../../shell/useTitle";
import {editionPath, riderPath, useRoadRiders, useRoadSeason, useRoadSeasons} from "./data";
import {Leaderboards} from "./Leaderboards";
import {RoadTimeline} from "./RoadTimeline";
import {raceKind, rangeLabel, surname, TERRAIN_LABEL} from "./format";
import type {EditionSummary, Gender, Kind, Tier} from "./types";
import {RaceMark} from "./RoadTimeline";
import "./road.css";

type Sort = "all" | "stage" | "oneday" | "classics" | "champs";
type Order = "oldest" | "newest" | "az";
type Classed = {class: string; tier?: Tier};

/** Publishes the sticky toolbar's height as --road-toolbar-height, so the table header can stick just below it
 * (as /cx/'s season page does). */
function useStickyToolbar(ready: boolean) {
  const section = useRef<HTMLElement>(null), bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const s = section.current, b = bar.current;
    if (!s || !b) return;
    const ro = new ResizeObserver(() => s.style.setProperty("--road-toolbar-height", `${b.offsetHeight}px`));
    ro.observe(b);
    return () => ro.disconnect();
  }, [ready]);
  return {section, bar};
}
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
  const [order, setOrder] = useState<Order>("oldest");
  const navigate = useNavigate();
  const toolbar = useStickyToolbar(res.status === "ready");
  useTitle(y ? `Road ${y}` : "Road");

  if (res.status === "error" || (year && !/^\d{4}$/.test(year))) {
    return <EmptyState title="No such season">There's no road season at this address. <a href="/road/">The latest season</a>.</EmptyState>;
  }
  if (res.status !== "ready") return <Skeleton variant="chart" height={320} />;
  const season = res.data;
  const eds = season.editions.filter((e) => (gender === "all" || e.gender === gender) && SORTS[sort](e));
  const genders = gender === "all" ? GENDERS.map((g) => g.value) : [gender];
  const sorted = order === "az" ? [...eds].sort((a, b) => a.name.localeCompare(b.name))
    : order === "newest" ? [...eds].reverse() : eds;
  const latest = !year || index?.seasons[0]?.year === season.year;
  const pick = (v: string) => { track("road_season_switched", {season: v, from: season.year}); navigate(`/road/${v}/`); };
  const stageDays = season.editions.reduce((n, e) => n + (isStage(e) ? e.stages : 1), 0);
  let month = "";

  return <>
    <div className="page-head">
      <Breadcrumbs items={latest
        ? [{label: "Home", href: "/"}, {label: "Road"}]
        : [{label: "Home", href: "/"}, {label: "Road", href: "/road/"}, {label: String(season.year)}]} />
      <div className="road-title-row">
        <h1 className="display-l">Road {season.year}</h1>
        {index && index.seasons.length > 1 && <div className="road-season-pick">
          <Select label="Season" value={String(season.year)} onChange={(ev) => pick(ev.target.value)}
            options={index.seasons.map((x) => ({value: String(x.year), label: String(x.year)}))} />
        </div>}
      </div>
      <p className="body-l lede">The {season.year} men's and women's WorldTour, with the World and European Championships:
        {" "}{season.editions.length} races and {stageDays} days of racing. Every stage race has every stage, the standings after
        each one and who wore which jersey.</p>
    </div>

    <section className="road-season" ref={toolbar.section}>
      {/* Sticks under the top bar (wide screens), with the table header under it, as on /cx/ */}
      <div className="road-toolbar" ref={toolbar.bar}>
        <div className="road-control"><span className="caption muted">Riders</span>
          <SegmentedControl label="Riders" value={gender} options={[{value: "all", label: "All"}, ...GENDERS]}
            onChange={(v) => { setGender(v as "all" | Gender); track("road_season_filtered", {gender: v, races: sort}); }} />
        </div>
        <div className="road-control"><span className="caption muted">Races</span>
          <SegmentedControl label="Races" value={sort}
            onChange={(v) => { setSort(v as Sort); track("road_season_filtered", {gender, races: v}); }}
            options={[{value: "all", label: "All"}, {value: "stage", label: "Stage races"}, {value: "oneday", label: "One-day"},
              {value: "classics", label: "Classics"}, {value: "champs", label: "Championships"}]} />
        </div>
        <div className="road-control"><span className="caption muted">Sort</span>
          <SegmentedControl label="Sort races" value={order}
            onChange={(v) => { setOrder(v as Order); track("road_season_sorted", {sort: v}); }}
            options={[{value: "oldest", label: "Oldest first"}, {value: "newest", label: "Newest first"}, {value: "az", label: "A–Z"}]} />
        </div>
      </div>

    <RoadTimeline eds={eds} year={season.year} genders={genders} />

    <div className="road-section">
      <h2 className="heading-2">Races and winners</h2>
      {eds.length === 0 ? <p className="body muted">No races match.</p> : <div className="gl-table-wrap road-season-wrap">
        <table className="gl-table road-table road-season-table">
          <thead><tr><th scope="col">Dates</th><th scope="col">Race</th><th scope="col">Stages</th>
            <th scope="col">Winner</th><th scope="col">Other jerseys</th></tr></thead>
          <tbody>
            {sorted.flatMap((e) => {
              const m = new Date(t(e.start)).toLocaleDateString("en-GB", {month: "long", timeZone: "UTC"});
              const head = order !== "az" && m !== month ? [<tr key={`m-${m}`} className="road-month"><td colSpan={5} className="overline">{m}</td></tr>] : [];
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
    </div>

    {riders.status === "ready" && <Leaderboards data={riders.data} genders={genders}
      keep={(r) => (gender === "all" || r.gender === gender) && SORTS[sort](r)} />}
    </section>
  </>;
}
