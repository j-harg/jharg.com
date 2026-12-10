import * as Plot from "@observablehq/plot";
import {Card, Legend} from "../../../gridline";
import {gbp, GlPlot, onChartPick, PLOT_BASE} from "../../../lib/GlPlot";
import {Hint} from "../../../lib/Hint";
import {annualCost, ET3_FY, FINAL_YEARS, RECORDS, STATUS_LABEL, TCR_FY, TYPICAL, YEARS, ZONE_BY_ID, yearLabel, type TnuosRecord} from "./data";

interface Pt { rec: TnuosRecord; total: number }

/** Typical annual TNUoS for every zone over time, final tariffs solid and NESO's forecasts dashed. */
export function Trends({selected, onSelect}: {selected: string; onSelect: (zone: string) => void}) {
  const z = ZONE_BY_ID.get(selected)!;
  const pts: Pt[] = RECORDS.map((r) => ({rec: r, total: annualCost(r, TYPICAL.kwh, TYPICAL.peak).total})).sort((a, b) => a.rec.fy - b.rec.fy);
  const lastFinal = FINAL_YEARS.at(-1)!;
  const labels = YEARS.map(yearLabel);

  return <Card title="How costs have moved, and where they're forecast to go"
    subtitle={`Annual TNUoS, 2,700 kWh a year with 15% in the evening peak · ${labels[0]} to ${labels.at(-1)}`}
    footer={<>Dashed lines are NESO's latest forecasts and drafts, which are revised as each year gets closer. <Hint mouse="Hover a line to see which region it is; click to select it." touch="Tap a line to see which region it is; tap again to select it." /></>}>
    <Legend items={[
      {label: z.area, color: "current", shape: "line"},
      {label: "Other regions", color: "line-strong", shape: "line"},
      {label: "Forecast", color: "ink-muted", shape: "line", dashed: true},
    ]} />
    <GlPlot label={`Typical annual TNUoS by region from ${labels[0]} to ${labels.at(-1)}, with ${z.area} highlighted`} deps={[selected]} render={(width) => {
      const narrow = width < 560;
      const final = pts.filter((p) => p.rec.status === "final");
      // the forecast lines start from the last final year so the two join up
      const ahead = pts.filter((p) => p.rec.status !== "final" || p.rec.fy === lastFinal);
      const mine = (ps: Pt[]) => ps.filter((p) => p.rec.zone.id === selected);
      const others = (ps: Pt[]) => ps.filter((p) => p.rec.zone.id !== selected);
      const top = Math.max(...pts.map((p) => p.total));
      const notes = [{fy: TCR_FY, text: "TCR"}, {fy: ET3_FY, text: "RIIO-ET3"}].filter((n) => YEARS.includes(n.fy));
      const line = {x: (p: Pt) => p.rec.year, y: "total", z: (p: Pt) => p.rec.zone.id};
      const chart = Plot.plot({
        ...PLOT_BASE, width, height: 340, marginLeft: 48, marginRight: 16, marginTop: 20,
        x: {type: "point", domain: labels, label: null, padding: 0.3, tickFormat: (y: string) => (narrow ? `’${y.slice(-2)}` : y)},
        y: {label: null, grid: true, zero: true, domain: [0, top * 1.1], tickFormat: (v: number) => gbp(v)},
        marks: [
          Plot.frame({fill: "var(--surface-sunken)", stroke: null}),
          Plot.ruleX(notes, {x: (n: {fy: number}) => yearLabel(n.fy), stroke: "var(--ink-muted)", strokeDasharray: "2,3"}),
          Plot.text(notes, {x: (n: {fy: number}) => yearLabel(n.fy), y: top * 1.1, text: "text", dx: 4, dy: 2, textAnchor: "start", lineAnchor: "top",
            fill: "var(--ink-muted)", fontFamily: "var(--font-sans)", fontSize: 11}),
          Plot.line(others(final), {...line, stroke: "var(--line-strong)", strokeOpacity: 0.55, strokeWidth: 1.5}),
          Plot.line(others(ahead), {...line, stroke: "var(--line-strong)", strokeOpacity: 0.55, strokeWidth: 1.5, strokeDasharray: "4,3"}),
          Plot.line(mine(final), {...line, stroke: "var(--current)", strokeWidth: 3}),
          Plot.line(mine(ahead), {...line, stroke: "var(--current)", strokeWidth: 2.5, strokeDasharray: "5,4"}),
          Plot.dot(mine(pts), {x: (p: Pt) => p.rec.year, y: "total", r: 4, stroke: "var(--current)", strokeWidth: 2,
            fill: (p: Pt) => (p.rec.status === "final" ? "var(--current)" : "var(--surface-raised)")}),
          Plot.tip(pts, Plot.pointer({x: (p: Pt) => p.rec.year, y: "total",
            channels: {Region: (p: Pt) => `${p.rec.zone.area} · zone ${p.rec.zone.zoneNo}`, Year: (p: Pt) => p.rec.year,
              "£ a year": (p: Pt) => p.total.toFixed(2), Tariffs: (p: Pt) => STATUS_LABEL[p.rec.status]},
            format: {x: false, y: false}})),
        ],
      });
      onChartPick<Pt>(chart, (v) => onSelect(v.rec.zone.id));
      return chart;
    }} />
  </Card>;
}
