import {useState, type CSSProperties} from "react";
import {useParams} from "react-router";
import {Breadcrumbs, EmptyState, SegmentedControl, Skeleton} from "../../gridline";
import {useTrackFirstChange} from "../../lib/analytics";
import {useTitle} from "../../shell/useTitle";
import {editionPath, riderPath, useRoadRiders, useRoadSeason, useRoadSeasons} from "./data";
import {Leaderboards} from "./Leaderboards";
import {CLASS_LABEL, rangeLabel, surname, TERRAIN_LABEL} from "./format";
import type {EditionSummary, Gender, Kind} from "./types";
import "./road.css";

type Sort = "all" | "stage" | "oneday" | "champs";
type Classed = {class: string};
const isChamps = (e: Classed) => e.class === "CM" || e.class === "CC";
const isStage = (e: Classed) => e.class.startsWith("2.");
const SORTS: Record<Sort, (e: Classed) => boolean> = {
  all: () => true, stage: isStage, oneday: (e) => e.class.startsWith("1."), champs: isChamps,
};
const GENDERS: {value: Gender; label: string}[] = [{value: "men", label: "Men"}, {value: "women", label: "Women"}];

/** Timeline labels: only the Grand Tours have room for one */
const SHORT: Record<string, string> = {
  "giro-d-italia": "Giro", "tour-de-france": "Tour", "vuelta-a-espana": "Vuelta",
  "giro-d-italia-women": "Giro", "tour-de-france-femmes": "Tour", "la-vuelta-femenina": "Vuelta",
};

const DAY = 86400000;
const t = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const MONTH = (ms: number) => new Date(ms).toLocaleDateString("en-GB", {month: "short", timeZone: "UTC"});

/** The winner as a line: "Tadej Pogačar" with the team (a championship: the nation) under it. */
function Winner({e}: {e: EditionSummary}) {
  if (!e.winner) return null;
  return <><a href={riderPath(e.winner.id)} className="label">{e.winner.name}</a>
    <div className="caption muted">{isChamps(e) ? e.winner.nation : e.winner.team ?? e.winner.nation}</div></>;
}

function hint(e: EditionSummary) {
  return `${e.name} · ${rangeLabel(e.start, e.end)}${e.winner ? ` · ${e.winner.name}` : ""}`;
}

/** Races packed into lanes so none overlap; a one-day race takes a few days' room for its dot. */
function lanes(eds: EditionSummary[], dotDays: number) {
  const ends: number[] = [];
  return eds.map((e) => {
    const a = t(e.start), b = Math.max(t(e.end) + DAY, a + dotDays * DAY);
    let lane = ends.findIndex((end) => end <= a);
    if (lane < 0) lane = ends.push(0) - 1;
    ends[lane] = b + DAY;
    return {e, lane};
  });
}

/** The season on one time axis: a row per gender, stage races as bars, one-day races as dots. */
function Timeline({eds, year, genders}: {eds: EditionSummary[]; year: number; genders: Gender[]}) {
  if (!eds.length) return null;
  const first = new Date(Math.min(...eds.map((e) => t(e.start))));
  const last = new Date(Math.max(...eds.map((e) => t(e.end))));
  const d0 = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1);
  const d1 = Date.UTC(last.getUTCFullYear(), last.getUTCMonth() + 1, 1);
  const pct = (ms: number) => `${((ms - d0) / (d1 - d0)) * 100}%`;
  const months: number[] = [];
  for (let m = d0; m < d1; m = Date.UTC(new Date(m).getUTCFullYear(), new Date(m).getUTCMonth() + 1, 1)) months.push(m);

  return <div className="road-tl-wrap">
    <div className="road-tl" style={{"--months": months.length} as CSSProperties}>
      <div className="road-tl-axis" aria-hidden="true">
        {months.map((m) => <span key={m} style={{left: pct(m)}}>{MONTH(m)}</span>)}
      </div>
      {genders.map((g) => {
        const placed = lanes(eds.filter((e) => e.gender === g), 5);
        if (!placed.length) return null;
        const n = Math.max(...placed.map((p) => p.lane)) + 1;
        return <div key={g} className="road-tl-row">
          <div className="road-tl-label overline muted">{g === "men" ? "Men" : "Women"}</div>
          <div className="road-tl-track" style={{"--lanes": n} as CSSProperties}>
            {months.map((m) => <span key={m} className="road-tl-grid" style={{left: pct(m)}} aria-hidden="true" />)}
            {placed.map(({e, lane}) => {
              const stage = isStage(e);
              const cls = `road-tl-item ${stage ? "is-stage" : "is-day"}${isChamps(e) ? " is-champs" : ""}`;
              const style = stage
                ? {left: pct(t(e.start)), width: pct(d0 + t(e.end) + DAY - t(e.start)), "--lane": lane}
                : {left: pct(t(e.start) + DAY / 2), "--lane": lane};
              return <a key={e.id} href={editionPath(e.race, year)} className={cls} title={hint(e)} aria-label={hint(e)}
                style={style as CSSProperties}>{SHORT[e.race] && t(e.end) - t(e.start) >= 8 * DAY && <span>{SHORT[e.race]}</span>}</a>;
            })}
          </div>
        </div>;
      })}
    </div>
    <ul className="road-tl-key caption muted">
      <li><span className="road-tl-item is-stage" /> Stage race</li>
      <li><span className="road-tl-item is-day" /> One-day race</li>
      <li><span className="road-tl-item is-day is-champs" /> Championships</li>
    </ul>
  </div>;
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
        options={[{value: "all", label: "All"}, {value: "stage", label: "Stage races"}, {value: "oneday", label: "One-day"},
          {value: "champs", label: "Championships"}]} />
    </div>

    <Timeline eds={eds} year={season.year} genders={genders} />

    <section className="road-section">
      <h2 className="heading-2">Races and winners</h2>
      {eds.length === 0 ? <p className="body muted">No races match.</p> : <div className="gl-table-wrap road-season-wrap">
        <table className="gl-table road-table road-season-table">
          <thead><tr><th scope="col">Dates</th><th scope="col">Race</th><th scope="col">Stages</th>
            <th scope="col">Winner</th><th scope="col">Other jerseys</th></tr></thead>
          <tbody>
            {eds.flatMap((e) => {
              const m = new Date(t(e.start)).toLocaleDateString("en-GB", {month: "long", timeZone: "UTC"});
              const head = m !== month ? [<tr key={`m-${m}`} className="road-month"><th colSpan={5} scope="colgroup">{m}</th></tr>] : [];
              month = m;
              return [...head, <tr key={e.id}>
                <td className="gl-n">{rangeLabel(e.start, e.end)}</td>
                <td><a href={editionPath(e.race, season.year)} className="label">{e.name}</a>
                  <div className="caption muted">{CLASS_LABEL[e.class] ?? e.class}</div></td>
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
