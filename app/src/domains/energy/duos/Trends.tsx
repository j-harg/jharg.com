import * as Plot from "@observablehq/plot";
import {Card, Legend} from "../../../gridline";
import {gbp, GlPlot, onChartPick, PLOT_BASE} from "../../../lib/GlPlot";
import {Hint} from "../../../lib/Hint";
import {annualCost, DNOS, DNO_BY_ID, record, STANDARD_SPLIT, YEARS, type Dno} from "./data";

interface Pt { dno: Dno; year: string; total: number }

const KWH = 2700;

/** Annual DUoS cost over time for every region: the selected one stands out, the rest give context. */
export function Trends({selected, onSelect}: {selected: string; onSelect: (dno: string) => void}) {
  const pts: Pt[] = DNOS.flatMap((d) => YEARS.flatMap((y) => {
    const r = record(d.id, y);
    return r ? [{dno: d, year: y, total: annualCost(r, KWH, STANDARD_SPLIT).total}] : [];
  }));
  const sel = DNO_BY_ID.get(selected)!;

  return <Card title="How costs have moved" subtitle={`Annual DUoS cost, ${KWH.toLocaleString("en-GB")} kWh a year, 15/45/40 split · ${YEARS[0]} to ${YEARS.at(-1)}`}
    footer={<>Gaps are years with no published data for that region. <Hint mouse="Hover a line to see which region it is; click to select it." touch="Tap a line to see which region it is; tap again to select it." /></>}>
    <Legend items={[{label: `${sel.area} (${sel.short})`, color: "current", shape: "line"}, {label: "Other regions", color: "line-strong", shape: "line"}]} />
    <GlPlot label={`Annual DUoS cost by region from ${YEARS[0]} to ${YEARS.at(-1)}, with ${sel.name} highlighted`} deps={[selected]} render={(width) => {
      const others = pts.filter((p) => p.dno.id !== selected);
      const mine = pts.filter((p) => p.dno.id === selected);
      // Plot.line draws a gap where a year is missing only if the year is present with an undefined value
      const withGaps = (ps: Pt[]) => DNOS.flatMap((d) => YEARS.map((y) => ps.find((p) => p.dno.id === d.id && p.year === y) ?? {dno: d, year: y, total: NaN}))
        .filter((p) => ps.some((q) => q.dno.id === p.dno.id));
      const chart = Plot.plot({
        ...PLOT_BASE, width, height: 320, marginLeft: 48, marginRight: 16,
        x: {type: "point", domain: YEARS, label: null, padding: 0.3},
        y: {label: null, grid: true, zero: true, tickFormat: (v: number) => gbp(v)},
        marks: [
          Plot.frame({fill: "var(--surface-sunken)", stroke: null}),
          Plot.line(withGaps(others), {x: "year", y: "total", z: (p: Pt) => p.dno.id, stroke: "var(--line-strong)", strokeOpacity: 0.55, strokeWidth: 1.5}),
          Plot.line(withGaps(mine), {x: "year", y: "total", stroke: "var(--current)", strokeWidth: 3}),
          Plot.dot(mine, {x: "year", y: "total", fill: "var(--current)", r: 4}),
          Plot.tip(pts, Plot.pointer({x: "year", y: "total",
            channels: {Region: (p: Pt) => `${p.dno.area} · ${p.dno.short}`, Year: "year", "£ a year": (p: Pt) => p.total.toFixed(2)},
            format: {x: false, y: false}})),
        ],
      });
      onChartPick<Pt>(chart, (v) => onSelect(v.dno.id));
      return chart;
    }} />
  </Card>;
}
