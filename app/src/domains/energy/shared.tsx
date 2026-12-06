// Pieces the energy articles share: colour helpers, the page-wide region picker, and the
// hex map with its ranked list that compares regions.
import {G, Legend, Select} from "../../gridline";
import {HexMap} from "../../gridline/energy";
import {gbp} from "../../lib/GlPlot";
import "./article.css";

/** A Gridline colour token as a CSS value: "critical" → "var(--critical)". */
export const cssVar = (token: string) => `var(--${token})`;

/** % change from `b` to `a`, or undefined when there's nothing to compare with. */
export const pctChange = (a: number, b?: number) => (b ? (a / b - 1) * 100 : undefined);

// Stepped and diverging around the average region: cheaper is blue, dearer is orange.
// These are Gridline's price tokens, used for what they mean: a price relative to the average.
export const DEVIATION_STEPS = [
  {token: "price-neg-2", label: "15%+ below avg", test: (p: number) => p < -0.15},
  {token: "price-neg-1", label: "5–15% below", test: (p: number) => p < -0.05},
  {token: "price-mid", label: "within 5%", test: (p: number) => p <= 0.05},
  {token: "price-pos-1", label: "5–15% above", test: (p: number) => p <= 0.15},
  {token: "price-pos-2", label: "15%+ above", test: () => true},
];
export const stepFor = (pctFromAvg: number) => DEVIATION_STEPS.find((s) => s.test(pctFromAvg))!;

/** The sticky "Your region" picker every region-aware article has, with its note above it. */
export function RegionPicker({value, onChange, options}: {value: string; onChange: (id: string) => void; options: {value: string; label: string}[]}) {
  return <>
    <p className="body-s muted en-regionnote">Pick your region: everything below follows it. You can also pick one on the map or the charts.</p>
    <div className="en-regionbar">
      <Select label="Your region" value={value} onChange={(e) => onChange(e.target.value)} options={options} />
    </div>
  </>;
}

/** One region in a comparison. `region` is Gridline's DNO region id (the GSP group letter). */
export interface RegionRow {
  id: string;
  region: string;
  area: string;
  total: number;
  /** Shown when hovering the hex and the ranked name. */
  detail: string;
}

/**
 * Every region on Gridline's hex map, coloured by how far it is from the average, beside a ranked list.
 * `rows` must be sorted dearest first; regions missing from it show as empty hexes.
 */
export function RegionMapView({rows, selected, onSelect, label, missing, digits = 0}: {
  rows: RegionRow[];
  selected: string;
  onSelect: (id: string) => void;
  label: string;
  /** Hover text for a region with no data. */
  missing: string;
  digits?: number;
}) {
  const avg = rows.reduce((s, r) => s + r.total, 0) / rows.length;
  const byRegion = new Map(rows.map((r) => [r.region, r]));
  const cells = G.data.dnoRegions.map((reg) => {
    const r = byRegion.get(reg.id);
    return {id: reg.id, col: reg.col, row: reg.row, label: reg.code, name: r ? `${reg.name} · ${r.detail}` : `${reg.name}: ${missing}`,
      value: r ? Math.round(r.total) : undefined, fill: r ? stepFor(r.total / avg - 1).token : "hex-ground"};
  });

  return <div className="en-mapview">
    <div className="en-map">
      <HexMap cells={cells} size={64} unit="£ a year" selected={rows.find((r) => r.id === selected)?.region} label={label}
        onSelect={(c) => { const r = byRegion.get(c.id); if (r) onSelect(r.id); }} />
      <div><div className="caption muted">Compared with the average region</div>
        <Legend label="Compared with the average region" items={DEVIATION_STEPS.map((s) => ({label: s.label, color: s.token}))} /></div>
    </div>
    <ol className="en-rank">
      {rows.map((r) => <li key={r.id} className={r.id === selected ? "is-selected" : ""}>
        <button type="button" onClick={() => onSelect(r.id)}>
          <span className="en-rank-name" title={r.detail}>{r.area}</span>
          <span className="gl-n">{gbp(r.total, digits)}</span>
        </button>
      </li>)}
    </ol>
  </div>;
}
