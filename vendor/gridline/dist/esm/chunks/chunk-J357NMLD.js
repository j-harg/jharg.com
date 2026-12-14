// src/core/util.ts
import * as React from "react";
var h = React.createElement;
var Frag = React.Fragment;
var { useState, useEffect, useRef } = React;
function cx(...names) {
  return names.filter(Boolean).join(" ");
}
function col(c) {
  if (!c) return "var(--ink-muted)";
  return c[0] === "#" || c.indexOf("var(") === 0 || c.indexOf("rgb") === 0 ? c : "var(--" + c + ")";
}
var uid = 0;
function useId(prefix) {
  const s = useState(function() {
    uid += 1;
    return (prefix || "gl") + "-" + uid;
  });
  return s[0];
}
function useOverflow(chosen) {
  const ref = useRef(null);
  useEffect(function() {
    const el = ref.current;
    if (!el) return;
    const mark = function() {
      const start = el.scrollLeft > 1, end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      if (start || end) el.dataset.more = start && end ? "both" : start ? "start" : "end";
      else delete el.dataset.more;
    };
    mark();
    el.addEventListener("scroll", mark, { passive: true });
    const ro = new ResizeObserver(mark);
    ro.observe(el);
    Array.from(el.children).forEach(function(c) {
      ro.observe(c);
    });
    return function() {
      el.removeEventListener("scroll", mark);
      ro.disconnect();
    };
  });
  useEffect(function() {
    const el = ref.current, on = el && el.querySelector('[aria-pressed="true"], [aria-current="page"]');
    if (!el || !on || el.scrollWidth <= el.clientWidth) return;
    const r = el.getBoundingClientRect(), b = on.getBoundingClientRect();
    if (b.right > r.right - 48) el.scrollLeft += b.right - r.right + 48;
    else if (b.left < r.left + 48) el.scrollLeft += b.left - r.left - 48;
  }, [chosen]);
  return ref;
}
function fmt(v, d) {
  if (v == null || isNaN(v)) return "\u2013";
  return Number(v).toLocaleString("en-GB", { maximumFractionDigits: d == null ? 1 : d, minimumFractionDigits: d == null ? 0 : d });
}
function spTime(sp) {
  const m = (sp - 1) * 30;
  return ("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + m % 60).slice(-2);
}

// src/core/hex.ts
function hexPoints(cx0, cy0, w) {
  const r = w / Math.sqrt(3), pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (60 * i - 90) * Math.PI / 180;
    pts.push([cx0 + r * Math.cos(a), cy0 + r * Math.sin(a)]);
  }
  return pts;
}
function hexPath(cx0, cy0, w) {
  return "M" + hexPoints(cx0, cy0, w).map(function(p) {
    return p[0].toFixed(2) + " " + p[1].toFixed(2);
  }).join("L") + "Z";
}
function offsetToPixel(colI, row, w) {
  const r = w / Math.sqrt(3);
  return [colI * w + (row & 1 ? w / 2 : 0) + w / 2, row * 1.5 * r + r];
}

// src/core/scale.ts
function niceStep(span) {
  const raw = span / 4, e = Math.pow(10, Math.floor(Math.log10(raw || 1))), m = raw / e;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e;
}
function niceTicks(lo, hi) {
  const st = niceStep(hi - lo), a = Math.floor(lo / st) * st, b = Math.ceil(hi / st) * st, out = [];
  for (let v = a; v <= b + st / 2; v += st) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}
function niceMax(v) {
  const e = Math.pow(10, Math.floor(Math.log10(v || 1))), m = v / e;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e;
}

// src/core/icons.ts
var IC = {
  bolt: [["path", "M13 2.5L5 14h6l-1 7.5L18 10h-6z"]],
  "chevron-down": [["path", "M6 9l6 6 6-6"]],
  "chevron-right": [["path", "M9 6l6 6-6 6"]],
  "chevron-left": [["path", "M15 6l-6 6 6 6"]],
  check: [["path", "M5 12.5l4.5 4.5L19 7"]],
  close: [["path", "M6 6l12 12M18 6L6 18"]],
  info: [["circle", 12, 12, 9], ["path", "M12 11v5.5M12 7.8h.01"]],
  warning: [["path", "M12 3.5l9.5 16.5h-19z"], ["path", "M12 10v4.5M12 17.3h.01"]],
  critical: [["path", "M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"], ["path", "M12 7.5v5.5M12 16.3h.01"]],
  success: [["circle", 12, 12, 9], ["path", "M8 12.3l2.8 2.8L16.2 9.5"]],
  search: [["circle", 11, 11, 6.5], ["path", "M20 20l-4.4-4.4"]],
  plus: [["path", "M12 5v14M5 12h14"]],
  minus: [["path", "M5 12h14"]],
  "arrow-up": [["path", "M12 19V5M6 11l6-6 6 6"]],
  "arrow-down": [["path", "M12 5v14M6 13l6 6 6-6"]],
  "arrow-right": [["path", "M5 12h14M13 6l6 6-6 6"]],
  menu: [["path", "M4 7h16M4 12h16M4 17h16"]],
  settings: [["path", "M4 7h9M17 7h3M4 17h3M11 17h9"], ["circle", 15, 7, 2], ["circle", 9, 17, 2]],
  calendar: [["rect", 4, 5, 16, 15, 1.5], ["path", "M4 10h16M8 3v4M16 3v4"]],
  clock: [["circle", 12, 12, 9], ["path", "M12 7v5l3 2"]],
  download: [["path", "M12 4v11M7 10l5 5 5-5M5 20h14"]],
  filter: [["path", "M4 5h16l-6.5 7.5V19l-3 1.5v-8z"]],
  map: [["path", "M8 3.5l3.5 2v4L8 11.5l-3.5-2v-4z"], ["path", "M15.5 3.5l3.5 2v4l-3.5 2-3.5-2v-4z"], ["path", "M11.8 12.5l3.5 2v4l-3.5 2-3.5-2v-4z"]],
  chart: [["path", "M4 4v16h16"], ["path", "M8 16v-4M12 16V8M16 16v-6"]],
  home: [["path", "M4 11l8-7 8 7v9h-5v-6H9v6H4z"]],
  refresh: [["path", "M19.5 12A7.5 7.5 0 1 1 17 6.4M20 4v4.5h-4.5"]],
  external: [["path", "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"]],
  user: [["circle", 12, 8, 4], ["path", "M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5"]],
  bell: [["path", "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"], ["path", "M10 20.5h4"]],
  hex: [["path", "M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"]],
  // drawn for a name nobody has registered
  unknown: [["path", "M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"], ["path", "M9.5 10a2.5 2.5 0 1 1 3.2 2.4c-.5.2-.7.6-.7 1.1M12 16.5h.01"]]
};
function addIcons(icons) {
  Object.assign(IC, icons);
}
function iconEls(name) {
  return (IC[name] || IC.unknown).map(function(e, i) {
    if (e[0] === "path") return h("path", { key: i, d: e[1] });
    if (e[0] === "circle") return h("circle", { key: i, cx: e[1], cy: e[2], r: e[3] });
    if (e[0] === "rect") return h("rect", { key: i, x: e[1], y: e[2], width: e[3], height: e[4], rx: e[5] });
    if (e[0] === "ellipse") return h("ellipse", { key: i, cx: e[1], cy: e[2], rx: e[3], ry: e[4], transform: "rotate(" + e[5] + " 12 12)" });
    return null;
  });
}
function Icon(p) {
  const size = p.size || 20;
  return h("svg", { className: cx("gl-icon", p.className), width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": p.label ? void 0 : true, role: p.label ? "img" : void 0, "aria-label": p.label, style: p.color ? { color: col(p.color) } : void 0 }, iconEls(p.name));
}

// src/core/charts.ts
function Legend(p) {
  return h("ul", { className: "gl-legend", "aria-label": p.label || "Legend" }, p.items.map(function(it) {
    var c = col(it.color);
    var sw = it.shape === "line" ? h("svg", { width: 16, height: 8, "aria-hidden": true }, h("path", { d: "M0 4H16", stroke: c, strokeWidth: 2.5, strokeDasharray: it.dashed ? "3 2" : void 0 })) : h("svg", { width: 12, height: 14, viewBox: "0 0 12 14", "aria-hidden": true }, h("path", { d: hexPath(6, 7, 12), fill: c }));
    return h("li", { key: it.label }, sw, h("span", null, it.label), it.value != null && h("span", { className: "gl-legend-val" }, it.value));
  }));
}
function ScaleLegend(p) {
  return h(
    "div",
    null,
    h("div", { className: "gl-help", style: { marginBottom: 6 } }, p.label),
    h("div", { className: "gl-ramp", role: "img", "aria-label": p.label + " scale: " + p.steps.map(function(s) {
      return s.label;
    }).join(", ") }, p.steps.map(function(s) {
      return h("div", { className: "gl-ramp-step", key: s.token }, h("span", { style: { background: col(s.token) } }), h("span", null, s.label));
    }))
  );
}
function TimeSeries(p) {
  var W = p.width || 640, H = p.height || 220, m = { l: 44, r: 12, t: 14, b: 28 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  var series = p.series || [], n = series[0] ? series[0].values.length : 48, kind = p.kind || "line";
  var stacks = [], base = new Array(n).fill(0);
  if (kind === "stacked") series.forEach(function(s) {
    var lo2 = base.slice(), hi2 = s.values.map(function(v, i) {
      return base[i] + v;
    });
    stacks.push([lo2, hi2]);
    base = hi2;
  });
  var all = kind === "stacked" ? base : [].concat.apply([], series.map(function(s) {
    return s.values;
  }));
  var yt = niceTicks(p.yMin != null ? p.yMin : Math.min(0, Math.min.apply(null, all)), p.yMax != null ? p.yMax : Math.max.apply(null, all) * 1.03), lo = yt[0], hi = yt[yt.length - 1];
  var x = function(i) {
    return m.l + (n === 1 ? 0 : i / (n - 1) * iw);
  }, y = function(v) {
    return m.t + ih - (v - lo) / (hi - lo) * ih;
  };
  function line(vals, step) {
    return vals.map(function(v, i) {
      if (!step || i === 0) return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1);
      return "H" + x(i).toFixed(1) + "V" + y(v).toFixed(1);
    }).join("");
  }
  function area(top, bot) {
    return line(top) + bot.map(function(v, i) {
      return "L" + x(bot.length - 1 - i).toFixed(1) + " " + y(bot[bot.length - 1 - i]).toFixed(1);
    }).join("") + "Z";
  }
  var xt = n === 48 ? [0, 12, 24, 36, 47] : [0, Math.round((n - 1) / 2), n - 1];
  var hov = useState(null), hi_ = hov[0];
  var label = (p.label || "Time series") + ", " + series.map(function(s) {
    return s.name;
  }).join(", ") + " in " + (p.unit || "");
  return h(
    "div",
    { style: { display: "flex", flexDirection: "column", gap: 10, position: "relative" } },
    h(
      "svg",
      {
        className: "gl-chart",
        width: "100%",
        viewBox: "0 0 " + W + " " + H,
        style: { maxWidth: W },
        role: "img",
        "aria-label": label,
        onMouseMove: function(e) {
          var b = e.currentTarget.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * W;
          var i = Math.round((px - m.l) / iw * (n - 1));
          hov[1](i >= 0 && i < n ? i : null);
        },
        onMouseLeave: function() {
          hov[1](null);
        }
      },
      h("rect", { x: m.l, y: m.t, width: iw, height: ih, fill: "var(--surface-sunken)" }),
      yt.map(function(t, i) {
        return h("g", { key: i }, h("line", { className: "gl-grid", x1: m.l, x2: W - m.r, y1: y(t), y2: y(t) }), h("text", { x: m.l - 6, y: y(t) + 4, textAnchor: "end" }, fmt(t, 0)));
      }),
      lo < 0 && h("line", { className: "gl-axis", x1: m.l, x2: W - m.r, y1: y(0), y2: y(0) }),
      p.band && h("rect", { x: m.l, width: iw, y: y(p.band[1]), height: y(p.band[0]) - y(p.band[1]), fill: "var(--positive-soft)", opacity: 0.8 }),
      kind === "stacked" ? series.map(function(s, i) {
        return h("path", { key: s.name, d: area(stacks[i][1], stacks[i][0]), fill: col(s.color), stroke: "var(--surface-sunken)", strokeWidth: 0.75 });
      }) : series.map(function(s, si) {
        var c = col(s.color || "current"), fa = s.forecastFrom;
        var actual = fa != null ? s.values.slice(0, fa + 1) : s.values, fc = fa != null ? s.values.map(function(v, i) {
          return i >= fa ? v : null;
        }) : null;
        return h(
          "g",
          { key: s.name, opacity: s.muted ? 0.35 : 1 },
          kind === "area" && h("path", { d: area(s.values, s.values.map(function() {
            return Math.max(lo, 0);
          })), fill: c, opacity: 0.18 }),
          h("path", { d: line(actual, kind === "step"), fill: "none", stroke: c, strokeWidth: s.emphasis ? 3 : 2, strokeLinejoin: "round" }),
          fc && h("path", { d: fc.map(function(v, i) {
            return v == null ? "" : (i === fa ? "M" : "L") + x(i).toFixed(1) + " " + y(v).toFixed(1);
          }).join(""), fill: "none", stroke: c, strokeWidth: 2, strokeDasharray: "4 3" })
        );
      }),
      p.now != null && h("g", null, h("line", { className: "gl-now", x1: x(p.now), x2: x(p.now), y1: m.t, y2: m.t + ih }), h("rect", { className: "gl-now-flag", x: x(p.now) - 16, y: m.t - 12, width: 32, height: 14 }), h("text", { className: "gl-now-text", x: x(p.now), y: m.t - 2, textAnchor: "middle" }, "NOW")),
      h("line", { className: "gl-axis", x1: m.l, x2: W - m.r, y1: m.t + ih, y2: m.t + ih }),
      xt.map(function(i, k) {
        return h("text", { key: k, x: x(i), y: H - 8, textAnchor: k === 0 ? "start" : k === xt.length - 1 ? "end" : "middle" }, n === 48 ? i === 47 ? "24:00" : spTime(i + 1) : p.xLabels ? p.xLabels[i] : i + 1);
      }),
      p.unit && h("text", { x: m.l + 6, y: m.t + 14, style: { fill: "var(--ink-muted)" } }, p.unit),
      hi_ != null && h("line", { x1: x(hi_), x2: x(hi_), y1: m.t, y2: m.t + ih, stroke: "var(--line-strong)", strokeWidth: 1 })
    ),
    hi_ != null && h(
      "div",
      { className: "gl-tip-body", style: { opacity: 1, top: 0, bottom: "auto", left: x(hi_) / W * 100 + "%", transform: "translate(" + (hi_ > n / 2 ? "-105%" : "5%") + ", 20px)", whiteSpace: "normal", minWidth: 140 } },
      h("div", { style: { fontWeight: 600, marginBottom: 2 } }, n === 48 ? "SP " + (hi_ + 1) + " \xB7 " + spTime(hi_ + 1) : p.xLabels ? p.xLabels[hi_] : "#" + (hi_ + 1)),
      series.slice().reverse().map(function(s) {
        return h("div", { key: s.name, style: { display: "flex", justifyContent: "space-between", gap: 12 } }, h("span", null, s.name), h("span", { className: "gl-num" }, fmt(s.values[hi_]) + " " + (p.unit || "")));
      })
    ),
    p.legend !== false && series.length > 1 && h(Legend, { items: series.map(function(s) {
      return { label: s.name, color: s.color || (kind === "stacked" ? void 0 : "current"), shape: kind === "stacked" ? "hex" : "line" };
    }) })
  );
}
function Sparkline(p) {
  var W = p.width || 120, H = p.height || 32, v = p.values || [], lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), rg = hi - lo || 1;
  var x = function(i) {
    return 2 + i / (v.length - 1) * (W - 6);
  }, y = function(n) {
    return 2 + (H - 4) - (n - lo) / rg * (H - 4);
  };
  var c = col(p.color || "current");
  return h(
    "svg",
    { width: W, height: H, viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": p.label || "Trend from " + fmt(v[0]) + " to " + fmt(v[v.length - 1]) },
    h("path", { d: v.map(function(n, i) {
      return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(n).toFixed(1);
    }).join(""), fill: "none", stroke: c, strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" }),
    h("circle", { cx: x(v.length - 1), cy: y(v[v.length - 1]), r: 2.5, fill: c })
  );
}

// src/core/display.ts
import * as React2 from "react";
function Num(p) {
  var v = typeof p.value === "number" ? fmt(p.value, p.digits).replace(/^-/, "\u2212") : p.value;
  var pre = p.prefix || "", unit = p.unit || "";
  var tight = unit === "%" || unit === "p" || unit.charAt(0) === "/";
  return h("span", { className: cx("gl-n", p.strong && "gl-n-strong") }, pre + (p.signed && typeof p.value === "number" && p.value > 0 ? "+" : "") + v + (p.children || ""), unit && h("span", { className: "gl-n-unit" }, (tight ? "" : "\u2009") + unit));
}
function Badge(p) {
  return h(
    "span",
    { className: cx("gl-badge", p.tone && p.tone !== "neutral" && "gl-badge-" + p.tone) },
    p.tone === "live" ? h("span", { className: "gl-dot", "aria-hidden": true }) : p.icon ? h(Icon, { name: p.icon, size: 13 }) : null,
    p.children
  );
}
function Card(p) {
  return h(
    "section",
    { className: cx("gl-card", p.floating && "gl-card-floating", p.dense && "gl-card-dense", p.className), style: p.style },
    (p.title || p.actions) && h("header", { className: "gl-card-head" }, h("div", null, p.eyebrow && h("div", { className: "gl-overline" }, p.eyebrow), p.title && h("h3", { className: "gl-card-title" }, p.title), p.subtitle && h("p", { className: "gl-card-sub" }, p.subtitle)), p.actions && h("div", { style: { display: "flex", gap: 8 } }, p.actions)),
    h("div", { className: "gl-card-body" }, p.children),
    p.footer && h("footer", { className: "gl-card-foot" }, p.footer)
  );
}
function Delta(p) {
  var dir = p.value > 0 ? "up" : p.value < 0 ? "down" : "flat";
  var good = p.goodWhen ? dir === "flat" ? null : p.goodWhen === dir : null;
  var cls = good == null ? "gl-delta-flat" : good ? "gl-delta-good" : "gl-delta-bad";
  return h("span", { className: cx("gl-delta", cls) }, dir !== "flat" && h(Icon, { name: dir === "up" ? "arrow-up" : "arrow-down", size: 12 }), (p.value > 0 ? "+" : "") + fmt(p.value, p.digits) + (p.unit || ""));
}
function Stat(p) {
  return h(
    "div",
    { className: cx("gl-stat", p.size === "sm" && "gl-stat-sm") },
    h("div", { className: "gl-overline" }, p.label),
    h("div", { className: "gl-stat-value" }, h("span", null, p.value), p.unit && h("span", { className: "gl-stat-unit" }, p.unit)),
    (p.delta != null || p.meta || p.trend) && h("div", { className: "gl-stat-meta" }, p.delta != null && h(Delta, { value: p.delta, unit: p.deltaUnit, goodWhen: p.goodWhen, digits: p.deltaDigits }), p.meta && h("span", null, p.meta), p.trend && h(Sparkline, { values: p.trend, color: p.trendColor || "current", width: 72, height: 20 }))
  );
}
function DataTable(p) {
  var stack = p.columns.some(function(c) {
    return c.at;
  });
  var role = function(r) {
    return stack ? r : void 0;
  };
  return h(
    "div",
    { className: cx("gl-table-wrap", stack && "gl-stack-wrap"), style: p.maxHeight ? { maxHeight: p.maxHeight } : void 0 },
    h(
      "table",
      { role: role("table"), className: cx("gl-table", stack && "gl-stack", p.dense && "gl-table-dense") },
      p.caption && h("caption", { className: "gl-help", style: { textAlign: "left", padding: "8px 12px", captionSide: "bottom" } }, p.caption),
      h("thead", { role: role("rowgroup") }, h("tr", { role: role("row") }, p.columns.map(function(c) {
        return h("th", { key: c.key, role: role("columnheader"), className: c.numeric ? "gl-num" : void 0, scope: "col" }, c.label);
      }))),
      h("tbody", { role: role("rowgroup") }, p.rows.map(function(r, i) {
        var k = r[p.rowKey || "id"] != null ? r[p.rowKey || "id"] : i;
        return h("tr", { key: k, role: role("row"), "aria-selected": p.selected === k ? "true" : void 0 }, p.columns.map(function(c) {
          var v = r[c.key];
          return h("td", { key: c.key, role: role("cell"), className: cx(c.numeric && "gl-num", stack && "gl-at-" + (c.at || "hide")) || void 0 }, c.render ? c.render(v, r) : c.format ? c.format(v, r) : v);
        }));
      }))
    )
  );
}
function Tooltip(p) {
  var id = useId("tip"), ds = useState(false), dismissed = ds[0];
  var child = React2.isValidElement(p.children) ? React2.cloneElement(p.children, { "aria-describedby": [p.children.props["aria-describedby"], id].filter(Boolean).join(" ") }) : p.children;
  return h(
    "span",
    { className: cx("gl-tip", p.open && "gl-tip-open", dismissed && "gl-tip-dismissed"), onKeyDown: function(e) {
      if (e.key === "Escape" && !dismissed) ds[1](true);
    }, onMouseLeave: function() {
      ds[1](false);
    }, onBlur: function() {
      ds[1](false);
    } },
    child,
    h("span", { className: "gl-tip-body", role: "tooltip", id }, p.content)
  );
}
var TONE_ICON = { info: "info", positive: "success", caution: "warning", critical: "critical" };
function Callout(p) {
  var tone = p.tone || "info";
  return h(
    "div",
    { className: cx("gl-callout", "gl-callout-" + tone), role: tone === "critical" ? "alert" : "status" },
    h(Icon, { name: TONE_ICON[tone], size: 20 }),
    h("div", { style: { flex: 1 } }, p.title && h("p", { className: "gl-callout-title" }, p.title), p.children && h("p", { className: "gl-callout-text" }, p.children)),
    p.action
  );
}
function ProgressBar(p) {
  var max = p.max || 100, pct = Math.max(0, Math.min(100, p.value / max * 100));
  return h(
    "div",
    { className: "gl-progress" },
    h("div", { className: "gl-progress-head" }, h("span", { className: "gl-label" }, p.label), h("span", { className: "data gl-num" }, p.valueText || fmt(pct, 0) + "%")),
    h(
      "div",
      { className: "gl-progress-track", role: "progressbar", "aria-valuenow": p.value, "aria-valuemin": 0, "aria-valuemax": max, "aria-label": p.label },
      h("div", { className: "gl-progress-fill", style: { width: pct + "%", background: p.color ? col(p.color) : void 0 } }),
      p.target != null && h("div", { className: "gl-progress-target", style: { left: "calc(" + p.target / max * 100 + "% - 1px)" }, title: "Target" })
    ),
    p.help && h("span", { className: "gl-help" }, p.help)
  );
}
function Tabs(p) {
  var s = useState(p.defaultValue || p.tabs[0] && p.tabs[0].value), v = p.value !== void 0 ? p.value : s[0];
  function onKeyDown(e) {
    var n = p.tabs.length, i = Math.max(0, p.tabs.map(function(t) {
      return t.value;
    }).indexOf(v)), to;
    if (e.key === "ArrowRight") to = (i + 1) % n;
    else if (e.key === "ArrowLeft") to = (i - 1 + n) % n;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = n - 1;
    else return;
    e.preventDefault();
    s[1](p.tabs[to].value);
    p.onChange && p.onChange(p.tabs[to].value);
    var btn = e.currentTarget.querySelectorAll("[role=tab]")[to];
    if (btn) btn.focus();
  }
  return h("div", { className: "gl-tabs", role: "tablist", "aria-label": p.label, onKeyDown }, p.tabs.map(function(t) {
    return h("button", { key: t.value, role: "tab", type: "button", className: "gl-tab", "aria-selected": v === t.value ? "true" : "false", tabIndex: v === t.value ? 0 : -1, onClick: function() {
      s[1](t.value);
      p.onChange && p.onChange(t.value);
    } }, t.icon && h(Icon, { name: t.icon, size: 16 }), t.label, t.count != null && h("span", { className: "gl-tab-count" }, t.count));
  }));
}

export {
  h,
  Frag,
  useState,
  useEffect,
  useRef,
  cx,
  col,
  useId,
  useOverflow,
  fmt,
  spTime,
  hexPoints,
  hexPath,
  offsetToPixel,
  niceStep,
  niceTicks,
  niceMax,
  IC,
  addIcons,
  iconEls,
  Icon,
  Legend,
  ScaleLegend,
  TimeSeries,
  Sparkline,
  Num,
  Badge,
  Card,
  Delta,
  Stat,
  DataTable,
  Tooltip,
  TONE_ICON,
  Callout,
  ProgressBar,
  Tabs
};
