import {useState} from "react";
import {Breadcrumbs, EmptyState, SegmentedControl} from "../../gridline";
import {PageLoading} from "../../lib/PageLoading";
import {track} from "../../lib/analytics";
import {useTitle} from "../../shell/useTitle";
import {editionPath, racePath, useAllRoadSeasons} from "./data";
import {raceKind, shortDate, surname} from "./format";
import {GENDERS, isTeamRace, RACE_FILTERS, type Sort, SORTS, useHiddenRace, useStickyToolbar} from "./parts";
import {RaceMark} from "./RoadTimeline";
import type {EditionSummary, Gender} from "./types";
import "./road.css";

interface Row { race: string; latest: EditionSummary; by: Map<number, EditionSummary> }

/** /road/races/: every race in every season, a row each, with the winner of each year. */
export function RacesPage() {
  const all = useAllRoadSeasons();
  const [gender, setGender] = useState<"all" | Gender>("all");
  const [sort, setSort] = useState<Sort>("all");
  const toolbar = useStickyToolbar(Array.isArray(all));
  const hidden = useHiddenRace();
  useTitle("Every road race");

  if (all === "error") return <EmptyState title="Couldn't load the seasons">Try again later. <a href="/road/">The latest season</a>.</EmptyState>;
  if (!all) return <PageLoading />;

  const years = all.map((s) => s.year); // newest first
  const rows = new Map<string, Row>();
  for (const s of all) {
    for (const e of s.editions) {
      const r = rows.get(e.race) ?? {race: e.race, latest: e, by: new Map()};
      r.by.set(s.year, e);
      rows.set(e.race, r);
    }
  }
  // in calendar order, by the day of the year of the race's latest edition
  const day = (e: EditionSummary) => e.start.slice(5);
  const list = [...rows.values()]
    .filter((r) => (gender === "all" || r.latest.gender === gender) && SORTS[sort](r.latest))
    .sort((a, b) => day(a.latest).localeCompare(day(b.latest)) || a.latest.gender.localeCompare(b.latest.gender));
  let month = "";

  return <>
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Road", href: "/road/"}, {label: "Races"}]} />
      <h1 className="display-l">Every race</h1>
      <p className="body-l lede">Every men's and women's WorldTour race and championship from {years[years.length - 1]} to
        {" "}{years[0]}, and who won each year. A blank year: the race wasn't held, or wasn't in the WorldTour; a date: it's still to come.</p>
    </div>

    <section className="road-season" ref={toolbar.section}>
      <div className="road-toolbar" ref={toolbar.bar}>
        <div className="road-control"><span className="caption muted">Riders</span>
          <SegmentedControl label="Riders" value={gender} options={[{value: "all", label: "All"}, ...GENDERS]}
            onChange={(v) => { setGender(v as "all" | Gender); track("road_races_filtered", {gender: v, races: sort}); }} />
        </div>
        <div className="road-control"><span className="caption muted">Races</span>
          <SegmentedControl label="Races" value={sort} options={RACE_FILTERS}
            onChange={(v) => { setSort(v as Sort); track("road_races_filtered", {gender, races: v}); }} />
        </div>
      </div>

      {list.length === 0 ? <p className="body muted">No races match these filters.</p> : <div className="gl-table-wrap road-grid-wrap">
        <table className="gl-table road-table road-grid">
          <thead><tr><th scope="col">Race</th>
            {years.map((y) => <th key={y} scope="col"><a href={`/road/${y}/`} className="road-quiet">{y}</a></th>)}</tr></thead>
          <tbody>
            {list.flatMap((r) => {
              const m = new Date(`2000-${day(r.latest)}T00:00:00Z`).toLocaleDateString("en-GB", {month: "long", timeZone: "UTC"});
              const head = m !== month ? [<tr key={`m-${m}`} className="road-month"><td className="overline">{m}</td>
                <td colSpan={years.length} /></tr>] : [];
              month = m;
              return [...head, <tr key={r.race}>
                <th scope="row"><span className="road-race-name"><RaceMark e={r.latest} /><a href={racePath(r.race)} className="label">{r.latest.name}</a></span>
                  <div className="caption muted">{gender === "all" ? `${r.latest.gender === "men" ? "Men" : "Women"} · ` : ""}{raceKind(r.latest)}</div></th>
                {years.map((y) => {
                  const e = r.by.get(y);
                  return <td key={y}>{e && hidden(e)
                    ? <a href={editionPath(r.race, y)} className="muted" title={`${e.name} ${y}: result hidden`}>Hidden</a>
                    : e?.winner
                    ? <a href={editionPath(r.race, y)} title={`${e.name} ${y}: ${isTeamRace(e) ? e.winner.team : `${e.winner.name} (${e.winner.team ?? e.winner.nation})`}`}>
                      {isTeamRace(e) ? e.winner.team : surname(e.winner.name)}</a>
                    : e?.upcoming ? <a href={editionPath(r.race, y)} className="muted" title={`${e.name} ${y}: still to come`}>{shortDate(e.start)}</a>
                    : e?.under_way ? <a href={editionPath(r.race, y)} className="muted" title={`${e.name} ${y}: under way${e.leader ? `, ${e.leader.name} leads` : ""}`}>On now</a>
                    : e ? <a href={editionPath(r.race, y)} className="muted">–</a> : null}</td>;
                })}
              </tr>];
            })}
          </tbody>
        </table>
      </div>}
    </section>
    <p className="caption muted road-sources">Results from UCI DataRide; dates and class from the UCI calendar; stage
      routes and terrain from Wikipedia. Each race's page links to its sources.</p>
  </>;
}
