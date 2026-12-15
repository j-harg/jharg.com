import {Fragment, useMemo, useState} from "react";
import {useParams} from "react-router";
import {Breadcrumbs, Callout, EmptyState, SegmentedControl, Stat, TextField} from "../../gridline";
import {PageLoading} from "../../lib/PageLoading";
import {useTitle} from "../../shell/useTitle";
import {SeriesTag, VideoChips} from "./components";
import {seasonLabel, seasonOf, seasonPath, spoilerKey, useResults, useSeason} from "./data";
import {FRESH_DAYS, ShowResult, SpoilerSwitch, useSpoilers} from "../../lib/spoilers";
import {dayLabel} from "./format";
import type {Category, RaceDetails, Rider} from "./types";
import {Podium} from "../../gridline/sport";
import "./cx.css";
import {track} from "../../lib/analytics";
import {StackCell, StackRow, StackTable, StackTh} from "../../gridline";
import {CxRider} from "../../lib/RiderLink";
import {YouTubeCredit} from "../../lib/YouTubeCredit";

const CAT_LABEL: Record<Category, string> = {
  "Elite Women": "Elite W", "Elite Men": "Elite M", "U23 Women": "U23 W", "U23 Men": "U23 M",
  "Junior Women": "Junior W", "Junior Men": "Junior M",
};

const km = (n: number | null | undefined, digits = 1) => n == null ? "" : n.toFixed(digits).replace(/\.0+$/, "");
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Starters, nations, lapped and DNF worked out from the results, for races with no results sheet. */
function fieldCounts(riders: Rider[]) {
  const started = riders.filter((r) => r.status !== "DNS");
  return {
    entries: started.length,
    nations: new Set(started.map((r) => r.nation).filter(Boolean)).size,
    lapped: riders.filter((r) => r.gap === "lapped" || r.status === "LAP").length,
    dnf: riders.filter((r) => r.status === "DNF").length,
  };
}

/** The race facts as a row of small stats: course, weather, fastest lap and speed from the official results
 * sheet (World Cup rounds), and the field for every race (the sheet's figures when there is one). */
function RaceFacts({d, riders}: {d?: RaceDetails; riders: Rider[]}) {
  const c = d?.entries != null ? {entries: d.entries, nations: d.nations ?? 0, lapped: d.lapped ?? 0, dnf: d.dnf ?? 0}
    : fieldCounts(riders);
  if (!c.entries) return null;
  const fl = d?.fastest_lap;
  const out = [c.lapped ? `${c.lapped} lapped` : "", c.dnf ? `${c.dnf} DNF` : ""].filter(Boolean).join(", ");
  return <div className="cx-facts">
    {d && d.laps != null && d.lap_km != null && <Stat size="sm" label="Course" value={`${d.laps} × ${km(d.lap_km)}`} unit="km"
      meta={[d.start_loop_m ? `plus a ${d.start_loop_m}m start loop` : "", d.distance_km ? `${km(d.distance_km, 2)}km in all` : ""].filter(Boolean).join(" · ")} />}
    {d?.temp_c != null && <Stat size="sm" label="Conditions" value={`${d.temp_c < 0 ? "−" : ""}${km(Math.abs(d.temp_c))}`} unit="°C"
      meta={d.weather ?? undefined} />}
    {fl && <Stat size="sm" label="Fastest lap" value={fl.time} meta={`${fl.name}${fl.kmh ? ` · ${km(fl.kmh)}km/h` : ""}`} />}
    {d?.avg_kmh != null && <Stat size="sm" label="Winner's average" value={km(d.avg_kmh)} unit="km/h"
      meta={d.start_local ? `Started ${d.start_local} local time` : undefined} />}
    <Stat size="sm" label="Starters" value={String(c.entries)}
      meta={[c.nations ? plural(c.nations, "nation") : "", d?.u23_entries ? `${d.u23_entries} U23` : "", out].filter(Boolean).join(" · ")} />
  </div>;
}

const matches = (r: Rider, q: string) =>
  !q || [r.name, r.nation, r.team ?? ""].some((s) => s.toLowerCase().includes(q));

export function ResultsPage() {
  const {race} = useParams();
  const res = useResults(race);
  const r = res.status === "ready" ? res.data : null;
  // This race's own season (past races aren't in events.json), from the date its id starts with, so both load together.
  // The page waits for it: the videos go above the results.
  const {state: seasonState, season, events, index, past} = useSeason(seasonOf(race ?? ""));
  const [picked, setPicked] = useState<Category | null>(null);
  const [query, setQuery] = useState("");
  const sp = useSpoilers();

  useTitle(r ? `${r.name} results` : "Race results");

  const cat = r ? (r.categories.find((c) => c.category === picked) ?? r.categories[0]) : null;
  const q = query.trim().toLowerCase();
  const rows = useMemo(() => cat?.riders.filter((x) => matches(x, q)) ?? [], [cat, q]);

  if (res.status === "error") {
    return <EmptyState title="No results for this race">
      There's no results page at this address. <a href="/cx/">Back to the season calendar</a>.
    </EmptyState>;
  }
  if (!r || !cat || seasonState.status === "loading") return <PageLoading />;

  const ev = events.find((e) => e.id === r.event_id);
  const hide = sp.hidden(spoilerKey({id: r.event_id}), r.end_date ?? r.date);
  const videos = (ev?.videos ?? []).filter((v) => v.kind !== "interview");
  const hasTeams = cat.riders.some((x) => x.team);
  const podium = cat.riders.filter((x) => x.rank && x.rank <= 3);
  const classified = cat.riders.filter((x) => x.rank).length;
  const out = cat.riders.length - classified;
  const markU23 = cat.category.startsWith("Elite") && cat.riders.some((x) => x.u23);
  // riders who'd announced this race but aren't in its results (which can leave out someone who abandoned)
  const missing = (ev?.expected ?? []).filter((x) => x.category === cat.category
    && !cat.riders.some((y) => y.name === x.name && y.status !== "DNS"));
  const details = r.categories.some((c) => c.race);

  return <>
    <div className="page-head cx-results-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Cyclocross", href: "/cx/"},
        ...(past && season ? [{label: seasonLabel(season.season), href: seasonPath(season.season, index?.current)}] : []),
        {label: r.name}]} />
      <h1 className="display-l">{r.name}</h1>
      <div className="cx-meta body-s">
        {season && <SeriesTag season={season} series={r.series} round={r.round} />}
        <span>{dayLabel(r, true)} · {r.place}, {r.country}</span>
      </div>
      {(hide || sp.fresh(r.end_date ?? r.date)) && <SpoilerSwitch section="cx" />}
    </div>

    {videos.length > 0 && <VideoChips videos={videos} race={r.event_id} hidden={hide} />}

    {hide ? <Callout tone="info" title="Results hidden">This race was in the last {FRESH_DAYS} days, and you've chosen to hide
      recent results. <ShowResult k={spoilerKey({id: r.event_id})} section="cx" label="Show them" /></Callout> : <>
    <div className="cx-controls">
      <SegmentedControl label="Category" value={cat.category} onChange={(v) => { setPicked(v as Category); track("results_category_switched", {race: r.event_id, category: v}); }}
        options={r.categories.map((c) => ({value: c.category, label: CAT_LABEL[c.category]}))} />
      <TextField label="Find a rider" placeholder="Name, nation or team" value={query} onChange={(e) => setQuery(e.target.value)} />
    </div>

    <Podium className="cx-podium" label={`${CAT_LABEL[cat.category]} podium`} places={podium.map((x) => ({rank: x.rank!, name: <CxRider name={x.name} nation={x.nation} className="tap" />,
      detail: `${x.nation}${x.gap ? ` · ${x.gap}` : x.time ? ` · ${x.time}` : ""}`}))} />

    <RaceFacts d={cat.race} riders={cat.riders} />

    <p className="caption muted">
      {cat.category}: {classified} classified{out ? `, ${out} DNF/DNS` : ""}
      {cat.date !== r.date ? ` · raced ${dayLabel({date: cat.date, end_date: cat.date})}` : ""} · British riders highlighted{markU23 ? " · U23 riders marked" : ""}
      {missing.length > 0 && <> · Had announced this race but not in the results: {missing.map((x, i) => <Fragment key={x.id}>{i > 0 && ", "}<CxRider name={x.name} /></Fragment>)}</>}
    </p>

    {rows.length === 0
      ? <Callout tone="info" title="No riders match">Try a different name, nation (e.g. GBR) or team.</Callout>
      : <StackTable className="gl-table-dense cx-rtable" label={`${cat.category} results`} head={<>
          <StackTh>Pos</StackTh><StackTh>Rider</StackTh><StackTh>Nat</StackTh>{hasTeams && <StackTh>Team</StackTh>}
          <StackTh className="gl-num">Time</StackTh><StackTh className="gl-num">Gap</StackTh></>}>
        {rows.map((x, i) => <StackRow key={`${x.rank ?? "x"}-${x.name}-${i}`}
          className={`${x.nation === "GBR" ? "cx-gb" : ""} ${x.rank ? "" : "cx-out"}`}>
          <StackCell at="lead" className="gl-n">{x.rank ?? x.status ?? ""}</StackCell>
          <StackCell at="main" className="label"><CxRider name={x.name} nation={x.nation} className="gl-stack-open" />{markU23 && x.u23 && <span className="cx-u23 caption" title="Under 23">U23</span>}</StackCell>
          <StackCell at="sub">{x.nation}</StackCell>
          {hasTeams && <StackCell at="sub2" className="body-s">{x.team ?? ""}</StackCell>}
          <StackCell at="end2" className="gl-num">{x.time ?? ""}</StackCell>
          <StackCell at="end" className="gl-num">{x.gap ?? ""}</StackCell>
        </StackRow>)}
      </StackTable>}
    </>}

    <p className="caption muted" style={{marginTop: "var(--space-6)"}}>
      Results from <a href={r.source.url} target="_blank" rel="noopener">UCI DataRide</a> ({r.source.competition}), last
      changed {new Date(r.fetched_at).toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"})}.
      They're checked again 1, 2, 3, 5, 7, 10 and 14 days after the race to pick up corrections. "lapped" means
      pulled out under the 80% rule but still classified.
      {details && <> Teams, years of birth and the race facts come from the official{" "}
        {cat.race ? <a href={cat.race.source} target="_blank" rel="noopener">results sheet</a> : "results sheets"}{" "}
        (timing by {cat.race?.timing ?? "ChronoRace"}); riders who didn't finish aren't on it.</>}
      {videos.length > 0 && <> <YouTubeCredit /></>}
    </p>
  </>;
}
