import {useState} from "react";
import {Link} from "react-router";
import * as Plot from "@observablehq/plot";
import {Breadcrumbs, Card, Legend, Slider, Stat} from "../../../gridline";
import {useTrackFirstChange} from "../../../lib/analytics";
import {gbp, GlPlot, PLOT_BASE} from "../../../lib/GlPlot";
import {StackCell, StackRow, StackTable, StackTh} from "../../../gridline";
import {NesoCredit} from "../NesoCredit";
import {useTitle} from "../../../shell/useTitle";
import {annualCost, LLF, PART, STATUS_LABEL, TYPICAL_KWH, YEARS, type AahedcYear} from "./data";
import {cssVar, pctChange} from "../shared";
import "./aahedc.css";

const p4 = (v: number) => v.toFixed(4);

export function AahedcPage() {
  useTitle("AAHEDC: High-cost distribution levy");
  const [kwh, setKwh] = useState(TYPICAL_KWH);
  useTrackFirstChange([kwh], "calculator_used", {page: "aahedc"});
  const latest = YEARS.at(-1)!;
  const prev = YEARS.at(-2);
  const lo = Math.min(...YEARS.map((y) => y.total)), hi = Math.max(...YEARS.map((y) => y.total));

  return <article className="aahedc">
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Energy", href: "/energy/"}, {label: "AAHEDC"}]} />
      <h1 className="display-l">Assistance for Areas with High Electricity Distribution Costs</h1>
      <p className="body-l lede">
        Running a local electricity network across the north of Scotland costs far more per customer than anywhere else in
        Great Britain. AAHEDC spreads part of that cost across every electricity customer in the country.
      </p>
    </div>

    <div className="en-prose">
      <p>
        SSEN's distribution network in the north of Scotland covers vast, sparsely populated ground, so its costs per
        customer are structurally higher than any other region's. The scheme takes the excess and charges it to every
        licensed supplier, who recover it from their customers. A separate Shetland Assistance Amount does the same for the
        Shetland network.
      </p>
      <p>
        It's the simplest charge on the bill. The rate is the same in every region and at every time of day, and it's all in
        the unit rate: there's no standing charge. It's charged on suppliers' demand at the grid supply point, which is metered
        use grossed up for network losses. NESO runs the scheme under the Energy Act 2004 and sets the rate each year.
      </p>
    </div>

    <section className="section stack">
      <h2 className="heading-2">The rate</h2>
      <Card eyebrow="Every region" title={`AAHEDC, ${latest.year}`} subtitle={prev ? `Change on ${prev.year}` : undefined}
        footer="Source: NESO AAHEDC tariff statements. Typical use is Ofgem's 2,700 kWh a year.">
        <div className="aahedc-stats">
          <Stat label="Total rate" value={p4(latest.total)} unit="p/kWh" delta={pctChange(latest.total, prev?.total)} deltaUnit="%" deltaDigits={1}
            goodWhen="down" trend={YEARS.map((y) => y.total)} trendColor="ink" />
          <Stat label={PART.main.label} value={p4(latest.main)} unit="p/kWh" delta={pctChange(latest.main, prev?.main)} deltaUnit="%" deltaDigits={1}
            goodWhen="down" trend={YEARS.map((y) => y.main)} trendColor={PART.main.token} />
          <Stat label={PART.shetland.label} value={p4(latest.shetland)} unit="p/kWh" delta={pctChange(latest.shetland, prev?.shetland)} deltaUnit="%" deltaDigits={1}
            goodWhen="down" trend={YEARS.map((y) => y.shetland)} trendColor={PART.shetland.token} />
          <Stat label="A typical year" value={gbp(annualCost(latest.total, TYPICAL_KWH), 2)} meta={`${TYPICAL_KWH.toLocaleString("en-GB")} kWh, with losses`} />
        </div>
      </Card>
    </section>

    <section className="section stack">
      <h2 className="heading-2">Year by year</h2>
      <p className="en-prose">
        Remarkably stable: between {p4(lo)} and {p4(hi)}p/kWh in every year since {YEARS[0].year}. On the chart's zero baseline
        the year-to-year changes barely show.
      </p>
      <Card title="AAHEDC rate by year" subtitle={`p/kWh · ${YEARS[0].year} to ${latest.year}`}
        footer={`Annual cost is for metered use grossed up by a line loss factor of ${LLF}; the real factor varies by region and season, typically 1.07 to 1.10.`}>
        <div className="en-controls">
          <Slider label="Annual consumption" min={500} max={6000} step={50} value={kwh} onChange={setKwh}
            format={(v) => `${v.toLocaleString("en-GB")} kWh`} ticks={["500", "3,250", "6,000"]} />
        </div>
        <Legend items={[{label: PART.main.label, color: PART.main.token}, {label: PART.shetland.label, color: PART.shetland.token}]} />
        <GlPlot label={`AAHEDC rate by year from ${YEARS[0].year} to ${latest.year}, split into the main levy and Shetland Assistance`} deps={[kwh]} render={(width) => {
          type P = {y: AahedcYear; part: keyof typeof PART; v: number};
          const parts: P[] = YEARS.flatMap((y) => [{y, part: "main" as const, v: y.main}, {y, part: "shetland" as const, v: y.shetland}]);
          return Plot.plot({
            ...PLOT_BASE, width, height: 280, marginLeft: 52, marginTop: 24,
            x: {domain: YEARS.map((y) => y.year), label: null, padding: 0.35, tickFormat: (y: string) => (width < 520 ? `’${y.slice(-2)}` : y)},
            y: {label: "p/kWh", labelAnchor: "top", labelArrow: "none", grid: true, zero: true, domain: [0, hi * 1.15], tickFormat: (v: number) => v.toFixed(3)},
            marks: [
              Plot.frame({fill: "var(--surface-sunken)", stroke: null}),
              Plot.barY(parts, Plot.stackY({
                order: ["main", "shetland"], x: (p: P) => p.y.year, y: "v", z: "part", fill: (p: P) => cssVar(PART[p.part].token),
                fillOpacity: (p: P) => (p.y.status === "final" ? 1 : 0.4), stroke: "var(--surface-raised)", strokeWidth: 1,
                channels: {Year: (p: P) => p.y.year, Part: (p: P) => PART[p.part].label, "p/kWh": (p: P) => p4(p.v),
                  [`£ a year at ${kwh.toLocaleString("en-GB")} kWh`]: (p: P) => annualCost(p.v, kwh).toFixed(2)},
                tip: {format: {x: false, y: false, z: false, fill: false, fillOpacity: false}},
              })),
              Plot.text(YEARS, {x: "year", y: "total", text: (y: AahedcYear) => gbp(annualCost(y.total, kwh), 2), dy: -10,
                fill: "var(--ink)", fontWeight: 600, fontSize: 12}),
            ],
          });
        }} />
        <p className="caption muted">Labels show the annual cost at {kwh.toLocaleString("en-GB")} kWh a year.</p>
        <StackTable className="gl-table-dense" label="AAHEDC by year" head={<>
            <StackTh>Year</StackTh><StackTh>Tariffs</StackTh><StackTh className="gl-num">Main levy</StackTh><StackTh className="gl-num">Shetland</StackTh>
            <StackTh className="gl-num">Total p/kWh</StackTh><StackTh className="gl-num">£/year</StackTh></>}>
          {YEARS.slice().reverse().map((y) => <StackRow key={y.fy}>
            <StackCell at="main">{y.year}</StackCell><StackCell at="sub">{STATUS_LABEL[y.status]}</StackCell>
            <StackCell at="more" label="Main levy" className="gl-num">{p4(y.main)}</StackCell><StackCell at="more2" label="Shetland" className="gl-num">{p4(y.shetland)}</StackCell>
            <StackCell at="end2" className="gl-num en-pkwh">{p4(y.total)}</StackCell><StackCell at="end" className="gl-num">{gbp(annualCost(y.total, kwh), 2)}</StackCell>
          </StackRow>)}
        </StackTable>
      </Card>
    </section>

    <section className="section en-prose">
      <h2 className="heading-2">About this data</h2>
      <p>
        Rates are the total scheme tariff from NESO's annual tariff statements, which includes both the main AAHEDC amount and
        the Shetland Assistance Amount. For each year the page uses the final tariff, or the latest draft where there's no
        final yet.
      </p>
      <p>
        Annual costs apply a flat line loss factor of {LLF}. In practice it varies by region and time of year, typically 1.07
        to 1.10 for a household connection.
      </p>
      <NesoCredit />
      <p className="en-links">
        <a href="/energy/electricity-pricing/">How electricity is priced →</a>
        <Link to="/energy/tnuos/">TNUoS: transmission charges →</Link>
        <Link to="/energy/duos/">DUoS: distribution charges by region →</Link>
      </p>
    </section>
  </article>;
}
