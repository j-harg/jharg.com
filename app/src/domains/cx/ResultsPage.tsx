import {useMemo, useState} from "react";
import {useParams} from "react-router";
import {Breadcrumbs, Card, Callout, EmptyState, SegmentedControl, Skeleton, TextField} from "../../gridline";
import {useTitle} from "../../shell/useTitle";
import {SeriesTag, VideoChips} from "./components";
import {useResults, useSeason} from "./data";
import {dayLabel} from "./format";
import type {Category, Rider} from "./types";
import "./cx.css";
import {track} from "../../lib/analytics";

const CAT_LABEL: Record<Category, string> = {
  "Elite Women": "Elite W", "Elite Men": "Elite M", "U23 Women": "U23 W", "U23 Men": "U23 M",
  "Junior Women": "Junior W", "Junior Men": "Junior M",
};

const matches = (r: Rider, q: string) =>
  !q || [r.name, r.nation, r.team ?? ""].some((s) => s.toLowerCase().includes(q));

export function ResultsPage() {
  const {race} = useParams();
  const res = useResults(race);
  const {season, events} = useSeason();
  const [picked, setPicked] = useState<Category | null>(null);
  const [query, setQuery] = useState("");

  const r = res.status === "ready" ? res.data : null;
  useTitle(r ? `${r.name} results` : "Race results");

  const cat = r ? (r.categories.find((c) => c.category === picked) ?? r.categories[0]) : null;
  const q = query.trim().toLowerCase();
  const rows = useMemo(() => cat?.riders.filter((x) => matches(x, q)) ?? [], [cat, q]);

  if (res.status === "error") {
    return <EmptyState title="No results for this race">
      <p>There's no results page at this address. <a href="/cx/">Back to the season calendar</a>.</p>
    </EmptyState>;
  }
  if (!r || !cat) return <Skeleton variant="chart" height={420} />;

  const ev = events.find((e) => e.id === r.event_id);
  const videos = (ev?.videos ?? []).filter((v) => v.kind !== "interview");
  const hasTeams = cat.riders.some((x) => x.team);
  const podium = cat.riders.filter((x) => x.rank && x.rank <= 3);
  const classified = cat.riders.filter((x) => x.rank).length;
  const out = cat.riders.length - classified;

  return <>
    <div className="page-head cx-results-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Cyclocross", href: "/cx/"}, {label: r.name}]} />
      <h1 className="display-l">{r.name}</h1>
      <div className="cx-meta body-s">
        {season && <SeriesTag season={season} series={r.series} round={r.round} />}
        <span>{dayLabel(r, true)} · {r.place}, {r.country}</span>
      </div>
    </div>

    {videos.length > 0 && <VideoChips videos={videos} race={r.event_id} />}

    <div className="cx-controls">
      <div className="cx-cat-scroll">
        <SegmentedControl label="Category" value={cat.category} onChange={(v) => { setPicked(v as Category); track("results_category_switched", {race: r.event_id, category: v}); }}
          options={r.categories.map((c) => ({value: c.category, label: CAT_LABEL[c.category]}))} />
      </div>
      <TextField label="Find a rider" placeholder="Name, nation or team" value={query} onChange={(e) => setQuery(e.target.value)} />
    </div>

    {podium.length > 0 && <div className="cx-podium">
      {podium.map((x) => <Card key={x.rank} className={`cx-step cx-step-${x.rank}`}>
        <div className="overline muted">{["", "1st", "2nd", "3rd"][x.rank!]}</div>
        <div className="heading-4">{x.name}</div>
        <div className="caption muted">{x.nation}{x.gap ? ` · ${x.gap}` : x.time ? ` · ${x.time}` : ""}</div>
      </Card>)}
    </div>}

    <p className="caption muted">
      {cat.category}: {classified} classified{out ? `, ${out} DNF/DNS` : ""}
      {cat.date !== r.date ? ` · raced ${dayLabel({date: cat.date, end_date: cat.date})}` : ""} · British riders highlighted
    </p>

    {rows.length === 0
      ? <Callout tone="info" title="No riders match">Try a different name, nation (e.g. GBR) or team.</Callout>
      : <div className="gl-table-wrap">
        <table className="gl-table gl-table-dense cx-rtable">
          <thead><tr>
            <th scope="col">Pos</th><th scope="col">Rider</th><th scope="col">Nat</th>
            {hasTeams && <th scope="col">Team</th>}
            <th scope="col" className="gl-num">Time</th><th scope="col" className="gl-num">Gap</th>
          </tr></thead>
          <tbody>
            {rows.map((x, i) => <tr key={`${x.rank ?? "x"}-${x.name}-${i}`}
              className={`${x.nation === "GBR" ? "cx-gb" : ""} ${x.rank ? "" : "cx-out"}`}>
              <td className="gl-n">{x.rank ?? x.status ?? ""}</td>
              <td className="label">{x.name}</td>
              <td>{x.nation}</td>
              {hasTeams && <td className="body-s">{x.team ?? ""}</td>}
              <td className="gl-num">{x.time ?? ""}</td>
              <td className="gl-num">{x.gap ?? ""}</td>
            </tr>)}
          </tbody>
        </table>
      </div>}

    <p className="caption muted" style={{marginTop: "var(--space-6)"}}>
      Results from <a href={r.source.url} target="_blank" rel="noopener">UCI DataRide</a> ({r.source.competition}), checked{" "}
      {new Date(r.fetched_at).toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"})}. They're
      refreshed daily for a week after the race to pick up corrections. "lapped" means pulled out under the 80% rule
      but still classified.
    </p>
  </>;
}
