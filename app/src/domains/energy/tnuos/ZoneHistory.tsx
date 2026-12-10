import * as Plot from "@observablehq/plot";
import {Card, Legend, Stat} from "../../../gridline";
import {gbp, GlPlot, PLOT_BASE} from "../../../lib/GlPlot";
import {Hint} from "../../../lib/Hint";
import {annualCost, ET3_FY, PART, PEAK_WINDOW, record, STATUS_LABEL, TCR_FY, TYPICAL, YEARS, ZONE_BY_ID, yearLabel, type TnuosRecord} from "./data";
import {cssVar, pctChange} from "../shared";

interface Bar { rec: TnuosRecord; part: keyof typeof PART; v: number }

/** The selected zone: this year's rates, and how the bill has split between peak and standing charge over time. */
export function ZoneHistory({zone, fy}: {zone: string; fy: number}) {
  const z = ZONE_BY_ID.get(zone)!;
  const recs = YEARS.flatMap((y) => record(zone, y) ?? []);
  const rec = record(zone, fy)!;
  const prev = record(zone, fy - 1);
  const known = recs.filter((r) => r.fy <= fy); // the sparklines stop at this year: forecasts are in the chart
  const typical = (r: TnuosRecord) => annualCost(r, TYPICAL.kwh, TYPICAL.peak).total;

  return <Card eyebrow={`TNUoS zone ${z.zoneNo} · ${z.zoneName}`} title={z.area}
    subtitle={`TNUoS charges, ${rec.year}${rec.status !== "final" ? ` (${STATUS_LABEL[rec.status].toLowerCase()})` : ""}${prev ? ` · change on ${prev.year}` : ""}`}
    footer="Source: NESO TNUoS tariff statements. Typical use is 2,700 kWh a year with 15% of it in the evening peak.">
    <div className="en-stats">
      <Stat label="Evening peak rate" value={rec.peakPKwh.toFixed(3)} unit="p/kWh" meta={PEAK_WINDOW}
        delta={pctChange(rec.peakPKwh, prev?.peakPKwh)} deltaUnit="%" deltaDigits={0} goodWhen="down"
        trend={known.map((r) => r.peakPKwh)} trendColor={PART.peak.token} />
      <Stat label="Standing charge (TDR)" value={(rec.tdrGbpDay * 100).toFixed(2)} unit="p/day" meta="Same in every region"
        delta={pctChange(rec.tdrGbpDay, prev?.tdrGbpDay)} deltaUnit="%" deltaDigits={0} goodWhen="down"
        trend={known.map((r) => r.tdrGbpDay * 100)} trendColor="ink-muted" />
      <Stat label="A typical year" value={gbp(typical(rec), 2)} meta="2,700 kWh, 15% at peak"
        delta={prev && pctChange(typical(rec), typical(prev))} deltaUnit="%" deltaDigits={0} goodWhen="down"
        trend={known.map(typical)} trendColor="ink" />
    </div>

    <h4 className="heading-4 en-subhead">Where a typical year's TNUoS comes from</h4>
    <p className="caption muted">Faded bars are NESO forecasts or drafts, not final tariffs. <Hint mouse="Hover a bar for the numbers." touch="Tap a bar for the numbers." /></p>
    <Legend items={[{label: PART.peak.label, color: PART.peak.token}, {label: PART.standing.label, color: PART.standing.token}]} />
    <GlPlot label={`Typical annual TNUoS in ${z.area} by year, split into the evening peak charge and the standing charge`} deps={[zone, fy]} render={(width) => {
      const bars: Bar[] = recs.flatMap((r) => {
        const c = annualCost(r, TYPICAL.kwh, TYPICAL.peak);
        return [{rec: r, part: "peak" as const, v: c.peak}, {rec: r, part: "standing" as const, v: c.standing}];
      });
      const top = Math.max(...recs.map(typical));
      const marks = [{fy: TCR_FY, text: "TCR"}, {fy: ET3_FY, text: "RIIO-ET3"}].filter((m) => YEARS.includes(m.fy));
      const narrow = width < 560;
      return Plot.plot({
        ...PLOT_BASE, width, height: 260, marginLeft: 44, marginTop: 20,
        x: {domain: recs.map((r) => r.year), label: null, padding: 0.25, tickFormat: (y: string) => (narrow ? `’${y.slice(-2)}` : y)},
        y: {label: null, grid: true, zero: true, domain: [0, top * 1.12], tickFormat: (v: number) => gbp(v)},
        marks: [
          Plot.frame({fill: "var(--surface-sunken)", stroke: null}),
          // the year each change took effect: a rule just left of its bar
          Plot.ruleX(marks, {x: (m: {fy: number}) => yearLabel(m.fy), dx: -width / recs.length / 2, stroke: "var(--ink-muted)", strokeDasharray: "2,3"}),
          Plot.text(marks, {x: (m: {fy: number}) => yearLabel(m.fy), y: top * 1.12, dx: -width / recs.length / 2 + 4, dy: 2, text: "text",
            textAnchor: "start", lineAnchor: "top", fill: "var(--ink-muted)", fontFamily: "var(--font-sans)", fontSize: 11}),
          Plot.barY(bars, Plot.stackY({
            order: ["peak", "standing"], x: (b: Bar) => b.rec.year, y: "v", z: "part",
            fill: (b: Bar) => cssVar(PART[b.part].token),
            fillOpacity: (b: Bar) => (b.rec.status === "final" ? 1 : 0.4),
            stroke: (b: Bar) => (b.rec.fy === fy ? "var(--current)" : "none"), strokeWidth: 1.5,
            channels: {
              Year: (b: Bar) => b.rec.year, Part: (b: Bar) => PART[b.part].label, "£ a year": (b: Bar) => b.v.toFixed(2),
              Tariffs: (b: Bar) => STATUS_LABEL[b.rec.status],
            },
            tip: {format: {x: false, y: false, z: false, fill: false, fillOpacity: false, stroke: false}},
          })),
        ],
      });
    }} />
  </Card>;
}
