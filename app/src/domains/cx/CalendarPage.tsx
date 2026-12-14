import {useLayoutEffect, useMemo, useRef, useState} from "react";
import {Link, useNavigate, useParams} from "react-router";
import {Breadcrumbs, Callout, Checkbox, EmptyState, Icon, SegmentedControl, Select, Stat} from "../../gridline";
import {PageLoading} from "../../lib/PageLoading";
import {NotFound} from "../../shell/NotFound";
import {track} from "../../lib/analytics";
import {YouTubeCredit} from "../../lib/YouTubeCredit";
import {useTitle} from "../../shell/useTitle";
import {AddToCalendar, EventCard, VideoGrid, type VideoWithEvent} from "./components";
import {SEASON_KEY, seasonLabel, seasonPath, todayIso, useSeason, type EventView} from "./data";
import {international, SERIES_ORDER} from "./format";
import {SeasonTable, type SeasonSort} from "./SeasonTable";
import {SeasonTimeline} from "./SeasonTimeline";
import type {SeriesKey} from "./types";
import "./cx.css";

type Show = "all" | "soon" | "upcoming" | "done";
const SHOW_OPTIONS: {value: Show; label: string}[] = [
  {value: "all", label: "Whole season"},
  {value: "soon", label: "Up to next week"}, // completed races plus the next seven days
  {value: "upcoming", label: "Still to come"},
  {value: "done", label: "Completed"},
];

const addDays = (iso: string, n: number) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);

/** Publishes the sticky toolbar's height as --cx-toolbar-height, so the table header can stick just below it. */
function useStickyToolbar(ready: boolean) {
  const section = useRef<HTMLElement>(null), bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const s = section.current, b = bar.current;
    if (!s || !b) return;
    const ro = new ResizeObserver(() => s.style.setProperty("--cx-toolbar-height", `${b.offsetHeight}px`));
    ro.observe(b);
    return () => ro.disconnect();
  }, [ready]);
  return {section, bar};
}

/** One key per rider whatever the source's spelling ("Mathieu Van Der Poel", "Marion Norbert-Riberolle"). */
const riderKey = (name: string) => name.normalize("NFKD").replace(/[^A-Za-z]/g, "").toLowerCase();
const cancelled = (e: EventView) => /^cancell?ed\b/i.test(e.note ?? "");


/** Most elite wins in the season's international races. Ties share the line. */
function mostWins(events: EventView[], cat: "Elite Women" | "Elite Men") {
  const wins = new Map<string, {name: string; n: number}>();
  let races = 0;
  for (const e of events.filter(international)) {
    const w = e.winners?.[cat];
    if (!w) continue;
    races++;
    const k = riderKey(w);
    wins.set(k, {name: wins.get(k)?.name ?? w, n: (wins.get(k)?.n ?? 0) + 1});
  }
  const top = Math.max(0, ...[...wins.values()].map((x) => x.n));
  const riders = [...wins.values()].filter((x) => x.n === top).map((x) => x.name);
  return {wins: top, riders, races, others: wins.size - riders.length};
}

/** "Lucinda Brand: 19 of 30 international races · 5 other winners" */
const winsMeta = (m: ReturnType<typeof mostWins>) =>
  `${m.riders.join(", ")}${m.riders.length > 1 ? " each" : ""}: ${m.wins} of ${m.races} international races · ` +
  (m.others ? `${m.others} other winner${m.others === 1 ? "" : "s"}` : "no other winner");

function SeasonNumbers({events}: {events: EventView[]}) {
  const raced = events.filter((e) => e.confirmed && !cancelled(e));
  const countries = new Set(raced.map((e) => e.country)).size;
  const w = mostWins(raced, "Elite Women"), m = mostWins(raced, "Elite Men");
  return <div className="cx-facts cx-numbers">
    <Stat label="Races" value={String(raced.length)} meta={`in ${countries} countries`} />
    {w.wins > 0 && <Stat label="Most wins, elite women" value={String(w.wins)} meta={winsMeta(w)} />}
    {m.wins > 0 && <Stat label="Most wins, elite men" value={String(m.wins)} meta={winsMeta(m)} />}
  </div>;
}

/** /cx/ is the current season; /cx/<season>/ any season, current or past. Each season gets a fresh page state. */
export function CalendarPage() {
  const {season: key} = useParams();
  if (key && !SEASON_KEY.test(key)) return <NotFound />;
  return <SeasonPage key={key ?? "current"} seasonKey={key} />;
}

function SeasonPage({seasonKey}: {seasonKey?: string}) {
  const [watchOpenAtLoad] = useState(() => window.location.hash === "#watch-uk");
  const {state, season, events, index, past} = useSeason(seasonKey);
  const navigate = useNavigate();
  const [picked, setPicked] = useState<SeriesKey[]>(SERIES_ORDER);
  const [show, setShow] = useState<Show>("all");
  const [sort, setSort] = useState<SeasonSort | null>(null);
  const sortBy: SeasonSort = sort ?? (past ? "oldest" : "newest"); // a past season reads best in order
  const toolbar = useStickyToolbar(Boolean(season));
  const today = todayIso();
  const label = seasonLabel(season?.season ?? seasonKey ?? "");
  // races whose times still come from Sporza's calendar, which isn't read any more
  const fromSporza = season?.events.filter((e) => e.races.some((r) => r.time_source?.startsWith("Sporza"))).length ?? 0;
  useTitle(label ? `Cyclocross ${label}` : "Cyclocross");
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
  const weekAhead = addDays(today, 7);
  const inRange = (e: EventView) => show === "all" || (show === "done" ? e.done : show === "upcoming" ? !e.done : e.done || e.date <= weekAhead);
  const shown = events.filter((e) => picked.includes(e.series) && inRange(e));
  const toggle = (s: SeriesKey) => setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));

  if (seasonKey && state.status === "error") {
    return <EmptyState title={`No ${seasonLabel(seasonKey)} season here`}>
      This site doesn't have that season. <Link to="/cx/">Go to this season</Link>.
    </EmptyState>;
  }

  const pick = (v: string) => {
    track("season_switched", {season: v, from: season?.season});
    navigate(seasonPath(v, index?.current));
  };

  return <>
    <div className="page-head">
      <Breadcrumbs items={past
        ? [{label: "Home", href: "/"}, {label: "Cyclocross", href: "/cx/"}, {label}]
        : [{label: "Home", href: "/"}, {label: "Cyclocross"}]} />
      <div className="cx-title-row">
        <h1 className="display-l">Cyclocross {label}</h1>
        <div className="cx-title-actions">
          {(seasonKey ? season && !past : true) && <AddToCalendar />}
          {/* there from the start, so nothing moves when the list of seasons arrives */}
          {index?.seasons.length !== 1 && <div className="cx-season-pick">
            <Select label="Season" value={season?.season ?? seasonKey ?? index?.current ?? ""} onChange={(e) => pick(e.target.value)}
              options={!index ? [{value: season?.season ?? seasonKey ?? "", label}] : index.seasons.map((x) => ({value: x.season, label: x.season === index.current ? `${seasonLabel(x.season)} (this season)` : seasonLabel(x.season)}))} />
          </div>}
        </div>
      </div>
      <p className="body-l lede">
        {past
          ? <>The {label} season as it finished: every World Cup, Superprestige, {season?.series.x2o.short ?? "X²O Trofee"}, {season?.series.hg.short ?? "HG Cross"} and championship
            race, with the winners, full results and official videos.</>
          : <>The whole season on one page: World Cup, Superprestige, X²O Trofee, HG Cross, the championships and the
            British National Trophy. It refreshes itself every day. Times are UK time.</>}
      </p>
      <p className="cx-more"><Link to="/cx/stats/" className="gl-link tap">Every season since 2018–19 in numbers →</Link></p>
    </div>

    {state.status === "error" && <Callout tone="critical" title="Couldn't load the season data">{state.error.message}</Callout>}
    {state.status === "loading" && <PageLoading />}

    {season && past && <>
      <Callout tone="info" action={<Link to="/cx/" className="gl-link">Go to this season</Link>}>
        This is a past season. Its results and videos are kept as they were when it ended.
      </Callout>

      <section className="section">
        <h2 className="heading-2">In numbers</h2>
        <SeasonNumbers events={events} />
      </section>
    </>}

    {season && !past && <>
      <section className="section">
        <h2 className="heading-2">Next up</h2>
        {nextEvents.length
          ? <div className="cx-cards">{nextEvents.map((e) => <EventCard key={e.id} e={e} season={season} today={today} />)}</div>
          : <p className="muted">No more races this season.</p>}
      </section>

      {/* Closed until asked for: the cards' "how to watch" links open it (openWatchUk), and so does a link to #watch-uk */}
      <details className="section cx-watch-uk" id="watch-uk" open={watchOpenAtLoad || undefined}
        onToggle={(ev) => { if (ev.currentTarget.open) track("watch_uk_opened", {}); }}>
        <summary><h2 className="heading-2">Watching in the UK</h2><Icon name="chevron-down" size={20} /></summary>
        <p>TNT Sports shows the World Cup, Superprestige, {season.series.x2o.short}, {season.series.hg.short}, the
          European Championships and the Worlds live. There are two ways to get it:</p>
        <ul>
          <li><strong>On TV:</strong> the TNT Sports channels, as an add-on to Sky, Virgin Media, BT or EE TV.</li>
          <li><strong>Streaming:</strong> the <a href="https://www.hbomax.com/gb/en" target="_blank" rel="noopener">HBO Max</a> app,
            on a plan with TNT Sports in it: £30.99 a month, or £25.99 a month for a year. HBO Max's cheaper plans
            have no sport.</li>
        </ul>
        <p>Some Superprestige, {season.series.x2o.short} and {season.series.hg.short} races are live only on HBO Max,
          with highlights on the TV channels later, so check TNT's schedule that week. The National Trophy and other
          countries' national championships aren't on UK TV; British Cycling has streamed the British championships on
          its YouTube channel in some years. Prices as of December 2026.</p>
      </details>

      <section className="section cx-latest">
        <h2 className="heading-2">Latest videos</h2>
        {latestVideos.length
          ? <VideoGrid videos={latestVideos} season={season} />
          : <p className="muted">Videos appear here as the official channels post them.</p>}
      </section>
    </>}

    {season && <>

      <section className="section cx-season" ref={toolbar.section}>
        <h2 className="heading-2">The season</h2>
        {/* Sticks under the top bar (wide screens), with the table header under it, so the
            controls stay in reach while scrolling the table. */}
        <div className="cx-toolbar" ref={toolbar.bar}>
          <div className="cx-filters" role="group" aria-label="Series">
            {SERIES_ORDER.map((s) => <Checkbox key={s} label={season.series[s].short} checked={picked.includes(s)} onChange={() => toggle(s)} />)}
          </div>
          <div className="cx-toolbar-row">
            {!past && <div className="cx-control"><span className="caption muted">Show</span>
              <SegmentedControl label="Show races" value={show}
                onChange={(v) => { setShow(v as Show); track("season_filtered", {show: v}); }}
                options={SHOW_OPTIONS} />
            </div>}
            <div className="cx-control"><span className="caption muted">Sort</span>
              <SegmentedControl label="Sort races" value={sortBy}
                onChange={(v) => { setSort(v as SeasonSort); track("season_sorted", {sort: v, past}); }}
                options={[{value: "newest", label: "Newest first"}, {value: "oldest", label: "Oldest first"}, {value: "az", label: "A–Z"}]} />
            </div>
          </div>
        </div>
        {series.length > 0 && <SeasonTimeline events={shown} season={season} series={series} today={past ? null : today} />}
        {shown.length
          ? <div className="cx-table-gap"><SeasonTable events={shown} season={season} sort={sortBy} past={past} /></div>
          : <p className="muted cx-table-gap">No races match these filters.</p>}
      </section>

      <section className="section caption muted stack">
        {past ? <p>
          <strong>How this page works.</strong> A record of the {label} season. {season.sources.calendar === "dataride"
            ? <>The calendar, championships and full results come from UCI DataRide, with
              the {season.series.hg.name} rounds from <a href={season.sources.wikipedia[0]}>Wikipedia</a>.</>
            : season.sources.calendar === "uci"
              ? <>The calendar comes from the <a href="https://www.uci.org/calendar">UCI's calendar</a>, World Cup
                categories and the National Trophy from <a href={season.sources.wikipedia[1]}>Wikipedia</a>, and winners
                and full results from UCI DataRide.</>
              : <>The calendar and series winners come from <a href={season.sources.wikipedia[0]}>Wikipedia</a>, and the
                championships and full results from UCI DataRide.</>} World Cup race details come from the official results sheets. Videos are linked only from
          official channels. <YouTubeCredit />
        </p> : <p>
          <strong>How this page works.</strong> A scheduled job rebuilds it every day from public sources. The calendar
          comes from the <a href="https://www.uci.org/calendar">UCI's calendar</a>, World Cup categories
          from <a href={season.sources.wikipedia[0]}>Wikipedia</a>, and the National Trophy
          from <a href={season.sources.wikipedia[1]}>Wikipedia's season page</a>. Start times come
          from the race organisers' own sites (follow a time to see the page){fromSporza > 0 && <>, or
          for {fromSporza} {fromSporza === 1 ? "race" : "races"} from Sporza's calendar as it stood on 6 December 2026</>}. Winners and
          full results come from UCI DataRide. Videos are linked only from official channels. <YouTubeCredit /> UK broadcasters are set once per
          season and can change round to round, so check listings.
          A "?" after the support categories means they haven't been confirmed for that event.
        </p>}
        <p>Data last changed {new Date(season.generated_at).toLocaleString("en-GB", {timeZone: "Europe/London", dateStyle: "medium", timeStyle: "short"})}.</p>
      </section>
    </>}
  </>;
}
