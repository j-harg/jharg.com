import {Fragment} from "react";
import {Link} from "react-router";
import {Badge} from "../../gridline";
import {catShort, channelShort, dayLabel, groupBy, KIND_LABEL, monthLabel, raceTime, supportTimes, timesUrl} from "./format";
import {seriesStyle} from "./components";
import type {EventView} from "./data";
import type {Season} from "./types";

function Times({e}: {e: EventView}) {
  const w = raceTime(e, "Elite Women"), m = raceTime(e, "Elite Men");
  const others = e.races.filter((r) => !r.category.startsWith("Elite")).map((r) => r.category);
  const groups = [others.some((c) => c.startsWith("U23")) && "U23", others.some((c) => c.startsWith("Junior")) && "juniors"].filter(Boolean);
  const url = timesUrl(e), times = `W ${w ?? "TBC"} · M ${m ?? "TBC"}`;
  return <>
    {w || m ? <div className="cx-nowrap gl-n">
      {url ? <a className="cx-times-link" href={url} target="_blank" rel="noopener" title="From the organiser's site">{times}</a> : times}
    </div> : <span className="muted">TBC</span>}
    {groups.length > 0 && <div className="cx-sub" title={supportTimes(e) || others.join(", ")}>+ {groups.join(" & ")}{e.categories_confirmed ? "" : "?"}</div>}
  </>;
}

function Watch({e}: {e: EventView}) {
  return <>
    {e.broadcast_uk?.where ?? "—"}
  </>;
}

function Results({e, past}: {e: EventView; past: boolean}) {
  const w = e.winners ?? {};
  const link = e.results && <div><Link to={e.results.page} className="body-s">Full results →</Link> <span className="cx-sub">{Object.keys(e.results.podiums).length} categories</span></div>;
  if (!w["Elite Women"] && !w["Elite Men"]) return e.done ? (link || <span className="muted">{past ? "—" : "results soon"}</span>) : null;
  return <>
    {w["Elite Women"] && <div>W: {w["Elite Women"]}</div>}
    {w["Elite Men"] && <div>M: {w["Elite Men"]}</div>}
    {link}
  </>;
}

function Videos({e, past}: {e: EventView; past: boolean}) {
  const vs = (e.videos ?? []).filter((v) => v.kind !== "interview");
  if (!vs.length) return e.done ? <span className="cx-sub">{past ? "—" : "none yet"}</span> : null;
  return <>{vs.slice(0, 8).map((v) => <div key={v.video_id} className="cx-nowrap">
    <a href={v.url} target="_blank" rel="noopener" title={`${v.title} (${v.channel})`}>
      ▶ {KIND_LABEL[v.kind]}{catShort(v.category) && ` · ${catShort(v.category)}`}
    </a> <span className="cx-sub">{channelShort(v.channel)}</span>
  </div>)}</>;
}

export type SeasonSort = "newest" | "oldest" | "az";

/** Date sorts keep the month rows; A–Z drops them (each date still shows its month). */
function arrange(events: EventView[], sort: SeasonSort): [string | null, EventView[]][] {
  if (sort === "az") return [[null, [...events].sort((a, b) => a.name.localeCompare(b.name, "en-GB") || a.date.localeCompare(b.date))]];
  // sort is stable, so races on the same day keep their usual order
  const dated = [...events].sort((a, b) => (sort === "newest" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  return groupBy(dated, (e) => e.date.slice(0, 7));
}

/** `past`: a finished season, so no start times or where-to-watch, and rows aren't greyed out as done. */
export function SeasonTable({events, season, sort, past = false}: {events: EventView[]; season: Season; sort: SeasonSort; past?: boolean}) {
  const groups = arrange(events, sort);
  const cols = past ? 4 : 6;
  return <div className="gl-table-wrap cx-season-wrap">
    <table className="gl-table cx-table">
      <thead><tr>
        <th scope="col">Date</th><th scope="col">Race</th>
        {!past && <><th scope="col">Start (UK)</th><th scope="col">Watch (UK)</th></>}
        <th scope="col">Results</th><th scope="col">Video</th>
      </tr></thead>
      <tbody>
        {groups.map(([month, evs]) => <Fragment key={month ?? "all"}>
          {month && <tr className="cx-month"><td colSpan={cols} className="overline">{monthLabel(month)}</td></tr>}
          {evs.map((e) => <tr key={e.id} className={`${e.done && !past ? "cx-done" : ""} ${e.live ? "cx-live" : ""}`}>
            <td className="cx-nowrap">{dayLabel(e)}</td>
            <td>
              <div className="cx-race-name" style={seriesStyle(e.series)}>
                <span className="cx-dot" />
                <span className="label">{e.name}</span>
                {!e.confirmed && <Badge tone="caution">TBC</Badge>}
                {e.live && <Badge tone="live">Today</Badge>}
              </div>
              <div className="cx-sub">{season.series[e.series].short}{e.round ? ` R${e.round}` : ""} · {e.place}, {e.country}</div>
              {e.note && <div className="cx-note caption">{e.note}</div>}
            </td>
            {!past && <><td><Times e={e} /></td><td><Watch e={e} /></td></>}
            <td className="cx-results-cell"><Results e={e} past={past} /></td>
            <td><Videos e={e} past={past} /></td>
          </tr>)}
        </Fragment>)}
      </tbody>
    </table>
  </div>;
}
