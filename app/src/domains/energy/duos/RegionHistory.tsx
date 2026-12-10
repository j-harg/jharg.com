import * as Plot from "@observablehq/plot";
import {Card, Legend, Stat} from "../../../gridline";
import {GlPlot, PLOT_BASE} from "../../../lib/GlPlot";
import {Hint} from "../../../lib/Hint";
import {BAND_LABEL, BAND_TOKEN, BANDS, DNO_BY_ID, rate, record, WINDOWS, YEARS, yearsFor, type Band} from "./data";
import {cssVar, pctChange} from "../shared";

interface Seg { year: string; band: Band; x1: number; x2: number; y: number }

/** The selected region's rates: headline numbers for `year`, and how the weekday profile has moved year to year. */
export function RegionHistory({dno, year}: {dno: string; year: string}) {
  const d = DNO_BY_ID.get(dno)!;
  const years = yearsFor(dno);
  const shownYear = years.includes(year) ? year : years.at(-1)!;
  const rec = record(dno, shownYear)!;
  const prevYear = years[years.indexOf(shownYear) - 1];
  const prev = prevYear ? record(dno, prevYear) : undefined;
  const series = (f: (r: NonNullable<typeof rec>) => number) => years.map((y) => f(record(dno, y)!));

  const stats = [
    ...BANDS.map((b) => ({label: BAND_LABEL[b], value: rate(rec, b), unit: "p/kWh", prev: prev && rate(prev, b), trend: series((r) => rate(r, b)), color: BAND_TOKEN[b]})),
    {label: "Standing charge", value: rec.standing_p_day, unit: "p/day", prev: prev?.standing_p_day, trend: series((r) => r.standing_p_day), color: "ink-muted"},
  ];

  return <Card eyebrow={d.area} title={d.name} subtitle={`DUoS rates, ${shownYear}${prevYear ? ` · change on ${prevYear}` : ""}`}
    footer={`Source: DNO charging statements, Domestic Aggregated tariff.${years.length < YEARS.length ? ` No data for ${YEARS.filter((y) => !years.includes(y)).join(", ")} in this region.` : ""}`}>
    <div className="en-stats">
      {stats.map((s) => <Stat key={s.label} label={s.label} value={s.value.toFixed(s.value < 1 ? 3 : 2)} unit={s.unit}
        delta={pctChange(s.value, s.prev)} deltaUnit="%" deltaDigits={0} goodWhen="down"
        trend={s.trend.length > 1 ? s.trend : undefined} trendColor={s.color} />)}
    </div>

    <h4 className="heading-4 en-subhead">Weekday rates through the day, every year</h4>
    <p className="caption muted">One line per year: older years are fainter, {years.at(-1)} is the thickest. <Hint mouse="Hover for the rate." touch="Tap a line for the rate." /></p>
    <Legend items={BANDS.map((b) => ({label: BAND_LABEL[b], color: BAND_TOKEN[b], shape: "line" as const}))} />
    <GlPlot label={`Weekday DUoS rate by time of day for ${d.name}, ${years[0]} to ${years.at(-1)}`} deps={[dno]} render={(width) => {
      const n = years.length;
      const segs: Seg[] = years.flatMap((y) => {
        const r = record(dno, y)!;
        return (WINDOWS[dno]?.weekday ?? []).map((w) => ({year: y, band: w.band, x1: w.start_min / 60, x2: w.end_min / 60, y: rate(r, w.band)}));
      });
      return Plot.plot({
        ...PLOT_BASE,
        width,
        height: 260,
        marginLeft: 44,
        x: {domain: [0, 24], label: null, ticks: [0, 6, 12, 18, 24], tickFormat: (h: number) => `${String(h).padStart(2, "0")}:00`},
        y: {label: "p/kWh", labelAnchor: "top", labelArrow: "none", grid: true, nice: true, zero: true},
        marks: [
          Plot.frame({fill: "var(--surface-sunken)", stroke: null}),
          Plot.ruleY([0], {stroke: "var(--line-strong)"}),
          ...years.map((y, i) => Plot.link(segs.filter((s) => s.year === y), {
            x1: "x1", x2: "x2", y1: "y", y2: "y",
            stroke: (s: Seg) => cssVar(BAND_TOKEN[s.band]),
            strokeWidth: y === years.at(-1) ? 3.5 : 1.5,
            strokeOpacity: n === 1 ? 1 : 0.2 + (i / (n - 1)) * 0.8,
            strokeLinecap: "round",
          })),
          Plot.tip(segs, Plot.pointer({
            x: (s: Seg) => (s.x1 + s.x2) / 2, y: "y",
            channels: {Year: "year", Band: (s: Seg) => BAND_LABEL[s.band], "p/kWh": (s: Seg) => s.y.toFixed(3)},
            format: {x: false, y: false},
          })),
        ],
      });
    }} />
  </Card>;
}
