import {useState} from "react";
import * as Plot from "@observablehq/plot";
import {Callout, Card, G, HexMap, Legend, SegmentedControl, Select, Slider} from "../../../gridline";
import {gbp, GlPlot, PLOT_BASE} from "../../../lib/GlPlot";
import {yearOptions} from "./Calculator";
import {annualCost, cssVar, PART, record, STATUS_LABEL, TCR_FY, TYPICAL, yearLabel, yearStatus, ZONES, type Costs, type Zone} from "./data";

interface Row extends Costs { zone: Zone }

// Stepped, diverging around the average zone: Gridline's price tokens, used for what they mean.
const STEPS = [
  {token: "price-neg-2", label: "15%+ below avg", test: (p: number) => p < -0.15},
  {token: "price-neg-1", label: "5–15% below", test: (p: number) => p < -0.05},
  {token: "price-mid", label: "within 5%", test: (p: number) => p <= 0.05},
  {token: "price-pos-1", label: "5–15% above", test: (p: number) => p <= 0.15},
  {token: "price-pos-2", label: "15%+ above", test: () => true},
];
const stepFor = (pctFromAvg: number) => STEPS.find((s) => s.test(pctFromAvg))!;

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
  const byRegion = new Map(rows.map((r) => [r.zone.region, r]));
  const status = yearStatus(fy);
  const selRegion = ZONES.find((z) => z.id === selected)?.region;
  const spread = rows.length ? rows[0].total - rows.at(-1)!.total : 0;

  const cells = G.data.dnoRegions.map((reg) => {
    const r = byRegion.get(reg.id);
    return {id: reg.id, col: reg.col, row: reg.row, label: reg.code, name: r ? `${reg.name} · zone ${r.zone.zoneNo}` : `${reg.name}: no data`,
      value: r ? Math.round(r.total) : undefined, fill: r ? stepFor(r.total / avg - 1).token : "hex-ground"};
  });

  return <Card title="Compare regions" subtitle={`${yearLabel(fy)} · ${kwh.toLocaleString("en-GB")} kWh a year · ${peak}% in the evening peak`}
    actions={<SegmentedControl label="View" value={view} onChange={(v) => setView(v as typeof view)}
      options={[{value: "map", label: "Map"}, {value: "ranking", label: "Ranking"}]} />}
    footer={`Average across the ${rows.length} zones: ${gbp(avg, 2)}. The dearest costs ${gbp(spread, 2)} a year more than the cheapest.${fy < TCR_FY ? " Before April 2023 there was no standing charge: it was all charged on peak use." : ""}`}>
    <div className="tnuos-controls">
      <Select label="Charging year" value={String(fy)} onChange={(e) => setFy(+e.target.value)} options={yearOptions} />
      <Slider label="Annual consumption" min={500} max={6000} step={50} value={kwh} onChange={setKwh} format={(v) => `${v.toLocaleString("en-GB")} kWh`} />
      <Slider label="Used in the evening peak" min={5} max={40} step={1} value={peak} onChange={setPeak} format={(v) => `${v}%`} />
    </div>
    {status !== "final" && <Callout tone="caution" title={`${yearLabel(fy)} is a ${STATUS_LABEL[status].toLowerCase()}`}>
      These are NESO's {STATUS_LABEL[status].toLowerCase()} tariffs, not the final ones. They're revised as the year gets closer,
      and they aren't what Ofgem's price cap allows for.
    </Callout>}

    {view === "map" ? <div className="tnuos-mapview">
      <div className="tnuos-map">
        <HexMap cells={cells} size={64} unit="£ a year" selected={selRegion} label={`Annual TNUoS cost by region, ${yearLabel(fy)}`}
          onSelect={(c) => { const r = byRegion.get(c.id); if (r) onSelect(r.zone.id); }} />
        <div><div className="caption muted">Compared with the average region</div>
          <Legend label="Compared with the average region" items={STEPS.map((s) => ({label: s.label, color: s.token}))} /></div>
      </div>
      <ol className="tnuos-rank">
        {rows.map((r) => <li key={r.zone.id} className={r.zone.id === selected ? "is-selected" : ""}>
          <button type="button" onClick={() => onSelect(r.zone.id)}>
            <span className="tnuos-rank-name" title={`TNUoS zone ${r.zone.zoneNo}: ${r.zone.zoneName}`}>{r.zone.area}</span>
            <span className="gl-n">{gbp(r.total, 2)}</span>
          </button>
        </li>)}
      </ol>
    </div> : <>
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
