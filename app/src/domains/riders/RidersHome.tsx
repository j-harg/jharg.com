import {useDeferredValue, useEffect, useMemo, useState} from "react";
import {Link, useSearchParams} from "react-router";
import {Breadcrumbs, Button, EmptyState, SegmentedControl, Select, StackCell, StackRow, StackTable, StackTh, TextField} from "../../gridline";
import {PageLoading} from "../../lib/PageLoading";
import {track} from "../../lib/analytics";
import {useJson} from "../../lib/useJson";
import {useTitle} from "../../shell/useTitle";
import type {Everyone, EveryoneRow} from "./types";
import "./riders.css";

const STEP = 100;
const nf = new Intl.NumberFormat("en-GB");

/** "Pogačar" is found by "pogacar", "Kragh Sørensen" by "sorensen" */
const fold = (s: string) => s.toLowerCase().replace(/ø/g, "o").replace(/ł/g, "l").replace(/đ/g, "d").replace(/æ/g, "ae").replace(/ß/g, "ss")
  .normalize("NFKD").replace(/[̀-ͯ]/g, "");

interface Person { id: string; name: string; nation: string; born: number | null; women: boolean; road: [races: number, wins: number];
  cx: [races: number, wins: number]; first: number; last: number; href: string | null; find: string }

const person = ([id, name, nation, born, women, rr, rw, cr, cw, first, last, page]: EveryoneRow): Person => ({
  id, name, nation, born, women: !!women, road: [rr, rw], cx: [cr, cw], first, last,
  href: page === "riders" ? `/riders/${id}/` : page === "road" ? `/road/riders/${id}/` : null, find: `${fold(name)} ${nation.toLowerCase()}`,
});

const SPORTS = {all: "Anything", road: "Road", cx: "Cyclocross", both: "Both"} as const;
type Sport = keyof typeof SPORTS;

const count = ([races, wins]: [number, number]) => races === 0 ? "" :
  `${nf.format(races)} race${races === 1 ? "" : "s"}${wins ? `, ${nf.format(wins)} win${wins === 1 ? "" : "s"}` : ""}`;

/** /riders/: everyone in the road and cyclocross results, to search and filter. The choices are in the address. */
export function RidersHome() {
  const res = useJson<Everyone>("/riders/data/everyone.json");
  const [params, setParams] = useSearchParams();
  const [shown, setShown] = useState(STEP);
  useTitle("Riders");
  const people = useMemo(() => res.status === "ready" ? res.data.riders.map(person) : [], [res]);

  // kept here and copied to the address: read back from the address, fast typing would lose letters
  const [f, setF] = useState(() => {
    const who = params.get("who") ?? "", sport = params.get("in") ?? "";
    return {q: params.get("q") ?? "", who: who === "women" || who === "men" ? who : "all",
      in: (sport in SPORTS ? sport : "all") as Sport, sort: params.get("sort") === "races" ? "races" : "wins"};
  });
  const {q: query, who, in: sport, sort: by} = f;
  const set = (change: Partial<typeof f>) => { setShown(STEP); setF((old) => ({...old, ...change})); };
  useEffect(() => {
    const none: Record<string, string> = {q: "", who: "all", in: "all", sort: "wins"};
    setParams(Object.entries(f).filter(([k, v]) => v !== none[k]), {replace: true, preventScrollReset: true});
  }, [f]);
  const q = useDeferredValue(query);

  const found = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    const n = (p: Person) => { const i = by === "races" ? 0 : 1; return (sport === "cx" ? 0 : p.road[i]) + (sport === "road" ? 0 : p.cx[i]); };
    const list = people.filter((p) => (who === "all" || p.women === (who === "women"))
      && (sport === "cx" || sport === "both" ? p.cx[0] > 0 : true) && (sport === "road" || sport === "both" ? p.road[0] > 0 : true)
      && words.every((w) => p.find.includes(w)));
    // the file is in order of wins, then races: a stable sort keeps that within a tie
    return list.sort((a, b) => n(b) - n(a));
  }, [people, q, who, sport, by]);

  if (res.status === "error") return <EmptyState title="The list didn't load">Try again in a moment.</EmptyState>;
  if (res.status === "loading") return <PageLoading />;

  const rows = found.slice(0, shown);
  return <>
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Riders"}]} />
      <h1 className="display-l">Riders</h1>
      <p className="body-l lede">The {nf.format(people.length)} people in this site's road results since 2020 and cyclocross results since 2018–19.</p>
    </div>

    <div className="rd-controls">
      <TextField label="Find a rider" placeholder="Name or nation, e.g. GBR" value={query} onChange={(e) => set({q: e.target.value})} />
      <SegmentedControl label="Women or men" value={who} onChange={(v) => { set({who: v}); track("riders_filtered", {who: v}); }}
        options={[{value: "all", label: "All"}, {value: "women", label: "Women"}, {value: "men", label: "Men"}]} />
      <Select label="Racing" value={sport} onChange={(e) => { set({in: e.target.value as Sport}); track("riders_filtered", {sport: e.target.value}); }}
        options={Object.entries(SPORTS).map(([value, label]) => ({value, label}))} />
      <Select label="Order" value={by} onChange={(e) => { set({sort: e.target.value}); track("riders_filtered", {order: e.target.value}); }}
        options={[{value: "wins", label: "Most wins"}, {value: "races", label: "Most races"}]} />
    </div>

    {found.length === 0 ? <EmptyState title="Nobody found">No rider matches that. Try part of a surname, or fewer filters.</EmptyState> : <>
      <p className="caption muted" role="status">{found.length === people.length ? `${nf.format(people.length)} riders` : `${nf.format(found.length)} of ${nf.format(people.length)} riders`}</p>
      <StackTable className="rd-all" label="Riders" head={<><StackTh>Rider</StackTh><StackTh>Road</StackTh><StackTh>Cyclocross</StackTh><StackTh>Seasons</StackTh></>}>
        {rows.map((p) => <StackRow key={p.id}>
          <StackCell at="main">{p.href ? <Link to={p.href} className="label gl-stack-open">{p.name}</Link> : <span className="label">{p.name}</span>}
            <div className="caption muted">{p.nation}{p.born && ` · born ${p.born}`}</div></StackCell>
          <StackCell at="more" label="Road">{count(p.road)}</StackCell>
          <StackCell at="more2" label="Cyclocross">{count(p.cx)}</StackCell>
          <StackCell at="end" className="caption muted gl-n">{p.first === p.last ? p.first : `${p.first}–${p.last}`}</StackCell>
        </StackRow>)}
      </StackTable>
      {found.length > shown && <div className="rd-all-more"><Button variant="secondary" onClick={() => setShown(shown + STEP)}>
        Show {Math.min(STEP, found.length - shown)} more</Button></div>}
    </>}

    <p className="caption muted">
      Wins are elite races this site follows, with road stages and overall wins counted separately and team time trials left
      out, so they aren't career totals. Cyclocross seasons are named by the year they end in. Riders with only junior results
      aren't listed, and those who've only raced cyclocross don't have a page yet. Results: UCI DataRide.
    </p>
  </>;
}
