import {useState} from "react";
import * as Plot from "@observablehq/plot";
import {Card, G, HexMap, Legend, SegmentedControl, Select, Slider} from "../../../gridline";
import {gbp, GlPlot, PLOT_BASE} from "../../../lib/GlPlot";
import {annualCost, BAND_LABEL, BAND_TOKEN, BANDS, cssVar, DNOS, record, STANDARD_SPLIT, STANDING_TOKEN, YEARS, type Costs, type Dno} from "./data";

interface Row extends Costs { dno: Dno }

// Stepped, diverging around the average of the regions shown: cheaper is blue, dearer is orange.
// These are Gridline's price tokens, used for what they mean: a price relative to the average.
const STEPS = [
  {token: "price-neg-2", label: "15%+ below avg", test: (p: number) => p < -0.15},
  {token: "price-neg-1", label: "5–15% below", test: (p: number) => p < -0.05},
  {token: "price-mid", label: "within 5%", test: (p: number) => p <= 0.05},
  {token: "price-pos-1", label: "5–15% above", test: (p: number) => p <= 0.15},
  {token: "price-pos-2", label: "15%+ above", test: () => true},
];
const stepFor = (pctFromAvg: number) => STEPS.find((s) => s.test(pctFromAvg))!;

export function CompareRegions({year: defaultYear, selected, onSelect}: {year: string; selected: string; onSelect: (dno: string) => void}) {
  const [year, setYear] = useState(defaultYear);
  const [kwh, setKwh] = useState(2700);
  const [view, setView] = useState<"map" | "ranking">("map");

  const rows: Row[] = DNOS.flatMap((d) => {
    const r = record(d.id, year);
    return r ? [{dno: d, ...annualCost(r, kwh, STANDARD_SPLIT)}] : [];
  }).sort((a, b) => b.total - a.total);
  const avg = rows.reduce((s, r) => s + r.total, 0) / rows.length;
  const missing = DNOS.filter((d) => !rows.some((r) => r.dno.id === d.id));
  const byRegion = new Map(rows.map((r) => [r.dno.region, r]));
  const regionToDno = new Map(DNOS.map((d) => [d.region, d.id]));
  const selRegion = DNOS.find((d) => d.id === selected)?.region;

  const cells = G.data.dnoRegions.map((reg) => {
    const r = byRegion.get(reg.id);
    return {id: reg.id, col: reg.col, row: reg.row, label: reg.code, name: r ? `${reg.name} · ${r.dno.short}` : `${reg.name}: no data for ${year}`,
      value: r ? Math.round(r.total) : undefined, fill: r ? stepFor(r.total / avg - 1).token : "hex-ground"};
  });

  return <Card title="Compare regions" subtitle={`${year} · ${kwh.toLocaleString("en-GB")} kWh a year · 15/45/40 red/amber/green split`}
    actions={<SegmentedControl label="View" value={view} onChange={(v) => setView(v as typeof view)}
      options={[{value: "map", label: "Map"}, {value: "ranking", label: "Ranking"}]} />}
    footer={`Every region gets the same consumption split, so the comparison is like for like. Average across the ${rows.length} regions with data: ${gbp(avg, 2)}.${missing.length ? ` No ${year} data for ${missing.map((d) => d.area).join(", ")}.` : ""}`}>
    <div className="duos-controls">
      <Select label="Charging year" value={year} onChange={(e) => setYear(e.target.value)} options={YEARS} />
      <Slider label="Annual consumption" min={500} max={6000} step={50} value={kwh} onChange={setKwh} format={(v) => `${v.toLocaleString("en-GB")} kWh`} />
    </div>

    {view === "map" ? <div className="duos-mapview">
      <div className="duos-map">
        <HexMap cells={cells} size={64} unit="£ a year" selected={selRegion} label={`Annual DUoS cost by region, ${year}`}
          onSelect={(c) => { const id = regionToDno.get(c.id); if (id && byRegion.has(c.id)) onSelect(id); }} />
        <div><div className="caption muted">Compared with the average region</div>
          <Legend label="Compared with the average region" items={STEPS.map((s) => ({label: s.label, color: s.token}))} /></div>
      </div>
      <ol className="duos-rank">
        {rows.map((r) => <li key={r.dno.id} className={r.dno.id === selected ? "is-selected" : ""}>
          <button type="button" onClick={() => onSelect(r.dno.id)}>
            <span className="duos-rank-name" title={r.dno.name}>{r.dno.area}</span>
            <span className="gl-n">{gbp(r.total)}</span>
          </button>
        </li>)}
      </ol>
    </div> : <>
      <Legend items={[...BANDS.map((b) => ({label: BAND_LABEL[b], color: BAND_TOKEN[b]})), {label: "Standing charge", color: STANDING_TOKEN}]} />
      <GlPlot label={`Annual DUoS cost by region, ${year}, ranked`} deps={[year, kwh, selected]} render={(width) => {
        const narrow = width < 600;
        const name = (r: Row) => (narrow ? r.dno.code : r.dno.area);
        const parts = rows.flatMap((r) => [
          ...BANDS.map((b) => ({row: r, part: BAND_LABEL[b], token: BAND_TOKEN[b], v: r[b]})),
          {row: r, part: "Standing charge", token: STANDING_TOKEN, v: r.standing},
        ]);
        const chart = Plot.plot({
          ...PLOT_BASE, width, height: rows.length * 28 + 40,
          marginLeft: narrow ? 64 : 160, marginRight: 52,
          x: {axis: "top", label: null, grid: true, tickFormat: (v: number) => gbp(v)},
          y: {domain: rows.map(name), label: null, tickSize: 0},
          marks: [
            Plot.barX(rows.filter((r) => r.dno.id === selected), {x1: 0, x2: (r: Row) => r.total, y: name, fill: "var(--current-soft)", insetLeft: -6, insetRight: -48}),
            Plot.barX(parts, Plot.stackX({
              x: "v", y: (p: typeof parts[number]) => name(p.row), fill: (p: typeof parts[number]) => cssVar(p.token),
              fillOpacity: (p: typeof parts[number]) => (p.row.dno.id === selected ? 1 : 0.8),
              stroke: "var(--surface-raised)", strokeWidth: 1, insetTop: 4, insetBottom: 4,
              channels: {Region: (p: typeof parts[number]) => `${p.row.dno.area} · ${p.row.dno.name}`, Part: "part", "£ a year": (p: typeof parts[number]) => p.v.toFixed(2)},
              tip: {format: {x: false, y: false, fill: false, fillOpacity: false}},
            })),
            Plot.text(rows, {x: "total", y: name, text: (r: Row) => gbp(r.total), dx: 6, textAnchor: "start", fill: "var(--ink)",
              fontWeight: 400, filter: (r: Row) => r.dno.id !== selected}),
            Plot.text(rows, {x: "total", y: name, text: (r: Row) => gbp(r.total), dx: 6, textAnchor: "start", fill: "var(--ink)",
              fontWeight: 700, filter: (r: Row) => r.dno.id === selected}),
          ],
        });
        chart.addEventListener("click", () => {
          const v = (chart as unknown as {value?: {row?: Row}}).value;
          if (v?.row) onSelect(v.row.dno.id);
        });
        return chart;
      }} />
    </>}
  </Card>;
}
