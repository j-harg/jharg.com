import {useState} from "react";
import {useParams} from "react-router";
import {Breadcrumbs, EmptyState, SegmentedControl, Skeleton} from "../../gridline";
import {useTitle} from "../../shell/useTitle";
import {editionPath, useRoadSeason, useRoadSeasons} from "./data";
import {CLASS_LABEL, rangeLabel, TERRAIN_LABEL} from "./format";
import type {Gender} from "./types";
import "./road.css";

/** /road/ (the latest season) and /road/<year>/: every race built so far, with its winner. A first version:
 * the timeline and filters in road/SPEC.md come once the whole season is in. */
export function RoadHome() {
  const {year} = useParams();
  const index = useRoadSeasons();
  const y = year ?? (index ? String(index.seasons[0]?.year ?? "") : null);
  const res = useRoadSeason(y || null);
  const [gender, setGender] = useState<"all" | Gender>("all");
  useTitle(y ? `Road ${y}` : "Road");

  if (res.status === "error" || (year && !/^\d{4}$/.test(year))) {
    return <EmptyState title="No such season">There's no road season at this address. <a href="/road/">The latest season</a>.</EmptyState>;
  }
  if (res.status !== "ready") return <Skeleton variant="chart" height={320} />;
  const season = res.data;
  const eds = season.editions.filter((e) => gender === "all" || e.gender === gender);

  return <>
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Road", href: "/road/"}, {label: String(season.year)}]} />
      <h1 className="display-l">Road {season.year}</h1>
      <p className="body-l muted">The {season.year} WorldTour, men's and women's: every stage, every standings table after every stage, and
        who wore which jersey. {season.editions.length} of the season's races so far; the rest are on the way.</p>
    </div>
    <div className="road-controls">
      <SegmentedControl label="Races" value={gender} onChange={(v) => setGender(v as "all" | Gender)}
        options={[{value: "all", label: "All"}, {value: "men", label: "Men"}, {value: "women", label: "Women"}]} />
    </div>
    <div className="gl-table-wrap">
      <table className="gl-table road-table">
        <thead><tr><th scope="col">Dates</th><th scope="col">Race</th><th scope="col">Stages</th><th scope="col">Winner</th></tr></thead>
        <tbody>
          {eds.map((e) => <tr key={e.id}>
            <td className="gl-n">{rangeLabel(e.start, e.end)}</td>
            <td><a href={editionPath(e.race, season.year)} className="label">{e.name}</a>
              <div className="caption muted">{CLASS_LABEL[e.class] ?? e.class}</div></td>
            <td>
              <span className="road-mini" aria-label={e.types.map((t) => (t ? TERRAIN_LABEL[t] : "Stage")).join(", ")}>
                {e.types.map((t, i) => <span key={i} className={`road-t-${t ?? "none"}`} />)}
              </span>
              <span className="caption muted"> {e.stages}</span>
            </td>
            <td>{e.winner ? <><span className="label">{e.winner.name}</span>
              <div className="caption muted">{e.winner.team ?? e.winner.nation}</div></> : ""}</td>
          </tr>)}
        </tbody>
      </table>
    </div>
  </>;
}
