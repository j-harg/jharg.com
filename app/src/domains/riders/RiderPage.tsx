import {Fragment, useState} from "react";
import {Link, useParams} from "react-router";
import {Badge, Breadcrumbs, EmptyState, Icon, SegmentedControl, StackCell, StackRow, StackTable, StackTh, Stat} from "../../gridline";
import {PageLoading} from "../../lib/PageLoading";
import {localToday, ShowResult, SpoilerSwitch, useSpoilers} from "../../lib/spoilers";
import {track} from "../../lib/analytics";
import {useJson} from "../../lib/useJson";
import {useTitle} from "../../shell/useTitle";
import {best, honours, wins, winsLine, winsSplit} from "./tally";
import type {Discipline, RiderDoc, RiderRow} from "./types";
import "./riders.css";

const DISC: Record<Discipline, string> = {road: "Road", cx: "Cyclocross", mtb: "Mountain bike"};
const JERSEY = {gc: "overall", points: "points", mountains: "mountains", youth: "youth"} as const;
/** A short history opens in full */
const OPEN_SEASONS = 2, SHORT = 20, TOP_HONOURS = 9;

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const day = (iso: string, o: Intl.DateTimeFormatOptions = {day: "numeric", month: "short"}) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", {...o, timeZone: "UTC"});

function dates(r: RiderRow) {
  if (r.approx) return day(r.date, {month: "short"});
  if (!r.end || r.end === r.date) return day(r.date);
  return r.date.slice(0, 7) === r.end.slice(0, 7) ? `${Number(r.date.slice(8))}–${day(r.end)}` : `${day(r.date)} – ${day(r.end)}`;
}

const spoilerKey = (r: RiderRow) => r.key ?? `rider:${r.d}:${r.date}:${r.name}`;

function Result({r}: {r: RiderRow}) {
  if (r.rank != null) return <span className={r.rank <= 3 ? `rd-place rd-place-${r.rank}` : undefined}>{ord(r.rank)}</span>;
  if (!r.status) return <span className="muted" title={r.src === "uci" ? "Outside the places that score points overall" : undefined}>–</span>;
  const left = r.stages?.find((s) => s.n === r.out)?.label;
  return <span className="muted">{r.status}{r.out ? <span className="rd-out">, {(left ?? `stage ${r.out}`).toLowerCase()}</span> : ""}</span>;
}

const gap = (s: number) => s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`
  : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** A one-day race's gap and field; what else happened in a stage race, and every stage's place on request */
function Detail({r}: {r: RiderRow}) {
  const [open, setOpen] = useState(false);
  const won = r.stages?.filter((s) => s.rank === 1 && !s.team) ?? [];
  const facts = [
    ...(r.jerseys ?? []).map((j) => `Won the ${JERSEY[j]} jersey`),
    ...Object.entries(r.led ?? {}).map(([k, n]) => `Led ${JERSEY[k as keyof typeof JERSEY]} for ${n} day${n === 1 ? "" : "s"}`),
  ];
  if (r.kind === "day") {
    const of = [r.rank !== 1 && r.gap_s ? `+${gap(r.gap_s)}` : null, r.rank != null && r.field ? `${r.field} finished` : null].filter(Boolean);
    return of.length ? <span className="caption muted gl-n">{of.join(" · ")}</span> : null;
  }
  if (!won.length && !facts.length && !r.stages?.length) return null;
  return <>
    {won.length > 0 && <div className="body-s">Won {won.map((s, i) => <Fragment key={s.n + s.label}>{i > 0 && ", "}
      {s.url ? <Link to={s.url}>{s.label.toLowerCase()}</Link> : s.label.toLowerCase()}</Fragment>)}</div>}
    {facts.length > 0 && <div className="caption muted">{facts.join(" · ")}</div>}
    {r.stages && r.stages.length > 0 && <button type="button" className="rd-more caption" aria-expanded={open}
      onClick={() => { if (!open) track("rider_stages_opened", {race: r.name}); setOpen(!open); }}>
      {r.src === "site" ? "Every stage" : "Stages in the points"} <Icon name="chevron-down" size={12} /></button>}
    {open && <ol className="rd-stages caption">{r.stages!.map((s) => <li key={s.n + s.label}>
      {s.url ? <Link to={s.url}>{s.label}</Link> : <span>{s.label}</span>}
      <span className="gl-n">{s.rank != null ? ord(s.rank) : s.status ?? "–"}{s.team && " (team)"}</span></li>)}</ol>}
  </>;
}

function Season({rows, label, mixed}: {rows: RiderRow[]; label: string; mixed: boolean}) {
  const sp = useSpoilers();
  return <StackTable className="rd-table" label={label} head={<>
      <StackTh>Date</StackTh><StackTh>Race</StackTh><StackTh>Result</StackTh><StackTh>{rows.some((r) => r.kind === "stages") ? "Gap, stages and jerseys" : "Gap and field"}</StackTh></>}>
    {rows.map((r) => {
      const hidden = sp.hidden(spoilerKey(r), r.end ?? r.date);
      const where = r.place && !r.name.includes(r.place) ? r.place : null;
      return <StackRow key={`${r.d} ${r.date} ${r.name} ${r.event ?? ""}`}>
        <StackCell at="lead" className="rd-when">{dates(r)}</StackCell>
        <StackCell at="main">
          <span className={`rd-race rd-${r.d}`}>{mixed && <i className="rd-dot" aria-hidden="true" />}
            {r.url ? <Link to={r.url} className="label gl-stack-open">{r.name}</Link> : <span className="label">{r.name}</span>}</span>
          <div className="caption muted">{[mixed && DISC[r.d], r.event, where, r.tier === "monument" && "Monument",
            r.d === "road" && r.class && /^[12]\./.test(r.class) && !r.class.endsWith("WT") && r.class].filter(Boolean).join(" · ")}
            {r.level !== "elite" && <> <Badge tone="neutral">{r.level === "u23" ? "Under-23" : "Junior"}</Badge></>}</div>
        </StackCell>
        <StackCell at="end" className="gl-n rd-result">{hidden ? <ShowResult k={spoilerKey(r)} section="riders" /> : <Result r={r} />}</StackCell>
        <StackCell at="more">{hidden ? null : <Detail r={r} />}</StackCell>
      </StackRow>;
    })}
  </StackTable>;
}

/** /riders/<id>/: every result we have for a rider, in every discipline, in one list. */
export function RiderPage() {
  const {rider} = useParams();
  const res = useJson<RiderDoc>(rider ? `/riders/data/rider/${encodeURIComponent(rider)}.json` : null);
  const sp = useSpoilers();
  const [show, setShow] = useState<Discipline | "all">("all");
  const [toggled, setToggled] = useState<Record<number, boolean>>({});
  const [allHonours, setAllHonours] = useState(false);
  const r = res.status === "ready" ? res.data : null;
  useTitle(r?.name ?? "Rider");

  if (res.status === "error") return <EmptyState title="No such rider">There's no rider at this address. <a href="/riders/">Back to the riders</a>.</EmptyState>;
  if (!r) return <PageLoading />;

  // a hidden result is in none of the numbers either
  const seen = r.results.filter((x) => !sp.hidden(spoilerKey(x), x.end ?? x.date));
  const discs = (["road", "cx", "mtb"] as const).filter((d) => r.results.some((x) => x.d === d));
  const all = wins(seen), big = honours(seen, true), young = honours(seen, false);
  const rows = r.results.filter((x) => show === "all" || x.d === show);
  const seasons = [...new Set(rows.map((x) => x.season))].sort((a, b) => b - a);
  const raced = (d: Discipline) => seen.filter((x) => x.d === d && x.level === "elite" && x.status !== "DNS").length;
  const coming = r.plan?.races.filter((x) => x.end >= localToday()) ?? [];
  const since = r.since?.slice(0, 4);

  return <>
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Riders", href: "/riders/"}, {label: r.name}]} />
      <h1 className="display-l">{r.name}</h1>
      <p className="body-l lede">{r.nation}{r.born && ` · born ${r.born.length === 4 ? r.born : day(r.born, {day: "numeric", month: "long", year: "numeric"})}`} · {discs.map((d, i) =>
        i ? DISC[d].toLowerCase() : DISC[d]).join(", ")}</p>
      {(sp.on || r.results.some((x) => sp.fresh(x.end ?? x.date))) && <SpoilerSwitch section="riders" />}
    </div>

    {coming.length > 0 && <section className="section">
      <h2 className="heading-2">What's next</h2>
      <ul className="rd-next">{coming.map((x) => <li key={x.id}>
        <span className="caption muted">{day(x.date, {weekday: "short", day: "numeric", month: "short"})}{x.end !== x.date && ` – ${day(x.end)}`}</span>
        <span className="label">{x.name}</span>
        <span className="caption muted">{x.place}, {x.country}{x.unsure && " · not certain"}</span></li>)}</ul>
      <p className="caption muted">The cyclocross races in the calendar <a href={r.plan!.source} target="_blank" rel="noopener">announced
        on {day(r.plan!.announced, {day: "numeric", month: "long"})}</a>. Plans change. <Link to="/cx/">Times and where to watch</Link></p>
    </section>}

    {(big.length > 0 || young.length > 0) && <section className="section">
      <h2 className="heading-2">Biggest wins</h2>
      {big.length > 0 && <ul className="rd-honours">{(allHonours ? big : big.slice(0, TOP_HONOURS)).map((h) => <li key={h.label}>
        <span className="data-l">{h.n}</span><span><span className="label">{h.label}</span><span className="caption muted">{h.years}</span></span></li>)}</ul>}
      {big.length > TOP_HONOURS && <button type="button" className="rd-more body-s" aria-expanded={allHonours} onClick={() => setAllHonours(!allHonours)}>
        {allHonours ? "Show fewer" : `Show all ${big.length}`} <Icon name="chevron-down" size={14} /></button>}
      {young.length > 0 && <p className="body-s muted rd-young">As a junior or under-23: {young.map((h) => `${h.label}${h.n > 1 ? ` ×${h.n}` : ""}, ${h.years}`).join("; ")}.</p>}
    </section>}

    <section className="section">
      <h2 className="heading-2">{all.total > 0 ? "Wins" : "Best results"}</h2>
      <div className="rd-stats">
        {all.total > 0 ? <>
          {discs.length > 1 && <Stat label="All elite wins" value={String(all.total)} meta={winsSplit(all)} />}
          {discs.map((d) => { const w = wins(seen.filter((x) => x.d === d));
            return <Stat key={d} label={DISC[d]} value={String(w.total)} meta={w.total === 0 ? "none yet" : d === "cx" ? `from ${raced(d)} elite races` : winsSplit(w)} />; })}
        </> : discs.map((d) => { const b = best(seen.filter((x) => x.d === d));
          return <Stat key={d} label={`${DISC[d]}, elite`} value={b ? ord(b.rank) : "–"}
            meta={b ? `${b.name}, ${b.year}${b.times > 1 ? `, and ${b.times - 1} more` : ""}` : "no elite finish yet"} />; })}
      </div>
      <p className="caption muted rd-covers">{r.uci_id
        ? <>Counted from the races below: those that scored UCI points{since && <> since {since}</>}, not every race ridden.</>
        : <>From the races this site follows, listed below, not every race ridden.</>}</p>
    </section>

    <section className="section">
      <h2 className="heading-2">Every result</h2>
      {discs.length > 1 && <div className="rd-filter"><SegmentedControl label="Discipline" value={show}
        onChange={(v) => { setShow(v as typeof show); track("rider_discipline_switched", {discipline: v}); }}
        options={[{value: "all", label: "All"}, ...discs.map((d) => ({value: d, label: d === "mtb" ? "MTB" : DISC[d]}))]} /></div>}
      {seasons.map((y, i) => {
        const of = rows.filter((x) => x.season === y), open = toggled[y] ?? (i < OPEN_SEASONS || r.results.length <= SHORT);
        const w = wins(of.filter((x) => seen.includes(x)));
        return <div key={y} className="rd-season">
          <h3><button type="button" className="rd-season-head" aria-expanded={open} onClick={() => setToggled({...toggled, [y]: !open})}>
            <span className="heading-3">{y}</span>
            <span className="body-s muted">{of.length} race{of.length === 1 ? "" : "s"}{w.total > 0 && ` · ${winsLine(w)}`}</span>
            <Icon name="chevron-down" size={16} /></button></h3>
          {open && <Season rows={of} label={`${r.name}, ${y}`} mixed={discs.length > 1} />}
        </div>;
      })}
    </section>

    <p className="caption muted">
      {discs.includes("cx") && "A season is named by the year it ends in, as the UCI does it: cyclocross's 2025–26 winter is in 2026. "}
      {r.uci_id ? <>Races with a link are ones this site follows, with every finish{discs.includes("road") && <> (road since 2020{discs.includes("cx") && ", cyclocross since 2018–19"})</>}.
        The rest come from UCI DataRide's rankings{since && <>, which start in {since} for {r.name.split(" ")[0]}</>}, and list only results
        that scored UCI points: a lower place or a race not finished isn't here, so this isn't every race ridden. Before
        2017, only world, European and Olympic championships are included.</>
        : <>Covers the {[discs.includes("cx") && "cyclocross races this site has followed since 2018–19 (World Cups, the big Belgian series, championships and Britain's National Trophy)",
          discs.includes("road") && "men's and women's WorldTour and championship road races since 2020"].filter(Boolean).join(", and the ")}. Smaller
        races aren't here. Results: UCI DataRide.</>}
      {discs.includes("mtb") && " Mountain bike races show the month, as the UCI gives the meeting's first day."} Wins leave out team time
      trials, jerseys, and under-23 and junior races.
    </p>
  </>;
}
