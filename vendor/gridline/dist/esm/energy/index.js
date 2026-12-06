import {
  Badge,
  Icon,
  Legend,
  addIcons,
  col,
  cx,
  fmt,
  h,
  hexPath,
  iconEls,
  niceTicks,
  offsetToPixel,
  useState
} from "../chunks/chunk-QZZAEXRH.js";

// src/energy/fuels.ts
var FUEL_ICONS = {
  wind: [["path", "M12 11v10M9 21h6"], ["path", "M12 11l-.6-7.6c0-.6.9-.9 1.2-.3L13 4z"], ["path", "M12 11l6.6 3.9c.5.3.3 1.2-.3 1.2L17.5 16z"], ["path", "M12 11l-6.9 3.4c-.5.3-.2 1.1.3 1.1L6.6 16z"], ["circle", 12, 11, 1.2]],
  solar: [["circle", 12, 12, 4], ["path", "M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"]],
  hydro: [["path", "M12 3c3.5 4.4 6 7.6 6 10.6a6 6 0 0 1-12 0C6 10.6 8.5 7.4 12 3z"], ["path", "M9 14.5c.4 1.4 1.5 2.4 3 2.5"]],
  nuclear: [["circle", 12, 12, 1.4], ["ellipse", 12, 12, 9, 3.6, 0], ["ellipse", 12, 12, 9, 3.6, 60], ["ellipse", 12, 12, 9, 3.6, -60]],
  gas: [["path", "M12 3c.8 3.4 5.5 5.6 5.5 10.3a5.5 5.5 0 0 1-11 0c0-2.6 1.3-4.2 2.6-5.3.2 1.8 1.1 2.8 2.4 3.1-.3-2.8-.6-5.1.5-8.1z"]],
  coal: [["path", "M4 16.5l2.5-7 5.5-3.5 6 3 2 7.5-4 3.5H8z"], ["path", "M9 12l3-1.5 3 2"]],
  oil: [["rect", 6, 3, 12, 18, 1.5], ["path", "M6 8h12M6 16h12"]],
  biomass: [["path", "M5 19C5 11 11 5 19 5c0 8-6 14-14 14z"], ["path", "M5 19l8-8"]],
  storage: [["rect", 3, 7, 16, 10, 1.5], ["path", "M21 10.5v3"], ["path", "M12 8.5l-3 4h3l-1 3"]],
  interconnector: [["path", "M4 8.5h15M15.5 5l3.5 3.5-3.5 3.5"], ["path", "M20 15.5H5M8.5 12L5 15.5 8.5 19"]],
  demand: [["path", "M4 11l8-7 8 7"], ["path", "M6 9.5V20h12V9.5"], ["path", "M12.5 11.5l-2 3h3l-2 3"]],
  other: [["path", "M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"], ["path", "M9.5 10a2.5 2.5 0 1 1 3.2 2.4c-.5.2-.7.6-.7 1.1M12 16.5h.01"]]
};
addIcons(FUEL_ICONS);
var FUELS = ["wind", "solar", "hydro", "nuclear", "gas", "coal", "oil", "biomass", "storage", "interconnector", "other"];
var FUEL_LABEL = { wind: "Wind", solar: "Solar", hydro: "Hydro", nuclear: "Nuclear", gas: "Gas", coal: "Coal", oil: "Oil", biomass: "Biomass", storage: "Storage", interconnector: "Imports", other: "Other" };
function fuelItem(fuel, item) {
  return Object.assign({ label: FUEL_LABEL[fuel], color: "fuel-" + fuel }, item);
}

// src/energy/scales.ts
var CARBON_BANDS = [50, 130, 210, 310];
function carbonStep(v) {
  for (var i = 0; i < CARBON_BANDS.length; i++) if (v < CARBON_BANDS[i]) return i + 1;
  return 5;
}
function priceToken(v, avg) {
  avg = avg || 75;
  if (v < -20) return "price-neg-2";
  if (v < 0) return "price-neg-1";
  if (v < avg * 1.15) return "price-mid";
  if (v < avg * 1.6) return "price-pos-1";
  if (v < 300) return "price-pos-2";
  return "price-spike";
}
var STRONG = { "carbon-4": 1, "carbon-5": 1, "price-neg-2": 1, "price-pos-2": 1, "price-spike": 1 };
var scales = {
  carbon: { token: function(v) {
    return "carbon-" + carbonStep(v);
  }, label: "gCO\u2082/kWh", steps: [{ token: "carbon-1", label: "<50" }, { token: "carbon-2", label: "50" }, { token: "carbon-3", label: "130" }, { token: "carbon-4", label: "210" }, { token: "carbon-5", label: "310+" }] },
  price: { token: function(v, o) {
    return priceToken(v, o && o.avg);
  }, label: "\xA3/MWh", steps: [{ token: "price-neg-2", label: "<\u221220" }, { token: "price-neg-1", label: "<0" }, { token: "price-mid", label: "avg" }, { token: "price-pos-1", label: "+15%" }, { token: "price-pos-2", label: "+60%" }, { token: "price-spike", label: "\xA3300+" }] }
};
function labelInk(token) {
  return STRONG[token] || String(token).indexOf("fuel-") === 0 ? "var(--on-data-strong)" : "var(--ink)";
}

// src/energy/hex.ts
function HexTile(p) {
  var w = p.size || 72, hgt = w * 2 / Math.sqrt(3), token = p.fill || (p.scale && p.value != null ? scales[p.scale].token(p.value) : "hex-ground");
  return h(
    "svg",
    { width: w + 4, height: hgt + 4, viewBox: [-3, -3, w + 6, hgt + 6].join(" "), role: "img", "aria-label": [p.label, p.value != null ? fmt(p.value) + " " + (p.unit || "") : ""].join(" ").trim(), style: { overflow: "visible" } },
    h("path", { d: hexPath(w / 2, hgt / 2, w), fill: col(token), stroke: p.selected ? "var(--selection-halo)" : "none", strokeWidth: 5 }),
    p.selected && h("path", { d: hexPath(w / 2, hgt / 2, w), fill: "none", stroke: "var(--flare)", strokeWidth: 2 }),
    p.icon && h("g", { transform: "translate(" + (w / 2 - w * 0.17) + "," + hgt * 0.2 + ") scale(" + w * 0.34 / 24 + ")", style: { color: labelInk(token) } }, h("g", { className: "gl-icon", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" }, iconEls(p.icon))),
    p.label && h("text", { x: w / 2, y: p.icon ? hgt * 0.68 : hgt * 0.48, textAnchor: "middle", style: { fontFamily: "var(--font-sans)", fontWeight: 600, fontSize: Math.max(10, w * 0.15), fill: labelInk(token) } }, p.label),
    p.value != null && h("text", { x: w / 2, y: p.icon ? hgt * 0.82 : hgt * 0.66, textAnchor: "middle", style: { fontFamily: "var(--font-mono)", fontSize: Math.max(9, w * 0.14), fill: labelInk(token) } }, fmt(p.value, p.digits == null ? 0 : p.digits))
  );
}
var DNO = [
  { id: "P", mpan: 17, code: "N.SCOT", name: "North Scotland", col: 1, row: 0 },
  { id: "N", mpan: 18, code: "S.SCOT", name: "South Scotland", col: 1, row: 1 },
  { id: "G", mpan: 16, code: "N.WEST", name: "North West", col: 1, row: 2 },
  { id: "F", mpan: 15, code: "N.EAST", name: "North East", col: 2, row: 2 },
  { id: "D", mpan: 13, code: "MERS", name: "Merseyside & N Wales", col: 0, row: 3 },
  { id: "M", mpan: 23, code: "YORKS", name: "Yorkshire", col: 1, row: 3 },
  { id: "E", mpan: 14, code: "W.MID", name: "West Midlands", col: 1, row: 4 },
  { id: "B", mpan: 11, code: "E.MID", name: "East Midlands", col: 2, row: 4 },
  { id: "A", mpan: 10, code: "EAST", name: "Eastern", col: 3, row: 4 },
  { id: "K", mpan: 21, code: "S.WALES", name: "South Wales", col: 0, row: 5 },
  { id: "H", mpan: 20, code: "SOUTH", name: "Southern", col: 1, row: 5 },
  { id: "C", mpan: 12, code: "LDN", name: "London", col: 2, row: 5 },
  { id: "L", mpan: 22, code: "S.WEST", name: "South Western", col: 0, row: 6 },
  { id: "J", mpan: 19, code: "S.EAST", name: "South Eastern", col: 2, row: 6 }
];
var DEMO_CARBON = { P: 18, N: 34, G: 112, F: 74, D: 128, M: 262, E: 226, B: 238, A: 156, K: 318, H: 171, C: 198, L: 96, J: 142 };
function dnoCells(values) {
  values = values || DEMO_CARBON;
  return DNO.map(function(d) {
    return Object.assign({}, d, { label: d.code, value: values[d.id] });
  });
}
function HexMap(p) {
  var cells = p.cells || dnoCells(), w = p.size || 52, r = w / Math.sqrt(3);
  var sc = p.scale ? scales[p.scale] : null;
  var hov = useState(null), selS = useState(p.defaultSelected || null), sel = p.selected !== void 0 ? p.selected : selS[0];
  var maxC = 0, maxR = 0;
  cells.forEach(function(c) {
    maxC = Math.max(maxC, c.col + (c.row & 1 ? 0.5 : 0));
    maxR = Math.max(maxR, c.row);
  });
  var W = (maxC + 1) * w + 4, H = maxR * 1.5 * r + 2 * r + 4;
  var hc = hov[0] && cells.filter(function(c) {
    return c.id === hov[0];
  })[0];
  function pick(c) {
    selS[1](c.id);
    p.onSelect && p.onSelect(c);
  }
  return h(
    "div",
    { style: { position: "relative", display: "inline-block" } },
    h(
      "svg",
      { className: "gl-chart ge-hexmap", width: W, height: H, viewBox: [-2, -2, W, H].join(" "), role: "group", "aria-label": p.label || "Regional map" },
      cells.slice().sort(function(a, b) {
        return Number(a.id === sel) - Number(b.id === sel);
      }).map(function(c) {
        var pt = offsetToPixel(c.col, c.row, w), token = c.fill || (sc && c.value != null ? sc.token(c.value, p.scaleOptions) : "hex-ground"), isSel = sel === c.id;
        return h(
          "g",
          { key: c.id, onMouseEnter: function() {
            hov[1](c.id);
          }, onMouseLeave: function() {
            hov[1](null);
          } },
          h("path", { className: cx("ge-hexcell", isSel && "ge-hexcell-sel"), d: hexPath(pt[0], pt[1], w - 1), fill: col(token), tabIndex: 0, role: "button", "aria-pressed": isSel ? "true" : "false", "aria-label": (c.name || c.label) + (c.value != null ? ", " + fmt(c.value, 0) + " " + (p.unit || sc && sc.label || "") : ""), opacity: hov[0] && hov[0] !== c.id ? 0.7 : 1, onClick: function() {
            pick(c);
          }, onKeyDown: function(e) {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              pick(c);
            }
          }, onFocus: function() {
            hov[1](c.id);
          }, onBlur: function() {
            hov[1](null);
          } }),
          isSel && h("path", { className: "ge-hexcell-flare", d: hexPath(pt[0], pt[1], w - 1) }),
          w >= 44 && h("text", { className: "ge-hexlabel", x: pt[0], y: pt[1] - (p.showValues !== false ? 2 : -4), textAnchor: "middle", style: { fill: labelInk(token), fontSize: Math.max(8, w * 0.17) } }, c.label),
          w >= 44 && p.showValues !== false && c.value != null && h("text", { className: "ge-hexval", x: pt[0], y: pt[1] + w * 0.22, textAnchor: "middle", style: { fill: labelInk(token), fontSize: Math.max(8, w * 0.18) } }, fmt(c.value, 0))
        );
      })
    ),
    hc && (function() {
      var pt = offsetToPixel(hc.col, hc.row, w);
      return h("div", { className: "gl-tip-body", style: { opacity: 1, left: pt[0], top: pt[1] - r - 10, bottom: "auto", transform: "translate(-50%,-100%)" } }, h("div", { style: { fontWeight: 600 } }, hc.name || hc.label), hc.value != null && h("span", { className: "gl-num" }, fmt(hc.value, 0) + " " + (p.unit || sc && sc.label || "")));
    })()
  );
}

// src/energy/charts.ts
function shares(data, n) {
  var tot = data.reduce(function(a, d) {
    return a + Math.max(0, d.value);
  }, 0) || 1;
  var raw = data.map(function(d) {
    return Math.max(0, d.value) / tot * n;
  }), fl = raw.map(Math.floor), left = n - fl.reduce(function(a, b) {
    return a + b;
  }, 0);
  raw.map(function(r, i) {
    return [r - fl[i], i];
  }).sort(function(a, b) {
    return b[0] - a[0];
  }).slice(0, left).forEach(function(x) {
    fl[x[1]] += 1;
  });
  return { counts: fl, total: tot };
}
function GenerationMix(p) {
  var data = (p.data || []).slice().sort(function(a, b) {
    return FUELS.indexOf(a.fuel) - FUELS.indexOf(b.fuel);
  });
  var tot = data.reduce(function(a, d) {
    return a + Math.max(0, d.value);
  }, 0) || 1;
  var legend = h(Legend, { items: data.map(function(d) {
    return fuelItem(d.fuel, { value: fmt(d.value / tot * 100, 0) + "%" });
  }) });
  var summary = (p.label || "Generation mix") + ": " + data.map(function(d) {
    return FUEL_LABEL[d.fuel] + " " + fmt(d.value / tot * 100, 0) + "%";
  }).join(", ");
  if (p.variant === "waffle") {
    var colsN = p.columns || 10, n = p.cells || 50, sh = shares(data, n), w = p.hexSize || 24, r = w / Math.sqrt(3), list = [];
    sh.counts.forEach(function(c, i) {
      for (var k = 0; k < c; k++) list.push(data[i].fuel);
    });
    var rows = Math.ceil(n / colsN), W = colsN * w + w / 2 + 2, H = (rows - 1) * 1.5 * r + 2 * r + 2;
    return h(
      "div",
      { style: { display: "flex", flexDirection: "column", gap: 12 } },
      h(
        "svg",
        { className: "ge-waffle", width: W, height: H, viewBox: [-1, -1, W, H].join(" "), role: "img", "aria-label": summary },
        list.map(function(f, i) {
          var pt = offsetToPixel(i % colsN, Math.floor(i / colsN), w);
          return h("path", { key: i, d: hexPath(pt[0], pt[1], w - 1.5), fill: col("fuel-" + f) });
        })
      ),
      p.legend !== false && legend
    );
  }
  return h(
    "div",
    { style: { display: "flex", flexDirection: "column", gap: 12, minWidth: 280 } },
    h("div", { className: "ge-mix-bar", role: "img", "aria-label": summary }, data.map(function(d) {
      return h("span", { key: d.fuel, title: FUEL_LABEL[d.fuel] + " " + fmt(d.value) + " " + (p.unit || "GW"), style: { flex: Math.max(0, d.value) + " 0 0", background: col("fuel-" + d.fuel) } });
    })),
    p.legend !== false && legend
  );
}
function MeritOrder(p) {
  var W = p.width || 600, H = p.height || 260, m = { l: 44, r: 12, t: 16, b: 32 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  var d = (p.data || []).slice().sort(function(a, b) {
    return a.price - b.price;
  });
  var capTot = d.reduce(function(a, x2) {
    return a + x2.capacity;
  }, 0), ticks = niceTicks(0, Math.max.apply(null, d.map(function(x2) {
    return x2.price;
  })) * 1.05), pMax = ticks[ticks.length - 1], xticks = niceTicks(0, capTot).filter(function(t) {
    return t <= capTot * 0.92;
  });
  var x = function(v) {
    return m.l + v / capTot * iw;
  }, y = function(v) {
    return m.t + ih - v / pMax * ih;
  };
  var acc = 0, clearing = null;
  var blocks = d.map(function(b, i) {
    var x0 = acc;
    acc += b.capacity;
    if (clearing == null && p.demand != null && acc >= p.demand) clearing = b;
    return h("rect", { key: i, x: x(x0) + 0.75, y: Math.min(y(b.price), y(0) - 4), width: Math.max(1, x(acc) - x(x0) - 1.5), height: Math.max(4, y(0) - y(b.price)), fill: col("fuel-" + b.fuel), opacity: p.demand != null && x0 > p.demand ? 0.45 : 1 }, h("title", null, (b.label || FUEL_LABEL[b.fuel]) + ": " + fmt(b.capacity) + " " + (p.unit || "GW") + " at \xA3" + fmt(b.price, 0) + "/MWh"));
  });
  var used = [];
  d.forEach(function(b) {
    if (used.indexOf(b.fuel) < 0) used.push(b.fuel);
  });
  return h(
    "div",
    { style: { display: "flex", flexDirection: "column", gap: 12 } },
    h(
      "svg",
      { className: "gl-chart", width: "100%", viewBox: "0 0 " + W + " " + H, style: { maxWidth: W }, role: "img", "aria-label": "Merit order: " + d.length + " blocks, " + fmt(capTot) + " " + (p.unit || "GW") + " total" + (clearing ? "; demand " + fmt(p.demand) + " clears at \xA3" + fmt(clearing.price, 0) + "/MWh on " + FUEL_LABEL[clearing.fuel] : "") },
      ticks.map(function(t, i) {
        return h("g", { key: i }, h("line", { className: "gl-grid", x1: m.l, x2: W - m.r, y1: y(t), y2: y(t) }), h("text", { x: m.l - 6, y: y(t) + 4, textAnchor: "end" }, "\xA3" + fmt(t, 0)));
      }),
      blocks,
      h("line", { className: "gl-axis", x1: m.l, x2: W - m.r, y1: y(0), y2: y(0) }),
      xticks.map(function(t, i) {
        return h("text", { key: i, x: x(t), y: H - 10, textAnchor: i === 0 ? "start" : "middle" }, fmt(t, 0));
      }),
      h("text", { x: W - m.r, y: H - 10, textAnchor: "end" }, p.unit || "GW"),
      clearing && h(
        "g",
        null,
        h("line", { x1: m.l, x2: W - m.r, y1: y(clearing.price), y2: y(clearing.price), stroke: "var(--ink)", strokeWidth: 1, strokeDasharray: "4 3" }),
        h("rect", { x: m.l + 4, y: y(clearing.price) - 20, width: 128, height: 18, fill: "var(--surface-raised)" }),
        h("text", { x: m.l + 8, y: y(clearing.price) - 7, style: { fill: "var(--ink)", fontWeight: 600 } }, "Clears \xA3" + fmt(clearing.price, 2) + "/MWh")
      ),
      p.demand != null && h(
        "g",
        null,
        h("line", { x1: x(p.demand), x2: x(p.demand), y1: m.t - 6, y2: y(0), stroke: "var(--ink)", strokeWidth: 3 }),
        h("text", { x: x(p.demand) + 6, y: m.t + 4, style: { fill: "var(--ink)", fontWeight: 600 } }, "Demand " + fmt(p.demand) + " " + (p.unit || "GW"))
      )
    ),
    h(Legend, { items: used.map(function(f) {
      return fuelItem(f);
    }) })
  );
}
function FrequencyGauge(p) {
  var v = p.value, min = p.min || 49.5, max = p.max || 50.5, band = p.band || [49.8, 50.2], W = 240, H = 150, cx0 = 120, cy0 = 120, R = 92;
  var ang = function(f) {
    var t = Math.max(0, Math.min(1, (f - min) / (max - min)));
    return Math.PI + t * Math.PI;
  };
  var pt = function(a, rr) {
    return [cx0 + rr * Math.cos(a), cy0 + rr * Math.sin(a)];
  };
  var arc = function(a0, a1, rr) {
    var s = pt(a0, rr), e = pt(a1, rr);
    return "M" + s[0] + " " + s[1] + "A" + rr + " " + rr + " 0 0 1 " + e[0] + " " + e[1];
  };
  var ok = v >= band[0] && v <= band[1], np = pt(ang(v), R - 18);
  return h(
    "div",
    { style: { display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 4 } },
    h(
      "svg",
      { className: "gl-chart ge-gauge", width: W, height: H, viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "System frequency " + fmt(v, 3) + " hertz, " + (ok ? "within" : "outside") + " the operational band " + band[0] + " to " + band[1] },
      h("path", { className: "ge-g-track", d: arc(Math.PI, 2 * Math.PI, R) }),
      h("path", { className: "ge-g-band", d: arc(ang(band[0]), ang(band[1]), R) }),
      [min, band[0], 50, band[1], max].map(function(f, i) {
        var a = ang(f), o = pt(a, R + 10), i1 = pt(a, R - 8), i2 = pt(a, R + 8);
        return h("g", { key: i }, h("line", { x1: i1[0], y1: i1[1], x2: i2[0], y2: i2[1], className: f === 50 ? "gl-axis" : "gl-grid", strokeWidth: f === 50 ? 2 : 1 }), h("text", { x: o[0], y: o[1] + (i === 2 ? -2 : 4), textAnchor: i < 2 ? "end" : i > 2 ? "start" : "middle" }, f.toFixed(1)));
      }),
      h("line", { className: "ge-g-needle", x1: cx0, y1: cy0, x2: np[0], y2: np[1] }),
      h("circle", { className: "ge-g-hub", cx: cx0, cy: cy0, r: 5 }),
      h("text", { className: "ge-g-read", x: cx0, y: cy0 + 28, textAnchor: "middle" }, fmt(v, 3), h("tspan", { style: { fontSize: 12, fill: "var(--ink-muted)" } }, " Hz"))
    ),
    h(Badge, { tone: ok ? "positive" : "critical", icon: ok ? "check" : "critical" }, ok ? "Within operational band" : "Frequency excursion")
  );
}
function YieldStrip(p) {
  return h("ul", { className: "ge-yields", style: { listStyle: "none", margin: 0, padding: 0 }, "aria-label": p.label || "Yields" }, p.items.map(function(it, i) {
    var c = col(it.color || "fuel-" + (it.fuel || "other"));
    return h("li", { key: i, className: "ge-yield", title: it.label }, h("span", { className: "ge-yield-hex", style: { background: c } }, h(Icon, { name: it.icon || it.fuel || "bolt", size: 14 })), h("span", null, it.value), it.unit && h("span", { className: "ge-yield-unit" }, it.unit), h("span", { className: "sr-only", style: { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" } }, it.label));
  }));
}
function Pathway(p) {
  var nodes = p.nodes || [], years = [];
  nodes.forEach(function(n) {
    if (years.indexOf(n.year) < 0) years.push(n.year);
  });
  years.sort();
  var colW = p.columnWidth || 150, rowH = 92, w = 40, rowsIn = {}, pos = {};
  nodes.forEach(function(n) {
    var c = years.indexOf(n.year);
    rowsIn[c] = rowsIn[c] || 0;
    pos[n.id] = { x: c * colW + colW / 2, y: rowsIn[c] * rowH + 56 };
    rowsIn[c] += 1;
  });
  var maxRows = Math.max.apply(null, Object.keys(rowsIn).map(function(k) {
    return rowsIn[k];
  }).concat([1]));
  var W = years.length * colW, H = maxRows * rowH + 36, byId = {};
  nodes.forEach(function(n) {
    byId[n.id] = n;
  });
  return h("div", { style: { overflowX: "auto" } }, h(
    "svg",
    { className: "gl-chart ge-pathway", width: W, height: H, viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": (p.label || "Pathway") + ": " + nodes.map(function(n) {
      return n.label + " (" + n.year + ", " + (n.status || "locked") + ")";
    }).join("; ") },
    years.map(function(yv, i) {
      return h("g", { key: yv }, i > 0 && h("line", { className: "gl-grid", x1: i * colW, x2: i * colW, y1: 0, y2: H }), h("text", { className: "ge-pw-year", x: i * colW + colW / 2, y: 14, textAnchor: "middle" }, yv));
    }),
    nodes.map(function(n) {
      return (n.requires || []).map(function(rid) {
        var a = pos[rid], b = pos[n.id];
        if (!a) return null;
        var mx = (a.x + b.x) / 2, done = byId[rid].status === "done" && n.status !== "locked";
        return h("path", { key: rid + n.id, className: cx("ge-pw-link", done && "ge-pw-link-done"), d: "M" + (a.x + w / 2) + " " + a.y + "C" + mx + " " + a.y + " " + mx + " " + b.y + " " + (b.x - w / 2) + " " + b.y });
      });
    }),
    nodes.map(function(n) {
      var q = pos[n.id], st = n.status || "locked";
      return h(
        "g",
        { key: n.id },
        h("path", { className: cx("ge-pw-node", "ge-pw-" + st), d: hexPath(q.x, q.y, w) }),
        n.icon && h("g", { transform: "translate(" + (q.x - 9) + "," + (q.y - 9) + ") scale(.75)", style: { color: st === "done" ? "var(--on-current)" : st === "active" ? "var(--on-flare)" : "var(--ink-muted)" } }, h("g", { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }, iconEls(n.icon))),
        h("text", { className: "ge-pw-label", x: q.x, y: q.y + 36, textAnchor: "middle" }, n.label),
        n.meta && h("text", { x: q.x, y: q.y + 50, textAnchor: "middle" }, n.meta)
      );
    })
  ));
}
export {
  CARBON_BANDS,
  DEMO_CARBON,
  DNO,
  FUELS,
  FUEL_ICONS,
  FUEL_LABEL,
  FrequencyGauge,
  GenerationMix,
  HexMap,
  HexTile,
  MeritOrder,
  Pathway,
  YieldStrip,
  carbonStep,
  dnoCells,
  fuelItem,
  labelInk,
  priceToken,
  scales
};
