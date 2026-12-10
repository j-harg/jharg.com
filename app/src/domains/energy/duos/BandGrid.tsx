import {useState} from "react";
import * as Plot from "@observablehq/plot";
import {Card, Legend, SegmentedControl} from "../../../gridline";
import {GlPlot, onChartPick, PLOT_BASE} from "../../../lib/GlPlot";
import {Hint} from "../../../lib/Hint";
import {BAND_LABEL, BAND_TOKEN, BANDS, DNOS, hhmm, rate, record, WINDOWS, type Band} from "./data";
import {cssVar} from "../shared";

interface Row { dno: string; name: string; area: string; label: string; band: Band; start: number; end: number; rate: number | null }

/** Each region's Red/Amber/Green windows across the day, with that year's rates on the bars. */
export function BandGrid({year, selected, onSelect}: {year: string; selected: string; onSelect: (dno: string) => void}) {
  const [day, setDay] = useState<"weekday" | "weekend">("weekday");

  return <Card title="When each band applies" subtitle={`${year} · ${day === "weekday" ? "Weekdays" : "Weekends"} · rates in p/kWh on the bars`}
    actions={<SegmentedControl label="Day type" value={day} onChange={(v) => setDay(v as typeof day)}
      options={[{value: "weekday", label: "Weekday"}, {value: "weekend", label: "Weekend"}]} />}
    footer={<>Source: DNO charging statements, Domestic Aggregated tariff. <Hint mouse="Hover a band for details; click a region to select it." touch="Tap a band for details; tap again to select its region." /></>}>
    <Legend items={BANDS.map((b) => ({label: BAND_LABEL[b], color: BAND_TOKEN[b]}))} />
    <GlPlot label={`Red, amber and green time bands by region on ${day}s, ${year}`} deps={[year, selected, day]} render={(width) => {
      const narrow = width < 600;
      const rows: Row[] = DNOS.flatMap((d) => {
        const rec = record(d.id, year);
        const label = narrow ? d.code : d.area;
        return (WINDOWS[d.id]?.[day] ?? []).map((w) => ({
          dno: d.id, name: d.name, area: d.area, label, band: w.band, start: w.start_min, end: w.end_min, rate: rec ? rate(rec, w.band) : null,
        }));
      });
      const order = DNOS.map((d) => (narrow ? d.code : d.area));
      const marginLeft = narrow ? 64 : 160;
      const reach = -marginLeft / (width - marginLeft - 8) * 1440; // x value at the left edge of the labels
      const sel = rows.filter((r) => r.dno === selected);
      const shown = (r: Row) => r.rate!.toFixed(r.rate! < 10 ? 2 : 1);
      // a rate goes on its bar only where there's room
      const fits = (r: Row) => r.rate != null && (narrow ? (r.end - r.start) * (width - marginLeft - 8) / 1440 > shown(r).length * 6.6 + 5
        : (r.end - r.start) * width / 1440 > 40);
      const chart = Plot.plot({
        ...PLOT_BASE,
        width,
        height: DNOS.length * 30 + 40,
        marginLeft,
        marginRight: 8,
        x: {domain: [0, 1440], axis: "top", label: null, ticks: [0, 360, 720, 1080, 1440], tickFormat: (m: number) => hhmm(m), grid: true},
        y: {domain: order, label: null, tickSize: 0, tickPadding: 3},
        marks: [
          // the selected region's row
          Plot.barX(sel.slice(0, 1), {x1: reach, x2: 1440, y: "label", fill: "var(--current-soft)", insetTop: 1, insetBottom: 1, insetRight: -4}),
          // Plot draws axes before marks, so the highlight hides the selected label: redraw it on top
          Plot.text(sel.slice(0, 1), {x: 0, y: "label", text: "label", textAnchor: "end", dx: -3, fill: "var(--current)",
            fontWeight: 700, fontSize: 12, fontFamily: "var(--font-sans)"}),
          Plot.barX(rows, {
            x1: "start", x2: "end", y: "label", fill: (r: Row) => cssVar(BAND_TOKEN[r.band]),
            stroke: "var(--surface-raised)", strokeWidth: 1.5, insetTop: 5, insetBottom: 5,
            channels: {
              Region: (r: Row) => `${r.area} · ${r.name}`,
              Band: (r: Row) => BAND_LABEL[r.band],
              Time: (r: Row) => `${hhmm(r.start)}–${hhmm(r.end)}`,
              "p/kWh": (r: Row) => (r.rate == null ? "no data" : r.rate.toFixed(3)),
            },
            tip: {format: {x1: false, x2: false, y: false, fill: false}},
          }),
          Plot.text(rows.filter(fits), {
            x: (r: Row) => (r.start + r.end) / 2, y: "label", text: shown,
            fill: "var(--on-data-strong)", fontWeight: 600, fontSize: narrow ? 11 : 10,
          }),
        ],
      });
      onChartPick<Row>(chart, (v) => onSelect(v.dno));
      return chart;
    }} />
  </Card>;
}
