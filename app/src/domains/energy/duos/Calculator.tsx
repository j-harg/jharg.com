import {useState, type CSSProperties} from "react";
import * as Plot from "@observablehq/plot";
import {Button, Card, Legend, Select, Slider, Stat} from "../../../gridline";
import {useTrackFirstChange} from "../../../lib/analytics";
import {gbp, GlPlot, PLOT_BASE} from "../../../lib/GlPlot";
import {StackCell, StackRow, StackTable, StackTh} from "../../../gridline";
import {annualCost, BAND_LABEL, BAND_TOKEN, BANDS, DNO_BY_ID, rate, record, STANDARD_SPLIT, STANDING_TOKEN, yearsFor, type Band, type Split} from "./data";
import {cssVar} from "../shared";

/** Move one band's share and take the difference from the other two, keeping the total at 100%. */
function rebalance(split: Split, band: Band, value: number): Split {
  const next = {...split};
  const delta = value - split[band];
  next[band] = value;
  for (const o of BANDS.filter((b) => b !== band)) next[o] = Math.max(0, split[o] - delta / 2);
  const total = BANDS.reduce((s, b) => s + next[b], 0);
  for (const b of BANDS) next[b] = total > 0 ? next[b] / total : 1 / 3;
  return next;
}

const KWH_TICKS = ["500", "3,250", "6,000"]; // evenly spaced: the slider spreads ticks evenly

export function Calculator({dno, defaultYear}: {dno: string; defaultYear: string}) {
  const d = DNO_BY_ID.get(dno)!;
  const years = yearsFor(dno);
  const [pickedYear, setYear] = useState(defaultYear);
  const year = years.includes(pickedYear) ? pickedYear : (years.includes(defaultYear) ? defaultYear : years.at(-1)!);
  const [kwh, setKwh] = useState(2700);
  const [split, setSplit] = useState<Split>(STANDARD_SPLIT);
  useTrackFirstChange([pickedYear, kwh, split], "calculator_used", {page: "duos", region: dno});
  const rec = record(dno, year)!;
  const regionSplit: Split = {red: rec.red_fraction, amber: rec.amber_fraction, green: rec.green_fraction};
  const c = annualCost(rec, kwh, split);

  const parts = [
    ...BANDS.map((b) => ({key: b, label: BAND_LABEL[b], token: BAND_TOKEN[b], share: split[b], kwh: split[b] * kwh, rate: `${rate(rec, b).toFixed(2)}p/kWh`, cost: c[b]})),
    {key: "standing", label: "Standing charge", token: STANDING_TOKEN, share: null, kwh: null, rate: `${rec.standing_p_day.toFixed(2)}p/day`, cost: c.standing},
  ];
  const same = (a: Split, b: Split) => BANDS.every((x) => Math.abs(a[x] - b[x]) < 0.0005);

  return <Card title="Annual cost calculator" subtitle={`${d.area} (${d.short}) · ${year}`}
    footer="The split is the share of a year's electricity used in each band. It doesn't change with how much you use: a bigger household has the same daily shape, just more of it.">
    <div className="en-calc">
      <div className="en-calc-inputs">
        <Select label="Charging year" value={year} onChange={(e) => setYear(e.target.value)} options={years} />
        <Slider label="Annual consumption" min={500} max={6000} step={50} value={kwh} onChange={setKwh}
          format={(v) => `${v.toLocaleString("en-GB")} kWh`} ticks={KWH_TICKS} />
        <p className="caption muted">Ofgem's typical household uses 2,700 kWh a year (low 1,800, high 4,100).</p>
        <fieldset className="duos-split">
          <legend className="label">When you use it</legend>
          {BANDS.map((b) => <div key={b} className="duos-split-row" style={{"--band": cssVar(BAND_TOKEN[b])} as CSSProperties}>
            <Slider label={BAND_LABEL[b]} min={0} max={100} step={0.5} value={Math.round(split[b] * 1000) / 10}
              onChange={(v) => setSplit((s) => rebalance(s, b, v / 100))} format={(v) => `${v.toFixed(1)}%`} />
          </div>)}
          <div className="duos-presets">
            <Button size="sm" variant={same(split, STANDARD_SPLIT) ? "primary" : "secondary"} onClick={() => setSplit(STANDARD_SPLIT)}>National average (15/45/40)</Button>
            <Button size="sm" variant={same(split, regionSplit) ? "primary" : "secondary"} onClick={() => setSplit(regionSplit)}>Typical home in this region</Button>
          </div>
        </fieldset>
      </div>

      <div className="en-calc-out">
        <Stat label="DUoS a year" value={gbp(c.total, 2)} meta={`${(c.total / kwh * 100).toFixed(2)}p per kWh, standing charge included`} />
        <GlPlot label={`Annual DUoS cost split into red, amber, green and standing charge: ${gbp(c.total, 2)} in total`}
          deps={[c.total, c.red, c.amber, c.green]} render={(width) => Plot.plot({
            ...PLOT_BASE, width, height: 64, marginLeft: 0, marginRight: 0, marginTop: 4, marginBottom: 20,
            x: {label: null, tickFormat: (v: number) => gbp(v)},
            marks: [
              Plot.barX(parts, Plot.stackX({x: "cost", fill: (p: typeof parts[number]) => cssVar(p.token), stroke: "var(--surface-raised)", strokeWidth: 1.5, insetTop: 6, insetBottom: 6,
                title: (p: typeof parts[number]) => `${p.label}: ${gbp(p.cost, 2)}`, tip: true})),
              Plot.text(parts, Plot.stackX({x: "cost", text: (p: typeof parts[number]) => (p.cost / c.total * width > 44 ? gbp(p.cost) : ""),
                fill: "var(--on-data-strong)", fontWeight: 600, fontSize: 12})),
            ],
          })} />
        <Legend items={parts.map((p) => ({label: p.label, color: p.token, value: gbp(p.cost, 2)}))} />
        <StackTable className="gl-table-dense" label="DUoS a year, by part" head={<>
            <StackTh>Part</StackTh><StackTh className="gl-num">Share</StackTh><StackTh className="gl-num">kWh</StackTh><StackTh className="gl-num">Rate</StackTh><StackTh className="gl-num">£/year</StackTh></>}>
          {parts.map((p) => <StackRow key={p.key}>
            <StackCell at="main">{p.label}</StackCell>
            <StackCell at={p.share == null ? "hide" : "sub"} className="gl-num">{p.share == null ? "—" : `${(p.share * 100).toFixed(1)}%`}</StackCell>
            <StackCell at={p.kwh == null ? "hide" : "sub2"} className="gl-num en-kwh">{p.kwh == null ? "—" : Math.round(p.kwh).toLocaleString("en-GB")}</StackCell>
            <StackCell at="end2" className="gl-num">{p.rate}</StackCell>
            <StackCell at="end" className="gl-num">{gbp(p.cost, 2)}</StackCell>
          </StackRow>)}
          <StackRow className="en-total"><StackCell at="main">Total DUoS</StackCell><StackCell at="hide" className="gl-num">100%</StackCell>
            <StackCell at="sub" className="gl-num en-kwh">{kwh.toLocaleString("en-GB")}</StackCell><StackCell at="hide" className="gl-num">—</StackCell>
            <StackCell at="end" className="gl-num">{gbp(c.total, 2)}</StackCell></StackRow>
        </StackTable>
      </div>
    </div>
  </Card>;
}
