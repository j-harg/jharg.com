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

/** One mark on the timeline: a race, or several national championships held the same weekend. */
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
  const [ref, width] = useWidth<HTMLDivElement>();

  useEffect(() => {
    const el = ref.current;
    if (!el || !width) return;
    const short = (s: SeriesKey) => season.series[s].short;
    const narrow = width < 560;
    const marginLeft = narrow ? 84 : 110, marginRight = 16;
    const data = marks(events);

    // Multi-day races are pills. A two-day weekend is only a few pixels long at season scale, so a pill is
    // drawn at least PILL_MIN px long (centre to centre), centred on the real dates.
    const t = (d: string) => new Date(d).getTime();
    const times = events.flatMap((e) => [t(e.date), t(e.end_date)]).concat(today ? [t(today)] : []);
    const lo = Math.min(...times), hi = Math.max(...times);
    const msPerPx = (hi - lo || DAY) / Math.max(1, width - marginLeft - marginRight);
    const PILL_MIN = 18;
    const span = (m: Mark): [Date, Date] => {
      const a = t(m.date), b = t(m.end_date), need = PILL_MIN * msPerPx;
      if (b - a >= need) return [new Date(a), new Date(b)];
      const mid = (a + b) / 2;
      return [new Date(mid - need / 2), new Date(mid + need / 2)];
    };
    const mid = (m: Mark) => new Date((t(m.date) + t(m.end_date)) / 2);

    // Dots and pills, drawn by hand so each gets a ring of the card's colour right under it (in date order):
    // marks that overlap, like two races a day apart, still read as separate shapes when filled.
    const SVG = "http://www.w3.org/2000/svg";
    const BG = "var(--surface-raised)";
    const races: Plot.Markish = (_index, scales) => {
      const x = scales.x!, y = scales.y!;
      const g = document.createElementNS(SVG, "g");
      const add = (tag: string, attrs: Record<string, string | number>) => {
        const n = document.createElementNS(SVG, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
        g.appendChild(n);
      };
      for (const m of data) {
        const cy = y(m.series) as number, colour = seriesVar(m.series);
        if (m.pill) {
          const [a, b] = span(m).map((d) => x(d) as number);
          const line = {x1: a, x2: b, y1: cy, y2: cy, "stroke-linecap": "round"};
          add("line", {...line, stroke: BG, "stroke-width": 18});
          add("line", {...line, stroke: colour, "stroke-width": 14});
          if (!m.done) add("line", {...line, stroke: BG, "stroke-width": 10});
          if (m.count > 1) {
            add("text", {x: (a + b) / 2, y: cy, dy: "0.35em", "text-anchor": "middle", "font-size": 9,
              "font-weight": 700, fill: m.done ? BG : colour});
            g.lastChild!.textContent = String(m.count);
          }
        } else {
          const cx = x(new Date(m.date)) as number;
          add("circle", {cx, cy, r: 9, fill: BG});
          add("circle", {cx, cy, r: 6, fill: m.done ? colour : BG, stroke: colour, "stroke-width": 2});
        }
      }
      return g;
    };

    const chart = Plot.plot({
      width,
      height: (today ? 46 : 32) + 32 * series.length,
      marginLeft, marginRight, marginTop: today ? 26 : 12,
      style: {background: "transparent", color: "var(--ink)", fontSize: "12px"},
      x: {type: "utc", label: null, grid: true, ticks: narrow ? 4 : 8, domain: [new Date(lo), new Date(hi)]},
      y: {type: "point", domain: series, tickFormat: short, label: null, tickSize: 0},
      marks: [
        // "today" sits in the top margin, above the line, so the line never runs through it
        Plot.ruleX(today ? [new Date(today)] : [], {stroke: "var(--current)", strokeDasharray: "4,3"}),
        Plot.text(today ? [new Date(today)] : [], {x: (d: Date) => d, frameAnchor: "top", lineAnchor: "bottom", dy: -6,
          text: () => "today", fill: "var(--current)", fontWeight: 600}),
        races,
        // invisible dots that carry the tooltips
        Plot.dot(data, {
          x: (m: Mark) => (m.pill ? mid(m) : new Date(m.date)), y: "series", r: 8, stroke: "none", fill: "none",
          tip: {textPadding: 8, fontSize: 12, lineWidth: 30, fill: BG, stroke: "var(--line-strong)"},
          title: (m: Mark) => m.title,
        }),
      ],
    });
    el.replaceChildren(chart);
    return () => chart.remove();
  }, [ref, width, events, season, series, today]);

  return <figure className="cx-timeline" style={{margin: 0}}>
    <div ref={ref} aria-label="Season timeline by series" role="img" />
    <figcaption className="caption muted cx-timeline-key">
      {today ? "Filled = completed · hollow = upcoming · " : ""}Pill = a race over more than one day; a number = that
      many national championships the same weekend. Hover for details.
    </figcaption>
  </figure>;
}
