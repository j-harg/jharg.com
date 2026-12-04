import {useEffect, useRef, useState} from "react";
import * as Plot from "@observablehq/plot";
import {dayLabel, seriesVar} from "./format";
import type {EventView} from "./data";
import type {Season, SeriesKey} from "./types";

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export function SeasonTimeline({events, season, series, today}: {
  /** null for a past season: no "today" marker (it would stretch the axis to now) */
  events: EventView[]; season: Season; series: SeriesKey[]; today: string | null;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();

  useEffect(() => {
    const el = ref.current;
    if (!el || !width) return;
    const short = (s: SeriesKey) => season.series[s].short;
    const narrow = width < 560;
    const marginLeft = narrow ? 84 : 110, marginRight = 16;

    // Multi-day races are pills. A two-day weekend is only a few pixels long at season scale, so a pill is
    // drawn at least PILL_MIN px long (centre to centre), centred on the real dates.
    const t = (d: string) => new Date(d).getTime();
    const times = events.flatMap((e) => [t(e.date), t(e.end_date)]).concat(today ? [t(today)] : []);
    const lo = Math.min(...times), hi = Math.max(...times);
    const msPerPx = (hi - lo || 864e5) / Math.max(1, width - marginLeft - marginRight);
    const PILL_MIN = 18;
    const span = (e: EventView): [Date, Date] => {
      const a = t(e.date), b = t(e.end_date), need = PILL_MIN * msPerPx;
      if (b - a >= need) return [new Date(a), new Date(b)];
      const mid = (a + b) / 2;
      return [new Date(mid - need / 2), new Date(mid + need / 2)];
    };
    const multi = events.filter((e) => e.end_date !== e.date);
    const isMulti = (e: EventView) => e.end_date !== e.date;
    const mid = (e: EventView) => new Date((t(e.date) + t(e.end_date)) / 2);

    const chart = Plot.plot({
      width,
      height: (today ? 46 : 32) + 32 * series.length,
      marginLeft, marginRight, marginTop: today ? 26 : 12,
      style: {background: "transparent", color: "var(--ink)", fontSize: "12px"},
      x: {type: "utc", label: null, grid: true, ticks: narrow ? 4 : 8, domain: [new Date(lo), new Date(hi)]},
      y: {domain: series, tickFormat: short, label: null, tickSize: 0},
      marks: [
        // "today" sits in the top margin, above the line, so the line never runs through it
        Plot.ruleX(today ? [new Date(today)] : [], {stroke: "var(--current)", strokeDasharray: "4,3"}),
        Plot.text(today ? [new Date(today)] : [], {x: (d: Date) => d, frameAnchor: "top", lineAnchor: "bottom", dy: -6,
          text: () => "today", fill: "var(--current)", fontWeight: 600}),
        // pills: the series colour, hollowed out with the background for races still to come
        Plot.link(multi, {
          x1: (e: EventView) => span(e)[0], x2: (e: EventView) => span(e)[1], y1: "series", y2: "series",
          stroke: (e: EventView) => seriesVar(e.series), strokeWidth: 14, strokeLinecap: "round",
        }),
        Plot.link(multi.filter((e) => !e.done), {
          x1: (e: EventView) => span(e)[0], x2: (e: EventView) => span(e)[1], y1: "series", y2: "series",
          stroke: "var(--surface-raised)", strokeWidth: 10, strokeLinecap: "round",
        }),
        // one-day races are dots; every race gets a (for pills, invisible) dot to carry its tooltip
        Plot.dot(events, {
          x: (e: EventView) => (isMulti(e) ? mid(e) : new Date(e.date)), y: "series", r: 6, strokeWidth: 2,
          stroke: (e: EventView) => (isMulti(e) ? "none" : seriesVar(e.series)),
          fill: (e: EventView) => (isMulti(e) ? "none" : e.done ? seriesVar(e.series) : "var(--surface-raised)"),
          tip: {textPadding: 8, fontSize: 12, fill: "var(--surface-raised)", stroke: "var(--line-strong)"},
          title: (e: EventView) => `${e.name}\n${dayLabel(e)} · ${e.place}, ${e.country}` +
            (e.winners?.["Elite Women"] ? `\nW: ${e.winners["Elite Women"]}` : "") +
            (e.winners?.["Elite Men"] ? `\nM: ${e.winners["Elite Men"]}` : ""),
        }),
      ],
    });
    el.replaceChildren(chart);
    return () => chart.remove();
  }, [ref, width, events, season, series, today]);

  return <figure className="cx-timeline" style={{margin: 0}}>
    <div ref={ref} aria-label="Season timeline by series" role="img" />
    <figcaption className="caption muted cx-timeline-key">
      {today ? "Filled = completed · hollow = upcoming · " : ""}Pill = a race over more than one day. Hover for details.
    </figcaption>
  </figure>;
}
