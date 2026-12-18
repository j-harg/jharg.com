import {useState} from "react";
import {useNavigate, useParams} from "react-router";
import {Breadcrumbs, EmptyState, SegmentedControl, Select} from "../../gridline";
import {PageLoading} from "../../lib/PageLoading";
import {YouTubeCredit} from "../../lib/YouTubeCredit";
import {AddToCalendarMenu, type Feed} from "../../lib/AddToCalendar";
import {StackCell, StackGroup, StackRow, StackTable, StackTh} from "../../gridline";
import {track} from "../../lib/analytics";
import {useTitle} from "../../shell/useTitle";
import {currentSeason, daysUntil, editionPath, useRoadRiders, useRoadSeason, useRoadSeasons, useRoadVideos} from "./data";
import {Leaderboards} from "./Leaderboards";
import {RoadTimeline} from "./RoadTimeline";
import {dayLabel, raceKind} from "./format";
import {SpoilerSwitch, useSpoilers} from "../../lib/spoilers";
import {Dates, GENDERS, isStage, Jerseys, RACE_FILTERS, RoadWatchUk, type Sort, SORTS, Stages, StagesKey, useStickyToolbar, WatchCell, WatchLine, Winner} from "./parts";
import type {Gender} from "./types";
import {RaceMark} from "./RoadTimeline";
import "./road.css";

type Order = "oldest" | "newest" | "az";

/** The feed road/pipeline/roadpipe/feed.py writes to public/road/ */
const ROAD_FEEDS: Feed[] = [{key: "road_races", path: "/road/races.ics", title: "Road races",
  blurb: "Every race here, the season to come included: one event per race, a stage race across its days with the route in its notes. No winners, so no spoilers."}];

const t = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** /road/ (the latest season) and /road/<year>/: the season on a timeline, then every race with its winners. */
export function RoadHome() {
  const {year} = useParams();
  const index = useRoadSeasons();
  const y = year ?? (index ? String(currentSeason(index) ?? "") : null);
  const res = useRoadSeason(y || null);
  const riders = useRoadRiders(y || null);
  const videos = useRoadVideos(y || null);
  const [gender, setGender] = useState<"all" | Gender>("all");
  const [sort, setSort] = useState<Sort>("all");
  const [order, setOrder] = useState<Order>("oldest");
  const navigate = useNavigate();
  const toolbar = useStickyToolbar(res.status === "ready");
  const sp = useSpoilers();
  useTitle(y ? `Road ${y}` : "Road");

  if (res.status === "error" || (year && !/^\d{4}$/.test(year))) {
    return <EmptyState title="No such season">There's no road season at this address. <a href="/road/">The latest season</a>.</EmptyState>;
  }
  if (res.status !== "ready") return <PageLoading />;
  const season = res.data;
  const eds = season.editions.filter((e) => (gender === "all" || e.gender === gender) && SORTS[sort](e));
  const genders = gender === "all" ? GENDERS.map((g) => g.value) : [gender];
  const sorted = order === "az" ? [...eds].sort((a, b) => a.name.localeCompare(b.name))
    : order === "newest" ? [...eds].reverse() : eds;
  const latest = !year || (index != null && currentSeason(index) === season.year);
  const pick = (v: string) => { track("road_season_switched", {season: v, from: season.year}); navigate(`/road/${v}/`); };
  const stageDays = season.editions.reduce((n, e) => n + (isStage(e) ? e.stages : 1), 0);
  // a season not yet (or not fully) run: races still to come have dates, and routes once announced
  const raced = season.editions.filter((e) => !e.upcoming).length;
  const toCome = season.editions.length - raced;
  const next = season.editions.find((e) => e.upcoming && daysUntil(e.start) >= 0);
  const days = next ? daysUntil(next.start) : null;
  // the Stages key's example: a week-long race with every stage's terrain known, no prologue (so bar n is stage n)
  const stageRaces = season.editions.filter((e) => isStage(e) && e.stages > 0 && e.types.every(Boolean));
  const example = stageRaces.find((e) => e.stages >= 7 && e.stages <= 8 && e.types[0] !== "itt")
    ?? stageRaces.find((e) => e.stages >= 5 && e.types[0] !== "itt") ?? stageRaces[0];
  const watch = raced > 0 && videos != null && Object.keys(videos.races).length > 0;
  const cols = raced ? (watch ? 6 : 5) : 4;
  let month = "";

  return <>
    <div className="page-head">
      <Breadcrumbs items={latest
        ? [{label: "Home", href: "/"}, {label: "Road"}]
        : [{label: "Home", href: "/"}, {label: "Road", href: "/road/"}, {label: String(season.year)}]} />
      <div className="road-title-row">
        <h1 className="display-l">Road {season.year}</h1>
        <div className="road-title-actions">
        {latest || season.editions.some((e) => e.upcoming) ? <AddToCalendarMenu feeds={ROAD_FEEDS} /> : null}
        {index && index.seasons.length > 1 && <div className="road-season-pick">
          <Select label="Season" value={String(season.year)} onChange={(ev) => pick(ev.target.value)}
            options={index.seasons.map((x) => ({value: String(x.year), label: x.raced ? String(x.year) : `${x.year} (to come)`}))} />
        </div>}
        </div>
      </div>
      {raced === 0 ? <p className="body-l lede">The {season.year} men's and women's WorldTour, with the World and European
        Championships: {season.editions.length} races, from {dayLabel(season.editions[0].start)} to
        {" "}{dayLabel(season.editions.reduce((a, e) => (e.end > a ? e.end : a), season.editions[0].end))}. The dates are the UCI's;
        a race's route is added as it's announced.</p>
        : <p className="body-l lede">The {season.year} men's and women's WorldTour, with the World and European Championships:
        {" "}{season.editions.length} races{toCome ? `, ${raced} raced so far` : <> and {stageDays} days of racing</>}. Every stage race
        has every stage, the standings after each one and who wore which jersey.</p>}
      {next && days != null && <p className="body-s road-next"><span className="overline muted">Next</span>{" "}
        <a href={editionPath(next.race, season.year)} className="label">{next.name}</a>
        <span className="muted"> · {dayLabel(next.start)} · {days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`}</span></p>}
      {next?.uk && days != null && <WatchLine uk={next.uk} />}
      {(sp.on || season.editions.some((e) => e.under_way || (!e.upcoming && sp.fresh(e.end)))) && <SpoilerSwitch section="road" />}
      <p className="road-more"><a href="/road/races/" className="gl-link tap">Every race since {index?.seasons[index.seasons.length - 1]?.year ?? season.year}, with each year's winner →</a></p>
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
            options={RACE_FILTERS} />
        </div>
        <div className="road-control"><span className="caption muted">Sort</span>
          <SegmentedControl label="Sort races" value={order}
            onChange={(v) => { setOrder(v as Order); track("road_season_sorted", {sort: v}); }}
            options={[{value: "oldest", label: "Oldest first"}, {value: "newest", label: "Newest first"}, {value: "az", label: "A–Z"}]} />
        </div>
      </div>

    <RoadTimeline eds={eds} year={season.year} genders={genders} />

    {/* on a phone the season's best (Leaderboards) comes before this: it's short, and this is screens long (road.css) */}
    <div className="road-section road-races">
      <h2 className="heading-2">{raced ? "Races and winners" : "The races"}</h2>
      {eds.length === 0 ? <p className="body muted">No races match these filters.</p> : <StackTable stackAt="tablet"
        wrapClassName="road-season-wrap" className="road-table road-season-table road-calendar" head={<>
          <StackTh>Dates</StackTh><StackTh>Race</StackTh><StackTh onPhone aria-label="Stages"><span className="road-th-key">Stages<StagesKey example={example} /></span></StackTh>
          {raced ? <><StackTh>Winner</StackTh><StackTh>Other jerseys</StackTh>{watch && <StackTh>Watch</StackTh>}</> : <StackTh>Country</StackTh>}</>}>
        {sorted.flatMap((e) => {
          const m = new Date(t(e.start)).toLocaleDateString("en-GB", {month: "long", timeZone: "UTC"});
          const head = order !== "az" && m !== month ? [<StackGroup key={`m-${m}`} cols={cols} className="road-month">{m}</StackGroup>] : [];
          month = m;
          return [...head, <StackRow key={e.id}>
            <StackCell at="lead" className="road-nowrap road-when"><Dates e={e} /></StackCell>
            <StackCell at="main"><span className="road-race-name"><RaceMark e={e} /><a href={editionPath(e.race, season.year)} className="label gl-stack-open">{e.name}</a></span>
              <div className="caption muted road-kind">{raceKind(e)}</div></StackCell>
            <StackCell at={!isStage(e) ? "hide" : raced ? "more" : "sub2"}><Stages e={e} mix /></StackCell>
            {raced ? <><StackCell at="line" className="road-winner"><Winner e={e} /></StackCell><StackCell at="more2"><Jerseys e={e} /></StackCell>
              {watch && <StackCell at="action"><WatchCell e={e} year={season.year} videos={videos!} /></StackCell>}</>
              : <StackCell at="sub" className="body-s">{e.country}</StackCell>}
          </StackRow>];
        })}
      </StackTable>}
    </div>

    {riders.status === "ready" && riders.data.races.length > 0 && <Leaderboards data={riders.data} genders={genders}
      keep={(r) => (gender === "all" || r.gender === gender) && SORTS[sort](r) && !sp.hidden(`road:${r.race}/${season.year}`, r.end)} />}
    </section>
    {season.editions.some((e) => e.uk) && <RoadWatchUk />}

    <p className="caption muted road-sources">Results from UCI DataRide; dates and class from the UCI calendar; stage
      routes and terrain from Wikipedia. Each race's page links to its sources.
      {watch && <> <YouTubeCredit /></>}</p>
  </>;
}
