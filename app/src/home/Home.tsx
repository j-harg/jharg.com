import {useState} from "react";
import {Link, useNavigate} from "react-router";
import {Badge, Button, Card, Icon, TextField} from "../gridline";
import {useTitle} from "../shell/useTitle";
import {ENERGY_PIECES} from "../domains/energy/pieces";
import {todayIso, useSeason} from "../domains/cx/data";
import {countdown, dayLabel, raceTime} from "../domains/cx/format";
import {currentSeason, editionPath, riderPath, useRoadSeason, useRoadSeasons} from "../domains/road/data";
import {CxRider} from "../lib/RiderLink";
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
        {last.winners?.["Elite Women"] && <>W: <CxRider name={last.winners["Elite Women"]} /></>}
        {last.winners?.["Elite Women"] && last.winners?.["Elite Men"] && " · "}
        {last.winners?.["Elite Men"] && <>M: <CxRider name={last.winners["Elite Men"]} /></>}</>}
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
        <div className="caption muted">{hidden(e!) ? "Result hidden" : e!.winner ? <><Link to={riderPath(e!.winner.id)}>{e!.winner.name}</Link> · {e!.winner.team}</>
          : <><Link to={riderPath(e!.leader!.id)}>{e!.leader!.name}</Link> leads after {e!.raced} of {e!.stages} stages</>}</div>
      </li>)}
    </ul>
    {first && first !== res.data.year && <p className="body-s home-road-more">
      <Link to="/road/races/" className="gl-link tap">Every race since {first}, with each year's winner</Link></p>}
  </>;
}

/** A name goes to /riders/ already searched. The three below have the fullest pages (riders/config/riders.yaml). */
const FULLEST = [["mathieu-van-der-poel-ned-1995", "Mathieu van der Poel"], ["puck-pieterse-ned-2002", "Puck Pieterse"], ["tom-pidcock-gbr-1999", "Tom Pidcock"]];

function RiderSearch() {
  const [name, setName] = useState("");
  const navigate = useNavigate();
  return <>
    <form role="search" className="home-find" onSubmit={(e) => { e.preventDefault(); navigate(`/riders/${name.trim() ? `?q=${encodeURIComponent(name.trim())}` : ""}`); }}>
      <TextField label="Find a rider" placeholder="Name or nation, e.g. GBR" value={name} onChange={(e) => setName(e.target.value)} />
      <Button variant="secondary" type="submit">Find</Button>
    </form>
    <ul className="home-list">{FULLEST.map(([id, who]) => <li key={id}>
      <Link to={`/riders/${id}/`} className="label">{who}</Link>
      <div className="caption muted">Road, cyclocross and mountain bike</div></li>)}</ul>
  </>;
}

export function Home() {
  useTitle("jharg: UK electricity prices, cyclocross and road racing");
  const [energy, cx, road, riders] = SECTIONS;
  return <>
    <header className="home-hero">
      <h1 className="display-l">jharg</h1>
      <p className="body-l lede">
        Personal projects, built in the open. Data-driven pieces on how UK electricity prices are made, a
        cyclocross season tracker that keeps itself up to date, every road season since 2020, stage by stage, and a page for each rider.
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

      <Card eyebrow="Section" title={<Link to={riders.path}>{riders.name}</Link>} subtitle={riders.blurb}
        footer={<Link to={riders.path} className="home-more tap">Every rider, by wins <Icon name="arrow-right" size={16} /></Link>}>
        <RiderSearch />
      </Card>
    </div>
  </>;
}
