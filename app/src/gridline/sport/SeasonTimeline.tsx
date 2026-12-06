import {useEffect, useRef, useState, type ReactNode} from "react";
import * as Plot from "@observablehq/plot";

/** One mark on the timeline: a race (or a group of races drawn as one) */
export interface TimelineItem<T = unknown> {
  /** ISO dates, both inclusive */
  start: string; end: string;
  /** the key of the row it sits on */
  row: string;
  /** a pill spans its days; a dot sits on the middle of them */
  shape: "pill" | "dot";
  colour: string;
  /** solid (the default), or hollow: a ring, or a pill's outline */
  hollow?: boolean;
  /** a dot a size up, for the races that matter most */
  big?: boolean;
  /** text inside a pill: the first of these that fits (so longest first, e.g. ["Giro", "G"]) */
  labels?: string[];
  /** the tooltip, lines split by \n */
  tip: string;
  /** what onPick gets back */
  data?: T;
}

export interface TimelineRow { key: string; label: string }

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

const DAY = 864e5;
const SVG = "http://www.w3.org/2000/svg";
/** each mark gets a ring of the card's colour right under it, so marks that touch still read as separate shapes */
const BG = "var(--surface-raised)";
const ROW = 30, LANE = 22, LANE_NARROW = 14, ROW_GAP = 14;
const t = (d: string) => new Date(`${d}T00:00:00Z`).getTime();

interface Placed<T> { m: TimelineItem<T>; a: number; b: number; y: number }

/**
 * A season on one time axis: a row per group (series, gender), pills for races over several days and dots for
 * one-day races, each ringed in the card's colour. Hover a mark for its tooltip; with onPick, click to open it.
 *
 * - `lanes`: races in a row that would overlap on screen go into lanes below each other, rows get a divider,
 *   and marks shrink on a phone so the busy weeks pack into fewer lanes. Without it, a row is one line and
 *   neighbours overlap (their rings keep them apart).
 * - `today` adds a dashed rule, labelled above the plot; the axis stretches to reach it. Pass null for a season
 *   that's over, or one that hasn't started, unless the wait should show.
 * - Memoise items and rows: a new array redraws the chart.
 * - `pillMin`: the shortest a pill is drawn, in px, so a weekend still reads as a pill at season scale.
 */
export function SeasonTimeline<T>({items, rows, lanes = false, today = null, todayColour = "var(--current)", pillMin = 18,
  labelWidth = [76, 60], onPick, label, className, children}: {
  items: TimelineItem<T>[]; rows: TimelineRow[]; lanes?: boolean; today?: string | null; todayColour?: string;
  pillMin?: number; labelWidth?: [number, number]; onPick?: (data: T | undefined) => void;
  label: string; className?: string;
  /** the key and any notes, under the chart */
  children?: ReactNode;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  // the latest onPick, so a new function each render doesn't redraw the chart
  const pick = useRef(onPick);
  pick.current = onPick;
  const pickable = !!onPick, [labelWide, labelNarrow] = labelWidth;

  useEffect(() => {
    const el = ref.current;
    if (!el || !width || !items.length) { el?.replaceChildren(); return; }
    const narrow = width < 560, small = lanes && narrow;
    const R = small ? 4 : 6, RING = small ? 2 : 3, lane = lanes ? (small ? LANE_NARROW : LANE) : ROW;
    const gap = lanes ? ROW_GAP : 0, minPill = small ? Math.round(pillMin * 2 / 3) : pillMin;
    const marginLeft = narrow ? labelNarrow : labelWide, marginRight = 12, marginTop = today ? 26 : 10, marginBottom = 26;

    // room at each end so a race on the first or last day doesn't run into the row labels or off the edge
    const times = items.flatMap((m) => [t(m.start), t(m.end) + DAY]).concat(today ? [t(today) + DAY / 2] : []);
    const first = Math.min(...times), last = Math.max(...times);
    const PAD = 14, plotW = Math.max(1, width - marginLeft - marginRight);
    const padMs = (Math.max(last - first, DAY) / Math.max(1, plotW - 2 * PAD)) * PAD;
    const lo = first - padMs, hi = last + padMs, msPerPx = (hi - lo) / plotW;
    const px = (ms: number) => (ms - lo) / msPerPx;

    // Place each row's marks: a pill from the start of its first day to the end of its last (at least minPill
    // long, centred on its days), a dot on the middle of its days. With lanes, a mark goes in the first lane free.
    const placed: Placed<T>[] = [];
    const bands: {row: TimelineRow; top: number}[] = [];
    let top = 0;
    for (const row of rows) {
      const mine = items.filter((m) => m.row === row.key).sort((x, y) => x.start.localeCompare(y.start));
      if (!mine.length && lanes) continue;
      const ends: number[] = [];
      for (const m of mine) {
        let a = t(m.start), b = t(m.end) + DAY;
        if (m.shape === "dot") a = b = (a + b) / 2;
        const need = (m.shape === "pill" ? minPill : 2 * (R + RING)) * msPerPx;
        if (b - a < need) { const c = (a + b) / 2; a = c - need / 2; b = c + need / 2; }
        let ln = 0;
        if (lanes) {
          ln = ends.findIndex((end) => end + 3 <= px(a));
          if (ln < 0) ln = ends.push(0) - 1;
          ends[ln] = px(b);
        }
        placed.push({m, a, b, y: top + ln * lane + lane / 2});
      }
      bands.push({row, top});
      top += Math.max(1, ends.length) * lane + gap;
    }
    const inner = top - gap;

    const marks: Plot.Markish = (_index, scales, _values, dims) => {
      const x = scales.x!, y = scales.y!;
      const g = document.createElementNS(SVG, "g");
      const add = (tag: string, attrs: Record<string, string | number>, text?: string) => {
        const n = document.createElementNS(SVG, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
        if (text) n.textContent = text;
        g.appendChild(n);
      };
      bands.forEach((band, i) => {
        add("text", {x: dims.marginLeft - 12, y: y(band.top + lane / 2) as number, dy: "0.35em", "text-anchor": "end",
          fill: "var(--ink)", "font-size": 12}, band.row.label);
        if (i && lanes) {
          const ly = y(band.top - gap / 2) as number;
          add("line", {x1: 0, x2: dims.width - dims.marginRight, y1: ly, y2: ly, stroke: "var(--line)"});
        }
      });
      for (const {m, a: ma, b: mb, y: my} of placed) {
        const cy = y(my) as number, c = m.colour;
        if (m.shape === "pill") {
          const a = x(new Date(ma)) as number, b = x(new Date(mb)) as number;
          const line = {x1: a + R, x2: b - R, y1: cy, y2: cy, "stroke-linecap": "round"};
          add("line", {...line, stroke: BG, "stroke-width": 2 * (R + RING)});
          add("line", {...line, stroke: c, "stroke-width": 2 * R + 2});
          if (m.hollow) add("line", {...line, stroke: BG, "stroke-width": 2 * R - 2});
          const fs = small ? 8 : 9, room = b - a - 2 * R;
          const text = m.labels?.find((s) => room >= s.length * fs * 0.62 + 4);
          if (text) {
            add("text", {x: (a + b) / 2, y: cy, dy: "0.35em", "text-anchor": "middle", "font-size": fs, "font-weight": 700,
              fill: m.hollow ? c : BG}, text);
          }
        } else {
          const cx = x(new Date(ma)) as number;
          add("circle", {cx, cy, r: R + RING, fill: BG});
          add("circle", {cx, cy, r: m.big ? R + 1 : R, fill: m.hollow ? BG : c, stroke: c, "stroke-width": 2});
        }
      }
      return g;
    };

    // today sits in the top margin, above the plot, so the rule never runs through its label
    const now = today ? [new Date(t(today) + DAY / 2)] : [];
    const chart = Plot.plot({
      width, height: inner + marginTop + marginBottom, marginLeft, marginRight, marginTop, marginBottom,
      style: {background: "transparent", color: "var(--ink)", fontSize: "12px"},
      x: {type: "utc", label: null, grid: true, ticks: narrow ? 4 : 8, domain: [new Date(lo), new Date(hi)]},
      y: {type: "linear", domain: [0, inner], range: [marginTop, marginTop + inner], axis: null},
      marks: [
        Plot.ruleX(now, {stroke: todayColour, strokeDasharray: "4,3"}),
        Plot.text(now, {x: (d: Date) => d, frameAnchor: "top", lineAnchor: "bottom", dy: -6, text: () => "Today",
          fill: todayColour, fontWeight: 600}),
        marks,
        // invisible dots that carry the tooltips (and the click)
        Plot.dot(placed, {
          x: (p: Placed<T>) => new Date((p.a + p.b) / 2), y: "y", r: R + 2, stroke: "none", fill: "none",
          tip: {textPadding: 8, fontSize: 12, lineWidth: 30, fill: BG, stroke: "var(--line-strong)"},
          title: (p: Placed<T>) => p.m.tip,
        }),
      ],
    }) as (SVGSVGElement | HTMLElement) & {value?: Placed<T> | null};
    if (pickable) {
      chart.addEventListener("click", () => { if (chart.value) pick.current?.(chart.value.m.data); });
      chart.addEventListener("input", () => { chart.style.cursor = chart.value ? "pointer" : ""; });
    }
    el.replaceChildren(chart);
    return () => chart.remove();
  }, [ref, width, items, rows, lanes, today, todayColour, pillMin, labelWide, labelNarrow, pickable]);

  if (!items.length) return null;
  return <figure className={`gs-timeline${className ? ` ${className}` : ""}`}>
    <div ref={ref} aria-label={label} role="img" />
    {children && <figcaption className="caption muted gs-timeline-key">{children}</figcaption>}
  </figure>;
}
