import {createContext, Fragment, useCallback, useContext, useMemo, useState} from "react";
import {useNavigate, useParams, useSearchParams} from "react-router";
import {Breadcrumbs, Callout, EmptyState, Icon, SegmentedControl, Select, Stat, TextField} from "../../gridline";
import {Hint} from "../../lib/Hint";
import {PageLoading} from "../../lib/PageLoading";
import {track} from "../../lib/analytics";
import {StackCell, StackGroup, StackRow, StackTable, StackTh} from "../../gridline";
import {YouTubeCredit} from "../../lib/YouTubeCredit";
import {FRESH_DAYS, ShowResult, SpoilerSwitch, useSpoilers} from "../../lib/spoilers";
import {useTitle} from "../../shell/useTitle";
import {daysUntil, editionPath, editionsOf, leaderAt, racePath, standingAt, useAllRoadSeasons, useEdition, useRoadVideos, riderPath} from "./data";
import {clock, dayLabel, stageTip, km, rangeLabel, stageGap, standGap, surname, TERRAIN_LABEL, stageShort, raceKind} from "./format";
import {RoadWatchUk, spoilerKey, VideoCard, videoLabel, WatchLine, Winner} from "./parts";
import {PlayIcon, Podium, runtime, StageRibbon, youtubeUrl} from "../../gridline/sport";
import {StoryPlayer} from "./StoryPlayer";
import type {Edition, EditionSummary, Kind, RoadVideo, RoadVideos, Stage, StandingRow} from "./types";
import "./road.css";

const KINDS: Kind[] = ["gc", "points", "mountains", "youth"];
const TAB_LABEL: Record<Kind, string> = {gc: "Overall", points: "Points", mountains: "Mountains", youth: "Youth"};
const POINTS = new Set<Kind>(["points", "mountains"]);
type Tab = Kind | "stage";

const jerseyClass = (e: Edition, k: Kind) => `gs-jersey gs-j-${e.jerseys[k]?.colour ?? "none"}`;

/** The four leaders (the winners, at the end) with their jersey colours. */
function Leaders({e, at, kinds = KINDS}: {e: Edition; at: number; kinds?: Kind[]}) {
  const last = at === e.stages.length;
  return <div className="road-leaders">
    {kinds.map((k) => {
      const s = standingAt(e.stages, k, at);
      const top = s?.rows[0];
      if (!top || top[1] !== 1) return null;
      const r = e.riders[top[0]];
      const second = s.rows[1];
      const value = POINTS.has(k) ? `${top[2]} pts` : k === "gc" || k === "youth" ? clock(s.stage.leader_time_s?.[k] ?? 0) : "";
      const margin = second && second[2] != null ? (POINTS.has(k) ? `${(top[2] ?? 0) - second[2]} pts clear` : `${standGap(second[2])} clear`) : "";
      return <div key={k} className="road-leader">
        <span className={jerseyClass(e, k)} aria-hidden="true" />
        <div>
          <div className="overline muted">{e.jerseys[k]?.name ?? TAB_LABEL[k]}{last ? "" : ` · after ${(s.stage.label ?? `stage ${s.stage.n}`).toLowerCase()}`}</div>
          <div className="heading-4"><a className="tap" href={riderPath(r.id)}>{r.name}</a></div>
          <div className="caption muted">{r.team != null ? e.teams[r.team] : r.nation} · <span className="gl-n">{value}</span>
            {margin && <> · {margin}</>}</div>
        </div>
      </div>;
    })}
  </div>;
}

/** Who led each table after each stage, as runs: "Pogačar, stages 2–21". */
function JerseyRuns({e, at, last}: {e: Edition; at: number; last?: number}) {
  const n = e.stages.length;
  const [tapped, setTapped] = useState<string | null>(null); // a tooltip needs a mouse: a tap says it under the runs
  const rows = KINDS.filter((k) => e.jerseys[k]).map((k) => {
    const runs: {rider: number; from: number; to: number}[] = [];
    for (let s = 1; s <= (last ?? n); s++) {
      const r = leaderAt(e.stages, k, s);
      if (r == null || !e.stages[s - 1].standings?.[k]?.length && runs.length === 0) continue;
      const last = runs[runs.length - 1];
      if (last && last.rider === r && last.to === s - 1) last.to = s;
      else runs.push({rider: r, from: s, to: s});
    }
    return {k, runs};
  });
  return <div className="road-runs" style={{"--n": n} as React.CSSProperties}>
    {rows.map(({k, runs}) => <div key={k} className="road-runs-row">
      <div className="caption road-runs-label"><span className={jerseyClass(e, k)} aria-hidden="true" />{e.jerseys[k]!.name}</div>
      <div className="road-runs-track">
        {runs.map((r) => {
          const who = e.riders[r.rider].name;
          const span = r.from === r.to ? `stage ${r.from}` : `stages ${r.from}–${r.to}`;
          return <div key={`${r.from}`} className={`road-run gs-j-${e.jerseys[k]!.colour} ${r.from <= at && at <= r.to ? "is-now" : ""}`}
            style={{gridColumn: `${r.from} / ${r.to + 1}`}} title={`${who}: led after ${span}`} onClick={() => setTapped(`${who} led the ${e.jerseys[k]!.name.toLowerCase()} after ${span}.`)}>
            <span>{r.to - r.from >= 1 || n <= 9 ? surname(who) : ""}</span>
          </div>;
        })}
      </div>
    </div>)}
    <p className="caption muted">The leader after each stage, who wears the jersey on the next. {tapped ? <b>{tapped}</b>
      : <Hint mouse="Hover a block for the stages." touch="Tap a block for the stages." />}</p>
  </div>;
}


/** The stage's (or one-day race's) head, laid out like /cx/'s results pages: where and when, the podium, then the
 * race in numbers. */
function StageHead({e, s, videos}: {e: Edition; s: Stage; videos: RoadVideos | null}) {
  const ttt = s.type === "ttt";
  const podium: {rank: number; name: string; sub: string}[] = ttt
    ? (s.team_ranks ?? []).filter(([, rank]) => rank <= 3).map(([team, rank]) => ({rank, name: e.teams[team],
      sub: rank === 1 && s.winner_time_s ? clock(s.winner_time_s) : ""}))
    : s.result.filter(([, rank, , st]) => rank != null && rank <= 3 && !st).map(([i, rank, gap]) => {
      const r = e.riders[i];
      const t = rank === 1 && s.winner_time_s ? clock(s.winner_time_s) : stageGap(gap, rank);
      return {rank: rank!, name: r.name, sub: [r.team != null ? e.teams[r.team] : r.nation, t].filter(Boolean).join(" · ")};
    });
  const starters = s.result.length, finished = s.result.filter((r) => r[1] != null).length;
  const kmh = s.km && s.winner_time_s ? s.km / (s.winner_time_s / 3600) : null;
  return <div className="road-stage-head">
    {/* a one-day race's date is in the page head already */}
    {s.label ? <div className="overline muted">{s.label} · {dayLabel(s.date)}{s.type ? ` · ${TERRAIN_LABEL[s.type]}` : ""}</div>
      : s.type && <div className="overline muted">{TERRAIN_LABEL[s.type]}</div>}
    {s.from && <h2 className="heading-2">{s.from}{s.to && s.to !== s.from ? ` – ${s.to}` : ""}</h2>}
    {s.note && <Callout tone="info" title="Changed stage">{s.note}</Callout>}
    {(() => {
      const pod = <Podium className="road-podium"
        places={podium.map((p) => ({rank: p.rank, name: p.name, detail: p.sub}))} />;
      const v = videos?.races[e.race]?.[String(s.n)];
      if (!v) return pod;
      const stageRace = e.class.startsWith("2.");
      return <div className="road-watch-row">{pod}
        <VideoCard v={v} channels={videos!.channels} race={e.race} stage={stageRace ? s.n : null}
          label={stageRace ? s.label ?? `Stage ${stageShort(s.n, e.stages[0].label === "Prologue")}` : null} />
      </div>;
    })()}
    <div className="road-facts">
      {s.km != null && <Stat size="sm" label="Distance" value={km(s.km)} unit="km" />}
      {s.winner_time_s != null && <Stat size="sm" label="Winner's time" value={clock(s.winner_time_s)} />}
      {kmh != null && <Stat size="sm" label="Winner's average" value={km(Math.round(kmh * 10) / 10)} unit="km/h" />}
      <Stat size="sm" label="Starters" value={String(starters)} meta={`${finished} finished`} />
    </div>
  </div>;
}

const matches = (e: Edition, rider: number, q: string) => {
  if (!q) return true;
  const r = e.riders[rider];
  return [r.name, r.nation, r.team != null ? e.teams[r.team] : ""].some((s) => s.toLowerCase().includes(q));
};

function StageTable({e, s, q, limit}: {e: Edition; s: Stage; q: string; limit?: number}) {
  const rows = s.result.filter((r) => matches(e, r[0], q)).slice(0, limit);
  const ttt = s.type === "ttt";
  const finished = s.result.filter((r) => r[1] != null).length, out = s.result.length - finished;
  return <>
    <p className="caption muted">{finished} classified{out ? `, ${out} DNF/DNS` : ""} · British riders highlighted</p>
    {ttt && <p className="caption muted">A team time trial: riders are listed by team, each with their own time, and the place is the
      team's. The overall standings use each rider's own time.</p>}
    <Table cols={["Pos", "Rider", "Nat", "Team", ttt ? "Time" : "Gap"]} numeric={[4]} cut={!q}>
      {rows.map(([i, rank, gap, status]) => {
        const r = e.riders[i];
        return <StackRow key={i} className={`${r.nation === "GBR" ? "road-gb" : ""} ${rank == null ? "road-out" : ""}`}>
          <StackCell at="lead" className="gl-n">{rank ?? status ?? ""}</StackCell>
          <StackCell at="main"><a href={riderPath(r.id)} className="label gl-stack-open">{r.name}</a></StackCell><StackCell at="sub">{r.nation}</StackCell>
          <StackCell at="sub2" className="body-s">{r.team != null ? e.teams[r.team] : ""}</StackCell>
          <StackCell at="end" className="gl-num">{ttt && gap != null && s.winner_time_s ? clock(s.winner_time_s + gap) : stageGap(gap, rank)}</StackCell>
        </StackRow>;
      })}
    </Table>
  </>;
}

function StandingTable({e, kind, at, q}: {e: Edition; kind: Kind; at: number; q: string}) {
  const now = standingAt(e.stages, kind, at);
  const prev = now && now.stage.n > 1 ? standingAt(e.stages, kind, now.stage.n - 1) : null;
  const before = useMemo(() => new Map((prev?.rows ?? []).map((r) => [r[0], r])), [prev]);
  if (!now) return <Callout tone="info" title={`No ${TAB_LABEL[kind].toLowerCase()} standings yet`}>
    The first standings come after a stage that awards them.
  </Callout>;
  const pts = POINTS.has(kind);
  const rows = now.rows.filter((r) => matches(e, r[0], q));
  return <>
    {now.stage.n !== at && <p className="caption muted">As they stood after {(now.stage.label ?? `stage ${now.stage.n}`).toLowerCase()}: {(e.stages[at - 1]?.label ?? `stage ${at}`).toLowerCase()} didn't change them.</p>}
    {now.stage.derived?.includes(kind) && <p className="caption muted">DataRide has no table for this after the last stage, so it's worked out
      from the overall standings: the riders in the previous youth standings, in their overall order.</p>}
    <Table cols={["Pos", "±", "Rider", "Nat", "Team", pts ? "Points" : "Time", ...(pts && prev ? ["Stage"] : [])]} numeric={pts ? [5, 6] : [5]} cut={!q}>
      {rows.map((row: StandingRow) => {
        const [i, rank, value] = row;
        const r = e.riders[i];
        const old = before.get(i);
        const move = prev && rank != null ? (old?.[1] != null ? old[1] - rank : null) : undefined;
        const gained = pts && prev ? (value ?? 0) - (old?.[2] ?? 0) : null;
        return <StackRow key={i} className={r.nation === "GBR" ? "road-gb" : ""}>
          <StackCell at="lead" className="gl-n">{rank ?? ""}</StackCell>
          <StackCell at={move || move === null ? "lead2" : "hide"} className={`gl-n road-move ${move ? (move > 0 ? "up" : "down") : ""}`}>
            {move === undefined ? "" : move === null ? "new" : move === 0 ? "–" : `${move > 0 ? "▲" : "▼"}${Math.abs(move)}`}</StackCell>
          <StackCell at="main"><a href={riderPath(r.id)} className="label gl-stack-open">{r.name}</a></StackCell><StackCell at="sub">{r.nation}</StackCell>
          <StackCell at="sub2" className="body-s">{r.team != null ? e.teams[r.team] : ""}</StackCell>
          <StackCell at="end" className="gl-num">{pts ? value ?? "" : rank === 1 ? clock(now.stage.leader_time_s?.[kind as "gc" | "youth"] ?? 0) : standGap(value)}</StackCell>
          {pts && prev && <StackCell at="end2" className="gl-num muted">{gained ? `${gained > 0 ? "+" : ""}${gained}` : ""}</StackCell>}
        </StackRow>;
      })}
    </Table>
  </>;
}

const NO_MATCH = <Callout tone="info" title="No riders match">Try a different name, nation (e.g. GBR) or team.</Callout>;

/** On a phone a long table shows its first PHONE_ROWS rows and any British riders, then "Show all" (road.css `.road-cut`);
 * a search shows every match. Wide screens show it all. */
const PHONE_ROWS = 30;

function Table({cols, numeric, children, cut}: {cols: string[]; numeric: number[]; children: React.ReactNode[]; cut: boolean}) {
  const [all, setAll] = useState(false);
  if (!children.length) return NO_MATCH;
  const short = cut && !all && children.length > PHONE_ROWS + 10;
  return <>
    <StackTable className={`gl-table-dense road-table road-places${short ? " road-cut" : ""}`}
      head={cols.map((c, i) => <StackTh key={c} className={numeric.includes(i) ? "gl-num" : ""}>{c}</StackTh>)}>{children}</StackTable>
    {short && <button type="button" className="gl-btn road-show-all"
      onClick={() => { setAll(true); track("road_table_expanded", {rows: children.length}); }}>Show all {children.length} riders</button>}
  </>;
}

function Abandons({e, at}: {e: Edition; at: number}) {
  const list = e.stages.slice(0, at).filter((s) => s.abandons?.length);
  if (!list.length) return null;
  const total = list.reduce((n, s) => n + s.abandons!.length, 0);
  return <details className="road-abandons">
    <summary className="heading-4">Abandons <span className="muted body-s">{total} riders{at < e.stages.length ? ` by ${(e.stages[at - 1]?.label ?? `stage ${at}`).toLowerCase()}` : ""}</span></summary>
    <dl>
      {list.map((s) => <div key={s.n}>
        <dt className="overline muted">{s.label ?? `Stage ${s.n}`}</dt>
        <dd className="body-s">{s.abandons!.map(([i, st], k) => <span key={i}>{k ? ", " : ""}<a href={riderPath(e.riders[i].id)}>{e.riders[i].name}</a>
          {st && <span className="muted"> ({st})</span>}</span>)}</dd>
      </div>)}
    </dl>
    <p className="caption muted">DNF did not finish, DNS did not start, OTL outside the time limit. A rider with no code dropped out of the
      standings without a status on the stage table.</p>
  </details>;
}

/** A one-day race not yet run: when, and who won the last few (a stage race's is OverallTab's "before") */
/** A one-day race whose result is hidden: the note, and its highlights without their thumbnail */
function HiddenOneDay({e, h, videos}: {e: Edition; h: Hiding; videos: RoadVideos | null}) {
  const v = videos?.races[e.race]?.["1"];
  return <div className="road-stage-head">
    <HiddenNote e={e} h={h} oneDay />
    {v && videos && <div className="road-hidden-video"><VideoCard v={v} channels={videos.channels} race={e.race} stage={null} label={null} blank /></div>}
  </div>;
}

function Upcoming({e, past}: {e: Edition; past: (EditionSummary & {year: number})[]}) {
  const days = daysUntil(e.start);
  return <>
    <Callout tone="info" title={days > 0 ? `Starts in ${days} day${days === 1 ? "" : "s"}` : days === 0 ? "Starts today" : "Results to come"}>
      {e.day_tbc ? "The day of this race isn't set yet: the dates above are the championships'. " : ""}
      Results appear here once it's been raced.
    </Callout>
    <RecentWinners past={past} />
  </>;
}

/* ===== A stage race's page: three tabs, whatever the race's phase (before it, during it, after it)
   Overall: who won (medals) or who leads now, with the latest and next stages during it; the standings.
   Stages (Route before the start): every stage, raced or to come; a stage opens its own page (/stage-<n>).
   Story: how it unfolded, and the one place the page goes back in time (pick a stage). ===== */

type Phase = "before" | "during" | "after";
type View = "overall" | "stages" | "story" | "stage";
/** stages raced: those with results (the pipeline's planned stages have none) */
const racedCount = (e: Edition) => e.stages.filter((s) => s.result.length > 0).length;
const phaseOf = (e: Edition, raced: number): Phase => (raced === 0 ? "before" : raced < e.stages.length ? "during" : "after");
const tabPath = (e: Edition, v: "overall" | "stages" | "story") => `${editionPath(e.race, e.year)}${v === "overall" ? "" : `${v}/`}`;

const stageName = (e: Edition, s: Stage) => s.label ?? `Stage ${stageShort(s.n, e.stages[0].label === "Prologue")}`;
const route = (s: Stage) => `${s.from ?? ""}${s.to && s.to !== s.from ? ` – ${s.to}` : ""}`;

/** The stage's first three: riders, or teams in a team time trial */
function stageTop(e: Edition, s: Stage) {
  if (s.type === "ttt") return [...(s.team_ranks ?? [])].filter(([, r]) => r <= 3).sort((a, b) => a[1] - b[1])
    .map(([t, rank]) => ({rank, name: e.teams[t], id: null as string | null, sub: "", gap: rank === 1 && s.winner_time_s ? clock(s.winner_time_s) : ""}));
  return s.result.filter(([, rank, , st]) => rank != null && rank <= 3 && !st).sort((a, b) => a[1]! - b[1]!).map(([i, rank, gap]) => {
    const r = e.riders[i];
    return {rank: rank!, name: r.name, id: r.id, sub: r.team != null ? e.teams[r.team] : r.nation,
      gap: rank === 1 ? (s.winner_time_s ? clock(s.winner_time_s) : "") : stageGap(gap, rank)};
  });
}

/** "Won by Wollaston, ahead of Rüegg and Nelson": a stage's result without medals (they're for final results) */
function StageWin({e, s}: {e: Edition; s: Stage}) {
  const [w, ...rest] = stageTop(e, s);
  if (!w) return null;
  const name = (p: typeof w) => (p.id ? <a href={riderPath(p.id)}>{p.name}</a> : p.name);
  return <div className="road-win">
    <div className="overline muted">Won by</div>
    <div className="heading-2">{name(w)}</div>
    <div className="caption muted">{[w.sub, w.gap].filter(Boolean).join(" · ")}</div>
    {rest.length > 0 && <p className="body-s road-win-rest">ahead of {rest.map((p, i) => <Fragment key={p.rank}>{i ? " and " : ""}
      {name(p)}{p.gap && <span className="muted"> ({p.gap})</span>}</Fragment>)}</p>}
  </div>;
}

/** What the stage did to each jersey: kept, taken (from whom) or first worn, and the margin after it */
function StageChange({e, s}: {e: Edition; s: Stage}) {
  const rows = KINDS.filter((k) => e.jerseys[k] && s.standings?.[k]?.length).map((k) => {
    const now = standingAt(e.stages, k, s.n)!;
    const [lead, second] = now.rows;
    const before = s.n > 1 ? leaderAt(e.stages, k, s.n - 1) : null;
    const who = e.riders[lead[0]];
    const changed = before != null && before !== lead[0];
    const verb = before == null ? "wears it first" : changed ? <>takes it from {surname(e.riders[before].name)}</> : "keeps it";
    const ahead = second && second[2] != null ? (POINTS.has(k) ? (lead[2] ?? 0) - second[2] : second[2]) : null;
    const margin = ahead == null ? "" : ahead === 0 ? (POINTS.has(k) ? "level on points" : "level on time")
      : POINTS.has(k) ? `${ahead} pts clear` : `${standGap(ahead)} clear`;
    return {k, who, verb, margin, changed};
  });
  if (!rows.length) return null;
  return <div className="road-change">
    <div className="overline muted">After the stage</div>
    <ul>{rows.map(({k, who, verb, margin, changed}) => <li key={k} className={changed ? "is-new" : ""}>
      <span className={jerseyClass(e, k)} aria-hidden="true" title={e.jerseys[k]?.name} />
      <span><a href={riderPath(who.id)} className="label tap">{who.name}</a> {verb}</span>
      <span className="caption muted">{margin}</span>
    </li>)}</ul>
  </div>;
}

/** The final overall podium, with medals, then the other jerseys' winners */
function FinalPodium({e}: {e: Edition}) {
  const gc = standingAt(e.stages, "gc", e.stages.length);
  const top = gc?.rows.filter((r) => r[1] != null && r[1] <= 3) ?? [];
  return <section className="road-final">
    {top.length > 0 && <>
      <div className="overline muted"><span className={jerseyClass(e, "gc")} aria-hidden="true" /> {e.jerseys.gc?.name ?? "Overall"}, final</div>
      <Podium label="Final overall podium" places={top.map(([i, rank, gap]) => {
        const r = e.riders[i];
        return {rank: rank!, name: <a href={riderPath(r.id)}>{r.name}</a>,
          detail: `${r.team != null ? e.teams[r.team] : r.nation} · ${rank === 1 ? clock(gc!.stage.leader_time_s?.gc ?? 0) : standGap(gap)}`};
      })} />
    </>}
    <Leaders e={e} at={e.stages.length} kinds={KINDS.filter((k) => k !== "gc")} />
  </section>;
}

function WatchPill({e, s, v, videos, from}: {e: Edition; s: Stage; v: RoadVideo; videos: RoadVideos; from: string}) {
  const channel = v.channel ? videos.channels[v.channel] : undefined;
  return <a className="road-pill" href={youtubeUrl(v.id)} target="_blank" rel="noopener"
    title={`${videoLabel(v, stageName(e, s))}${channel ? ` (${channel})` : ""}`}
    onClick={(ev) => { ev.stopPropagation(); track("video_opened", {race: e.race, stage: s.n, channel, kind: v.kind, from}); }}>
    <PlayIcon />{v.s != null ? runtime(v.s) : "Watch"}</a>;
}

/** The tables, with the search: tabs are the stage's result (when there is one) and the standings at `at` */
function Tables({e, at, stage, caption}: {e: Edition; at: number; stage: Stage | null; caption?: string}) {
  const [tab, setTab] = useState<Tab | null>(null);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const tabs: Tab[] = [...(stage ? ["stage" as const] : []), ...KINDS.filter((k) => e.stages.some((x) => x.standings?.[k]))];
  const current: Tab = tab && tabs.includes(tab) ? tab : tabs[0];
  return <section className="road-section">
    <div className="road-controls">
      {tabs.length > 1 && <SegmentedControl label="Table" value={current}
        options={tabs.map((t) => ({value: t, label: t === "stage" ? `${stageName(e, stage!)} result` : TAB_LABEL[t]}))}
        onChange={(v) => { setTab(v as Tab); track("road_table_switched", {race: e.id, table: v}); }} />}
      <TextField label="Find a rider" placeholder="Name, nation or team" value={query} onChange={(ev) => setQuery(ev.target.value)} />
    </div>
    {current !== "stage" && caption && <p className="overline muted road-table-caption">{caption}</p>}
    {current === "stage" ? <StageTable e={e} s={stage!} q={q} /> : <StandingTable e={e} kind={current} at={at} q={q} />}
  </section>;
}

/** Local preview only: `?asof=<n>` shows a finished race as if only its first n stages had been raced (0: not
 * started; `all`: as it is), remembered per race for the session, to review the during and before views with real
 * data. Production never does this. */
function useAsOf(e: Edition | null): [Edition | null, number | null] {
  const [params] = useSearchParams();
  if (!import.meta.env.DEV || !e || e.upcoming || !e.class.startsWith("2.")) return [e, null];
  const key = `road-asof:${e.race}/${e.year}`, url = params.get("asof");
  if (url === "all") sessionStorage.removeItem(key);
  else if (url != null && /^\d+$/.test(url)) sessionStorage.setItem(key, url);
  const v = sessionStorage.getItem(key);
  const n = v == null ? null : Math.min(Number(v), e.stages.length);
  if (n == null || n === e.stages.length) return [e, null];
  return [asOf(e, n), n];
}

/** The race as it stood after its first n stages: the later ones without results */
const asOf = (e: Edition, n: number): Edition => ({...e, stages: e.stages.map((s) => s.n <= n ? s
  : {...s, result: [], team_ranks: undefined, standings: undefined, leader_time_s: undefined, winner_time_s: null, abandons: undefined})});

/** Spoiler hiding (lib/spoilers.tsx): the stages raced in the last few days are cut from the page as if not yet raced
 * (asOf), until revealed. shown: stages left on the page; upTo: stages raced. Read by the parts that say "to come". */
interface Hiding { key: string; shown: number; upTo: number }
const HidingCtx = createContext<Hiding | null>(null);
const isHidden = (h: Hiding | null, n: number) => h != null && n > h.shown && n <= h.upTo;

function useHiding(e: Edition | null): [Edition | null, Hiding | null] {
  const sp = useSpoilers();
  if (!e || e.upcoming) return [e, null];
  const key = spoilerKey(e), upTo = racedCount(e);
  const first = e.stages.findIndex((s) => s.result.length > 0 && sp.hidden(key, s.date));
  if (first < 0) return [e, null];
  return [asOf(e, first), {key, shown: first, upTo}];
}

/** Above a race with stages hidden: which, and a tap to show them */
function HiddenNote({e, h, oneDay}: {e: Edition; h: Hiding; oneDay: boolean}) {
  const n = h.upTo - h.shown;
  const what = oneDay ? "This race was" : n === 1 ? `${stageName(e, e.stages[h.shown])} was`
    : `${stageName(e, e.stages[h.shown])} to ${stageName(e, e.stages[h.upTo - 1]).toLowerCase()} were`;
  return <Callout tone="info" title={oneDay ? "Result hidden" : `${n === 1 ? "A result" : `${n} results`} hidden`}>
    {what} raced in the last {FRESH_DAYS} days, and you've chosen to hide recent results.{" "}
    <ShowResult k={h.key} section="road" label={oneDay || n === 1 ? "Show it" : "Show them"} />
  </Callout>;
}

function PreviewBar({e, asof}: {e: Edition; asof: number | null}) {
  const mid = Math.floor(e.stages.length / 2);
  const opts = [{v: "all", label: "Finished", on: asof == null}, {v: String(asof || mid), label: `During (after stage ${asof || mid})`, on: asof != null && asof > 0},
    {v: "0", label: "Before", on: asof === 0}];
  return <div className="road-flow-switch">
    <span className="caption muted">Local preview only: show this race as</span>
    {opts.map((o) => <a key={o.v} href={`?asof=${o.v}`} className={`road-pill ${o.on ? "is-on" : ""}`}>{o.label}</a>)}
  </div>;
}

function RaceTabs({e, view, phase}: {e: Edition; view: View; phase: Phase}) {
  const tabs: {v: "overall" | "stages" | "story"; label: string}[] = [{v: "overall", label: "Overall"},
    {v: "stages", label: phase === "before" ? "Route" : "Stages"}, ...(phase === "before" ? [] : [{v: "story" as const, label: "Story"}])];
  const on = view === "stage" ? "stages" : view;
  return <nav className="gl-tabs road-tabs" aria-label={`${e.name} ${e.year}`}>
    {tabs.map((t) => <a key={t.v} href={tabPath(e, t.v)} className="gl-tab" aria-current={on === t.v ? "page" : undefined}
      onClick={() => track("road_race_tab", {race: e.id, tab: t.v, phase})}>{t.label}</a>)}
  </nav>;
}

/** The terrain of the route in one line: "9 mountain · 4 hilly · 6 flat · 2 time trials" */
function TerrainCounts({e}: {e: Edition}) {
  const n = (ts: string[]) => e.stages.filter((s) => s.type && ts.includes(s.type)).length;
  const parts = [["mountain", n(["mountain"]), "mountain"], ["medium-mountain", n(["medium-mountain"]), "medium mountain"],
    ["hilly", n(["hilly"]), "hilly"], ["flat", n(["flat"]), "flat"], ["itt", n(["itt", "ttt"]), "against the clock"]] as const;
  return <span className="road-terrain-counts">{parts.filter(([, c]) => c > 0).map(([t, c, label]) =>
    <span key={t}><span className={`gs-swatch gs-t-${t}`} />{c} {label}</span>)}</span>;
}

function RecentWinners({past}: {past: (EditionSummary & {year: number})[]}) {
  if (!past.length) return null;
  return <section className="road-section">
    <h2 className="heading-2">Recent winners</h2>
    <StackTable wrapClassName="road-season-wrap" className="road-table road-season-table road-by-year" head={<><StackTh>Year</StackTh><StackTh>Winner</StackTh></>}>
      {past.slice(0, 5).map((p) => <StackRow key={p.year}>
        <StackCell at="lead"><a href={editionPath(p.race, p.year)} className="label gl-stack-open">{p.year}</a></StackCell>
        <StackCell at="main" className="road-winner"><Winner e={p} /></StackCell>
      </StackRow>)}
    </StackTable>
  </section>;
}

/** Overall. After: the final podium (medals) and jersey winners. During: the latest stage and the next, then who
 * leads (no medals: it isn't over). Before: when it starts, the route in a line, recent winners. Then the standings. */
function OverallTab({e, raced, phase, videos, past}: {e: Edition; raced: number; phase: Phase; videos: RoadVideos | null;
  past: (EditionSummary & {year: number})[]}) {
  const hiding = useContext(HidingCtx);
  if (phase === "before") {
    const days = daysUntil(e.start);
    const total = e.stages.reduce((t, x) => t + (x.km ?? 0), 0);
    return <>
      <div className="road-before">
        <p className="overline muted">{days > 0 ? `Starts ${dayLabel(e.start)}, in ${days} day${days === 1 ? "" : "s"}` : days === 0 ? "Starts today" : `Started ${dayLabel(e.start)}`}</p>
        {e.stages.length ? <>
          <p className="heading-4">{e.stages[0].label === "Prologue" ? "A prologue" : e.stages[0].type === "ttt" ? "A team time trial" : e.stages[0].type === "itt" ? "A time trial" : "Stage 1"} in {route(e.stages[0])} to open</p>
          <p className="body-s muted">{e.stages.length} stages{total ? ` · ${km(total)} km` : ""} · <TerrainCounts e={e} /></p>
        </> : <p className="body-s muted">The route hasn't been announced yet.</p>}
        <p className="caption muted">Results appear here the same day each stage is raced.</p>
      </div>
      <RecentWinners past={past} />
    </>;
  }
  const last = e.stages[raced - 1];
  if (phase === "during") {
    const next = e.stages[raced];
    const nextHidden = isHidden(hiding, next.n); // raced, but its result is hidden
    const w = stageTop(e, last)[0];
    const v = videos?.races[e.race]?.[String(last.n)];
    const rest = (Date.parse(next.date) - Date.parse(last.date)) / 86400000 > 1;
    const days = daysUntil(next.date);
    return <>
      <div className="road-now">
        <div className="road-now-card">
          <span className="overline muted">Latest · {stageName(e, last).toLowerCase()} · {dayLabel(last.date)}</span>
          <a className="heading-4 road-now-link" href={editionPath(e.race, e.year, last.n)}>{route(last)}</a>
          <span className="body-s">won by <b>{w?.name}</b></span>
          {v && videos && <span className="road-now-watch"><WatchPill e={e} s={last} v={v} videos={videos} from="overall_latest" /></span>}
        </div>
        <div className="road-now-card road-now-next">
          <span className="overline muted">{nextHidden ? "Result hidden" : "Next"} · {stageName(e, next).toLowerCase()} · {dayLabel(next.date)}{nextHidden ? "" : days > 0 ? `, in ${days} day${days === 1 ? "" : "s"}` : days === 0 ? ", today" : ""}{rest ? " · after a rest day" : ""}</span>
          <a className="heading-4 road-now-link" href={editionPath(e.race, e.year, next.n)}>{route(next)}</a>
          <span className="body-s">{next.type && <><span className={`gs-swatch gs-t-${next.type}`} /> {TERRAIN_LABEL[next.type]}</>}{next.km != null ? ` · ${km(next.km)} km` : ""}</span>
        </div>
      </div>
      <p className="overline muted road-after">After {stageName(e, last).toLowerCase()} of {e.stages.length}</p>
      <Leaders e={e} at={raced} />
      <Tables e={e} at={raced} stage={null} caption={`Standings after ${stageName(e, last).toLowerCase()}`} />
      <Abandons e={e} at={raced} />
    </>;
  }
  return <>
    <FinalPodium e={e} />
    <Tables e={e} at={raced} stage={null} caption="Final standings" />
    <Abandons e={e} at={raced} />
  </>;
}

/** The stages, one row each. Raced: who won, who led after it (bold, with the jersey, when it changed hands), the
 * highlights. To come: the date, route, terrain and distance, the next one marked. Each opens its stage page. */
function StageList({e, raced, videos}: {e: Edition; raced: number; videos: RoadVideos | null}) {
  const hiding = useContext(HidingCtx);
  const got = videos?.races[e.race];
  const upTo = hiding?.upTo ?? raced; // stages hidden (raced, cut from the page) run from raced + 1 to upTo
  const toCome = e.stages.slice(upTo);
  const linked = !e.upcoming; // a race not yet run has no stage pages
  const leader = e.jerseys.gc?.name ?? "Leader";
  return <><StageNav e={e} s={null} raced={raced} />
    <StackTable className="road-table road-stagelist" head={<><StackTh>Stage</StackTh><StackTh>Date</StackTh><StackTh>Route</StackTh>
      {raced > 0 ? <><StackTh>Won by</StackTh><StackTh>{leader} after</StackTh><StackTh>Watch</StackTh></> : <><StackTh>Terrain</StackTh><StackTh className="gl-num">Distance</StackTh></>}</>}>
      {e.stages.map((s) => {
        const label = stageShort(s.n, e.stages[0].label === "Prologue");
        const num = linked ? <a href={editionPath(e.race, e.year, s.n)} className="label">{label}</a> : <span className="label">{label}</span>;
        const where = <>{linked ? <a href={editionPath(e.race, e.year, s.n)} className="road-quiet gl-stack-open">{route(s)}</a> : route(s)}</>;
        const head = <StackCell at="lead" className="road-nowrap"><span className={`gs-swatch gs-t-${s.type ?? "none"}`} title={s.type ? TERRAIN_LABEL[s.type] : undefined} /> {num}</StackCell>;
        const date = <StackCell at="sub" className="road-nowrap body-s">{dayLabel(s.date)}</StackCell>;
        if (s.n > raced && s.n <= upTo) {
          const v = got?.[String(s.n)];
          return <Fragment key={s.n}>
            {s.n === raced + 1 && <StackGroup cols={raced > 0 ? 6 : 5} className="road-tocome-head">Results hidden · the last {FRESH_DAYS} days</StackGroup>}
            <StackRow className="road-tocome">
              {head}{date}<StackCell at="main">{where}{s.km != null && <span className="caption muted"> · {km(s.km)} km</span>}</StackCell>
              <StackCell at="sub2" colSpan={raced > 0 ? 2 : 1}><ShowResult k={hiding!.key} section="road" /></StackCell>
              {raced > 0 ? <StackCell at="action">{v && videos && <WatchPill e={e} s={s} v={v} videos={videos} from="stage_list" />}</StackCell>
                : <StackCell at="end2" className="gl-num">{v && videos && <WatchPill e={e} s={s} v={v} videos={videos} from="stage_list" />}</StackCell>}
            </StackRow></Fragment>;
        }
        if (s.n > raced) {
          const divider = upTo > 0 && s.n === upTo + 1 && <StackGroup cols={6} className="road-tocome-head">
            To come · {toCome.length} stage{toCome.length === 1 ? "" : "s"}{toCome.some((x) => x.km) ? ` · ${km(toCome.reduce((t, x) => t + (x.km ?? 0), 0))} km` : ""}</StackGroup>;
          const next = upTo > 0 && s.n === upTo + 1;
          return <Fragment key={s.n}>{divider}
            <StackRow className={`road-tocome ${next ? "is-next" : ""}`}>
              {head}{date}<StackCell at="main">{where}</StackCell>
              {raced > 0 ? <><StackCell at="sub2" className="body-s">{s.type ? TERRAIN_LABEL[s.type] : ""}{s.km != null ? ` · ${km(s.km)} km` : ""}</StackCell>
                <StackCell at="end" colSpan={2}>{next && <span className="label">Next</span>}</StackCell></>
                : <><StackCell at="sub2" className="body-s">{s.type ? TERRAIN_LABEL[s.type] : ""}</StackCell><StackCell at="end2" className="gl-num">{s.km != null ? `${km(s.km)} km` : ""}</StackCell></>}
            </StackRow></Fragment>;
        }
        const w = stageTop(e, s)[0];
        const lead = leaderAt(e.stages, "gc", s.n), before = s.n > 1 ? leaderAt(e.stages, "gc", s.n - 1) : null;
        const changed = lead != null && before !== lead;
        const v = got?.[String(s.n)];
        return <StackRow key={s.n}>
          {head}{date}
          <StackCell at="main">{where}{s.km != null && <span className="caption muted"> · {km(s.km)} km</span>}</StackCell>
          <StackCell at="sub2" className="road-won-by">{w ? (w.id ? <a href={riderPath(w.id)} className="road-quiet">{w.name}</a> : w.name) : ""}</StackCell>
          <StackCell at="more" label={leader} className="road-led">{lead != null && (changed
            ? <span className="road-lead-new"><span className={jerseyClass(e, "gc")} aria-hidden="true" /><b>{e.riders[lead].name}</b></span>
            : <span className="muted">{e.riders[lead].name}</span>)}</StackCell>
          <StackCell at="action">{v && videos && <WatchPill e={e} s={s} v={v} videos={videos} from="stage_list" />}</StackCell>
        </StackRow>;
      })}
    </StackTable></>;
}

/** A stage's page (in the Stages tab): a step to the stages either side, the route; raced: who won, what it changed,
 * the highlights, the result and the standings after it; to come: when. */
function StageView({e, s, raced, videos}: {e: Edition; s: Stage; raced: number; videos: RoadVideos | null}) {
  const hiding = useContext(HidingCtx);
  const prev = e.stages[s.n - 2], next = e.stages[s.n];
  const done = s.n <= raced;
  const kmh = done && s.km && s.winner_time_s ? s.km / (s.winner_time_s / 3600) : null;
  const v = videos?.races[e.race]?.[String(s.n)];
  return <>
    <StageNav e={e} s={s} raced={raced} />
    <div className="road-stagehead">
      <div className="overline muted">{stageName(e, s)} · {dayLabel(s.date)}{s.type ? <> · <span className={`gs-swatch gs-t-${s.type}`} /> {TERRAIN_LABEL[s.type]}</> : ""}</div>
      <h2 className="heading-1">{route(s)}</h2>
      <p className="body-s muted">{[s.km != null && `${km(s.km)} km`, kmh && `won at ${km(Math.round(kmh * 10) / 10)} km/h`,
        done && `${s.result.filter((r) => r[1] != null).length} of ${s.result.length} finished`].filter(Boolean).join(" · ")}</p>
      {s.note && <Callout tone="info" title="Changed stage">{s.note}</Callout>}
    </div>
    {done ? <>
      <div className="road-day">
        <div className="road-day-text"><StageWin e={e} s={s} /><StageChange e={e} s={s} /></div>
        {v && videos && <VideoCard v={v} channels={videos.channels} race={e.race} stage={s.n} label={stageName(e, s)} />}
      </div>
      <Tables e={e} at={s.n} stage={s} caption={`Standings after ${stageName(e, s).toLowerCase()}`} />
    </> : isHidden(hiding, s.n) ? <div className="road-day">
      <div className="road-day-text"><Callout tone="info" title="Result hidden">Raced on {dayLabel(s.date)}, in the last {FRESH_DAYS} days.{" "}
        <ShowResult k={hiding!.key} section="road" label="Show it" /></Callout></div>
      {v && videos && <VideoCard v={v} channels={videos.channels} race={e.race} stage={s.n} label={stageName(e, s)} blank />}
    </div> : <Callout tone="info" title={`To come: ${dayLabel(s.date)}`}>The result appears here the same day it's raced.</Callout>}
    {(prev || next) && <nav className="road-stage-pager" aria-label="Previous and next stage">
      {prev ? <StageCard e={e} s={prev} raced={raced} dir="prev" /> : <span />}
      {next ? <StageCard e={e} s={next} raced={raced} dir="next" /> : <span />}
    </nav>}
  </>;
}

/** Every stage as the terrain strip, a click to any of them: the race's shape above the Stages list, and on a stage's
 * page the one you're on ringed. The Stages tab above is the way back to the list. */
function StageNav({e, s, raced}: {e: Edition; s: Stage | null; raced: number}) {
  return <nav className="road-stagenav" aria-label="Stages">
    <StageRibbon stages={e.stages} label={`${e.name} ${e.year}: stages`} current={s?.n ?? null} raced={raced}
      href={e.upcoming ? undefined : (n) => editionPath(e.race, e.year, n)}
      title={(x) => stageTip(e, x.n, raced)} />
    {/* on a stage's page, the way back to the list, just under the strip (the Stages tab does it too, less plainly) */}
    {s && <a className="road-back" href={tabPath(e, "stages")} onClick={() => track("road_stage_back", {race: e.id, stage: s.n})}>
      <Icon name="chevron-left" size={14} />All {e.stages.length} stages</a>}
  </nav>;
}

/** The stage either side, as a card at the foot of a stage's page: where it goes, its terrain, who won it */
function StageCard({e, s, raced, dir}: {e: Edition; s: Stage; raced: number; dir: "prev" | "next"}) {
  const hidden = isHidden(useContext(HidingCtx), s.n);
  const w = s.n <= raced ? stageTop(e, s)[0] : null;
  return <a href={editionPath(e.race, e.year, s.n)} className={`road-stage-card is-${dir}`}>
    <span className="overline muted">{dir === "prev" ? "‹ " : ""}{stageName(e, s)}{s.type ? <> · <span className={`gs-swatch gs-t-${s.type}`} /> {TERRAIN_LABEL[s.type]}</> : ""}{dir === "next" ? " ›" : ""}</span>
    <span className="heading-4">{route(s)}</span>
    <span className="caption muted">{w ? `Won by ${w.name}` : `${hidden ? "Result hidden" : "To come"} · ${dayLabel(s.date)}`}{s.km != null ? ` · ${km(s.km)} km` : ""}</span>
  </a>;
}

/** Story: how the race unfolded, up to now; pick a stage to see the race as it stood after it (the only place the
 * page goes back in time). Stages still to race are empty space at the right. */
function StoryTab({e, raced}: {e: Edition; raced: number}) {
  const between = useCallback((at: number) => <Leaders e={e} at={at} />, [e]);
  const after = useCallback((at: number) => <JerseyRuns e={e} at={at} last={at} />, [e]);
  if (raced < 2) return <>
    <Leaders e={e} at={raced} />
    <p className="body-s muted road-section">The story starts after stage 2.</p>
  </>;
  return <StoryPlayer e={e} raced={raced} between={between} after={after} />;
}

/* ===== end of a stage race's page ===== */

export function EditionPage() {
  const {race, year, stage} = useParams();
  const res = useEdition(race, year);
  const [full, asof] = useAsOf(res.status === "ready" ? res.data : null);
  const [e, hiding] = useHiding(full);
  const sp = useSpoilers();
  // a race with a result from the last few days has the switch, whether or not it's on
  const recent = (x: Edition) => !x.upcoming && x.stages.some((st) => st.result.length > 0 && sp.fresh(st.date));
  const all = useAllRoadSeasons();
  const videos = useRoadVideos(e && !e.upcoming ? e.year : null);
  const navigate = useNavigate();
  const oneDay = e != null && (e.class.startsWith("1.") || e.class === "CM" || e.class === "CC" || (e.stages.length === 1 && !e.stages[0].standings));
  const raced = e ? racedCount(e) : 0;
  const phase: Phase = e ? phaseOf(e, raced) : "after";
  const picked = stage && /^stage-\d+$/.test(stage) ? Number(stage.slice(6)) : null;
  const view: View | null = !stage ? "overall" : picked != null ? "stage" : stage === "stages" ? "stages" : stage === "story" ? "story" : null;
  // a one-day race has only its page; a race not yet run has no stage pages and no story
  const bad = e != null && (view == null || (oneDay && view !== "overall") || (view === "story" && phase === "before")
    || (view === "stage" && (!!e.upcoming || !(picked! >= 1 && picked! <= e.stages.length))));
  const viewLabel = view === "stages" ? (phase === "before" ? "Route" : "Stages") : view === "story" ? "Story" : null;
  const s = e && picked ? e.stages[picked - 1] : null;

  useTitle(e ? `${e.name} ${e.year}${s && !bad ? `, ${stageName(e, s).toLowerCase()}` : viewLabel ? `: ${viewLabel.toLowerCase()}` : ""}` : "Road race");

  if (res.status === "error" || bad) {
    return <EmptyState title="No such race or stage">
      There's nothing at this address. <a href="/road/">Back to the road season</a>.
    </EmptyState>;
  }
  if (!e) return <PageLoading />;

  const total = e.stages.reduce((n, x) => n + (x.km ?? 0), 0);
  // the race's other years, for the year picker
  const years = Array.isArray(all) ? editionsOf(all, e.race).map((x) => x.year) : [];
  const past = Array.isArray(all) ? editionsOf(all, e.race).filter((x) => !x.upcoming && x.winner && x.year !== e.year) : [];
  // until they've loaded, the picker shows this year alone, so nothing moves when they arrive
  const pickYears = years.length || all === "error" ? years : [e.year];
  const pickYear = (v: string) => { track("road_edition_year_switched", {race: e.race, year: v, from: e.year}); navigate(editionPath(e.race, v)); };
  const crumbs = [{label: "Home", href: "/"}, {label: "Road", href: "/road/"}, {label: String(e.year), href: `/road/${e.year}/`},
    {label: e.name, ...(view !== "overall" ? {href: editionPath(e.race, e.year)} : {})},
    ...(s ? [{label: stageName(e, s)}] : viewLabel ? [{label: viewLabel}] : [])];

  return <HidingCtx.Provider value={hiding}>
    <div className="page-head road-head">
      <Breadcrumbs items={crumbs} />
      <div className="road-title-row">
        <h1 className="display-l">{e.name} {e.year}</h1>
        {(years.length > 1 || all === null) && <div className="road-season-pick">
          <Select label="Year" value={String(e.year)} onChange={(ev) => pickYear(ev.target.value)}
            options={pickYears.map((y) => ({value: String(y), label: String(y)}))} />
        </div>}
      </div>
      <p className="road-meta body-s muted">
        {rangeLabel(e.start, e.end)}{e.day_tbc && " (day to be set)"} · {raceKind(e)}
        {!oneDay && e.stages.length > 0 && <> · {e.stages.length} stages</>}{total > 0 && <> · {km(total)} km</>}
      </p>
      {e.uk && <WatchLine uk={e.uk} />}
      {(hiding || (full && recent(full))) && <SpoilerSwitch section="road" />}
      <p className="road-more"><a href={racePath(e.race)} className="gl-link tap">{years.length > 1
        ? `Every ${e.name} since ${years[years.length - 1]}, with its winners →` : `Every ${e.name}, with its winners →`}</a></p>
    </div>

    {oneDay ? (e.upcoming ? <Upcoming e={e} past={past} /> : hiding ? <HiddenOneDay e={e} h={hiding} videos={videos} /> : <>
      <StageHead e={e} s={e.stages[0]} videos={videos} />
      <Tables e={e} at={1} stage={e.stages[0]} />
    </>) : <>
      {import.meta.env.DEV && !e.upcoming && <PreviewBar e={e} asof={asof} />}
      {hiding && <HiddenNote e={e} h={hiding} oneDay={false} />}
      <RaceTabs e={e} view={view!} phase={phase} />
      {view === "overall" && <OverallTab e={e} raced={raced} phase={phase} videos={videos} past={past} />}
      {view === "stages" && (e.stages.length ? <section className="road-section road-tab-body"><StageList e={e} raced={raced} videos={videos} /></section>
        : <EmptyState title="The route hasn't been announced yet">The stages appear here once the organisers publish them.</EmptyState>)}
      {view === "stage" && s && <StageView key={s.n} e={e} s={s} raced={raced} videos={videos} />}
      {view === "story" && <StoryTab key={`${e.id}-${raced}`} e={e} raced={raced} />}
    </>}

    {e.uk && <RoadWatchUk />}

    <p className="caption muted road-sources">
      {e.sources.dataride != null && <>Results from <a href={`https://dataride.uci.ch/iframe/CompetitionResults/${e.sources.dataride}?disciplineId=10`}
        target="_blank" rel="noopener">UCI DataRide</a>; </>}
      {e.sources.dataride != null ? "dates" : "Dates"} and class from the <a href={e.sources.uci} target="_blank" rel="noopener">UCI calendar</a>
      {e.sources.wikipedia && <>; stage routes, distances and terrain from <a href={`https://en.wikipedia.org/wiki/${e.sources.wikipedia.replace(/ /g, "_")}`}
        target="_blank" rel="noopener">Wikipedia</a></>}.
      {videos && Object.keys(videos.races[e.race] ?? {}).length > 0 && <> <YouTubeCredit /></>}
    </p>
  </HidingCtx.Provider>;
}
