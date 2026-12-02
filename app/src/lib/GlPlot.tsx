import {useEffect, useRef, useState} from "react";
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

  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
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

/** Defaults every GlPlot chart starts from. */
export const PLOT_BASE = {
  style: {background: "transparent", fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--ink-muted)", overflow: "visible"},
} as const;

/** `£1,234` / `£12.30` */
export const gbp = (v: number, digits = 0) =>
  "£" + v.toLocaleString("en-GB", {minimumFractionDigits: digits, maximumFractionDigits: digits});
