import {Fragment, useState} from "react";
import {Link} from "react-router";
import {Badge, Icon} from "../../gridline";
import {track} from "../../lib/analytics";
import {catShort, channelShort, dayLabel, groupBy, KIND_LABEL, monthLabel, raceTime, supportTimes, timesUrl} from "./format";
import {StackCell, StackGroup, StackRow, StackTable, StackTh} from "../../gridline";
import {ExpectedRiders, seriesStyle} from "./components";
import {spoilerKey, type EventView} from "./data";
import {CxRider} from "../../lib/RiderLink";
import {ShowResult} from "../../lib/spoilers";
import type {Season} from "./types";

function Times({e}: {e: EventView}) {
  const w = raceTime(e, "Elite Women"), m = raceTime(e, "Elite Men");
  const others = e.races.filter((r) => !r.category.startsWith("Elite")).map((r) => r.category);
  const groups = [others.some((c) => c.startsWith("U23")) && "U23", others.some((c) => c.startsWith("Junior")) && "juniors"].filter(Boolean);
  const url = timesUrl(e), times = `W ${w ?? "TBC"} · M ${m ?? "TBC"}`;
  return <>
    {w || m ? <div className="cx-nowrap gl-n">
      {url ? <a className="cx-times-link tap" href={url} target="_blank" rel="noopener" title="From the organiser's site">{times}</a> : times}
    </div> : <span className="muted">TBC</span>}
    {groups.length > 0 && <Support e={e} label={`+ ${groups.join(" & ")}${e.categories_confirmed ? "" : "?"}`} others={others} />}
  </>;
}

/** "+ U23 & juniors": once their times are known, a tap shows them (a phone has no hover) */
function Support({e, label, others}: {e: EventView; label: string; others: string[]}) {
  const [open, setOpen] = useState(false);
  const times = supportTimes(e);
  if (!times) return <div className="cx-sub" title={others.join(", ")}>{label}</div>;
  return <div className="cx-sub">
    <button type="button" className="cx-support" aria-expanded={open} title={open ? undefined : times}
      onClick={() => { if (!open) track("cx_support_times_opened", {event: e.id}); setOpen(!open); }}>
      {label} <Icon name="chevron-down" size={12} />
    </button>
    {open && <div className="gl-n cx-support-times">{times.split(" · ").map((t) => <div key={t} className="cx-nowrap">{t}</div>)}</div>}
  </div>;
}

function Watch({e}: {e: EventView}) {
  return <>
    {e.broadcast_uk?.where ?? "—"}
  </>;
}

function Results({e, past}: {e: EventView; past: boolean}) {
  if (e.hidden) return <ShowResult k={spoilerKey(e)} section="cx" />;
  const w = e.winners ?? {};
  const link = e.results && <div><Link to={e.results.page} className="body-s gl-stack-open">Full results →</Link> <span className="cx-sub">{Object.keys(e.results.podiums).length} categories</span></div>;
  if (!w["Elite Women"] && !w["Elite Men"]) return e.done ? (link || <span className="muted">{past ? "—" : "results soon"}</span>) : null;
  return <>
    {w["Elite Women"] && <div>W: <CxRider name={w["Elite Women"]} className="tap" /></div>}
    {w["Elite Men"] && <div>M: <CxRider name={w["Elite Men"]} className="tap" /></div>}
    {link}
  </>;
}

function Videos({e, past}: {e: EventView; past: boolean}) {
  const [more, setMore] = useState(false);
  const vs = (e.videos ?? []).filter((v) => v.kind !== "interview").slice(0, 8);
  if (!vs.length) return e.done ? <span className="cx-sub">{past ? "—" : "none yet"}</span> : null;
  // On a phone the same video from a second channel waits behind "+ n more" (the list is in channel order)
  const seen = new Set<string>();
  const alt = vs.map((v) => { const k = `${v.kind} ${v.category}`; const again = seen.has(k); seen.add(k); return again; });
  const alts = alt.filter(Boolean).length;
  return <>{vs.map((v, i) => <div key={v.video_id} className={`cx-nowrap${alt[i] && !more ? " cx-video-alt" : ""}`}>
    <a href={v.url} target="_blank" rel="noopener" title={e.hidden ? v.channel : `${v.title} (${v.channel})`}>
      ▶ {KIND_LABEL[v.kind]}{catShort(v.category) && ` · ${catShort(v.category)}`}
    </a> <span className="cx-sub">{channelShort(v.channel)}</span>
  </div>)}
  {alts > 0 && !more && <button type="button" className="cx-video-more" onClick={() => setMore(true)}>+ {alts} more</button>}
  </>;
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
  return <StackTable stackAt="tablet" wrapClassName="cx-season-wrap" className="cx-table" head={<>
      <StackTh>Date</StackTh><StackTh>Race</StackTh>
      {!past && <><StackTh>Start (UK)</StackTh><StackTh>Watch (UK)</StackTh></>}
      <StackTh>Results</StackTh><StackTh>Video</StackTh></>}>
    {groups.map(([month, evs]) => <Fragment key={month ?? "all"}>
      {month && <StackGroup cols={cols} className="cx-month">{monthLabel(month)}</StackGroup>}
      {evs.map((e) => <StackRow key={e.id} className={`${e.done && !past ? "cx-done" : ""} ${e.live ? "cx-live" : ""}`}>
        <StackCell at="lead" className="cx-nowrap">{dayLabel(e)}</StackCell>
        <StackCell at="main">
          <div className="cx-race-name" style={seriesStyle(e.series)}>
            <span className="cx-dot" />
            <span className="label">{e.name}</span>
            {!e.confirmed && <Badge tone="caution">TBC</Badge>}
            {e.live && <Badge tone="live">Today</Badge>}
          </div>
          <div className="cx-sub">{season.series[e.series].short}{e.round ? ` R${e.round}` : ""} · {e.place}, {e.country}</div>
          {!past && <ExpectedRiders e={e} />}
          {e.note && <div className="cx-note caption">{e.note}</div>}
        </StackCell>
        {/* on a phone, a race that's been run drops when it started and where it was on */}
        {!past && <><StackCell at={e.done ? "hide" : "more"} className="cx-times"><Times e={e} /></StackCell>
          <StackCell at={e.done ? "hide" : "more2"} className="cx-watch"><Watch e={e} /></StackCell></>}
        <StackCell at="more3" className="cx-results-cell"><Results e={e} past={past} /></StackCell>
        <StackCell at={e.videos?.some((v) => v.kind !== "interview") ? "more4" : "hide"} className="cx-videos"><Videos e={e} past={past} /></StackCell>
      </StackRow>)}
    </Fragment>)}
  </StackTable>;
}
