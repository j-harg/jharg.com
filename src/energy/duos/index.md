---
title: DUoS — Distribution Use of System
---

# Distribution Use of System

Every electricity bill in Great Britain includes a charge you almost certainly haven't heard of: DUoS, the Distribution Use of System charge. It pays for the wires, transformers, and substations that make up your local distribution network — the infrastructure that runs between the high-voltage national grid and the socket on your wall.

DUoS is collected by the fourteen Distribution Network Operators (DNOs) that divide up Great Britain geographically. Each DNO sets its own rates, which is why someone in South West England pays a materially different network charge from someone in Yorkshire, even on otherwise identical tariffs.

## The Red, Amber, and Green system

The unit-rate portion of DUoS isn't flat — it varies by time of day using a three-band system:

- **Red** — peak demand periods (typically 16:00–19:00 on weekdays). The most expensive band. Rates are 10–100× higher than Green in some regions.
- **Amber** — shoulder periods (mornings and early evenings). Mid-range.
- **Green** — nights, weekends, and most of the day. Cheapest or free.

This structure was designed to send a price signal: if you can shift consumption out of the peak window, the network needs less capacity investment and everyone pays less over time.

## The standing charge

Alongside the unit rates, DUoS includes a fixed daily charge (p/MPAN/day) — one component of the standing charge you see on your bill. This covers the baseline cost of being connected to the network at all, regardless of how much electricity you use.

```js
import * as Plot from "npm:@observablehq/plot";
import * as Inputs from "npm:@observablehq/inputs";
import * as d3 from "npm:d3";

const BAND_COLOR = { red: "#d62828", amber: "#f4a261", green: "#52b788" };

const duos       = await FileAttachment("../../data/duos.json").json();
const bands      = await FileAttachment("../../data/bands.json").json();
const boundaries = await FileAttachment("../../data/dno_boundaries.geojson").json();

// Derived lookups
const allYears = [...new Set(duos.map(d => d.year_label))].sort();
const allDnos  = [...new Map(duos.map(d => [d.bsc_id, d])).values()]
  .sort((a, b) => a.dno_name.localeCompare(b.dno_name));

// Helper: calculate annual costs for a record at a given kWh level
function calcCosts(r, kwh) {
  const red_gbp      = r.red_fraction   * kwh * r.red_p_kwh   / 100;
  const amber_gbp    = r.amber_fraction * kwh * r.amber_p_kwh / 100;
  const green_gbp    = r.green_fraction * kwh * r.green_p_kwh / 100;
  const standing_gbp = r.standing_p_day * 365 / 100;
  const total_gbp    = red_gbp + amber_gbp + green_gbp + standing_gbp;
  return {red_gbp, amber_gbp, green_gbp, standing_gbp, total_gbp};
}
```

---

## Rates by region

Each DNO defines its own Red/Amber/Green windows. The grid shows band structure across all 14 regions for ${allYears.at(-1)}. Numbers on the bars are rates in p/kWh — hover a band for the full breakdown. Below, select a region to see how rates have changed year-over-year.

```js
const shortDno = name => {
  const s = name.replace(/\s*\([^)]+\)\s*$/, "").trim();
  return s.length > 28 ? s.slice(0, 27) + "…" : s;
};

const latestYear = allYears.at(-1);
const dnoOrder = allDnos.map(d => shortDno(d.dno_name));

const fmtMin = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

const gridRows = allDnos.flatMap(dno => {
  const rec = duos.find(d => d.bsc_id === dno.bsc_id && d.year_label === latestYear);
  return ["weekday", "weekend"].flatMap(dayType =>
    (bands[dno.bsc_id][dayType] ?? []).map(({band, start_min, end_min}) => ({
      short_name: shortDno(dno.dno_name),
      dno_name: dno.dno_name,
      day_type: dayType,
      band,
      start_min,
      end_min,
      rate: rec ? rec[`${band}_p_kwh`] : null,
      span: end_min - start_min,
      mid: (start_min + end_min) / 2,
      label: rec ? rec[`${band}_p_kwh`].toFixed(1) : "",
    }))
  );
});

display(Plot.plot({
  width,
  height: allDnos.length * 32 + 60,
  marginLeft: 195,
  marginRight: 10,
  fx: {
    domain: ["weekday", "weekend"],
    label: null,
    tickFormat: d => d === "weekday" ? "Weekday" : "Weekend",
    paddingInner: 0.15,
  },
  x: {
    domain: [0, 1440],
    label: null,
    axis: "top",
    tickFormat: d => `${String(Math.floor(d / 60)).padStart(2, "0")}:00`,
    ticks: [0, 360, 720, 1080, 1440],
  },
  y: {
    domain: dnoOrder,
    label: null,
  },
  color: {
    domain: ["red", "amber", "green"],
    range: [BAND_COLOR.red, BAND_COLOR.amber, BAND_COLOR.green],
    legend: true,
  },
  marks: [
    Plot.barX(gridRows, {
      x1: "start_min",
      x2: "end_min",
      y: "short_name",
      fx: "day_type",
      fill: "band",
      insetTop: 4,
      insetBottom: 4,
      channels: {
        Region: "dno_name",
        Band: d => d.band.charAt(0).toUpperCase() + d.band.slice(1),
        "p/kWh": d => d.rate != null ? d.rate.toFixed(2) : "—",
        Time: d => `${fmtMin(d.start_min)}–${fmtMin(d.end_min)}`,
      },
      tip: { format: { x1: false, x2: false, y: false, fill: false } },
    }),
    Plot.text(gridRows.filter(r => r.span > 120 && r.label), {
      x: "mid",
      y: "short_name",
      fx: "day_type",
      text: "label",
      fill: "white",
      fontWeight: "600",
      fontSize: 9,
    }),
  ],
}));
```

```js
const tbDno = view(Inputs.select(
  allDnos,
  {
    label: "Region",
    format: d => d.dno_name.length > 28 ? d.dno_name.slice(0, 27) + "…" : d.dno_name,
    value: allDnos.find(d => d.bsc_id === "EELC"),
  }
));
```

```js
{
  const tbYears = allYears.filter(y => duos.some(d => d.bsc_id === tbDno.bsc_id && d.year_label === y));
  const tbLatest = tbYears.at(-1);
  const n = tbYears.length;
  const opacity = Object.fromEntries(tbYears.map((y, i) => [
    y, n === 1 ? 1 : 0.12 + (i / (n - 1)) * 0.88,
  ]));
  const segs = tbYears.flatMap(year => {
    const rec = duos.find(d => d.bsc_id === tbDno.bsc_id && d.year_label === year);
    return bands[tbDno.bsc_id].weekday.map(({band, start_min, end_min}) => ({
      x1: start_min / 60,
      x2: end_min / 60,
      y:  rec[`${band}_p_kwh`],
      band, year,
    }));
  });

  display(Plot.plot({
    width: 680,
    height: 260,
    marginLeft: 50,
    marginRight: 16,
    x: {
      domain: [0, 24],
      label: "Hour of day",
      tickFormat: h => `${String(h).padStart(2, "0")}:00`,
      ticks: [0, 3, 6, 9, 12, 15, 18, 21, 24],
    },
    y: { label: "p/kWh", domain: [0, Math.max(...segs.map(s => s.y)) * 1.05] },
    marks: [
      Plot.ruleY([0], { stroke: "var(--theme-foreground-faintest)" }),
      ...tbYears.flatMap(year =>
        Plot.link(segs.filter(s => s.year === year), {
          x1: "x1", x2: "x2", y1: "y", y2: "y",
          stroke: d => BAND_COLOR[d.band],
          strokeWidth: year === tbLatest ? 3 : 1,
          strokeOpacity: opacity[year],
          strokeLinecap: "round",
        })
      ),
      Plot.tip(segs, Plot.pointer({
        x: d => (d.x1 + d.x2) / 2,
        y: "y",
        channels: {
          Year: "year",
          Band: "band",
          "Rate (p/kWh)": d => d.y.toFixed(3),
        },
        format: { x: false, y: false },
      })),
    ],
  }));
}
```

---

## Annual cost calculator

Use the controls below to estimate the DUoS component of an electricity bill for a given region, year, and consumption level. The cost is split into what goes to each time band and to the standing charge.

```js
const calcDno = view(Inputs.select(
  allDnos,
  {
    label: "Region",
    format: d => d.dno_name.length > 28 ? d.dno_name.slice(0, 27) + "…" : d.dno_name,
    value: allDnos.find(d => d.bsc_id === "EELC"),
  }
));
```

```js
// Only show years available for this DNO
const calcYears = allYears.filter(y =>
  duos.some(d => d.bsc_id === calcDno.bsc_id && d.year_label === y)
);
const calcYear = view(Inputs.select(calcYears, {label: "Year", value: calcYears.at(-1)}));
```

```js
const calcKwh = view(Inputs.range([500, 6000], {
  label: "Annual consumption (kWh)",
  value: 2700,
  step: 50,
}));
```

```js
const calcFracs = view((() => {
  const rec = duos.find(d => d.bsc_id === calcDno.bsc_id && d.year_label === calcYear);
  const init = {red: 0.15, amber: 0.45, green: 0.40};

  const bands = ["red", "amber", "green"];
  let vals = {...init};

  const container = document.createElement("div");
  Object.assign(container.style, {marginTop: "0.75rem"});
  container.value = {...vals};

  const inputs = {}, valueLabels = {};

  const syncAll = () => {
    for (const b of bands) {
      inputs[b].value = (vals[b] * 100).toFixed(2);
      valueLabels[b].textContent = (vals[b] * 100).toFixed(1) + "%";
    }
    container.value = {...vals};
    container.dispatchEvent(new Event("input", {bubbles: true}));
  };

  const header = document.createElement("p");
  Object.assign(header.style, {fontSize: "0.85rem", opacity: "0.65", margin: "0 0 6px"});
  header.textContent = "Adjust time-band fractions — default 15/45/40 (red/amber/green) approximates the national D0018 PC1 average.";
  container.appendChild(header);

  for (const band of bands) {
    const color = BAND_COLOR[band];
    const row = document.createElement("div");
    Object.assign(row.style, {display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px"});

    const swatch = document.createElement("span");
    Object.assign(swatch.style, {display: "inline-block", width: "12px", height: "12px", background: color, flexShrink: "0"});

    const name = document.createElement("span");
    Object.assign(name.style, {width: "70px", fontSize: "0.85rem", flexShrink: "0"});
    name.textContent = band.charAt(0).toUpperCase() + band.slice(1);

    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "100";
    slider.step = "0.1";
    slider.value = (vals[band] * 100).toFixed(2);
    Object.assign(slider.style, {flex: "1", accentColor: color});

    const valueLabel = document.createElement("span");
    Object.assign(valueLabel.style, {width: "48px", textAlign: "right", fontSize: "0.85rem", fontVariantNumeric: "tabular-nums", flexShrink: "0"});
    valueLabel.textContent = (vals[band] * 100).toFixed(1) + "%";

    slider.addEventListener("input", () => {
      const newVal = parseFloat(slider.value) / 100;
      const delta = newVal - vals[band];
      const others = bands.filter(b => b !== band);
      vals[band] = newVal;
      others.forEach(o => { vals[o] = Math.max(0, vals[o] - delta / 2); });
      const total = bands.reduce((s, b) => s + vals[b], 0);
      if (total > 0) bands.forEach(b => vals[b] /= total);
      syncAll();
    });

    inputs[band] = slider;
    valueLabels[band] = valueLabel;
    row.append(swatch, name, slider, valueLabel);
    container.appendChild(row);
  }

  const resetBtn = document.createElement("button");
  resetBtn.textContent = "Reset to default";
  Object.assign(resetBtn.style, {marginTop: "4px", fontSize: "0.8rem", cursor: "pointer"});
  resetBtn.addEventListener("click", () => {
    bands.forEach(b => { vals[b] = init[b]; });
    syncAll();
  });
  container.appendChild(resetBtn);

  return container;
})());
```

```js
const calcRecord = duos.find(d => d.bsc_id === calcDno.bsc_id && d.year_label === calcYear);

if (!calcRecord) {
  display(html`<p style="color: #888">No data available for this region and year.</p>`);
} else {
  const adjRec = {...calcRecord, red_fraction: calcFracs.red, amber_fraction: calcFracs.amber, green_fraction: calcFracs.green};
  const c = calcCosts(adjRec, calcKwh);
  const stackData = [
    {component: "Peak (red)",       value: c.red_gbp,      order: 0},
    {component: "Shoulder (amber)", value: c.amber_gbp,    order: 1},
    {component: "Off-peak (green)", value: c.green_gbp,    order: 2},
    {component: "Standing charge",  value: c.standing_gbp, order: 3},
  ];

  display(html`
    <p>
      At <strong>${calcKwh.toLocaleString()} kWh</strong> in
      <strong>${calcRecord.dno_name}</strong> (${calcYear}),
      the DUoS charge would be approximately
      <strong>£${c.total_gbp.toFixed(2)}</strong> per year
      — <strong>£${(c.total_gbp / calcKwh * 100).toFixed(2)}p/kWh</strong> effective rate.
    </p>
  `);

  display(Plot.plot({
    width: 680,
    height: 90,
    marginLeft: 10,
    marginRight: 10,
    x: {label: "Annual DUoS cost (£)", axis: "top"},
    color: {
      domain: ["Peak (red)", "Shoulder (amber)", "Off-peak (green)", "Standing charge"],
      range:  ["#d62828",    "#f4a261",           "#52b788",          "#6c757d"],
      legend: true,
    },
    marks: [
      Plot.barX(stackData, Plot.stackX({
        order: "order",
        x: "value",
        fill: "component",
        y: () => "",
        insetTop: 8,
        insetBottom: 8,
        rx: 3,
      })),
      Plot.text(stackData, Plot.stackX({
        order: "order",
        x: "value",
        fill: "white",
        y: () => "",
        text: d => d.value >= 3 ? `£${d.value.toFixed(0)}` : "",
        textAnchor: "middle",
        fontWeight: "bold",
        fontSize: 13,
      })),
      Plot.ruleX([0]),
    ],
  }));

  const dot = (color) => {
    const s = document.createElement("span");
    Object.assign(s.style, {display:"inline-block", width:"10px", height:"10px", background:color, marginRight:"5px", verticalAlign:"middle"});
    return s;
  };
  display(html`
    <table style="width:100%; border-collapse:collapse; font-size:0.9rem; margin-top:0.5rem">
      <thead>
        <tr style="border-bottom:1px solid #ddd; text-align:left">
          <th style="padding:4px 8px">Component</th>
          <th style="padding:4px 8px; text-align:right">% of usage</th>
          <th style="padding:4px 8px; text-align:right">kWh</th>
          <th style="padding:4px 8px; text-align:right">Rate (p/kWh)</th>
          <th style="padding:4px 8px; text-align:right">Cost (£/yr)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding:4px 8px">${dot(BAND_COLOR.red)}Peak (red)</td>
          <td style="padding:4px 8px; text-align:right">${(calcFracs.red * 100).toFixed(1)}%</td>
          <td style="padding:4px 8px; text-align:right">${(calcFracs.red * calcKwh).toFixed(0)}</td>
          <td style="padding:4px 8px; text-align:right">${calcRecord.red_p_kwh.toFixed(2)}p</td>
          <td style="padding:4px 8px; text-align:right">£${c.red_gbp.toFixed(2)}</td>
        </tr>
        <tr>
          <td style="padding:4px 8px">${dot(BAND_COLOR.amber)}Shoulder (amber)</td>
          <td style="padding:4px 8px; text-align:right">${(calcFracs.amber * 100).toFixed(1)}%</td>
          <td style="padding:4px 8px; text-align:right">${(calcFracs.amber * calcKwh).toFixed(0)}</td>
          <td style="padding:4px 8px; text-align:right">${calcRecord.amber_p_kwh.toFixed(2)}p</td>
          <td style="padding:4px 8px; text-align:right">£${c.amber_gbp.toFixed(2)}</td>
        </tr>
        <tr>
          <td style="padding:4px 8px">${dot(BAND_COLOR.green)}Off-peak (green)</td>
          <td style="padding:4px 8px; text-align:right">${(calcFracs.green * 100).toFixed(1)}%</td>
          <td style="padding:4px 8px; text-align:right">${(calcFracs.green * calcKwh).toFixed(0)}</td>
          <td style="padding:4px 8px; text-align:right">${calcRecord.green_p_kwh.toFixed(2)}p</td>
          <td style="padding:4px 8px; text-align:right">£${c.green_gbp.toFixed(2)}</td>
        </tr>
        <tr style="border-top:1px solid #ddd">
          <td style="padding:4px 8px">Standing charge</td>
          <td style="padding:4px 8px; text-align:right">—</td>
          <td style="padding:4px 8px; text-align:right">—</td>
          <td style="padding:4px 8px; text-align:right">${calcRecord.standing_p_day.toFixed(2)}p/day</td>
          <td style="padding:4px 8px; text-align:right">£${c.standing_gbp.toFixed(2)}</td>
        </tr>
        <tr style="font-weight:bold; border-top:2px solid #333">
          <td style="padding:4px 8px">Total DUoS</td>
          <td style="padding:4px 8px; text-align:right">100%</td>
          <td style="padding:4px 8px; text-align:right">${calcKwh.toLocaleString()}</td>
          <td style="padding:4px 8px; text-align:right">—</td>
          <td style="padding:4px 8px; text-align:right">£${c.total_gbp.toFixed(2)}</td>
        </tr>
      </tbody>
    </table>
  `);
}
```

---

## Compare regions

How does DUoS cost vary across all 14 DNOs at the same consumption level? Costs are calculated using a fixed consumption split of 15% red / 45% amber / 40% green — a round-number approximation of the national D0018 PC1 average. Select a year and consumption to compare.

```js
const cmpYear = view(Inputs.select(allYears, {
  label: "Year",
  value: allYears.at(-2),  // default to most recent complete year
}));
```

```js
const cmpKwh = view(Inputs.range([500, 6000], {
  label: "Annual consumption (kWh)",
  value: 2700,
  step: 50,
}));
```

```js
const cmpView = view(Inputs.radio(["Bar chart", "Map"], {value: "Bar chart", label: "View"}));
```

```js
const STD_FRACS = {red_fraction: 0.15, amber_fraction: 0.45, green_fraction: 0.40};

const cmpRecords = duos
  .filter(d => d.year_label === cmpYear)
  .map(d => {
    const c = calcCosts({...d, ...STD_FRACS}, cmpKwh);
    return {...d, ...c};
  })
  .sort((a, b) => b.total_gbp - a.total_gbp);

const cmpData = cmpRecords.flatMap(d => [
  {dno_name: d.dno_name, component: "Peak (red)",       value: d.red_gbp,      order: 0},
  {dno_name: d.dno_name, component: "Shoulder (amber)", value: d.amber_gbp,    order: 1},
  {dno_name: d.dno_name, component: "Off-peak (green)", value: d.green_gbp,    order: 2},
  {dno_name: d.dno_name, component: "Standing charge",  value: d.standing_gbp, order: 3},
]);

const dnoOrder = cmpRecords.map(d => d.dno_name);

if (cmpView === "Bar chart") {
  display(Plot.plot({
    width: 680,
    height: cmpRecords.length * 30 + 60,
    marginLeft: 260,
    marginRight: 60,
    x: {label: "Annual DUoS cost (£)", axis: "top"},
    y: {
      domain: dnoOrder,
      label: null,
    },
    color: {
      domain: ["Peak (red)", "Shoulder (amber)", "Off-peak (green)", "Standing charge"],
      range:  ["#d62828",    "#f4a261",           "#52b788",          "#6c757d"],
      legend: true,
    },
    marks: [
      Plot.barX(cmpData, Plot.stackX({
        order: "order",
        x: "value",
        y: "dno_name",
        fill: "component",
        insetTop: 3,
        insetBottom: 3,
        rx: 2,
      })),
      Plot.text(cmpRecords, {
        x: d => d.total_gbp,
        y: "dno_name",
        text: d => `£${d.total_gbp.toFixed(0)}`,
        dx: 6,
        fontSize: 11,
        textAnchor: "start",
      }),
      Plot.ruleX([0]),
    ],
  }));
} else {
  const costByBscId = Object.fromEntries(cmpRecords.map(d => [d.bsc_id, d.total_gbp]));
  const costs = cmpRecords.map(d => d.total_gbp);

  // Pre-compute geographic centroids for label placement
  const featureData = boundaries.features
    .filter(f => costByBscId[f.properties.bsc_id] != null)
    .map(f => ({
      bsc_id: f.properties.bsc_id,
      area:   f.properties.Area,
      centroid: d3.geoCentroid(f),
      cost: costByBscId[f.properties.bsc_id],
    }));

  // Small/crowded regions get offset labels + leader lines
  const leaderOffsets = {
    LOND: {dx:  90, dy: -20},
    SEEB: {dx: 100, dy:  25},
  };

  const inRegion   = featureData.filter(d => !leaderOffsets[d.bsc_id]);
  const withLeader = featureData.filter(d =>  leaderOffsets[d.bsc_id]);

  const mapW = Math.min(370, width - 240);
  const mapH = Math.min(640, mapW * 1.52);

  const plt = Plot.plot({
    width:  mapW,
    height: mapH,
    projection: {type: "mercator", domain: boundaries},
    color: {
      type: "linear",
      domain: [Math.min(...costs), Math.max(...costs)],
      scheme: "YlOrRd",
      legend: true,
      label: "Annual DUoS cost (£)",
      tickFormat: d => `£${d.toFixed(0)}`,
    },
    marks: [
      Plot.geo(boundaries.features, {
        fill: d => costByBscId[d.properties.bsc_id] ?? null,
        stroke: "white",
        strokeWidth: 0.5,
        tip: true,
        title: d => {
          const cost = costByBscId[d.properties.bsc_id];
          return `${d.properties.Area}\n${cost != null ? `£${cost.toFixed(2)}` : "no data"}`;
        },
      }),
      // In-region labels (large areas) — white text with dark halo
      Plot.text(inRegion, {
        x: d => d.centroid[0],
        y: d => d.centroid[1],
        text: d => `£${d.cost.toFixed(0)}`,
        fill: "white",
        stroke: "rgba(0,0,0,0.35)",
        strokeWidth: 3,
        paintOrder: "stroke",
        fontWeight: 600,
        fontSize: 10,
        fontFamily: "var(--font-mono)",
      }),
      // Offset labels for crowded regions
      Plot.text(withLeader, {
        x: d => d.centroid[0],
        y: d => d.centroid[1],
        text: d => `£${d.cost.toFixed(0)}`,
        dx: d => leaderOffsets[d.bsc_id].dx,
        dy: d => leaderOffsets[d.bsc_id].dy,
        fill: "var(--ink-navy)",
        stroke: "var(--cream-paper)",
        strokeWidth: 3,
        paintOrder: "stroke",
        fontWeight: 600,
        fontSize: 10,
        fontFamily: "var(--font-mono)",
      }),
    ],
  });

  // Ranked legend — sorted high to low (cmpRecords is already sorted desc)
  const rankDiv = document.createElement("div");
  rankDiv.style.cssText = "display:flex;flex-direction:column;gap:3px;font-size:0.78rem;font-family:var(--font-mono);flex-shrink:0;width:210px;padding-top:56px";

  cmpRecords.forEach((d, i) => {
    const name = d.dno_name.replace(/\s*\([^)]+\)\s*$/, "").trim();
    const row = document.createElement("div");
    row.style.cssText = "display:flex;justify-content:space-between;gap:8px;white-space:nowrap";
    const left = document.createElement("span");
    left.style.cssText = "color:var(--ink-mute,#888);flex-shrink:0";
    left.textContent = `${i + 1}.`;
    const mid = document.createElement("span");
    mid.style.cssText = "flex:1;overflow:hidden;text-overflow:ellipsis";
    mid.textContent = name.length > 27 ? name.slice(0, 26) + "…" : name;
    const right = document.createElement("span");
    right.style.cssText = "flex-shrink:0;font-weight:600";
    right.textContent = `£${d.total_gbp.toFixed(0)}`;
    row.append(left, mid, right);
    rankDiv.append(row);
  });

  const mapWrapper = document.createElement("div");
  mapWrapper.style.cssText = "display:flex;align-items:flex-start;gap:16px";
  mapWrapper.append(plt, rankDiv);
  display(mapWrapper);

  // Draw leader lines by measuring actual rendered positions
  requestAnimationFrame(() => {
    for (const fd of withLeader) {
      // Find the region's path via its tooltip title
      const pathEl = [...plt.querySelectorAll("path")].find(p =>
        p.querySelector("title")?.textContent.startsWith(fd.area)
      );
      // Find the offset text element by label content
      const label = `£${fd.cost.toFixed(0)}`;
      const allTextEls = [...plt.querySelectorAll("text")].filter(t => t.textContent.trim() === label);
      // The offset label is the last match (rendered after in-region labels)
      const textEl = allTextEls.at(-1);
      if (!pathEl || !textEl) continue;

      const pb = pathEl.getBBox();
      const tb = textEl.getBBox();

      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", pb.x + pb.width  / 2);
      line.setAttribute("y1", pb.y + pb.height / 2);
      line.setAttribute("x2", tb.x + tb.width  / 2);
      line.setAttribute("y2", tb.y + tb.height / 2);
      line.setAttribute("stroke", "var(--ink-navy)");
      line.setAttribute("stroke-width", "1");
      line.setAttribute("opacity", "0.5");
      // Insert before the first text group so lines sit under the labels
      const firstTextGroup = plt.querySelector("g[aria-label*='text']");
      plt.insertBefore(line, firstTextGroup ?? null);
    }
  });
}

const missing = ["HYDE", "NORW", "SPOW"].filter(id =>
  !cmpRecords.some(d => d.bsc_id === id)
);
if (missing.length > 0) {
  display(html`<p style="font-size:0.85rem; color:#888">
    ⚠ No data for ${missing.join(", ")} in ${cmpYear}.
  </p>`);
}
```

---

## Rate trends

How have annual DUoS costs changed over time? At 2,700 kWh with 15% red / 45% amber / 40% green consumption split.

```js
{
  // Pre-compute colors so chart and legend share the same palette
  const colorScale = Plot.scale({
    color: { type: "ordinal", domain: allDnos.map(d => d.bsc_id) },
  });

  const defaultIds = new Set(["EELC"]);
  const selected = new Set(defaultIds);

  const chartDiv = document.createElement("div");
  const legendDiv = document.createElement("div");
  legendDiv.style.cssText = "display:flex;flex-direction:column;gap:0;font-size:0.78rem;font-family:var(--font-mono);flex-shrink:0;padding-top:20px";

  // Toggle-all button sits above the chart+legend row, not inside the legend
  const btn = document.createElement("button");
  Object.assign(btn.style, {fontSize: "0.78rem", cursor: "pointer", marginBottom: "6px", display: "inline-block", fontFamily: "var(--font-mono)"});
  const refreshBtn = () => { btn.textContent = selected.size === allDnos.length ? "Deselect all" : "Select all"; };
  refreshBtn();

  const outer = document.createElement("div");
  outer.style.cssText = "display:flex;align-items:flex-start;gap:16px";
  outer.append(chartDiv, legendDiv);

  const wrapper = document.createElement("div");
  wrapper.append(btn, outer);

  const renderChart = (h) => {
    const data = duos
      .filter(d => selected.has(d.bsc_id))
      .map(d => { const c = calcCosts({...d, ...STD_FRACS}, 2700); return {...d, ...c}; });

    chartDiv.innerHTML = "";
    chartDiv.append(Plot.plot({
        width: Math.max(400, width - 200),
        height: h ?? Math.max(300, 20 + allDnos.length * 26),
        marginLeft: 50,
        x: { type: "band", label: null },
        y: { label: "Annual DUoS cost — 2,700 kWh, 15/45/40 split (£)", zero: true },
        color: {
          domain: allDnos.map(d => d.bsc_id),
          range: allDnos.map(d => colorScale.apply(d.bsc_id)),
        },
        marks: [
          Plot.line(data, {
            x: "year_label", y: "total_gbp", stroke: "bsc_id",
            marker: "circle", strokeWidth: 2, curve: "linear",
          }),
          Plot.dot(data, {
            x: "year_label", y: "total_gbp", fill: "bsc_id", r: 4, tip: true,
            title: d => `${allDnos.find(n => n.bsc_id === d.bsc_id)?.dno_name}\n${d.year_label}: £${d.total_gbp.toFixed(2)}`,
          }),
        ],
      }));
  };

  btn.addEventListener("click", () => {
    const addAll = selected.size < allDnos.length;
    allDnos.forEach(d => addAll ? selected.add(d.bsc_id) : selected.delete(d.bsc_id));
    rows.forEach(({bsc_id, row, swatch}) => {
      const on = selected.has(bsc_id);
      row.style.opacity = on ? "1" : "0.35";
      swatch.style.background = on ? colorScale.apply(bsc_id) : "var(--ink-mute, #aaa)";
    });
    refreshBtn();
    renderChart(legendDiv.offsetHeight);
  });

  // Legend rows (each is a toggle)
  const rows = allDnos.map(d => {
    const color = colorScale.apply(d.bsc_id);
    const name = d.dno_name.replace(/\s*\([^)]+\)\s*$/, "").trim();
    const on = selected.has(d.bsc_id);

    const row = document.createElement("div");
    row.style.cssText = `display:flex;align-items:center;gap:7px;white-space:nowrap;cursor:pointer;padding:3px 4px;border-radius:3px;opacity:${on ? 1 : 0.35}`;

    const swatch = document.createElement("span");
    swatch.style.cssText = `display:inline-block;width:16px;height:3px;border-radius:1px;flex-shrink:0;background:${on ? color : "var(--ink-mute, #aaa)"}`;

    const label = document.createElement("span");
    label.textContent = name.length > 26 ? name.slice(0, 25) + "…" : name;

    row.append(swatch, label);
    row.addEventListener("click", () => {
      if (selected.has(d.bsc_id)) { selected.delete(d.bsc_id); row.style.opacity = "0.35"; swatch.style.background = "var(--ink-mute, #aaa)"; }
      else { selected.add(d.bsc_id); row.style.opacity = "1"; swatch.style.background = color; }
      refreshBtn();
      renderChart(legendDiv.offsetHeight);
    });
    row.addEventListener("mouseover", () => { row.style.background = "color-mix(in srgb, var(--ink-navy) 6%, var(--cream-paper))"; });
    row.addEventListener("mouseout",  () => { row.style.background = ""; });

    legendDiv.append(row);
    return {bsc_id: d.bsc_id, row, swatch};
  });

  // Render with estimate first, then correct to actual legend height after layout
  renderChart();
  display(wrapper);
  requestAnimationFrame(() => {
    const legH = legendDiv.offsetHeight;
    if (legH > 50) renderChart(legH);
  });
}
```

---

## About this data

Rates are sourced from each DNO's annual charging statements (published each spring for the following April–March charging year). All figures are for the **Domestic Aggregated** tariff class — the tariff applied to standard domestic (household) meters.

**Data gaps:** HYDE (Scottish Hydro) is missing 2022/23 and 2025/26; NORW (Electricity North West) and SPOW (SP Distribution) are missing 2023/24 and 2024/25 due to non-standard PDF formats in those years.

**Methodology note:** The cost calculator uses the D0018 PC1 demand profile (actual settlement data from 2023/24) to estimate what fraction of a typical household's annual consumption falls in each time band. This fraction is fixed regardless of total consumption — the underlying demand *shape* doesn't change when you use more or less electricity.
