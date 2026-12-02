import {useMemo, useState} from "react";
import {Breadcrumbs, Callout, Checkbox, SegmentedControl, Skeleton, Switch} from "../../gridline";
import {track} from "../../lib/analytics";
import {useTitle} from "../../shell/useTitle";
import {EventCard, Subscribe, VideoGrid, type VideoWithEvent} from "./components";
import {todayIso, useSeason} from "./data";
import {SERIES_ORDER} from "./format";
import {SeasonTable, type SeasonSort} from "./SeasonTable";
import {SeasonTimeline} from "./SeasonTimeline";
import type {SeriesKey} from "./types";
import "./cx.css";

export function CalendarPage() {
  const {state, season, events} = useSeason();
  const [picked, setPicked] = useState<SeriesKey[]>(SERIES_ORDER);
  const [showDone, setShowDone] = useState(true);
  const [sort, setSort] = useState<SeasonSort>("newest");
  const today = todayIso();
  useTitle(season ? `Cyclocross ${season.season.replace("-", "–")}` : "Cyclocross");

  const nextEvents = useMemo(() => {
    const upcoming = events.filter((e) => !e.done && e.confirmed);
    const days = [...new Set(upcoming.map((e) => e.date))].slice(0, 3); // the next three race days
    return upcoming.filter((e) => days.includes(e.date));
  }, [events]);

  const latestVideos = useMemo<VideoWithEvent[]>(() => events
    .flatMap((e) => (e.videos ?? []).map((v) => ({...v, event: e})))
    .filter((v) => v.kind !== "interview")
    .sort((a, b) => b.published.localeCompare(a.published))
    .slice(0, 8), [events]);

  const series = SERIES_ORDER.filter((s) => picked.includes(s));
  const shown = events.filter((e) => picked.includes(e.series) && (showDone || !e.done));
  const toggle = (s: SeriesKey) => setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));

  return <>
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Cyclocross"}]} />
      <h1 className="display-l">Cyclocross {season ? season.season.replace("-", "–") : ""}</h1>
      <p className="body-l lede">
        The whole season on one page: World Cup, Superprestige, X²O Trofee, HG Cross, the championships and the
        British National Trophy. It refreshes itself every day. Times are UK time.
      </p>
    </div>

    {state.status === "error" && <Callout tone="critical" title="Couldn't load the season data">{state.error.message}</Callout>}
    {state.status === "loading" && <Skeleton variant="chart" height={320} />}

    {season && <>
      <Subscribe />

      <section className="section">
        <h2 className="heading-2">Next up</h2>
        {nextEvents.length
          ? <div className="cx-cards">{nextEvents.map((e) => <EventCard key={e.id} e={e} season={season} today={today} />)}</div>
          : <p className="muted">No more races this season.</p>}
      </section>

      <section className="section">
        <h2 className="heading-2">Latest videos</h2>
        {latestVideos.length
          ? <VideoGrid videos={latestVideos} season={season} />
          : <p className="muted">Videos appear here as the official channels post them.</p>}
      </section>

      <section className="section">
        <h2 className="heading-2">The season</h2>
        <div className="cx-filters" role="group" aria-label="Filter races">
          {SERIES_ORDER.map((s) => <Checkbox key={s} label={season.series[s].short} checked={picked.includes(s)} onChange={() => toggle(s)} />)}
          <Switch label="Show completed races" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />
        </div>
        {series.length > 0 && <SeasonTimeline events={shown} season={season} series={series} today={today} />}
        <div className="cx-table-head">
          <SegmentedControl label="Sort races" value={sort}
            onChange={(v) => { setSort(v as SeasonSort); track("season_sorted", {sort: v}); }}
            options={[{value: "newest", label: "Newest first"}, {value: "oldest", label: "Oldest first"}, {value: "az", label: "A–Z"}]} />
        </div>
        <SeasonTable events={shown} season={season} sort={sort} />
      </section>

      <section className="section caption muted stack">
        <p>
          <strong>How this page works.</strong> A scheduled job rebuilds it every day from public sources. The calendar,
          elite start times (converted from Belgian time) and winners come from <a href={season.sources.sporza}>Sporza's season calendar</a>.
          World Cup rounds and categories come from <a href={season.sources.wikipedia[0]}>Wikipedia</a>, and the National
          Trophy from <a href={season.sources.wikipedia[1]}>Wikipedia's season page</a>. Full
          results come from UCI DataRide. Videos are linked only from official channels. UK broadcasters are set once per
          season and can change round to round, so check listings. "BE" lists Belgian broadcasters, which are geo-locked.
          A "?" after the support categories means they haven't been confirmed for that event.
        </p>
        <p>Data last changed {new Date(season.generated_at).toLocaleString("en-GB", {timeZone: "Europe/London", dateStyle: "medium", timeStyle: "short"})}.</p>
      </section>
    </>}
  </>;
}
