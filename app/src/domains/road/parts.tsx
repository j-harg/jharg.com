import {useLayoutEffect, useRef} from "react";
import {riderPath} from "./data";
import {rangeLabel, surname, TERRAIN_LABEL} from "./format";
import type {EditionSummary, Gender, Kind, Tier} from "./types";

type Classed = {class: string; tier?: Tier};
export const isChamps = (e: Classed) => e.class === "CM" || e.class === "CC";
export const isStage = (e: Classed) => e.class.startsWith("2.");
export const isTeamRace = (e: EditionSummary) => e.stages === 1 && e.types[0] === "ttt";

/** The winner as a line: "Tadej Pogačar" with the team (a championship: the nation) under it. */
export function Winner({e}: {e: EditionSummary}) {
  if (e.upcoming) return <span className="caption muted">To come</span>;
  if (!e.winner) return null;
  // a one-day team time trial (Vårgårda): the winners are a team
  if (isTeamRace(e)) return <><span className="label">{e.winner.team}</span><div className="caption muted">Team time trial</div></>;
  return <><a href={riderPath(e.winner.id)} className="label">{e.winner.name}</a>
    <div className="caption muted">{isChamps(e) ? e.winner.nation : e.winner.team ?? e.winner.nation}</div></>;
}

/** A stage race's stages as a row of terrain bars and the count; a one-day race's kind */
export function Stages({e}: {e: EditionSummary}) {
  if (isStage(e) && !e.stages) return <span className="caption muted">Route to come</span>;
  if (!isStage(e)) return <span className="caption muted">{isTeamRace(e) ? "Team time trial" : e.types[0] === "itt" ? "Time trial" : "One day"}</span>;
  return <>
    <span className="road-mini" aria-label={e.types.map((x) => (x ? TERRAIN_LABEL[x] : "Stage")).join(", ")}>
      {e.types.map((x, i) => <span key={i} className={`road-t-${x ?? "none"}`} />)}
    </span>
    <span className="caption muted"> {e.stages}</span></>;
}

/** A race's dates: "2–25 Jul"; a championship event whose day isn't set yet says so */
export function Dates({e}: {e: EditionSummary}) {
  return <>{rangeLabel(e.start, e.end)}{e.day_tbc && <div className="caption muted">Day to be set</div>}</>;
}

export const JERSEY_KINDS: Exclude<Kind, "gc">[] = ["points", "mountains", "youth"];

export function Jerseys({e}: {e: EditionSummary}) {
  const ks = JERSEY_KINDS.filter((k) => e.leaders[k]);
  if (!ks.length) return null;
  return <ul className="road-season-jerseys">
    {ks.map((k) => <li key={k} title={`${e.jerseys[k]?.name ?? k}: ${e.leaders[k]!.name}`}>
      <span className={`road-jersey road-j-${e.jerseys[k]?.colour ?? "none"}`} role="img" aria-label={e.jerseys[k]?.name ?? k} />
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
