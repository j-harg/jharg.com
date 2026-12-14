import {Fragment, useLayoutEffect, useRef} from "react";
import {Icon, Tooltip} from "../../gridline";
import {track} from "../../lib/analytics";
import {openWatchUk, TntWays, WatchUk} from "../../lib/WatchUk";
import {BLANK_THUMB, ShowResult, useSpoilers} from "../../lib/spoilers";
import {editionPath, riderPath} from "./data";
import {HighlightLink, PlayIcon, runtime, youtubeUrl} from "../../gridline/sport";
import {rangeLabel, surname, TERRAIN_LABEL} from "./format";
import type {EditionSummary, Gender, Kind, RoadVideo, RoadVideos, Terrain, Tier, UkWatch} from "./types";

type Classed = {class: string; tier?: Tier};
export const isChamps = (e: Classed) => e.class === "CM" || e.class === "CC";
export const isStage = (e: Classed) => e.class.startsWith("2.");
export const isTeamRace = (e: EditionSummary) => e.stages === 1 && e.types[0] === "ttt";

/** "Leads after 5 of 21 stages": a race under way */
export const underWay = (e: EditionSummary) => `Leads after ${e.raced} of ${e.stages} stages`;

/** The winner as a line: "Tadej Pogačar" with the team (a championship: the nation) under it. */
/** Spoiler hiding (lib/spoilers.tsx): a race's key, and the day of its last result ("now" while it's on) */
export const spoilerKey = (e: {id: string}) => `road:${e.id}`; // id: "tour-de-france/2027"
export const lastResult = (e: EditionSummary) => (e.upcoming ? null : e.under_way ? "now" : e.end);

/** Whether a race's result is hidden for now */
export function useHiddenRace(): (e: EditionSummary) => boolean {
  const sp = useSpoilers();
  return (e) => sp.hidden(spoilerKey(e), lastResult(e));
}

export function Winner({e}: {e: EditionSummary}) {
  const hidden = useHiddenRace();
  if (e.upcoming) return <span className="caption muted">To come</span>;
  if (hidden(e)) return <ShowResult k={spoilerKey(e)} section="road" />;
  if (e.under_way) return e.leader ? <><a href={riderPath(e.leader.id)} className="label">{e.leader.name}</a>
    <div className="caption muted">{underWay(e)}</div></> : <span className="caption muted">Under way</span>;
  if (!e.winner) return null;
  // a one-day team time trial (Vårgårda): the winners are a team
  if (isTeamRace(e)) return <><span className="label">{e.winner.team}</span><div className="caption muted">Team time trial</div></>;
  return <><a href={riderPath(e.winner.id)} className="label">{e.winner.name}</a>
    <div className="caption muted">{isChamps(e) ? e.winner.nation : e.winner.team ?? e.winner.nation}</div></>;
}

/** A stage race's stages as a row of terrain bars and the count; a one-day race's kind */
/** A stage race's stages as a strip of bars coloured by terrain, then how many. mix: hovering it counts them by
 * terrain (the season table). */
export function Stages({e, mix}: {e: EditionSummary; mix?: boolean}) {
  if (isStage(e) && !e.stages) return <span className="caption muted">Route to come</span>;
  if (!isStage(e)) return <span className="caption muted">{isTeamRace(e) ? "Team time trial" : e.types[0] === "itt" ? "Time trial" : "One day"}</span>;
  const strip = <span className="road-stages">
    <span className="road-mini" aria-label={e.types.map((x) => (x ? TERRAIN_LABEL[x] : "Stage")).join(", ")}>
      {e.types.map((x, i) => <span key={i} className={`gs-t-${x ?? "none"}`} />)}
    </span>
    <span className="caption muted">{e.stages}</span></span>;
  return mix ? <RichTip content={<StageMix e={e} />}>{strip}</RichTip> : strip;
}

/** Gridline's Tooltip with a small picture in it, nudged sideways as it opens if it would run off the screen (on a
 * phone the Stages column is near the right edge). below: open under the trigger, from its left. */
function RichTip({content, below, children}: {content: React.ReactNode; below?: boolean; children: React.ReactElement}) {
  const ref = useRef<HTMLSpanElement>(null);
  const fit = () => {
    const body = ref.current?.querySelector<HTMLElement>(".gl-tip-body");
    if (!body) return;
    body.style.translate = "";
    const r = body.getBoundingClientRect(), margin = 20; // clear of the table's own scroll box too
    const shift = r.right > innerWidth - margin ? innerWidth - margin - r.right : r.left < margin ? margin - r.left : 0;
    if (shift) body.style.translate = `${Math.round(shift)}px 0`;
  };
  return <span ref={ref} className={`road-tip-rich${below ? " road-tip-below" : ""}`} onPointerEnter={fit} onFocus={fit}>
    <Tooltip content={content}>{children}</Tooltip>
  </span>;
}

const TERRAINS = Object.keys(TERRAIN_LABEL) as Terrain[];

/** A race's stages counted by terrain: the season table's tooltip on each strip */
function StageMix({e}: {e: EditionSummary}) {
  const n = (t: Terrain | null) => e.types.filter((x) => x === t).length;
  const rows = [...TERRAINS.map((t) => [t, TERRAIN_LABEL[t], n(t)] as const), [null, "Terrain not known", n(null)] as const]
    .filter(([, , c]) => c > 0);
  return <span className="road-key">
    <span className="road-key-title">{e.name} · {e.stages} stages</span>
    <span className="road-mix">{rows.map(([t, label, c]) => <Fragment key={label}>
      <span className={`gs-swatch gs-t-${t ?? "none"}`} /><span>{label}</span><span className="road-mix-n">{c}</span>
    </Fragment>)}</span>
  </span>;
}

/** The Stages header's key: one of the season's races drawn larger and labelled (stage 1 to stage n, left to right,
 * and the count), then every terrain colour. The bracket's ends sit on the first and last bars' centres. */
export function StagesKey({example}: {example?: EditionSummary}) {
  const body = <span className="road-key">
    {example && <>
      <span className="road-key-title muted">{example.name}, for example</span>
      <span className="road-key-eg">
        <span className="road-key-strip">{example.types.map((x, i) => <span key={i} className={`gs-t-${x ?? "none"}`} />)}</span>
        <span className="road-key-n">{example.stages}</span>
        <span className="road-key-bracket" />
        <span className="road-key-ends"><span>Stage 1</span><span>Stage {example.stages}</span></span>
        <span className="road-key-unit">stages</span>
      </span>
    </>}
    <span className="road-key-terrain">{TERRAINS.map((t) => <span key={t}><span className={`gs-swatch gs-t-${t}`} />{TERRAIN_LABEL[t]}</span>)}</span>
  </span>;
  return <RichTip content={body} below>
    <button type="button" className="road-info" aria-label="How to read the Stages column"><Icon name="info" size={14} /></button>
  </RichTip>;
}

/** A race's dates: "2–25 Jul"; a championship event whose day isn't set yet says so */
export function Dates({e}: {e: EditionSummary}) {
  return <>{rangeLabel(e.start, e.end)}{e.day_tbc && <div className="caption muted">Day to be set</div>}</>;
}

export const JERSEY_KINDS: Exclude<Kind, "gc">[] = ["points", "mountains", "youth"];

export function Jerseys({e}: {e: EditionSummary}) {
  const hidden = useHiddenRace();
  const ks = JERSEY_KINDS.filter((k) => e.leaders[k]);
  if (!ks.length || hidden(e)) return null;
  return <ul className="road-season-jerseys">
    {ks.map((k) => <li key={k} title={`${e.jerseys[k]?.name ?? k}: ${e.leaders[k]!.name}`}>
      <span className={`gs-jersey gs-j-${e.jerseys[k]?.colour ?? "none"}`} role="img" aria-label={e.jerseys[k]?.name ?? k} />
      <a href={riderPath(e.leaders[k]!.id)} className="caption">{surname(e.leaders[k]!.name)}</a>
    </li>)}
  </ul>;
}

export type Sort = "all" | "stage" | "oneday" | "classics" | "champs";
export const RACE_FILTERS: {value: Sort; label: string}[] = [{value: "all", label: "All"}, {value: "stage", label: "Stage races"},
  {value: "oneday", label: "One-day"}, {value: "classics", label: "Classics"}, {value: "champs", label: "Championships"}];

/** Publishes the sticky toolbar's height as --road-toolbar-height, so the table header can stick just below it
 * (as /cx/'s season page does). */
export function useStickyToolbar(ready: boolean) {
  const section = useRef<HTMLElement>(null), bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const s = section.current, b = bar.current;
    if (!s || !b) return;
    const ro = new ResizeObserver(() => s.style.setProperty("--road-toolbar-height", `${b.offsetHeight}px`));
    ro.observe(b);
    return () => ro.disconnect();
  }, [ready]);
  return {section, bar};
}

export const SORTS: Record<Sort, (e: Classed) => boolean> = {
  all: () => true, stage: isStage, oneday: (e) => e.class.startsWith("1."), classics: (e) => !!e.tier, champs: isChamps,
};
export const GENDERS: {value: Gender; label: string}[] = [{value: "men", label: "Men"}, {value: "women", label: "Women"}];

const KIND_TEXT = {highlights: "highlights", final_km: "final kilometres"} as const;

/** "Race highlights" / "Stage 5 highlights" / "Final kilometres" */
export const videoLabel = (v: RoadVideo, stage: string | null) =>
  stage ? `${stage} ${KIND_TEXT[v.kind]}` : v.kind === "highlights" ? "Race highlights" : "Final kilometres";

const opened = (race: string, stage: number | null, v: RoadVideo, channel: string | undefined, from: string) =>
  track("video_opened", {race, stage: stage ?? undefined, channel, kind: v.kind, from});

/** The video as a card with its thumbnail and length: a stage page's or one-day race's "watch this". blank: no
 * thumbnail (YouTube's often shows the winner), for a result that's hidden */
export function VideoCard({v, channels, race, stage, label, blank}: {v: RoadVideo; channels: Record<string, string>; race: string;
  stage: number | null; label: string | null; blank?: boolean}) {
  const channel = v.channel ? channels[v.channel] : undefined;
  return <HighlightLink id={v.id} seconds={v.s} overline="Watch" title={videoLabel(v, label)} thumb={blank ? BLANK_THUMB : undefined}
    caption={`${channel ? `${channel} · ` : ""}YouTube ↗`} onOpen={() => opened(race, stage, v, channel, "card")} />;
}

/** The season table's Watch cell: a one-day race's video, or how many of a stage race's stages have one (to its page) */
export function WatchCell({e, year, videos}: {e: EditionSummary; year: number; videos: RoadVideos}) {
  const got = videos.races[e.race];
  if (!got || e.upcoming) return null;
  if (!isStage(e)) {
    const v = got["1"];
    if (!v) return null;
    return <a className="road-pill" href={youtubeUrl(v.id)} target="_blank" rel="noopener"
      title={`${videoLabel(v, null)}${v.channel ? ` (${videos.channels[v.channel]})` : ""}`}
      onClick={() => opened(e.race, null, v, v.channel ? videos.channels[v.channel] : undefined, "season_table")}>
      <PlayIcon />{v.s != null ? runtime(v.s) : "Watch"}</a>;
  }
  const n = Object.keys(got).length;
  return <a className="road-pill" href={editionPath(e.race, year)} title="Highlights of each stage, on the race's page">
    <PlayIcon />{n === e.stages ? `${n} stages` : `${n} of ${e.stages}`}</a>;
}

/** "In the UK: TNT Sports & HBO Max (check listings) · how to watch", for a race to come or under way */
export function WatchLine({uk}: {uk: UkWatch}) {
  return <p className="body-s road-watch"><Icon name="info" size={16} />
    <span>In the UK: {uk.where}{uk.confidence === "likely" && " (check listings)"}{uk.free && `; ${uk.free}`}
      {uk.where.includes("TNT") && <> · <a className="tap" href="#watch-uk" onClick={openWatchUk}>how to watch</a></>}</span></p>;
}

/** The road pages' "Watching in the UK" */
export function RoadWatchUk() {
  return <WatchUk section="road">
    <p>TNT Sports shows the Grand Tours and most of the men's and women's WorldTour live. There are two ways to get it:</p>
    <TntWays />
    <p>Some races are live only on HBO Max, with highlights on the TV channels later, so check TNT's schedule that
      week. Free to watch: daily highlights of the Tour de France, and highlights of the Giro and the Vuelta, on
      Channel 5; the Tour of Britain Women live on ITV4 and ITVX; some of the World Championships on the BBC. Some
      smaller women's races may not be shown in the UK. Prices as of December 2026.</p>
  </WatchUk>;
}
