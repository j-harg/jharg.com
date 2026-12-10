import {useMemo} from "react";
import {SeasonTimeline as Timeline, type TimelineItem} from "../../gridline/sport";
import {Hint} from "../../lib/Hint";
import {dayLabel, seriesVar} from "./format";
import type {EventView} from "./data";
import type {Season, SeriesKey} from "./types";

/** One race, or several national championships held the same weekend. */
interface Mark {
  series: SeriesKey; date: string; end_date: string; done: boolean;
  pill: boolean; count: number; title: string;
}

const NATIONALS = / National Championships$/;
const DAY = 864e5;

function raceTitle(e: EventView) {
  return `${e.name}\n${dayLabel(e)} · ${e.place}, ${e.country}` +
    (e.winners?.["Elite Women"] ? `\nW: ${e.winners["Elite Women"]}` : "") +
    (e.winners?.["Elite Men"] ? `\nM: ${e.winners["Elite Men"]}` : "");
}

const sameDays = (g: EventView[]) => g.every((e) => e.date === g[0].date && e.end_date === g[0].end_date);

/** National championships mostly share one January weekend, so they'd sit on top of each other: draw each
    weekend's as one pill with a count, and list every country in its tooltip. */
function marks(events: EventView[]): Mark[] {
  const one = (e: EventView): Mark => ({series: e.series, date: e.date, end_date: e.end_date, done: e.done,
    pill: e.end_date !== e.date, count: 1, title: raceTitle(e)});
  const nationals = events.filter((e) => e.series === "champs" && NATIONALS.test(e.name))
    .sort((a, b) => a.date.localeCompare(b.date));
  const groups: EventView[][] = [];
  for (const e of nationals) {
    const g = groups.at(-1);
    const end = g && Math.max(...g.map((x) => new Date(x.end_date).getTime()));
    if (g && end !== undefined && new Date(e.date).getTime() <= end + DAY) g.push(e);
    else groups.push([e]);
  }
  const merged = groups.map((g): Mark => g.length === 1 ? one(g[0]) : {
    series: "champs",
    date: g.map((e) => e.date).sort()[0], end_date: g.map((e) => e.end_date).sort().at(-1)!,
    done: g.every((e) => e.done), pill: true, count: g.length,
    // the dates once in the heading when they're all the same, else on each country's line
    title: (sameDays(g) ? `National championships · ${dayLabel(g[0])}\n` : "National championships\n") + g.map((e) =>
      [e.name.replace(NATIONALS, ""), sameDays(g) ? null : dayLabel(e), e.place === "TBC" ? "venue TBC" : e.place]
        .filter(Boolean).join(" · ") +
      (e.winners?.["Elite Women"] ? `\n  W: ${e.winners["Elite Women"]}` : "") +
      (e.winners?.["Elite Men"] ? `\n  M: ${e.winners["Elite Men"]}` : "")).join("\n"),
  });
  return [...events.filter((e) => !nationals.includes(e)).map(one), ...merged]
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function SeasonTimeline({events, season, series, today}: {
  /** null for a past season: no "today" marker (it would stretch the axis to now) */
  events: EventView[]; season: Season; series: SeriesKey[]; today: string | null;
}) {
  const rows = useMemo(() => series.map((s) => ({key: s, label: season.series[s].short})), [series, season]);
  // a weekend is only a few pixels long at season scale: drawn at least 30px, centred on its days
  const items = useMemo(() => marks(events).map((m): TimelineItem => ({start: m.date, end: m.end_date, row: m.series,
    shape: m.pill ? "pill" : "dot", colour: seriesVar(m.series), hollow: !m.done,
    labels: m.count > 1 ? [String(m.count)] : undefined, tip: m.title})), [events]);
  return <Timeline items={items} rows={rows} today={today} pillMin={30} labelWidth={LABEL_WIDTH}
    label="Season timeline by series">
    {today ? "Filled = completed · hollow = upcoming · " : ""}Pill = a race over more than one day; a number = that
    many national championships the same weekend. <Hint mouse="Hover for details." touch="Tap one for details." />
  </Timeline>;
}

const LABEL_WIDTH: [number, number] = [110, 98];
