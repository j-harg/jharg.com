import {useLayoutEffect, useRef, useState} from "react";
import "./glplot.css";

/**
 * An Observable Plot chart styled to Gridline's chart anatomy (see glplot.css):
 * sunken plot area, `line` gridlines, `line-strong` axes, Martian Mono ticks in `ink-muted`.
 *
 * `render` gets the container's width and returns the chart. It re-runs when the width or
 * `deps` change. Use it for charts Gridline doesn't have; prefer Gridline components when one fits.
 */
export function GlPlot({render, deps, label, className}: {
  render: (width: number) => Element | null;
  deps: unknown[];
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  // before the browser paints, so what's below never shows without the chart and then jumps down
  useLayoutEffect(() => {
    if (!ref.current) return;
    setWidth(Math.floor(ref.current.getBoundingClientRect().width));
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !width) return;
    const chart = render(width);
    if (!chart) { el.replaceChildren(); return; }
    el.replaceChildren(chart);
    return () => chart.remove();
    // `render` is deliberately not a dependency: callers list what it reads in `deps`
  }, [width, ...deps]);

  return <div ref={ref} className={`glplot ${className ?? ""}`} role="img" aria-label={label} />;
}

/**
 * Calls `pick` with what's clicked on a chart whose marks have a tooltip (Plot puts the one being pointed at in the
 * chart's `value`). On a touch screen the first tap shows the tooltip, and a second on the same thing picks it.
 */
export function onChartPick<T>(chart: Element, pick: (value: T) => void) {
  const now = () => (chart as Element & {value?: T | null}).value ?? null;
  let touch = false, shown: T | null = null;
  chart.addEventListener("pointerdown", (e) => { touch = (e as PointerEvent).pointerType === "touch"; });
  chart.addEventListener("click", () => {
    if (!touch) { const v = now(); if (v) pick(v); return; }
    // a tap can end before Plot has caught up with where it landed
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const v = now();
      if (v && v === shown) pick(v); else shown = v;
    }));
  });
}

/** Defaults every GlPlot chart starts from. */
export const PLOT_BASE = {
  style: {background: "transparent", fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--ink-muted)", overflow: "visible"},
} as const;

/** `£1,234` / `£12.30` */
export const gbp = (v: number, digits = 0) =>
  "£" + v.toLocaleString("en-GB", {minimumFractionDigits: digits, maximumFractionDigits: digits});
