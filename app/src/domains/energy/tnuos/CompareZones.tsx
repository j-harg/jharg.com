import {useState} from "react";
import * as Plot from "@observablehq/plot";
import {Callout, Card, Legend, SegmentedControl, Select, Slider} from "../../../gridline";
import {track} from "../../../lib/analytics";
import {gbp, GlPlot, PLOT_BASE} from "../../../lib/GlPlot";
import {yearOptions} from "./Calculator";
import {annualCost, PART, record, STATUS_LABEL, TCR_FY, TYPICAL, yearLabel, yearStatus, ZONES, type Costs, type Zone} from "./data";
import {cssVar, RegionMapView} from "../shared";

interface Row extends Costs { zone: Zone }


/** Every zone side by side for one year, on a hex map or ranked with the peak/standing split. */
export function CompareZones({year: defaultYear, selected, onSelect}: {year: number; selected: string; onSelect: (zone: string) => void}) {
  const [fy, setFy] = useState(defaultYear);
  const [kwh, setKwh] = useState(TYPICAL.kwh);
  const [peak, setPeak] = useState(TYPICAL.peak * 100);
  const [view, setView] = useState<"map" | "ranking">("map");

  const rows: Row[] = ZONES.flatMap((z) => {
    const r = record(z.id, fy);
    return r ? [{zone: z, ...annualCost(r, kwh, peak / 100)}] : [];
  }).sort((a, b) => b.total - a.total);
  const avg = rows.reduce((s, r) => s + r.total, 0) / rows.length;
  const status = yearStatus(fy);
  const spread = rows.length ? rows[0].total - rows.at(-1)!.total : 0;


  return <Card title="Compare regions" subtitle={`${yearLabel(fy)} · ${kwh.toLocaleString("en-GB")} kWh a year · ${peak}% in the evening peak`}
    actions={<SegmentedControl label="View" value={view} onChange={(v) => { setView(v as typeof view); track("view_switched", {page: "tnuos", view: v}); }}
      options={[{value: "map", label: "Map"}, {value: "ranking", label: "Ranking"}]} />}
    footer={`Average across the ${rows.length} zones: ${gbp(avg, 2)}. The dearest costs ${gbp(spread, 2)} a year more than the cheapest.${fy < TCR_FY ? " Before April 2023 there was no standing charge: it was all charged on peak use." : ""}`}>
    <div className="en-controls">
      <Select label="Charging year" value={String(fy)} onChange={(e) => setFy(+e.target.value)} options={yearOptions} />
      <Slider label="Annual consumption" min={500} max={6000} step={50} value={kwh} onChange={setKwh} format={(v) => `${v.toLocaleString("en-GB")} kWh`} />
      <Slider label="Used in the evening peak" min={5} max={40} step={1} value={peak} onChange={setPeak} format={(v) => `${v}%`} />
    </div>
    {status !== "final" && <Callout tone="caution" title={`${yearLabel(fy)} is a ${STATUS_LABEL[status].toLowerCase()}`}>
      These are NESO's {STATUS_LABEL[status].toLowerCase()} tariffs, not the final ones. They're revised as the year gets closer,
      and they aren't what Ofgem's price cap allows for.
    </Callout>}

    {view === "map" ? <RegionMapView label={`Annual TNUoS cost by region, ${yearLabel(fy)}`} selected={selected} onSelect={onSelect} missing="no data" digits={2}
      rows={rows.map((r) => ({id: r.zone.id, region: r.zone.region, area: r.zone.area, total: r.total, detail: `TNUoS zone ${r.zone.zoneNo}: ${r.zone.zoneName}`}))} /> : <>
      <Legend items={[{label: PART.peak.label, color: PART.peak.token}, {label: PART.standing.label, color: PART.standing.token}]} />
      <GlPlot label={`Annual TNUoS cost by region, ${yearLabel(fy)}, ranked`} deps={[fy, kwh, peak, selected]} render={(width) => {
        const narrow = width < 600;
        const name = (r: Row) => (narrow ? r.zone.code : r.zone.area);
        type P = {row: Row; part: keyof typeof PART; v: number};
        const parts: P[] = rows.flatMap((r) => [{row: r, part: "peak" as const, v: r.peak}, {row: r, part: "standing" as const, v: r.standing}]);
        const chart = Plot.plot({
          ...PLOT_BASE, width, height: rows.length * 28 + 40,
          marginLeft: narrow ? 64 : 160, marginRight: 56,
          x: {axis: "top", label: null, grid: true, tickFormat: (v: number) => gbp(v)},
          y: {domain: rows.map(name), label: null, tickSize: 0},
          marks: [
            Plot.barX(rows.filter((r) => r.zone.id === selected), {x1: 0, x2: (r: Row) => r.total, y: name, fill: "var(--current-soft)", insetLeft: -6, insetRight: -52}),
            Plot.barX(parts, Plot.stackX({
              order: ["peak", "standing"], x: "v", y: (p: P) => name(p.row), z: "part", fill: (p: P) => cssVar(PART[p.part].token),
              fillOpacity: (p: P) => (p.row.zone.id === selected ? 1 : 0.8),
              stroke: "var(--surface-raised)", strokeWidth: 1, insetTop: 4, insetBottom: 4,
              channels: {Region: (p: P) => `${p.row.zone.area} · zone ${p.row.zone.zoneNo}`, Part: (p: P) => PART[p.part].label, "£ a year": (p: P) => p.v.toFixed(2)},
              tip: {format: {x: false, y: false, z: false, fill: false, fillOpacity: false}},
            })),
            ...[false, true].map((bold) => Plot.text(rows, {x: "total", y: name, text: (r: Row) => gbp(r.total, 2), dx: 6, textAnchor: "start", fill: "var(--ink)",
              fontWeight: bold ? 700 : 400, filter: (r: Row) => (r.zone.id === selected) === bold})),
          ],
        });
        chart.addEventListener("click", () => {
          const v = (chart as unknown as {value?: P}).value;
          if (v?.row) onSelect(v.row.zone.id);
        });
        return chart;
      }} />
    </>}
  </Card>;
}
