import {useMemo, useState} from "react";
import {useNavigate, useParams} from "react-router";
import * as Plot from "@observablehq/plot";
import {Breadcrumbs, Callout, Card, EmptyState, SegmentedControl, Select, Skeleton, Stat, TextField} from "../../gridline";
import {GlPlot, PLOT_BASE} from "../../lib/GlPlot";
import {track} from "../../lib/analytics";
import {useTitle} from "../../shell/useTitle";
import {daysUntil, editionPath, editionsOf, leaderAt, racePath, standingAt, useAllRoadSeasons, useEdition, useRoadVideos, riderPath, videoUrl} from "./data";
import {clock, dayLabel, km, rangeLabel, stageGap, standGap, surname, TERRAIN_LABEL, stageShort, raceKind} from "./format";
import {Play, runtime, VideoCard, videoLabel, Winner} from "./parts";
import type {Edition, EditionSummary, Kind, RoadVideos, Stage, StandingRow} from "./types";
import "./road.css";

const KINDS: Kind[] = ["gc", "points", "mountains", "youth"];
const TAB_LABEL: Record<Kind, string> = {gc: "Overall", points: "Points", mountains: "Mountains", youth: "Youth"};
const POINTS = new Set<Kind>(["points", "mountains"]);
type Tab = Kind | "stage";

const jerseyClass = (e: Edition, k: Kind) => `road-jersey road-j-${e.jerseys[k]?.colour ?? "none"}`;

/** The four leaders (the winners, at the end) with their jersey colours. */
function Leaders({e, at}: {e: Edition; at: number}) {
  const last = at === e.stages.length;
  return <div className="road-leaders">
    {KINDS.map((k) => {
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
          <div className="heading-4"><a href={riderPath(r.id)}>{r.name}</a></div>
          <div className="caption muted">{r.team != null ? e.teams[r.team] : r.nation} · <span className="gl-n">{value}</span>
            {margin && <> · {margin}</>}</div>
        </div>
      </div>;
    })}
  </div>;
}

/** One cell per stage, coloured by terrain; each links to the race as it stood after that stage. With highlights,
 * a play button above each cell (in the same column, so the two scroll together), dashed where there's none yet. */
function StageStrip({e, at, picked, videos}: {e: Edition; at: number; picked: number | null; videos: RoadVideos | null}) {
  const got = videos?.races[e.race];
  const prologue = e.stages[0].label === "Prologue";
  const final = <a href={editionPath(e.race, e.year)} className={`road-strip-all ${picked == null ? "is-on" : ""}`}
    aria-current={picked == null ? "page" : undefined}>Final</a>;
  return <nav className="road-strip" aria-label="Stages">
    {got ? <div className="road-strip-lead"><span className="caption muted">Watch</span>{final}</div> : final}
    <ol style={{gridTemplateColumns: `repeat(${e.stages.length}, minmax(26px, 1fr))`}}>
      {e.stages.map((s) => <li key={s.n}>
        {got && (() => {
          const v = got[String(s.n)];
          const name = s.label ?? `Stage ${stageShort(s.n, prologue)}`;
          if (!v) return <span className="road-watch is-none" title={`No highlights of ${name.toLowerCase()} found`} />;
          const channel = v.channel ? videos!.channels[v.channel] : undefined;
          return <a className={`road-watch ${picked === s.n ? "is-on" : ""}`} href={videoUrl(v.id)} target="_blank" rel="noopener"
            aria-label={`Watch ${videoLabel(v, name).toLowerCase()} on YouTube`}
            title={`${videoLabel(v, name)}${v.s != null ? ` · ${runtime(v.s)}` : ""}${channel ? ` · ${channel}` : ""}`}
            onClick={() => track("video_opened", {race: e.race, stage: s.n, channel, kind: v.kind, from: "stage_strip"})}><Play /></a>;
        })()}
        <a href={editionPath(e.race, e.year, s.n)} aria-current={picked === s.n ? "page" : undefined}
          className={`road-cell road-t-${s.type ?? "none"} ${picked === s.n ? "is-on" : ""} ${s.n > at ? "is-after" : ""}`}
          title={`${s.label ?? `Stage ${s.n}`} · ${dayLabel(s.date)} · ${s.from ?? ""}${s.to && s.to !== s.from ? ` – ${s.to}` : ""}${s.km ? ` · ${km(s.km)} km` : ""}${s.type ? ` · ${TERRAIN_LABEL[s.type]}` : ""}`}>
          {stageShort(s.n, e.stages[0].label === "Prologue")}
        </a>
      </li>)}
    </ol>
    <ul className="road-terrain-key caption muted" aria-label="Terrain">
      {(Object.keys(TERRAIN_LABEL) as (keyof typeof TERRAIN_LABEL)[]).filter((t) => e.stages.some((s) => s.type === t))
        .map((t) => <li key={t}><span className={`road-swatch road-t-${t}`} />{TERRAIN_LABEL[t]}</li>)}
    </ul>
  </nav>;
}

/** Who led each table after each stage, as runs: "Pogačar, stages 2–21". */
function JerseyRuns({e, at}: {e: Edition; at: number}) {
  const n = e.stages.length;
  const rows = KINDS.filter((k) => e.jerseys[k]).map((k) => {
    const runs: {rider: number; from: number; to: number}[] = [];
    for (let s = 1; s <= n; s++) {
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
          return <div key={`${r.from}`} className={`road-run road-j-${e.jerseys[k]!.colour} ${r.from <= at && at <= r.to ? "is-now" : ""}`}
            style={{gridColumn: `${r.from} / ${r.to + 1}`}} title={`${who}: led after ${span}`}>
            <span>{r.to - r.from >= 1 || n <= 9 ? surname(who) : ""}</span>
          </div>;
        })}
      </div>
    </div>)}
    <p className="caption muted">The leader after each stage, who wears the jersey on the next. Hover a block for the stages.</p>
  </div>;
}

/** The top 10 (as they stood after the chosen stage), their gap to the leader after every stage before it. */
function GapChart({e, at}: {e: Edition; at: number}) {
  const now = standingAt(e.stages, "gc", at);
  const data = useMemo(() => {
    if (!now) return [];
    const top = now.rows.slice(0, 10).map((r) => r[0]);
    const pts: {stage: number; gap: number; rider: string; rank: number; final: number}[] = [];
    e.stages.slice(0, at).forEach((s) => {
      const gc = s.standings?.gc;
      if (!gc) return;
      for (const [i, rider] of top.entries()) {
        const row = gc.find((r) => r[0] === rider);
        if (row && row[2] != null) pts.push({stage: s.n, gap: row[2] / 60, rider: e.riders[rider].name, rank: row[1] ?? 0, final: i + 1});
      }
    });
    return pts;
  }, [e, at, now]);
  if (data.length < 2) return null;
  const lastStage = Math.max(...data.map((x) => x.stage));
  const ends = data.filter((d) => d.stage === lastStage).sort((a, b) => a.gap - b.gap);
  const HEIGHT = 360, TOP = 20, BOTTOM = 30;
  return <GlPlot label={`Gaps to the leader after each stage, for the top 10 after stage ${at}`} deps={[data]}
    render={(width) => {
      // End labels: pushed apart so they're at least 13px from each other, then the y domain covers them
      const maxGap = Math.max(...data.map((d) => d.gap), 1);
      const perPx = maxGap / (HEIGHT - TOP - BOTTOM);
      const labels: {gap: number; y: number; text: string}[] = [];
      for (const d of ends) {
        const y = Math.max(d.gap, labels.length ? labels[labels.length - 1].y + 13 * perPx : -Infinity);
        labels.push({gap: d.gap, y, text: `${d.final}. ${surname(d.rider)}`});
      }
      const top = Math.max(maxGap, labels[labels.length - 1]?.y ?? 0);
      return Plot.plot({
      ...PLOT_BASE, width, height: HEIGHT, marginTop: TOP, marginBottom: BOTTOM, marginRight: width < 500 ? 110 : 160, marginLeft: 44,
      x: {label: "Stage", tickFormat: (d: number) => String(d), ticks: Math.min(at, width < 600 ? 7 : 21), nice: false},
      y: {label: "Behind the leader (min)", reverse: true, grid: true, domain: [0, top]},
      marks: [
        Plot.ruleY([0], {stroke: "var(--line-strong)"}),
        Plot.line(data, {x: "stage", y: "gap", z: "rider", stroke: (d) => (d.final === 1 ? "var(--ink)" : "var(--ink-muted)"),
          strokeWidth: (d) => (d.final <= 3 ? 2 : 1), strokeOpacity: (d) => (d.final <= 3 ? 1 : 0.55), curve: "monotone-x"}),
        Plot.dot(ends, {x: "stage", y: "gap", r: 2.5, fill: (d) => (d.final === 1 ? "var(--ink)" : "var(--ink-muted)")}),
        Plot.link(labels, {x1: lastStage, y1: "gap", x2: lastStage, y2: "y", dx: 4, stroke: "var(--line-strong)"}),
        Plot.text(labels, {x: lastStage, y: "y", text: "text", textAnchor: "start", dx: 8, fill: "var(--ink)", fontSize: 11}),
        Plot.tip(data, Plot.pointer({x: "stage", y: "gap",
          title: (d) => `${d.rider}\nAfter stage ${d.stage}: ${d.rank === 1 ? "leader" : `${d.rank}${ord(d.rank)}, +${clock(d.gap * 60)}`}`})),
      ],
    });
    }} />;
}

const ord = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");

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
      const pod = podium.length > 0 && <div className="road-podium">
        {podium.map((p) => <Card key={p.rank} className={`road-step road-step-${p.rank}`}>
          <div className="overline muted">{["", "1st", "2nd", "3rd"][p.rank]}</div>
          <div className="heading-4">{p.name}</div>
          <div className="caption muted">{p.sub}</div>
        </Card>)}
      </div>;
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

function StageTable({e, s, q}: {e: Edition; s: Stage; q: string}) {
  const rows = s.result.filter((r) => matches(e, r[0], q));
  const ttt = s.type === "ttt";
  const finished = s.result.filter((r) => r[1] != null).length, out = s.result.length - finished;
  return <>
    <p className="caption muted">{finished} classified{out ? `, ${out} DNF/DNS` : ""} · British riders highlighted</p>
    {ttt && <p className="caption muted">A team time trial: riders are listed by team, each with their own time, and the place is the
      team's. The overall standings use each rider's own time.</p>}
    <Table cols={["Pos", "Rider", "Nat", "Team", ttt ? "Time" : "Gap"]} numeric={[4]}>
      {rows.map(([i, rank, gap, status]) => {
        const r = e.riders[i];
        return <tr key={i} className={`${r.nation === "GBR" ? "road-gb" : ""} ${rank == null ? "road-out" : ""}`}>
          <td className="gl-n">{rank ?? status ?? ""}</td>
          <td><a href={riderPath(r.id)} className="label">{r.name}</a></td><td>{r.nation}</td>
          <td className="body-s">{r.team != null ? e.teams[r.team] : ""}</td>
          <td className="gl-num">{ttt && gap != null && s.winner_time_s ? clock(s.winner_time_s + gap) : stageGap(gap, rank)}</td>
        </tr>;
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
    <Table cols={["Pos", "±", "Rider", "Nat", "Team", pts ? "Points" : "Time", ...(pts && prev ? ["Stage"] : [])]} numeric={pts ? [5, 6] : [5]}>
      {rows.map((row: StandingRow) => {
        const [i, rank, value] = row;
        const r = e.riders[i];
        const old = before.get(i);
        const move = prev && rank != null ? (old?.[1] != null ? old[1] - rank : null) : undefined;
        const gained = pts && prev ? (value ?? 0) - (old?.[2] ?? 0) : null;
        return <tr key={i} className={r.nation === "GBR" ? "road-gb" : ""}>
          <td className="gl-n">{rank ?? ""}</td>
          <td className={`gl-n road-move ${move ? (move > 0 ? "up" : "down") : ""}`}>
            {move === undefined ? "" : move === null ? "new" : move === 0 ? "–" : `${move > 0 ? "▲" : "▼"}${Math.abs(move)}`}</td>
          <td><a href={riderPath(r.id)} className="label">{r.name}</a></td><td>{r.nation}</td>
          <td className="body-s">{r.team != null ? e.teams[r.team] : ""}</td>
          <td className="gl-num">{pts ? value ?? "" : rank === 1 ? clock(now.stage.leader_time_s?.[kind as "gc" | "youth"] ?? 0) : standGap(value)}</td>
          {pts && prev && <td className="gl-num muted">{gained ? `${gained > 0 ? "+" : ""}${gained}` : ""}</td>}
        </tr>;
      })}
    </Table>
  </>;
}

const NO_MATCH = <Callout tone="info" title="No riders match">Try a different name, nation (e.g. GBR) or team.</Callout>;

function Table({cols, numeric, children}: {cols: string[]; numeric: number[]; children: React.ReactNode[]}) {
  if (!children.length) return NO_MATCH;
  return <div className="gl-table-wrap">
    <table className="gl-table gl-table-dense road-table">
      <thead><tr>{cols.map((c, i) => <th key={c} scope="col" className={numeric.includes(i) ? "gl-num" : ""}>{c}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>;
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

/** A race not yet run: when, the route once it's announced (stage by stage), and who won the last few. */
function Upcoming({e, past}: {e: Edition; past: (EditionSummary & {year: number})[]}) {
  const days = daysUntil(e.start);
  const stageRace = e.class.startsWith("2.");
  return <>
    <Callout tone="info" title={days > 0 ? `Starts in ${days} day${days === 1 ? "" : "s"}` : days === 0 ? "Starts today" : "Results to come"}>
      {e.day_tbc ? "The day of this race isn't set yet: the dates above are the championships'. " : ""}
      {stageRace && !e.stages.length ? "The route hasn't been announced yet. " : ""}
      Results appear here once it's been raced.
    </Callout>
    {stageRace && e.stages.length > 0 && <section className="road-section">
      <h2 className="heading-2">The route</h2>
      <div className="gl-table-wrap road-season-wrap">
        <table className="gl-table road-table">
          <thead><tr><th scope="col">Stage</th><th scope="col">Date</th><th scope="col">Start and finish</th>
            <th scope="col" className="gl-num">Distance</th><th scope="col">Terrain</th></tr></thead>
          <tbody>{e.stages.map((s) => <tr key={s.n}>
            <td className="gl-n">{stageShort(s.n, e.stages[0].label === "Prologue")}</td>
            <td className="road-nowrap">{dayLabel(s.date)}</td>
            <td>{s.from}{s.to && s.to !== s.from ? ` – ${s.to}` : ""}</td>
            <td className="gl-num">{s.km != null ? `${km(s.km)} km` : ""}</td>
            <td>{s.type && <span className="road-terrain"><span className={`road-swatch road-t-${s.type}`} />{TERRAIN_LABEL[s.type]}</span>}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>}
    {past.length > 0 && <section className="road-section">
      <h2 className="heading-2">Recent winners</h2>
      <div className="gl-table-wrap road-season-wrap">
        <table className="gl-table road-table road-season-table">
          <thead><tr><th scope="col">Year</th><th scope="col">Winner</th></tr></thead>
          <tbody>{past.slice(0, 5).map((p) => <tr key={p.year}>
            <td><a href={editionPath(p.race, p.year)} className="label">{p.year}</a></td><td><Winner e={p} /></td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>}
  </>;
}

export function EditionPage() {
  const {race, year, stage} = useParams();
  const res = useEdition(race, year);
  const e = res.status === "ready" ? res.data : null;
  const picked = stage ? Number(/^stage-(\d+)$/.exec(stage)?.[1] ?? NaN) : null;
  const [tab, setTab] = useState<Tab | null>(null);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const all = useAllRoadSeasons();
  const videos = useRoadVideos(e && !e.upcoming ? e.year : null);
  const navigate = useNavigate();
  // a race not yet run has no stage pages
  const badStage = e != null && picked != null && (!!e.upcoming || !(picked >= 1 && picked <= e.stages.length));

  useTitle(e ? `${e.name} ${e.year}${picked && !badStage ? `, stage ${picked}` : ""}` : "Road race");

  if (res.status === "error" || badStage || (stage && Number.isNaN(picked))) {
    return <EmptyState title="No such race or stage">
      There's nothing at this address. <a href="/road/">Back to the road season</a>.
    </EmptyState>;
  }
  if (!e) return <Skeleton variant="chart" height={420} />;

  const oneDay = e.class.startsWith("1.") || (e.stages.length === 1 && !e.stages[0].standings);
  const at = picked ?? e.stages.length;
  const s = e.stages[at - 1];
  const tabs: Tab[] = oneDay ? ["stage"] : [...(picked ? ["stage" as const] : []), ...KINDS.filter((k) => e.stages.some((x) => x.standings?.[k]))];
  const current: Tab = tab && tabs.includes(tab) ? tab : tabs[0];
  const total = e.stages.reduce((n, x) => n + (x.km ?? 0), 0);
  // the race's other years, for the year picker
  const years = Array.isArray(all) ? editionsOf(all, e.race).map((x) => x.year) : [];
  const pickYear = (v: string) => { track("road_edition_year_switched", {race: e.race, year: v, from: e.year}); navigate(editionPath(e.race, v)); };

  return <>
    <div className="page-head road-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Road", href: "/road/"}, {label: String(e.year), href: `/road/${e.year}/`},
        {label: e.name, ...(picked ? {href: editionPath(e.race, e.year)} : {})}, ...(picked ? [{label: s?.label ?? `Stage ${picked}`}] : [])]} />
      <div className="road-title-row">
        <h1 className="display-l">{e.name} {e.year}</h1>
        {years.length > 1 && <div className="road-season-pick">
          <Select label="Year" value={String(e.year)} onChange={(ev) => pickYear(ev.target.value)}
            options={years.map((y) => ({value: String(y), label: String(y)}))} />
        </div>}
      </div>
      <p className="road-meta body-s muted">
        {rangeLabel(e.start, e.end)}{e.day_tbc && " (day to be set)"} · {raceKind(e)}
        {!oneDay && e.stages.length > 0 && <> · {e.stages.length} stages</>}{total > 0 && <> · {km(total)} km</>}
      </p>
      <p className="road-more"><a href={racePath(e.race)} className="gl-link">{years.length > 1
        ? `Every ${e.name} since ${years[years.length - 1]}, with its winners →` : `Every ${e.name}, with its winners →`}</a></p>
    </div>

    {e.upcoming && <Upcoming e={e} past={Array.isArray(all) ? editionsOf(all, e.race).filter((x) => !x.upcoming && x.winner) : []} />}

    {!e.upcoming && <>
    {!oneDay && <Leaders e={e} at={at} />}
    {!oneDay && <StageStrip e={e} at={at} picked={picked} videos={videos} />}
    {(picked || oneDay) && <StageHead e={e} s={s} videos={videos} />}

    {!oneDay && <section className="road-section">
      <h2 className="heading-2">{picked ? `The race after ${(e.stages[picked - 1]?.label ?? `stage ${picked}`).toLowerCase()}` : "How the race unfolded"}</h2>
      {at >= 2 && <GapChart e={e} at={at} />}
      <JerseyRuns e={e} at={at} />
    </section>}

    <section className="road-section">
      <div className="road-controls">
        {tabs.length > 1 && <SegmentedControl label="Table" value={current}
          options={tabs.map((t) => ({value: t, label: t === "stage" ? e.stages[at - 1]?.label ?? `Stage ${at}` : TAB_LABEL[t]}))}
          onChange={(v) => { setTab(v as Tab); track("road_table_switched", {race: e.id, table: v}); }} />}
        <TextField label="Find a rider" placeholder="Name, nation or team" value={query} onChange={(ev) => setQuery(ev.target.value)} />
      </div>
      {current === "stage" ? <StageTable e={e} s={s} q={q} /> : <StandingTable e={e} kind={current} at={at} q={q} />}
    </section>

    {!oneDay && <Abandons e={e} at={at} />}
    </>}

    <p className="caption muted road-sources">
      {e.sources.dataride != null && <>Results from <a href={`https://dataride.uci.ch/iframe/CompetitionResults/${e.sources.dataride}?disciplineId=10`}
        target="_blank" rel="noopener">UCI DataRide</a>; </>}
      {e.sources.dataride != null ? "dates" : "Dates"} and class from the <a href={e.sources.uci} target="_blank" rel="noopener">UCI calendar</a>
      {e.sources.wikipedia && <>; stage routes, distances and terrain from <a href={`https://en.wikipedia.org/wiki/${e.sources.wikipedia.replace(/ /g, "_")}`}
        target="_blank" rel="noopener">Wikipedia</a></>}.
    </p>
  </>;
}
