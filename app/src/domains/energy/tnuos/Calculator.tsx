import {useState} from "react";
import * as Plot from "@observablehq/plot";
import {Card, Legend, Select, Slider, Stat} from "../../../gridline";
import {useTrackFirstChange} from "../../../lib/analytics";
import {gbp, GlPlot, PLOT_BASE} from "../../../lib/GlPlot";
import {StackCell, StackRow, StackTable, StackTh} from "../../../gridline";
import {annualCost, LLF, PART, PEAK_WINDOW, record, STATUS_LABEL, TYPICAL, YEARS, yearStatus, ZONE_BY_ID, yearLabel} from "./data";
import {cssVar} from "../shared";

interface Part { key: string; label: string; token: string; basis: string; rate: string; cost: number }

const KWH_TICKS = ["500", "3,250", "6,000"];
export const yearOptions = YEARS.map((fy) => {
  const s = yearStatus(fy);
  return {value: String(fy), label: `${yearLabel(fy)}${s !== "final" ? ` (${STATUS_LABEL[s].toLowerCase()})` : ""}`};
});

/** What TNUoS adds to a year's bill in the selected zone, for your consumption and how much of it falls in the evening peak. */
export function Calculator({zone, defaultYear}: {zone: string; defaultYear: number}) {
  const z = ZONE_BY_ID.get(zone)!;
  const [fy, setFy] = useState(defaultYear);
  const [kwh, setKwh] = useState(TYPICAL.kwh);
  const [peak, setPeak] = useState(TYPICAL.peak * 100);
  useTrackFirstChange([fy, kwh, peak], "calculator_used", {page: "tnuos", region: zone});
  const rec = record(zone, fy)!;
  const c = annualCost(rec, kwh, peak / 100);
  const peakKwh = kwh * peak / 100;
  const parts: Part[] = [
    {key: "peak", ...PART.peak, basis: `${Math.round(peakKwh * LLF).toLocaleString("en-GB")} kWh with losses`, rate: `${rec.peakPKwh.toFixed(3)}p/kWh`, cost: c.peak},
    {key: "standing", ...PART.standing, basis: "365 days", rate: `${(rec.tdrGbpDay * 100).toFixed(2)}p/day`, cost: c.standing},
  ];

  return <Card title="Annual cost calculator" subtitle={`${z.area} · ${rec.year}`}
    footer={`The peak rate is charged on metered use grossed up by a line loss factor of ${LLF} (8%), as NESO bills it at the grid supply point.`}>
    <div className="en-calc">
      <div className="en-calc-inputs">
        <Select label="Charging year" value={String(fy)} onChange={(e) => setFy(+e.target.value)} options={yearOptions} />
        <Slider label="Annual consumption" min={500} max={6000} step={50} value={kwh} onChange={setKwh}
          format={(v) => `${v.toLocaleString("en-GB")} kWh`} ticks={KWH_TICKS} />
        <p className="caption muted">Ofgem's typical household uses 2,700 kWh a year (low 1,800, high 4,100).</p>
        <Slider label="Used in the evening peak" min={5} max={40} step={1} value={peak} onChange={setPeak}
          format={(v) => `${v}%`} ticks={["5%", "40%"]} />
        <p className="caption muted">{PEAK_WINDOW}. Around 15% is typical; cooking, heating and charging in that window push it up.</p>
      </div>

      <div className="en-calc-out">
        <Stat label="TNUoS a year" value={gbp(c.total, 2)} meta={`${(c.total / kwh * 100).toFixed(2)}p per kWh, standing charge included`} />
        <GlPlot label={`Annual TNUoS split into the evening peak charge and the standing charge: ${gbp(c.total, 2)} in total`}
          deps={[c.total, c.peak]} render={(width) => Plot.plot({
            ...PLOT_BASE, width, height: 64, marginLeft: 0, marginRight: 0, marginTop: 4, marginBottom: 20,
            x: {label: null, tickFormat: (v: number) => gbp(v)},
            marks: [
              Plot.barX(parts, Plot.stackX({x: "cost", fill: (p: Part) => cssVar(p.token), stroke: "var(--surface-raised)", strokeWidth: 1.5, insetTop: 6, insetBottom: 6,
                title: (p: Part) => `${p.label}: ${gbp(p.cost, 2)}`, tip: true})),
              Plot.text(parts, Plot.stackX({x: "cost", text: (p: Part) => (p.cost / c.total * width > 44 ? gbp(p.cost) : ""),
                fill: "var(--on-data-strong)", fontWeight: 600, fontSize: 12})),
            ],
          })} />
        <Legend items={parts.map((p) => ({label: p.label, color: p.token, value: gbp(p.cost, 2)}))} />
        <StackTable className="gl-table-dense" label="TNUoS a year, by part" head={<>
            <StackTh>Part</StackTh><StackTh className="gl-num">Charged on</StackTh><StackTh className="gl-num">Rate</StackTh><StackTh className="gl-num">£/year</StackTh></>}>
          {parts.map((p) => <StackRow key={p.key}>
            <StackCell at="main">{p.label}</StackCell><StackCell at="sub" className="gl-num">{p.basis}</StackCell><StackCell at="end2" className="gl-num">{p.rate}</StackCell>
            <StackCell at="end" className="gl-num">{gbp(p.cost, 2)}</StackCell>
          </StackRow>)}
          <StackRow className="en-total"><StackCell at="main">Total TNUoS</StackCell><StackCell at="hide" className="gl-num">—</StackCell><StackCell at="hide" className="gl-num">—</StackCell>
            <StackCell at="end" className="gl-num">{gbp(c.total, 2)}</StackCell></StackRow>
        </StackTable>
        {rec.tdrGbpDay === 0 && <p className="caption muted">There was no standing charge before April 2023: all of TNUoS was charged on peak use.</p>}
        {rec.status !== "final" && <p className="caption muted">{rec.year} uses NESO's {STATUS_LABEL[rec.status].toLowerCase()} tariffs, which may change.</p>}
      </div>
    </div>
  </Card>;
}
