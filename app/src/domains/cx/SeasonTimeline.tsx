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
    const chart = Plot.plot({
      width,
      height: 40 + 32 * series.length,
      marginLeft: narrow ? 84 : 110,
      style: {background: "transparent", color: "var(--ink)", fontSize: "12px"},
      x: {type: "utc", label: null, grid: true, ticks: narrow ? 4 : 8},
      y: {domain: series, tickFormat: short, label: null, tickSize: 0},
      marks: [
        Plot.ruleX(today ? [new Date(today)] : [], {stroke: "var(--current)", strokeDasharray: "4,3"}),
        Plot.text(today ? [new Date(today)] : [], {x: (d: Date) => d, frameAnchor: "top", text: () => "today", dy: -4, fill: "var(--current)", fontWeight: 600}),
        Plot.link(events.filter((e) => e.end_date !== e.date), {
          x1: (e: EventView) => new Date(e.date), x2: (e: EventView) => new Date(e.end_date), y1: "series", y2: "series",
          stroke: (e: EventView) => seriesVar(e.series), strokeWidth: 6, strokeLinecap: "round",
        }),
        Plot.dot(events, {
          x: (e: EventView) => new Date(e.date), y: "series", r: 6, strokeWidth: 2,
          stroke: (e: EventView) => seriesVar(e.series),
          fill: (e: EventView) => (e.done ? seriesVar(e.series) : "var(--surface-raised)"),
          tip: {textPadding: 8, fontSize: 12},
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
      {today ? "Filled dot = completed · hollow = upcoming · " : ""}Bar = multi-day event. Hover a dot for details.
    </figcaption>
  </figure>;
}
