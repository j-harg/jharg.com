import {useCallback, useMemo} from "react";
import {useNavigate} from "react-router";
import {SeasonTimeline, type TimelineItem} from "../../gridline/sport";
import {Hint} from "../../lib/Hint";
import {editionPath} from "./data";
import {rangeLabel} from "./format";
import {useHiddenRace} from "./parts";
import type {EditionSummary, Gender, Tier} from "./types";

/** Only the Grand Tours get a label: the name when their pill has room for it, else the initial */
const SHORT: Record<string, string> = {
  "giro-d-italia": "Giro", "tour-de-france": "Tour", "vuelta-a-espana": "Vuelta",
  "giro-d-italia-women": "Giro", "tour-de-france-femmes": "Tour", "la-vuelta-femenina": "Vuelta",
};
type Classed = {class: string; tier?: Tier};
const isChamps = (e: Classed) => e.class === "CM" || e.class === "CC";
const isStage = (e: Classed) => e.class.startsWith("2.");
const colour = (e: EditionSummary) =>
  isChamps(e) ? "var(--current)" : e.tier ? "var(--tier-classic)" : isStage(e) ? "var(--ink-muted)" : "var(--ink)";
/** The mark a race gets, on the timeline and beside its name in the table */
const markOf = (e: Classed) =>
  isChamps(e) ? "champs" : e.tier === "monument" ? "monument" : e.tier ? "classic" : isStage(e) ? "stage" : "day";

/** A race's timeline mark as a small inline shape, for the table (as /cx/ puts a series dot beside a race) */
export function RaceMark({e}: {e: Classed}) {
  return <i className={`road-mark road-mark-${markOf(e)}`} aria-hidden="true" />;
}

function tip(e: EditionSummary, hidden: boolean) {
  return `${e.name}${e.tier ? ` (${e.tier === "monument" ? "Monument" : "classic"})` : ""}\n${rangeLabel(e.start, e.end)}` +
    (e.day_tbc ? " (day to be set)" : "") + (isStage(e) && e.stages ? ` · ${e.stages} stages` : "") +
    (hidden ? "\nResult hidden" : e.winner ? `\nWon by ${e.stages === 1 && e.types[0] === "ttt" ? e.winner.team : e.winner.name}` : e.under_way ? `\nUnder way${e.leader ? `: ${e.leader.name} leads` : ""}` : e.upcoming ? "\nTo come" : "");
}

/** The season on one time axis, drawn like /cx/'s: a row per gender (races that overlap get lanes), stage races
 * as pills and one-day races as dots. Hover (or tap) for a race's name, dates and winner; click (or tap again) to open it. */
export function RoadTimeline({eds, year, genders}: {eds: EditionSummary[]; year: number; genders: Gender[]}) {
  const navigate = useNavigate();
  const hidden = useHiddenRace();
  const rows = useMemo(() => genders.map((g) => ({key: g, label: g === "men" ? "Men" : "Women"})), [genders]);
  const items = useMemo(() => eds.map((e): TimelineItem<EditionSummary> => {
    const kind = markOf(e), label = SHORT[e.race];
    // a Grand Tour's name when its pill has room, else its initial (G, T, V)
    return {start: e.start, end: e.end, row: e.gender, shape: kind === "stage" ? "pill" : "dot", colour: colour(e),
      hollow: kind === "classic", big: kind === "monument", labels: label ? [label, label[0]] : undefined, tip: tip(e, hidden(e)), data: e};
  }), [eds, hidden]);
  const open = useCallback((e?: EditionSummary) => { if (e) navigate(editionPath(e.race, year)); }, [navigate, year]);
  // today, when it falls in the season: races to its right are still to come
  const now = new Date(), today = now.toISOString().slice(0, 10);
  const inSeason = eds.length > 0 && eds.some((e) => e.start <= today) && eds.some((e) => e.end >= today);

  return <SeasonTimeline items={items} rows={rows} lanes today={inSeason ? today : null} todayColour="var(--ink-muted)"
    onPick={open} label="Season timeline: every race by date, men's and women's" className="road-timeline">
    <span><i className="road-mark road-mark-stage" /> Stage race</span>
    <span><i className="road-mark road-mark-day" /> One-day race</span>
    <span><i className="road-mark road-mark-monument" /> Monument</span>
    <span><i className="road-mark road-mark-classic" /> Classic</span>
    <span><i className="road-mark road-mark-champs" /> Championships</span>
    <span><Hint mouse="Hover for details; click to open a race. Every race is also in the table below."
      touch="Tap a race for details; tap again to open it. Every race is also in the table below." /></span>
  </SeasonTimeline>;
}
