import {useMemo} from "react";
import {Link, useSearchParams} from "react-router";
import * as Plot from "@observablehq/plot";
import {Breadcrumbs, Callout, SegmentedControl, Select} from "../../gridline";
import {PageLoading} from "../../lib/PageLoading";
import {GlPlot, PLOT_BASE} from "../../lib/GlPlot";
import {track} from "../../lib/analytics";
import {CxRider} from "../../lib/RiderLink";
import {useTitle} from "../../shell/useTitle";
import {seasonLabel, useAllResults, type Finish} from "./data";
import {international, shortDate} from "./format";
import type {Category} from "./types";
import "./cx.css";

/** Prototype charts across every stored season, from derived/results.json. */

type Cat = "women" | "men";
const CAT: Record<Cat, Category> = {women: "Elite Women", men: "Elite Men"};
const A = "var(--cx-wc)", B = "var(--cx-sp)";
const surname = (name: string) => name.split(" ").slice(1).join(" ") || name;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
/** A season under a chart, as long as its room in px allows: "2024–25" needs about 60, "24–25" about 44, else "’24" */
const seasonTick = (s: string, room: number) =>
  room >= 64 ? seasonLabel(s) : room >= 46 ? `${s.slice(2, 4)}–${s.slice(5)}` : `’${s.slice(2, 4)}`;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Ticks on whole minutes (or half-minutes for a short range), so the axis reads 1:00, 2:00, 3:00. */
const minuteTicks = (max: number) => {
  const step = max > 600 ? 120 : max > 180 ? 60 : 30;
  return Array.from({length: Math.floor(max / step) + 1}, (_, i) => i * step);
};

/** Wins per season: the season's top three winners by name, everyone else together. */
function Wins({rows, seasons}: {rows: Finish[]; seasons: string[]}) {
  const data = useMemo(() => seasons.flatMap((season) => {
    const wins = new Map<string, {name: string; nation: string; n: number; races: Finish["race"][]}>();
    for (const f of rows) if (f.race.season === season && f.rank === 1) {
      const w = wins.get(f.rider.id) ?? {name: f.rider.name, nation: f.rider.nation, n: 0, races: []};
      w.n++; w.races.push(f.race); wins.set(f.rider.id, w);
    }
    const top = [...wins.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
    const others = top.slice(3), rest = others.reduce((s, w) => s + w.n, 0);
    const plural = (n: number) => `${n} win${n === 1 ? "" : "s"}`;
    // tooltips: a named rider's wins by date and race; "others" lists who they are
    return [...top.slice(0, 3).map((w, slot) => ({season, name: w.name, n: w.n, slot,
      tip: `${w.name}: ${plural(w.n)}\n` + [...w.races].sort((a, b) => a.date.localeCompare(b.date))
        .map((r) => `${shortDate(r.date)} · ${r.name}`).join("\n")})),
      ...(rest ? [{season, name: `${others.length} others`, n: rest, slot: 3,
        tip: `${others.length} other winners: ${plural(rest)}\n` +
          others.map((w) => `${w.name} (${w.nation}): ${w.n}`).join("\n")}] : [])];
  }), [rows, seasons]);
  const most = Math.max(1, ...seasons.map((s) => data.filter((d) => d.season === s).reduce((t, d) => t + d.n, 0)));
  const FILL = [A, A, A, "var(--line-strong)"], OPACITY = [1, 0.6, 0.35, 0.5];

  return <GlPlot label="Wins in international races per season, by rider" deps={[data]} render={(width) => {
    const marginLeft = 64, perWin = (width - marginLeft - 8) / most;
    const stack = Plot.stackX({x: "n", y: (d: typeof data[number]) => seasonLabel(d.season), order: null});
    return Plot.plot({
      ...PLOT_BASE, width, height: 28 * seasons.length + 30, marginLeft, marginRight: 8,
      x: {label: "Wins", grid: true}, y: {label: null, domain: seasons.map(seasonLabel), padding: 0.18},
      marks: [
        Plot.barX(data, {...stack, fill: (d) => FILL[d.slot], fillOpacity: (d) => OPACITY[d.slot],
          stroke: "var(--surface-raised)", strokeWidth: 1,
          title: "tip", tip: {lineWidth: 40}}),
        Plot.text(data, {...stack, text: (d) => {
          const label = d.slot === 3 ? d.name : `${surname(d.name)} ${d.n}`;
          return d.n * perWin > label.length * 6.2 + 8 ? label : d.n * perWin > 22 ? String(d.n) : "";
        }, fill: (d) => (d.slot === 0 ? "var(--surface-raised)" : "var(--ink)"), fontFamily: "var(--font-sans)", fontSize: 11}),
      ],
    });
  }} />;
}

/** Share of top-10 places by nation, per season: the five biggest nations overall, then the rest. */
function Nations({rows, seasons}: {rows: Finish[]; seasons: string[]}) {
  const {data, nations} = useMemo(() => {
    const top10 = rows.filter((f) => f.rank != null && f.rank <= 10);
    const total = new Map<string, number>();
    for (const f of top10) total.set(f.rider.nation, (total.get(f.rider.nation) ?? 0) + 1);
    const big = [...total].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n]) => n);
    const data = seasons.flatMap((season) => {
      const these = top10.filter((f) => f.race.season === season);
      return [...big, "Other"].map((nation) => ({season, nation,
        share: these.filter((f) => (nation === "Other" ? !big.includes(f.rider.nation) : f.rider.nation === nation)).length / (these.length || 1)}));
    });
    return {data, nations: [...big, "Other"]};
  }, [rows, seasons]);
  const range = ["var(--cx-wc)", "var(--cx-sp)", "var(--cx-x2o)", "var(--cx-hg)", "var(--cx-champs)", "var(--cx-nt)"];

  return <GlPlot label="Share of top-10 places by nation, per season" deps={[data]} render={(width) => {
    const marginLeft = 64, plotW = width - marginLeft - 8;
    const stack = Plot.stackX({x: "share", y: (d: typeof data[number]) => seasonLabel(d.season), order: null});
    return Plot.plot({
      ...PLOT_BASE, width, height: 28 * seasons.length + 30, marginLeft, marginRight: 8,
      x: {label: "Share of top-10 places", tickFormat: "%", grid: true},
      y: {label: null, domain: seasons.map(seasonLabel), padding: 0.18},
      color: {domain: nations, range, legend: true},
      marks: [
        Plot.barX(data, {...stack, fill: "nation", stroke: "var(--surface-raised)", strokeWidth: 1,
          title: (d) => `${d.nation}: ${Math.round(d.share * 100)}% of top-10 places`, tip: true}),
        Plot.text(data, {...stack, text: (d) => (d.share * plotW > 34 ? `${Math.round(d.share * 100)}%` : ""),
          fill: "var(--surface-raised)", fontSize: 11}),
      ],
    });
  }} />;
}

/** How far back a given place finishes: each race as a faint dot, the season's median as a line. */
function Gaps({rows, seasons, place}: {rows: Finish[]; seasons: string[]; place: number}) {
  const {races, medians} = useMemo(() => {
    const races = rows.filter((f) => f.rank === place && f.gap_s != null)
      .map((f) => ({season: seasonLabel(f.race.season), cat: f.race.category === "Elite Women" ? "Women" : "Men",
        gap: f.gap_s!, name: f.race.name, rider: f.rider.name}));
    const medians = seasons.flatMap((s) => (["Women", "Men"] as const).map((cat) => {
      const g = races.filter((r) => r.season === seasonLabel(s) && r.cat === cat).map((r) => r.gap);
      return g.length ? {season: seasonLabel(s), cat, gap: median(g), n: g.length} : null;
    })).filter((x): x is NonNullable<typeof x> => x !== null);
    return {races, medians};
  }, [rows, seasons, place]);
  const colour = {domain: ["Women", "Men"], range: [B, A]};

  return <GlPlot label={`Gap from the winner to ${place}th place, per season`} deps={[races]} render={(width) => Plot.plot({
    ...PLOT_BASE, width, height: 300, marginLeft: 48, marginRight: 52,
    x: {label: null, domain: seasons.map(seasonLabel), padding: 0.4,
      tickFormat: (_: string, i: number) => seasonTick(seasons[i], (width - 100) / seasons.length)},
    y: {label: `Behind the winner, ${place === 2 ? "2nd" : `${place}th`} place (min:sec)`, grid: true, tickFormat: mmss, zero: true,
      ticks: minuteTicks(Math.max(...races.map((r) => r.gap)))},
    color: colour,
    marks: [
      // women just left of the season, men just right, so the two clouds don't sit on each other
      Plot.dot(races.filter((r) => r.cat === "Women"), {x: "season", y: "gap", fill: "cat", r: 2, fillOpacity: 0.25, dx: -6}),
      Plot.dot(races.filter((r) => r.cat === "Men"), {x: "season", y: "gap", fill: "cat", r: 2, fillOpacity: 0.25, dx: 6}),
      Plot.line(medians, {x: "season", y: "gap", z: "cat", stroke: "cat", strokeWidth: 2.5}),
      Plot.dot(medians, {x: "season", y: "gap", fill: "cat", r: 4, stroke: "var(--surface-raised)", strokeWidth: 1.5,
        title: (d) => `${d.cat}, ${d.season}: median ${mmss(d.gap)} over ${d.n} races`, tip: true}),
      Plot.text(medians.filter((d) => d.season === seasonLabel(seasons.at(-1)!)), {x: "season", y: "gap", text: "cat",
        fill: "cat", dx: 10, textAnchor: "start", fontFamily: "var(--font-sans)", fontSize: 12, fontWeight: 600}),
    ],
  })} />;
}

/** Two riders' international results over the years, and who was ahead when they both finished. */
function HeadToHead({rows, cat}: {rows: Finish[]; cat: Cat}) {
  const [params, setParams] = useSearchParams();
  const riders = useMemo(() => {
    const by = new Map<string, {id: string; label: string; starts: number; wins: number}>();
    for (const f of rows) {
      const r = by.get(f.rider.id) ?? {id: f.rider.id, label: `${f.rider.name} (${f.rider.nation})`, starts: 0, wins: 0};
      r.starts++; r.wins += f.rank === 1 ? 1 : 0;
      by.set(f.rider.id, r);
    }
    return [...by.values()].filter((r) => r.starts >= 10);
  }, [rows]);
  const byWins = [...riders].sort((a, b) => b.wins - a.wins);
  const a = riders.find((r) => r.id === params.get("a"))?.id ?? byWins[0]?.id;
  const b = riders.find((r) => r.id === params.get("b"))?.id ?? byWins.find((r) => r.id !== a)?.id;
  const pick = (key: "a" | "b", id: string) => {
    const next = new URLSearchParams(params);
    next.set(key, id); next.set("cat", cat);
    setParams(next, {replace: true, preventScrollReset: true});
    track("cx_stats_compared", {category: cat});
  };
  const options = [...riders].sort((x, y) => x.label.localeCompare(y.label)).map((r) => ({value: r.id, label: r.label}));

  const {points, summary} = useMemo(() => {
    const mine = (id?: string) => rows.filter((f) => f.rider.id === id && f.rank != null);
    const pa = mine(a), pb = mine(b);
    const label = (id?: string) => riders.find((r) => r.id === id)?.label.replace(/ \(\w+\)$/, "") ?? "";
    const pts = [...pa.map((f) => ({...f, who: label(a)})), ...pb.map((f) => ({...f, who: label(b)}))]
      .sort((x, y) => x.race.date.localeCompare(y.race.date));
    const rankB = new Map(pb.map((f) => [f.race.event + f.race.category, f.rank!]));
    let shared = 0, aAhead = 0;
    for (const f of pa) {
      const rb = rankB.get(f.race.event + f.race.category);
      if (rb != null) { shared++; aAhead += f.rank! < rb ? 1 : 0; }
    }
    const stat = (p: Finish[]) => ({starts: p.length, wins: p.filter((f) => f.rank === 1).length,
      podiums: p.filter((f) => f.rank! <= 3).length});
    return {points: pts, summary: {a: label(a), b: label(b), sa: stat(pa), sb: stat(pb), shared, aAhead}};
  }, [rows, riders, a, b]);
  // per season and rider: wins, other podiums, the rest of the top 10 (stacked), and who was ahead more often
  const LEVELS = ["Wins", "2nd–3rd", "4th–10th"] as const;
  const bars = useMemo(() => {
    const out: {season: string; who: string; level: typeof LEVELS[number]; n: number; finishes: number}[] = [];
    for (const season of [...new Set(points.map((p) => p.race.season))].sort())
      for (const who of [summary.a, summary.b]) {
        const ps = points.filter((p) => p.who === who && p.race.season === season);
        const count = (lo: number, hi: number) => ps.filter((p) => p.rank! >= lo && p.rank! <= hi).length;
        [count(1, 1), count(2, 3), count(4, 10)].forEach((n, i) => out.push({season, who, level: LEVELS[i], n, finishes: ps.length}));
      }
    return out;
  }, [points, summary.a, summary.b]);
  const who = (id?: string) => {
    const m = riders.find((r) => r.id === id)?.label.match(/^(.*) \((\w+)\)$/);
    return m && <CxRider name={m[1]} nation={m[2]} className="tap" />;
  };
  const OPACITY = {"Wins": 1, "2nd–3rd": 0.6, "4th–10th": 0.28};

  return <>
    <div className="cx-h2h-pick">
      <Select label="Rider" value={a ?? ""} onChange={(e) => pick("a", e.target.value)} options={options} />
      <span className="caption muted">against</span>
      <Select label="Rider" value={b ?? ""} onChange={(e) => pick("b", e.target.value)} options={options} />
    </div>
    <p className="cx-h2h-sum">
      <span className="cx-swatch" style={{background: A}} /><strong>{who(a)}</strong>: {summary.sa.wins} wins, {summary.sa.podiums} podiums in {summary.sa.starts} finishes
      <br /><span className="cx-swatch" style={{background: B}} /><strong>{who(b)}</strong>: {summary.sb.wins} wins, {summary.sb.podiums} podiums in {summary.sb.starts} finishes
      <br />{summary.shared
        ? <>Both finished {summary.shared} of the same races: {surname(summary.a)} was ahead in {summary.aAhead}, {surname(summary.b)} in {summary.shared - summary.aAhead}.</>
        : <>They never finished the same race.</>}
    </p>
    <GlPlot label={`Wins, podiums and top-10 places per season: ${summary.a} and ${summary.b}`} deps={[bars]} render={(width) => Plot.plot({
      ...PLOT_BASE, width, height: 280, marginLeft: 36, marginBottom: 28,
      fx: {label: null, padding: 0.12, axis: "bottom", tickFormat: (s: string) => seasonTick(s, width / new Set(bars.map((d) => d.season)).size)},
      x: {axis: null, domain: [summary.a, summary.b], padding: 0.08},
      y: {label: "International races", grid: true},
      color: {domain: [summary.a, summary.b], range: [A, B]},
      marks: [
        Plot.barY(bars, Plot.stackY({fx: "season", x: "who", y: "n", fill: "who", order: null,
          fillOpacity: (d: typeof bars[number]) => OPACITY[d.level],
          title: (d: typeof bars[number]) => `${d.who}, ${seasonLabel(d.season)}: ${d.n} ${d.level === "Wins" ? "wins" : `× ${d.level}`} (of ${d.finishes} finishes)`,
          tip: true})),
        Plot.ruleY([0], {stroke: "var(--line-strong)"}),
      ],
    })} />
    <p className="caption muted">For each season, left bar {surname(summary.a)}, right bar {surname(summary.b)}: solid = wins,
      lighter = 2nd or 3rd, lightest = 4th to 10th.</p>
  </>;
}

export function StatsPage() {
  useTitle("Cyclocross in numbers");
  const [params, setParams] = useSearchParams();
  const cat: Cat = params.get("cat") === "men" ? "men" : "women";
  const place = [2, 5, 10].includes(Number(params.get("gap"))) ? Number(params.get("gap")) : 10;
  const {state, finishes} = useAllResults();
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    next.set(k, v);
    if (k === "cat") { next.delete("a"); next.delete("b"); }
    setParams(next, {replace: true, preventScrollReset: true});
  };

  const intl = useMemo(() => finishes.filter((f) => international(f.race) && f.race.category.startsWith("Elite")), [finishes]);
  const mine = useMemo(() => intl.filter((f) => f.race.category === CAT[cat]), [intl, cat]);
  const seasons = useMemo(() => [...new Set(intl.map((f) => f.race.season))].sort(), [intl]);
  const first = seasons[0] ? seasonLabel(seasons[0]) : "", last = seasons.at(-1) ? seasonLabel(seasons.at(-1)!) : "";

  return <>
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Cyclocross", href: "/cx/"}, {label: "In numbers"}]} />
      <h1 className="display-l">Cyclocross in numbers</h1>
      <p className="body-l lede">
        Every elite international race since {first || "2018–19"}: the World Cup, Superprestige, the Trofee, the third
        Belgian series, the Worlds and the Europeans. A first look; more to come.
      </p>
    </div>

    {state.status === "error" && <Callout tone="critical" title="Couldn't load the results">{state.error.message}</Callout>}
    {state.status === "loading" && <PageLoading />}

    {state.status === "ready" && <>
      <div className="cx-stats-controls">
        <SegmentedControl label="Category" value={cat}
          onChange={(v) => { set("cat", v); track("cx_stats_category", {category: v}); }}
          options={[{value: "women", label: "Elite women"}, {value: "men", label: "Elite men"}]} />
      </div>

      <section className="section">
        <h2 className="heading-2">Who wins</h2>
        <p className="muted">Wins per season, {cat === "women" ? "elite women" : "elite men"}: the three riders with the most by name, everyone else together.</p>
        <Wins rows={mine} seasons={seasons} />
      </section>

      <section className="section">
        <h2 className="heading-2">Nations in the top 10</h2>
        <p className="muted">Each nation's share of top-10 places per season, {cat === "women" ? "elite women" : "elite men"}.</p>
        <Nations rows={mine} seasons={seasons} />
      </section>

      <section className="section">
        <h2 className="heading-2">How close is the racing?</h2>
        <div className="cx-stats-row">
          <p className="muted">How far behind the winner a place finishes. Each faint dot is a race; the line is the season's median. Both categories.</p>
          <SegmentedControl label="Place" value={String(place)} onChange={(v) => { set("gap", v); track("cx_stats_gap", {place: v}); }}
            options={[{value: "2", label: "2nd"}, {value: "5", label: "5th"}, {value: "10", label: "10th"}]} />
        </div>
        <Gaps rows={intl} seasons={seasons} place={place} />
      </section>

      <section className="section">
        <h2 className="heading-2">Head to head</h2>
        <p className="muted">Any two {cat === "women" ? "elite women" : "elite men"} with ten or more international finishes since {first}.</p>
        <HeadToHead rows={mine} cat={cat} />
      </section>

      <p className="caption muted">
        Results from UCI DataRide, {first} to {last}. A rider is a name and a nation, so one who changed nationality
        shows as two. <Link to="/cx/">Back to this season</Link>.
      </p>
    </>}
  </>;
}
