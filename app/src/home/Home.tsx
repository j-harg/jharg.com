import {Link} from "react-router";
import {Badge, Card, Icon} from "../gridline";
import {useTitle} from "../shell/useTitle";
import {ENERGY_PIECES} from "../domains/energy/pieces";
import {todayIso, useSeason} from "../domains/cx/data";
import {countdown, dayLabel, raceTime} from "../domains/cx/format";
import {currentSeason, editionPath, useRoadSeason, useRoadSeasons} from "../domains/road/data";
import {useSpoilers} from "../lib/spoilers";
import {SECTIONS} from "../sections";
import "./home.css";

function CxSnapshot() {
  const {season, events} = useSeason();
  const sp = useSpoilers();
  if (!season) return <p className="body-s muted">Loading the season…</p>;
  const today = todayIso();
  const next = events.find((e) => !e.done && e.confirmed);
  const last = [...events].reverse().find((e) => e.done && e.results);
  return <div className="home-snap">
    {next && <div>
      <div className="overline muted">Next race · {countdown(next, today)}</div>
      <div className="label">{next.name}</div>
      <div className="caption muted">
        {dayLabel(next)} · W {raceTime(next, "Elite Women") ?? "TBC"} · M {raceTime(next, "Elite Men") ?? "TBC"} (UK)
      </div>
    </div>}
    {last && <div>
      <div className="overline muted">Latest results</div>
      <Link to={last.results!.page} className="label">{last.name}</Link>
      <div className="caption muted">
        {sp.hidden(`cx:${last.id}`, last.date) ? "Result hidden" : <>
        {last.winners?.["Elite Women"] && `W: ${last.winners["Elite Women"]}`}
        {last.winners?.["Elite Women"] && last.winners?.["Elite Men"] && " · "}
        {last.winners?.["Elite Men"] && `M: ${last.winners["Elite Men"]}`}</>}
      </div>
    </div>}
  </div>;
}

/** The season's Grand Tours (and their women's counterparts) with their winners. */
const BIG = ["giro-d-italia", "tour-de-france", "vuelta-a-espana", "giro-d-italia-women", "tour-de-france-femmes", "la-vuelta-femenina"];

function RoadSnapshot() {
  const index = useRoadSeasons();
  const res = useRoadSeason(index ? currentSeason(index) ?? null : null);
  const sp = useSpoilers();
  const hidden = (e: {id: string; end: string; under_way?: boolean}) => sp.hidden(`road:${e.id}`, e.under_way ? "now" : e.end);
  if (res.status !== "ready") return <p className="body-s muted">Loading the season…</p>;
  const eds = BIG.map((id) => res.data.editions.find((e) => e.race === id)).filter((e) => e?.winner || e?.leader);
  const first = index!.seasons[index!.seasons.length - 1]?.year;
  return <>
    <div className="overline muted">The {res.data.year} Grand Tours</div>
    <ul className="home-list">
      {eds.map((e) => <li key={e!.id}>
        <Link to={editionPath(e!.race, res.data.year)} className="label">{e!.name}</Link>
        <div className="caption muted">{hidden(e!) ? "Result hidden" : e!.winner ? `${e!.winner.name} · ${e!.winner.team}` : `${e!.leader!.name} leads after ${e!.raced} of ${e!.stages} stages`}</div>
      </li>)}
    </ul>
    {first && first !== res.data.year && <p className="body-s home-road-more">
      <Link to="/road/races/" className="gl-link tap">Every race since {first}, with each year's winner</Link></p>}
  </>;
}

export function Home() {
  useTitle("jharg: UK electricity prices, cyclocross and road racing");
  const [energy, cx, road] = SECTIONS;
  return <>
    <header className="home-hero">
      <h1 className="display-l">jharg</h1>
      <p className="body-l lede">
        Personal projects, built in the open. Data-driven pieces on how UK electricity prices are made, a
        cyclocross season tracker that keeps itself up to date, and every road season since 2020, stage by stage.
      </p>
    </header>

    <div className="home-sections">
      <Card eyebrow="Section" title={<Link to={energy.path}>{energy.name}</Link>} subtitle={energy.blurb}
        footer={<Link to={energy.path} className="home-more tap">All energy pieces <Icon name="arrow-right" size={16} /></Link>}>
        <ul className="home-list">
          {ENERGY_PIECES.map((p) => <li key={p.path}>
            <a href={p.path} className="label">{p.title}</a>
            <div className="caption muted">{p.summary}</div>
          </li>)}
        </ul>
      </Card>

      <Card eyebrow="Section" title={<Link to={cx.path}>{cx.name}</Link>} subtitle={cx.blurb}
        actions={<Badge tone="live">Live season</Badge>}
        footer={<Link to={cx.path} className="home-more tap">Season calendar, results and videos <Icon name="arrow-right" size={16} /></Link>}>
        <CxSnapshot />
      </Card>

      <Card eyebrow="Section" title={<Link to={road.path}>{road.name}</Link>} subtitle={road.blurb}
        footer={<Link to={road.path} className="home-more tap">The latest season, and every one since 2020 <Icon name="arrow-right" size={16} /></Link>}>
        <RoadSnapshot />
      </Card>
    </div>
  </>;
}
