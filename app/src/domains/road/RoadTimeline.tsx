import {useEffect, useRef, useState} from "react";
import {useNavigate} from "react-router";
import * as Plot from "@observablehq/plot";
import {editionPath} from "./data";
import {rangeLabel} from "./format";
import type {EditionSummary, Gender, Tier} from "./types";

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
const GROUP_GAP = 14, GAP_PX = 3;
/** Only the Grand Tours get a label: the name when their pill has room for it, else the initial */
const SHORT: Record<string, string> = {
  "giro-d-italia": "Giro", "tour-de-france": "Tour", "vuelta-a-espana": "Vuelta",
  "giro-d-italia-women": "Giro", "tour-de-france-femmes": "Tour", "la-vuelta-femenina": "Vuelta",
};
type Classed = {class: string; tier?: Tier};
const isChamps = (e: Classed) => e.class === "CM" || e.class === "CC";
const isStage = (e: Classed) => e.class.startsWith("2.");
const colour = (e: EditionSummary) =>
  isChamps(e) ? "var(--current)" : e.tier ? "var(--road-classic)" : isStage(e) ? "var(--ink-muted)" : "var(--ink)";
/** The mark a race gets, on the timeline and beside its name in the table */
const markOf = (e: Classed) =>
  isChamps(e) ? "champs" : e.tier === "monument" ? "monument" : e.tier ? "classic" : isStage(e) ? "stage" : "day";

/** A race's timeline mark as a small inline shape, for the table (as /cx/ puts a series dot beside a race) */
export function RaceMark({e}: {e: Classed}) {
  return <i className={`road-mark road-mark-${markOf(e)}`} aria-hidden="true" />;
}

interface Mark { e: EditionSummary; a: number; b: number; pill: boolean; y: number }

function tip(e: EditionSummary) {
  return `${e.name}${e.tier ? ` (${e.tier === "monument" ? "Monument" : "classic"})` : ""}\n${rangeLabel(e.start, e.end)}` +
    (e.day_tbc ? " (day to be set)" : "") + (isStage(e) && e.stages ? ` · ${e.stages} stages` : "") +
    (e.winner ? `\nWon by ${e.stages === 1 && e.types[0] === "ttt" ? e.winner.team : e.winner.name}` : e.upcoming ? "\nTo come" : "");
}

/** The season on one time axis, drawn like /cx/'s: a row per gender (races that overlap get lanes), stage races
 * as pills and one-day races as dots, each with a ring of the card's colour so neighbours stay apart. Hover for a
 * race's name, dates and winner; click to open it. */
export function RoadTimeline({eds, year, genders}: {eds: EditionSummary[]; year: number; genders: Gender[]}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const navigate = useNavigate();

  useEffect(() => {
    const el = ref.current;
    if (!el || !width || !eds.length) { el?.replaceChildren(); return; }
    const narrow = width < 560;
    // marks shrink on a phone so the busy spring packs into fewer lanes
    const R = narrow ? 4 : 6, RING = narrow ? 2 : 3, LANE = narrow ? 14 : 22, PILL_MIN = narrow ? 12 : 18;
    const marginLeft = narrow ? 60 : 76, marginRight = 12, marginTop = 10, marginBottom = 26;
    const t = (d: string) => new Date(`${d}T00:00:00Z`).getTime();
    const first = Math.min(...eds.map((e) => t(e.start))), last = Math.max(...eds.map((e) => t(e.end) + DAY));
    // room at each end so a race on the first or last day doesn't run into the row labels or off the edge
    const PAD = 14, plotW = Math.max(1, width - marginLeft - marginRight);
    const padMs = (Math.max(last - first, DAY) / Math.max(1, plotW - 2 * PAD)) * PAD;
    const lo = first - padMs, hi = last + padMs;
    const msPerPx = (hi - lo) / plotW;
    const px = (ms: number) => (ms - lo) / msPerPx;

    // Pack each gender's races into lanes so none overlap on screen (in pixels, so it suits the width)
    const marks: Mark[] = [];
    const groups: {g: Gender; top: number; lanes: number}[] = [];
    let top = 0;
    for (const g of genders) {
      const ends: number[] = [];
      const start = marks.length;
      for (const e of eds.filter((x) => x.gender === g)) {
        const pill = isStage(e);
        let a = t(e.start), b = t(e.end) + DAY;
        if (!pill) a = b = (a + b) / 2;
        const need = (pill ? PILL_MIN : 2 * (R + RING)) * msPerPx;
        if (b - a < need) { const m = (a + b) / 2; a = m - need / 2; b = m + need / 2; }
        let lane = ends.findIndex((end) => end + GAP_PX <= px(a));
        if (lane < 0) lane = ends.push(0) - 1;
        ends[lane] = px(b);
        marks.push({e, a, b, pill, y: top + lane * LANE + LANE / 2});
      }
      if (marks.length > start) {
        groups.push({g, top, lanes: ends.length});
        top += ends.length * LANE + GROUP_GAP;
      }
    }
    const inner = top - GROUP_GAP;

    const SVG = "http://www.w3.org/2000/svg";
    const BG = "var(--surface-raised)";
    const races: Plot.Markish = (_index, scales, _values, dims) => {
      const x = scales.x!, y = scales.y!;
      const g = document.createElementNS(SVG, "g");
      const add = (tag: string, attrs: Record<string, string | number>, text?: string) => {
        const n = document.createElementNS(SVG, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
        if (text) n.textContent = text;
        g.appendChild(n);
      };
      groups.forEach((gr, i) => {
        add("text", {x: dims.marginLeft - 12, y: y(gr.top + LANE / 2) as number, dy: "0.35em", "text-anchor": "end",
          fill: "var(--ink)", "font-size": 12}, gr.g === "men" ? "Men" : "Women");
        if (i) add("line", {x1: 0, x2: dims.width - dims.marginRight, y1: y(gr.top - GROUP_GAP / 2) as number,
          y2: y(gr.top - GROUP_GAP / 2) as number, stroke: "var(--line)"});
      });
      for (const m of marks) {
        const cy = y(m.y) as number, c = colour(m.e);
        if (m.pill) {
          const a = x(new Date(m.a)) as number, b = x(new Date(m.b)) as number;
          const line = {x1: a + R, x2: b - R, y1: cy, y2: cy, "stroke-linecap": "round"};
          add("line", {...line, stroke: BG, "stroke-width": 2 * (R + RING)});
          add("line", {...line, stroke: c, "stroke-width": 2 * R + 2});
          // a Grand Tour's name when its pill has room, else its initial (G, T, V)
          const label = SHORT[m.e.race], fs = narrow ? 8 : 9, room = b - a - 2 * R;
          const text = !label ? null : room >= label.length * fs * 0.62 + 4 ? label : room >= fs ? label[0] : null;
          if (text) {
            add("text", {x: (a + b) / 2, y: cy, dy: "0.35em", "text-anchor": "middle", "font-size": fs, "font-weight": 700,
              fill: BG}, text);
          }
        } else {
          const cx = x(new Date(m.a)) as number;
          add("circle", {cx, cy, r: R + RING, fill: BG});
          // a classic is a ring, a Monument filled (a size up)
          const classic = m.e.tier === "classic", mon = m.e.tier === "monument";
          add("circle", {cx, cy, r: mon ? R + 1 : R, fill: classic ? BG : c, stroke: c, "stroke-width": 2});
        }
      }
      return g;
    };

    // today, when it falls in the season: races to its right are still to come
    const now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const todayMark = today > lo && today < hi ? [Plot.ruleX([new Date(today)], {stroke: "var(--ink-muted)", strokeDasharray: "3,3"}),
      Plot.text([new Date(today)], {x: (d: Date) => d, frameAnchor: "top", dy: -2, text: () => "Today", fill: "var(--ink-muted)",
        fontSize: 10, textAnchor: "start", dx: 4})] : [];
    const chart = Plot.plot({
      width, height: inner + marginTop + marginBottom, marginLeft, marginRight, marginTop, marginBottom,
      style: {background: "transparent", color: "var(--ink)", fontSize: "12px"},
      x: {type: "utc", label: null, grid: true, ticks: narrow ? 4 : 8, domain: [new Date(lo), new Date(hi)]},
      y: {type: "linear", domain: [0, inner], range: [marginTop, marginTop + inner], axis: null},
      marks: [
        ...todayMark,
        races,
        // invisible dots that carry the tooltips (and the click)
        Plot.dot(marks, {
          x: (m: Mark) => new Date((m.a + m.b) / 2), y: "y", r: R + 2, stroke: "none", fill: "none",
          tip: {textPadding: 8, fontSize: 12, lineWidth: 30, fill: BG, stroke: "var(--line-strong)"},
          title: (m: Mark) => tip(m.e),
        }),
      ],
    }) as (SVGSVGElement | HTMLElement) & {value?: Mark | null};
    const open = () => { if (chart.value) navigate(editionPath(chart.value.e.race, year)); };
    const point = () => { chart.style.cursor = chart.value ? "pointer" : ""; };
    chart.addEventListener("click", open);
    chart.addEventListener("input", point);
    el.replaceChildren(chart);
    return () => chart.remove();
  }, [ref, width, eds, genders, year, navigate]);

  if (!eds.length) return null;
  return <figure className="road-timeline">
    <div ref={ref} aria-label="Season timeline: every race by date, men's and women's" role="img" />
    <figcaption className="caption muted road-timeline-key">
      <span><i className="road-mark road-mark-stage" /> Stage race</span>
      <span><i className="road-mark road-mark-day" /> One-day race</span>
      <span><i className="road-mark road-mark-monument" /> Monument</span>
      <span><i className="road-mark road-mark-classic" /> Classic</span>
      <span><i className="road-mark road-mark-champs" /> Championships</span>
      <span>Hover for details; click to open a race. Every race is also in the table below.</span>
    </figcaption>
  </figure>;
}
