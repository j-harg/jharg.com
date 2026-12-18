/* @ds-bundle: {"format":4,"namespace":"Gridline","components":[{"name":"Icon"},{"name":"Button"},{"name":"IconButton"},{"name":"TextField"},{"name":"Select"},{"name":"Checkbox"},{"name":"RadioGroup"},{"name":"Switch"},{"name":"SegmentedControl"},{"name":"Slider"},{"name":"Num"},{"name":"Badge"},{"name":"Card"},{"name":"Stat"},{"name":"DataTable"},{"name":"Tooltip"},{"name":"Callout"},{"name":"ProgressBar"},{"name":"Tabs"},{"name":"TopBar"},{"name":"SideNav"},{"name":"Breadcrumbs"},{"name":"Dialog"},{"name":"Toast"},{"name":"Spinner"},{"name":"Skeleton"},{"name":"EmptyState"},{"name":"HexTile"},{"name":"HexMap"},{"name":"Legend"},{"name":"ScaleLegend"},{"name":"GenerationMix"},{"name":"MeritOrder"},{"name":"TimeSeries"},{"name":"Sparkline"},{"name":"FrequencyGauge"},{"name":"YieldStrip"},{"name":"Pathway"},{"name":"StageRibbon"},{"name":"Podium"},{"name":"SeasonTimeline"},{"name":"HighlightLink"}]} */
(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // window-react:react
  var require_react = __commonJS({
    "window-react:react"(exports, module) {
      module.exports = window.React;
    }
  });

  // src/index.ts
  var index_exports = {};
  __export(index_exports, {
    Badge: () => Badge,
    Breadcrumbs: () => Breadcrumbs,
    Button: () => Button,
    Callout: () => Callout,
    Card: () => Card,
    Checkbox: () => Checkbox,
    DataTable: () => DataTable,
    Delta: () => Delta,
    Dialog: () => Dialog,
    EmptyState: () => EmptyState,
    IC: () => IC,
    Icon: () => Icon,
    IconButton: () => IconButton,
    Legend: () => Legend,
    Num: () => Num,
    ProgressBar: () => ProgressBar,
    RadioGroup: () => RadioGroup,
    ScaleLegend: () => ScaleLegend,
    SegmentedControl: () => SegmentedControl,
    Select: () => Select,
    SideNav: () => SideNav,
    Skeleton: () => Skeleton,
    Slider: () => Slider,
    Sparkline: () => Sparkline,
    Spinner: () => Spinner,
    StackCell: () => StackCell,
    StackGroup: () => StackGroup,
    StackRow: () => StackRow,
    StackTable: () => StackTable,
    StackTh: () => StackTh,
    Stat: () => Stat,
    Switch: () => Switch,
    TONE_ICON: () => TONE_ICON,
    Tabs: () => Tabs,
    TextField: () => TextField,
    TimeSeries: () => TimeSeries,
    Toast: () => Toast,
    Tooltip: () => Tooltip,
    TopBar: () => TopBar,
    Wordmark: () => Wordmark,
    addIcons: () => addIcons,
    col: () => col,
    cx: () => cx,
    fmt: () => fmt,
    hexPath: () => hexPath,
    hexPoints: () => hexPoints,
    iconEls: () => iconEls,
    niceMax: () => niceMax,
    niceStep: () => niceStep,
    niceTicks: () => niceTicks,
    offsetToPixel: () => offsetToPixel,
    spTime: () => spTime,
    useId: () => useId
  });

  // src/core/util.ts
  var React = __toESM(require_react());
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
  function hexPoints(cx0, cy0, w2) {
    const r = w2 / Math.sqrt(3), pts = [];
    for (let i = 0; i < 6; i++) {
      const a = (60 * i - 90) * Math.PI / 180;
      pts.push([cx0 + r * Math.cos(a), cy0 + r * Math.sin(a)]);
    }
    return pts;
  }
  function hexPath(cx0, cy0, w2) {
    return "M" + hexPoints(cx0, cy0, w2).map(function(p) {
      return p[0].toFixed(2) + " " + p[1].toFixed(2);
    }).join("L") + "Z";
  }
  function offsetToPixel(colI, row, w2) {
    const r = w2 / Math.sqrt(3);
    return [colI * w2 + (row & 1 ? w2 / 2 : 0) + w2 / 2, row * 1.5 * r + r];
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

  // src/core/actions.ts
  function Button(p) {
    var rest = Object.assign({}, p);
    ["variant", "size", "icon", "iconRight", "className", "children"].forEach(function(k) {
      delete rest[k];
    });
    var is = p.size === "lg" ? 20 : p.size === "sm" ? 14 : 16;
    return h(
      "button",
      Object.assign({ type: "button" }, rest, { className: cx("gl-btn", "gl-btn-" + (p.variant || "secondary"), p.size && "gl-btn-" + p.size, p.className) }),
      p.icon && h(Icon, { name: p.icon, size: is }),
      p.children,
      p.iconRight && h(Icon, { name: p.iconRight, size: is })
    );
  }
  function IconButton(p) {
    var rest = Object.assign({}, p);
    ["variant", "size", "icon", "label", "className"].forEach(function(k) {
      delete rest[k];
    });
    return h("button", Object.assign({ type: "button", "aria-label": p.label, title: p.label }, rest, { className: cx("gl-btn", "gl-btn-icon", "gl-btn-" + (p.variant || "secondary"), p.size && "gl-btn-" + p.size, p.className) }), h(Icon, { name: p.icon, size: p.size === "sm" ? 14 : 18 }));
  }

  // src/core/inputs.ts
  function Field(p) {
    return h(
      "div",
      { className: "gl-field", style: p.style },
      h("label", { className: "gl-label", htmlFor: p.id }, p.label),
      p.children,
      p.error ? h("span", { className: "gl-error", id: p.id + "-msg" }, h(Icon, { name: "critical", size: 14 }), p.error) : p.help ? h("span", { className: "gl-help", id: p.id + "-msg" }, p.help) : null
    );
  }
  function TextField(p) {
    var id = useId("tf");
    var input = h("input", { id, className: "gl-input", type: p.type || "text", value: p.value, defaultValue: p.defaultValue, placeholder: p.placeholder, disabled: p.disabled, onChange: p.onChange, inputMode: p.unit ? "decimal" : void 0, "aria-invalid": p.error ? "true" : void 0, "aria-describedby": p.error || p.help ? id + "-msg" : void 0 });
    return h(Field, { id, label: p.label, help: p.help, error: p.error, style: p.style }, p.unit ? h("div", { className: "gl-affix" }, input, h("span", { className: "gl-unit" }, p.unit)) : input);
  }
  function Select(p) {
    var id = useId("sel");
    return h(
      Field,
      { id, label: p.label, help: p.help, error: p.error, style: p.style },
      h(
        "select",
        { id, className: "gl-input", value: p.value, defaultValue: p.defaultValue, onChange: p.onChange, disabled: p.disabled, "aria-describedby": p.error || p.help ? id + "-msg" : void 0 },
        (p.options || []).map(function(o) {
          var v = typeof o === "string" ? o : o.value;
          return h("option", { key: v, value: v }, typeof o === "string" ? o : o.label);
        })
      )
    );
  }
  function Checkbox(p) {
    return h("label", { className: "gl-check" }, h("input", { type: "checkbox", checked: p.checked, defaultChecked: p.defaultChecked, disabled: p.disabled, onChange: p.onChange }), h("span", null, p.label));
  }
  function RadioGroup(p) {
    var name = useId("rg");
    var s = useState(p.defaultValue), v = p.value !== void 0 ? p.value : s[0];
    return h(
      "fieldset",
      { className: "gl-group" },
      h("legend", { className: "gl-label" }, p.label),
      (p.options || []).map(function(o) {
        var val = typeof o === "string" ? o : o.value;
        return h("label", { className: "gl-check", key: val }, h("input", { type: "radio", name, value: val, checked: v === val, disabled: o.disabled, onChange: function() {
          s[1](val);
          p.onChange && p.onChange(val);
        } }), h("span", null, typeof o === "string" ? o : o.label));
      })
    );
  }
  function Switch(p) {
    return h("label", { className: "gl-switch" }, h("input", { type: "checkbox", role: "switch", checked: p.checked, defaultChecked: p.defaultChecked, disabled: p.disabled, onChange: p.onChange }), h("span", null, p.label));
  }
  function SegmentedControl(p) {
    var s = useState(p.defaultValue || p.options[0] && (p.options[0].value || p.options[0])), v = p.value !== void 0 ? p.value : s[0];
    var ref = useOverflow(v);
    return h("div", { ref, className: "gl-seg", role: "group", "aria-label": p.label }, p.options.map(function(o) {
      var val = typeof o === "string" ? o : o.value;
      return h("button", { key: val, type: "button", className: "gl-seg-btn", "aria-pressed": v === val ? "true" : "false", onClick: function() {
        s[1](val);
        p.onChange && p.onChange(val);
      } }, typeof o === "string" ? o : o.label);
    }));
  }
  function Slider(p) {
    var id = useId("sl");
    var s = useState(p.defaultValue != null ? p.defaultValue : p.min || 0), v = p.value !== void 0 ? p.value : s[0];
    var shown = p.format ? p.format(v) : fmt(v);
    return h(
      "div",
      { className: "gl-slider" },
      h("div", { className: "gl-slider-head" }, h("label", { className: "gl-label", htmlFor: id }, p.label), h("span", { className: "data gl-num" }, shown)),
      h("input", { id, type: "range", min: p.min || 0, max: p.max == null ? 100 : p.max, step: p.step || 1, value: v, "aria-valuetext": shown, onChange: function(e) {
        var n = Number(e.target.value);
        s[1](n);
        p.onChange && p.onChange(n);
      } }),
      p.ticks && h("div", { className: "gl-slider-ticks", "aria-hidden": true }, p.ticks.map(function(t2, i) {
        return h("span", { key: i }, t2);
      }))
    );
  }

  // src/core/display.ts
  var React2 = __toESM(require_react());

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
        yt.map(function(t2, i) {
          return h("g", { key: i }, h("line", { className: "gl-grid", x1: m.l, x2: W - m.r, y1: y(t2), y2: y(t2) }), h("text", { x: m.l - 6, y: y(t2) + 4, textAnchor: "end" }, fmt(t2, 0)));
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
      var n = p.tabs.length, i = Math.max(0, p.tabs.map(function(t2) {
        return t2.value;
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
    return h("div", { className: "gl-tabs", role: "tablist", "aria-label": p.label, onKeyDown }, p.tabs.map(function(t2) {
      return h("button", { key: t2.value, role: "tab", type: "button", className: "gl-tab", "aria-selected": v === t2.value ? "true" : "false", tabIndex: v === t2.value ? 0 : -1, onClick: function() {
        s[1](t2.value);
        p.onChange && p.onChange(t2.value);
      } }, t2.icon && h(Icon, { name: t2.icon, size: 16 }), t2.label, t2.count != null && h("span", { className: "gl-tab-count" }, t2.count));
    }));
  }

  // src/core/stacktable.ts
  var React3 = __toESM(require_react());
  function StackTable(p) {
    const tablet = p.stackAt === "tablet" && "gl-stack-tablet";
    return h(
      "div",
      { className: cx("gl-table-wrap gl-stack-wrap", tablet, p.wrapClassName) },
      h(
        "table",
        { role: "table", "aria-label": p.label, className: cx("gl-table gl-stack", tablet, p.dense && "gl-table-dense", p.className) },
        h("thead", { role: "rowgroup" }, h("tr", { role: "row" }, p.head)),
        h("tbody", { role: "rowgroup" }, p.children)
      )
    );
  }
  function StackTh(p) {
    const { onPhone, width, className, style, ...rest } = p;
    return h("th", {
      scope: "col",
      role: "columnheader",
      className: cx(onPhone && "gl-stack-th", width && "gl-col-set", className) || void 0,
      style: width ? { ...style, width } : style,
      ...rest
    });
  }
  function StackRow(p) {
    return h("tr", { role: "row", ...p });
  }
  function StackCell(p) {
    const { at, label, className, ...rest } = p;
    return h("td", { role: "cell", "data-label": label, className: cx("gl-at-" + at, className), ...rest });
  }
  function StackGroup(p) {
    return h("tr", { role: "row", className: cx("gl-stack-group", p.className) }, h("td", { role: "cell", colSpan: p.cols, className: "gl-overline" }, p.children));
  }

  // src/core/navigation.ts
  function Wordmark(p) {
    return h("a", { className: "gl-wordmark", href: p.href || "#" }, h("svg", { width: 24, height: 24, viewBox: "0 0 120 120", "aria-hidden": true }, h("polygon", { points: "60,4 108.5,32 108.5,88 60,116 11.5,88 11.5,32", fill: "var(--current)" }), h("path", { d: "M48 31V75L36 81.93 26 76.15M64 25V95M84 36.5V83.5M64 60H84", fill: "none", stroke: "var(--on-current)", strokeWidth: 8.5, strokeLinejoin: "miter" })), p.children || "Gridline");
  }
  function TopBar(p) {
    var here = (p.items || []).filter(function(it) {
      return it.current;
    })[0], ref = useOverflow(here && here.label);
    return h(
      "header",
      { className: "gl-topbar" },
      h(Wordmark, null, p.product),
      h("nav", { ref, className: "gl-topbar-nav", "aria-label": "Primary" }, (p.items || []).map(function(it) {
        return h("a", { key: it.label, href: it.href || "#", className: "gl-nav-item", "aria-current": it.current ? "page" : void 0 }, it.label);
      })),
      h("div", { className: "gl-topbar-spacer" }),
      p.actions
    );
  }
  function SideNav(p) {
    return h("nav", { className: "gl-sidenav", "aria-label": p.label || "Section" }, (p.sections || []).map(function(sec, si) {
      return h(Frag, { key: si }, sec.title && h("div", { className: "gl-sidenav-section" }, sec.title), sec.items.map(function(it) {
        return h("a", { key: it.label, href: it.href || "#", className: "gl-nav-item", "aria-current": it.current ? "page" : void 0 }, it.icon && h(Icon, { name: it.icon, size: 18 }), it.label, it.badge && h("span", { style: { marginLeft: "auto" } }, it.badge));
      }));
    }));
  }
  function Breadcrumbs(p) {
    var items = p.items || [];
    return h("nav", { "aria-label": "Breadcrumb" }, h("ol", { className: "gl-crumbs", style: { listStyle: "none", margin: 0, padding: 0 } }, items.map(function(it, i) {
      var last = i === items.length - 1;
      return h("li", { key: i, style: { display: "inline-flex", alignItems: "center", gap: 4 } }, last ? h("span", { "aria-current": "page" }, it.label) : h("a", { href: it.href || "#" }, it.label), !last && h(Icon, { name: "chevron-right", size: 14 }));
    })));
  }

  // src/core/feedback.ts
  var TABBABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  function Dialog(p) {
    var tid = useId("dlg"), ref = useRef(null), isOpen = p.open !== false;
    useEffect(function() {
      if (!isOpen || p.inline) return void 0;
      var prev = document.activeElement, root = ref.current;
      var first = root && root.querySelector(TABBABLE);
      (first || root).focus();
      return function() {
        if (prev && prev.focus) prev.focus();
      };
    }, [isOpen, p.inline]);
    function onKeyDown(e) {
      if (e.key === "Escape" && typeof p.onClose === "function") {
        e.stopPropagation();
        p.onClose();
        return;
      }
      if (e.key !== "Tab" || p.inline) return;
      var list = Array.prototype.slice.call(ref.current.querySelectorAll(TABBABLE)), last = list[list.length - 1], at = document.activeElement;
      if (!list.length) {
        e.preventDefault();
        return;
      }
      if (e.shiftKey && (at === list[0] || at === ref.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && at === last) {
        e.preventDefault();
        list[0].focus();
      }
    }
    if (!isOpen) return null;
    var box = h(
      "div",
      { className: "gl-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": tid, tabIndex: -1, ref, onKeyDown },
      h("div", { className: "gl-dialog-head" }, h("h2", { className: "gl-dialog-title", id: tid }, p.title), p.onClose !== null && h(IconButton, { icon: "close", label: "Close", variant: "ghost", size: "sm", onClick: p.onClose })),
      h("div", { className: "gl-dialog-body" }, p.children),
      p.actions && h("div", { className: "gl-dialog-foot" }, p.actions)
    );
    return h("div", { className: "gl-scrim", style: p.inline ? void 0 : { position: "fixed", inset: 0, zIndex: "var(--z-modal)" } }, box);
  }
  function Toast(p) {
    var tone = p.tone || "info";
    var c = { info: "var(--ink-inverse)", positive: "var(--ink-inverse)", caution: "var(--ink-inverse)", critical: "var(--ink-inverse)" }[tone];
    return h(
      "div",
      { className: "gl-toast", role: "status" },
      h(Icon, { name: TONE_ICON[tone], size: 20, color: c }),
      h("div", { style: { flex: 1 } }, h("strong", null, p.title), p.children),
      p.action,
      p.onDismiss && h("button", { className: "gl-btn gl-btn-ghost gl-btn-sm", "aria-label": "Dismiss", onClick: p.onDismiss, style: { color: "var(--ink-inverse)", textDecoration: "none" } }, h(Icon, { name: "close", size: 14 }))
    );
  }
  function Spinner(p) {
    var s = p.size || 24;
    return h("span", { role: "status", "aria-label": p.label || "Loading", style: { display: "inline-flex" } }, h(
      "svg",
      { className: "gl-spin", width: s, height: s, viewBox: "0 0 24 24", "aria-hidden": true },
      [0, 1, 2, 3, 4, 5].map(function(i) {
        var a = (-90 + i * 60) * Math.PI / 180;
        return h("circle", { key: i, cx: 12 + 8 * Math.cos(a), cy: 12 + 8 * Math.sin(a), r: 2.4, fill: "currentColor", opacity: 0.2 + i * 0.16 });
      })
    ));
  }
  function Skeleton(p) {
    var lines = p.lines || 3;
    if (p.variant === "chart") return h("div", { className: "gl-skel", style: { height: p.height || 160, width: "100%" }, "aria-hidden": true });
    return h("div", { "aria-hidden": true, style: { display: "flex", flexDirection: "column", gap: 8 } }, Array.from({ length: lines }).map(function(_, i) {
      return h("div", { key: i, className: "gl-skel", style: { height: 12, width: i === lines - 1 ? "60%" : "100%" } });
    }));
  }
  function EmptyState(p) {
    return h(
      "div",
      { className: "gl-empty" },
      h(
        "svg",
        { width: 72, height: 64, viewBox: "0 0 72 64", "aria-hidden": true },
        [[22, 16], [50, 16], [8, 40], [36, 40], [64, 40]].map(function(c, i) {
          return h("path", { key: i, d: hexPath(c[0], c[1], 26), fill: i === 3 ? "var(--current-soft)" : "var(--hex-ground)", stroke: i === 3 ? "var(--current)" : "none", strokeWidth: 1.5, strokeDasharray: i === 3 ? "3 3" : void 0 });
        })
      ),
      h("h3", null, p.title),
      p.children && h("p", null, p.children),
      p.action
    );
  }

  // src/energy/index.ts
  var energy_exports = {};
  __export(energy_exports, {
    CARBON_BANDS: () => CARBON_BANDS,
    DEMO_CARBON: () => DEMO_CARBON,
    DNO: () => DNO,
    FUELS: () => FUELS,
    FUEL_ICONS: () => FUEL_ICONS,
    FUEL_LABEL: () => FUEL_LABEL,
    FrequencyGauge: () => FrequencyGauge,
    GenerationMix: () => GenerationMix,
    HexMap: () => HexMap,
    HexTile: () => HexTile,
    MeritOrder: () => MeritOrder,
    Pathway: () => Pathway,
    YieldStrip: () => YieldStrip,
    carbonStep: () => carbonStep,
    dnoCells: () => dnoCells,
    fuelItem: () => fuelItem,
    labelInk: () => labelInk,
    priceToken: () => priceToken,
    scales: () => scales
  });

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
    var w2 = p.size || 72, hgt = w2 * 2 / Math.sqrt(3), token = p.fill || (p.scale && p.value != null ? scales[p.scale].token(p.value) : "hex-ground");
    return h(
      "svg",
      { width: w2 + 4, height: hgt + 4, viewBox: [-3, -3, w2 + 6, hgt + 6].join(" "), role: "img", "aria-label": [p.label, p.value != null ? fmt(p.value) + " " + (p.unit || "") : ""].join(" ").trim(), style: { overflow: "visible" } },
      h("path", { d: hexPath(w2 / 2, hgt / 2, w2), fill: col(token), stroke: p.selected ? "var(--selection-halo)" : "none", strokeWidth: 5 }),
      p.selected && h("path", { d: hexPath(w2 / 2, hgt / 2, w2), fill: "none", stroke: "var(--flare)", strokeWidth: 2 }),
      p.icon && h("g", { transform: "translate(" + (w2 / 2 - w2 * 0.17) + "," + hgt * 0.2 + ") scale(" + w2 * 0.34 / 24 + ")", style: { color: labelInk(token) } }, h("g", { className: "gl-icon", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" }, iconEls(p.icon))),
      p.label && h("text", { x: w2 / 2, y: p.icon ? hgt * 0.68 : hgt * 0.48, textAnchor: "middle", style: { fontFamily: "var(--font-sans)", fontWeight: 600, fontSize: Math.max(10, w2 * 0.15), fill: labelInk(token) } }, p.label),
      p.value != null && h("text", { x: w2 / 2, y: p.icon ? hgt * 0.82 : hgt * 0.66, textAnchor: "middle", style: { fontFamily: "var(--font-mono)", fontSize: Math.max(9, w2 * 0.14), fill: labelInk(token) } }, fmt(p.value, p.digits == null ? 0 : p.digits))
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
    var cells = p.cells || dnoCells(), w2 = p.size || 52, r = w2 / Math.sqrt(3);
    var sc = p.scale ? scales[p.scale] : null;
    var hov = useState(null), selS = useState(p.defaultSelected || null), sel = p.selected !== void 0 ? p.selected : selS[0];
    var maxC = 0, maxR = 0;
    cells.forEach(function(c) {
      maxC = Math.max(maxC, c.col + (c.row & 1 ? 0.5 : 0));
      maxR = Math.max(maxR, c.row);
    });
    var W = (maxC + 1) * w2 + 4, H = maxR * 1.5 * r + 2 * r + 4;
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
          var pt = offsetToPixel(c.col, c.row, w2), token = c.fill || (sc && c.value != null ? sc.token(c.value, p.scaleOptions) : "hex-ground"), isSel = sel === c.id;
          return h(
            "g",
            { key: c.id, onMouseEnter: function() {
              hov[1](c.id);
            }, onMouseLeave: function() {
              hov[1](null);
            } },
            h("path", { className: cx("ge-hexcell", isSel && "ge-hexcell-sel"), d: hexPath(pt[0], pt[1], w2 - 1), fill: col(token), tabIndex: 0, role: "button", "aria-pressed": isSel ? "true" : "false", "aria-label": (c.name || c.label) + (c.value != null ? ", " + fmt(c.value, 0) + " " + (p.unit || sc && sc.label || "") : ""), opacity: hov[0] && hov[0] !== c.id ? 0.7 : 1, onClick: function() {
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
            isSel && h("path", { className: "ge-hexcell-flare", d: hexPath(pt[0], pt[1], w2 - 1) }),
            w2 >= 44 && h("text", { className: "ge-hexlabel", x: pt[0], y: pt[1] - (p.showValues !== false ? 2 : -4), textAnchor: "middle", style: { fill: labelInk(token), fontSize: Math.max(8, w2 * 0.17) } }, c.label),
            w2 >= 44 && p.showValues !== false && c.value != null && h("text", { className: "ge-hexval", x: pt[0], y: pt[1] + w2 * 0.22, textAnchor: "middle", style: { fill: labelInk(token), fontSize: Math.max(8, w2 * 0.18) } }, fmt(c.value, 0))
          );
        })
      ),
      hc && (function() {
        var pt = offsetToPixel(hc.col, hc.row, w2);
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
      var colsN = p.columns || 10, n = p.cells || 50, sh = shares(data, n), w2 = p.hexSize || 24, r = w2 / Math.sqrt(3), list = [];
      sh.counts.forEach(function(c, i) {
        for (var k = 0; k < c; k++) list.push(data[i].fuel);
      });
      var rows = Math.ceil(n / colsN), W = colsN * w2 + w2 / 2 + 2, H = (rows - 1) * 1.5 * r + 2 * r + 2;
      return h(
        "div",
        { style: { display: "flex", flexDirection: "column", gap: 12 } },
        h(
          "svg",
          { className: "ge-waffle", width: W, height: H, viewBox: [-1, -1, W, H].join(" "), role: "img", "aria-label": summary },
          list.map(function(f, i) {
            var pt = offsetToPixel(i % colsN, Math.floor(i / colsN), w2);
            return h("path", { key: i, d: hexPath(pt[0], pt[1], w2 - 1.5), fill: col("fuel-" + f) });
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
    })) * 1.05), pMax = ticks[ticks.length - 1], xticks = niceTicks(0, capTot).filter(function(t2) {
      return t2 <= capTot * 0.92;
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
        ticks.map(function(t2, i) {
          return h("g", { key: i }, h("line", { className: "gl-grid", x1: m.l, x2: W - m.r, y1: y(t2), y2: y(t2) }), h("text", { x: m.l - 6, y: y(t2) + 4, textAnchor: "end" }, "\xA3" + fmt(t2, 0)));
        }),
        blocks,
        h("line", { className: "gl-axis", x1: m.l, x2: W - m.r, y1: y(0), y2: y(0) }),
        xticks.map(function(t2, i) {
          return h("text", { key: i, x: x(t2), y: H - 10, textAnchor: i === 0 ? "start" : "middle" }, fmt(t2, 0));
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
      var t2 = Math.max(0, Math.min(1, (f - min) / (max - min)));
      return Math.PI + t2 * Math.PI;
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
    var colW = p.columnWidth || 150, rowH = 92, w2 = 40, rowsIn = {}, pos = {};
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
          return h("path", { key: rid + n.id, className: cx("ge-pw-link", done && "ge-pw-link-done"), d: "M" + (a.x + w2 / 2) + " " + a.y + "C" + mx + " " + a.y + " " + mx + " " + b.y + " " + (b.x - w2 / 2) + " " + b.y });
        });
      }),
      nodes.map(function(n) {
        var q = pos[n.id], st = n.status || "locked";
        return h(
          "g",
          { key: n.id },
          h("path", { className: cx("ge-pw-node", "ge-pw-" + st), d: hexPath(q.x, q.y, w2) }),
          n.icon && h("g", { transform: "translate(" + (q.x - 9) + "," + (q.y - 9) + ") scale(.75)", style: { color: st === "done" ? "var(--on-current)" : st === "active" ? "var(--on-flare)" : "var(--ink-muted)" } }, h("g", { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }, iconEls(n.icon))),
          h("text", { className: "ge-pw-label", x: q.x, y: q.y + 36, textAnchor: "middle" }, n.label),
          n.meta && h("text", { x: q.x, y: q.y + 50, textAnchor: "middle" }, n.meta)
        );
      })
    ));
  }

  // src/sport/index.ts
  var sport_exports = {};
  __export(sport_exports, {
    HighlightLink: () => HighlightLink,
    PlayIcon: () => PlayIcon,
    Podium: () => Podium,
    SeasonTimeline: () => SeasonTimeline,
    StageRibbon: () => StageRibbon,
    TERRAIN_LABEL: () => TERRAIN_LABEL,
    runtime: () => runtime,
    stageShort: () => stageShort,
    youtubeThumb: () => youtubeThumb,
    youtubeUrl: () => youtubeUrl
  });

  // src/sport/terrain.ts
  var TERRAIN_LABEL = { flat: "Flat", hilly: "Hilly", "medium-mountain": "Medium mountain", mountain: "Mountain", itt: "Time trial", ttt: "Team time trial" };
  function stageShort(n, prologue) {
    return prologue ? n === 1 ? "P" : String(n - 1) : String(n);
  }

  // src/sport/StageRibbon.tsx
  var React4 = __toESM(require_react());
  function StageRibbon({ stages, label, current, raced, after, href, onPick, pickToCome = true, title }) {
    var _a;
    const prologue = ((_a = stages[0]) == null ? void 0 : _a.label) === "Prologue";
    const track = React4.useRef(null);
    const first = React4.useRef(true);
    React4.useEffect(() => {
      const ol = track.current, li = current ? ol == null ? void 0 : ol.children[current - 1] : void 0;
      if (!ol || !li || ol.scrollWidth <= ol.clientWidth) return;
      const left = li.offsetLeft - ol.offsetLeft, right = left + li.offsetWidth;
      if (first.current || left < ol.scrollLeft || right > ol.scrollLeft + ol.clientWidth) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        ol.scrollTo({ left: left - ol.clientWidth / 2 + li.offsetWidth / 2, behavior: first.current || reduce ? "auto" : "smooth" });
      }
      first.current = false;
    }, [current]);
    const tip = title != null ? title : ((s) => {
      var _a2;
      return `${(_a2 = s.label) != null ? _a2 : `Stage ${stageShort(s.n, prologue)}`}${s.from ? ` \xB7 ${s.from}${s.to && s.to !== s.from ? ` \u2013 ${s.to}` : ""}` : ""}${s.type ? ` \xB7 ${TERRAIN_LABEL[s.type]}` : ""}${s.n > raced ? " \xB7 to come" : ""}`;
    });
    return /* @__PURE__ */ React4.createElement("div", { className: "gs-ribbon" }, /* @__PURE__ */ React4.createElement("ol", { ref: track, className: "gs-ribbon-track", "aria-label": label, style: { gridTemplateColumns: `repeat(${stages.length}, minmax(28px, 1fr))` } }, stages.map((s) => {
      const cls = cx("gs-ribbon-cell", `gs-t-${s.type || "none"}`, s.n === current && "is-current", after != null && s.n > after && s.n <= raced && "is-after", raced > 0 && s.n > raced && "is-tocome");
      const text = stageShort(s.n, prologue);
      return /* @__PURE__ */ React4.createElement("li", { key: s.n }, href ? /* @__PURE__ */ React4.createElement("a", { href: href(s.n), className: cls, "aria-current": s.n === current ? "page" : void 0, title: tip(s) }, text) : !onPick ? /* @__PURE__ */ React4.createElement("span", { className: cls, title: tip(s) }, text) : /* @__PURE__ */ React4.createElement(
        "button",
        {
          type: "button",
          className: cls,
          "aria-pressed": s.n === current,
          title: tip(s),
          disabled: !pickToCome && s.n > raced,
          onClick: () => onPick == null ? void 0 : onPick(s.n)
        },
        text
      ));
    })));
  }

  // src/sport/Podium.tsx
  var React5 = __toESM(require_react());
  var ORDINAL = ["", "1st", "2nd", "3rd"];
  function Podium({ places, label, className }) {
    if (!places.length) return null;
    return /* @__PURE__ */ React5.createElement("ol", { className: cx("gs-podium", className), "aria-label": label || "Podium" }, places.map((p, i) => /* @__PURE__ */ React5.createElement("li", { key: i }, /* @__PURE__ */ React5.createElement(Card, { dense: true, className: `gs-podium-step gs-medal-${p.rank}` }, /* @__PURE__ */ React5.createElement("div", { className: "overline gs-podium-rank" }, ORDINAL[p.rank] || `${p.rank}th`), /* @__PURE__ */ React5.createElement("div", { className: "heading-4" }, p.name), /* @__PURE__ */ React5.createElement("div", { className: "gl-help" }, p.detail)))));
  }

  // src/sport/SeasonTimeline.tsx
  var React6 = __toESM(require_react());
  var DAY = 864e5;
  var ROW = 30;
  var LANE = 22;
  var LANE_NARROW = 14;
  var ROW_GAP = 14;
  var BG = "var(--surface-raised)";
  var REACH = 24;
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var t = (d) => (/* @__PURE__ */ new Date(`${d}T00:00:00Z`)).getTime();
  function timeTicks(lo, hi, count) {
    const want = (hi - lo) / count / DAY, steps = [1, 2, 7, 30.4, 91.3, 365];
    const step = steps.reduce((best, s) => Math.abs(Math.log(s / want)) < Math.abs(Math.log(best / want)) ? s : best);
    const out = [];
    let last = "";
    const add = (ms, text, sub) => {
      out.push({ ms, text, sub: sub !== last ? sub : void 0 });
      last = sub;
    };
    if (step < 30) {
      const first = Math.ceil(lo / DAY), off = step === 7 ? ((4 - first) % 7 + 7) % 7 : 0;
      for (let d = first + off; d * DAY <= hi; d += step) {
        const x = new Date(d * DAY);
        add(d * DAY, String(x.getUTCDate()), MONTHS[x.getUTCMonth()]);
      }
      return out;
    }
    const months = step === 365 ? 12 : step > 31 ? 3 : 1, from = new Date(lo);
    for (let i = Math.floor(from.getUTCMonth() / months) * months; ; i += months) {
      const ms = Date.UTC(from.getUTCFullYear(), i, 1), x = new Date(ms);
      if (ms > hi) return out;
      if (ms >= lo) {
        if (months === 12) out.push({ ms, text: String(x.getUTCFullYear()) });
        else add(ms, MONTHS[x.getUTCMonth()], String(x.getUTCFullYear()));
      }
    }
  }
  function layout(p, width) {
    const { items, rows, lanes, today, pillMin = 18, labelWidth = [76, 60] } = p;
    const narrow = width < 560, small = !!lanes && narrow;
    const R = small ? 4 : 6, RING = small ? 2 : 3, lane = lanes ? small ? LANE_NARROW : LANE : ROW;
    const gap = lanes ? ROW_GAP : 0, minPill = small ? Math.round(pillMin * 2 / 3) : pillMin;
    const left = narrow ? labelWidth[1] : labelWidth[0], right = width - 12, top = today ? 26 : 10;
    const times = items.flatMap((m) => [t(m.start), t(m.end) + DAY]).concat(today ? [t(today) + DAY / 2] : []);
    const first = Math.min(...times), last = Math.max(...times);
    const PAD = 14, plotW = Math.max(1, right - left);
    const padMs = Math.max(last - first, DAY) / Math.max(1, plotW - 2 * PAD) * PAD;
    const lo = first - padMs, hi = last + padMs, x = (ms) => left + (ms - lo) / (hi - lo) * plotW;
    const placed = [], bands = [];
    let y = top;
    for (const row of rows) {
      const mine = items.filter((m) => m.row === row.key).sort((a, b) => a.start.localeCompare(b.start));
      if (!mine.length && lanes) continue;
      const ends = [];
      for (const m of mine) {
        const dot = m.shape === "dot", a = x(t(m.start)), b = x(t(m.end) + DAY), mid = (a + b) / 2;
        const half = Math.max(dot ? 0 : (b - a) / 2, (dot ? 2 * (R + RING) : minPill) / 2);
        let ln = 0;
        if (lanes) {
          ln = ends.findIndex((end) => end + 3 <= mid - half);
          if (ln < 0) ln = ends.push(0) - 1;
          ends[ln] = mid + half;
        }
        placed.push({ m, x0: dot ? mid : mid - half, x1: dot ? mid : mid + half, y: y + ln * lane + lane / 2 });
      }
      bands.push({ row, y });
      y += Math.max(1, ends.length) * lane + gap;
    }
    const bottom = y - gap;
    return {
      small,
      R,
      RING,
      lane,
      gap,
      left,
      right,
      top,
      bottom,
      height: bottom + 26,
      placed,
      bands,
      ticks: timeTicks(lo, hi, narrow ? 4 : 8).map((k) => ({ ...k, x: x(k.ms) })),
      now: today ? x(t(today) + DAY / 2) : null
    };
  }
  function SeasonTimeline(p) {
    const { items, rows, lanes, today, todayColour = "var(--current)", pillMin, labelWidth, onPick, label, className, children } = p;
    const box = React6.useRef(null);
    const [width, setWidth] = React6.useState(0);
    const [over, setOver] = React6.useState(null);
    const press = React6.useRef({ touch: false, was: null });
    const some = items.length > 0;
    React6.useEffect(() => {
      if (!box.current) return;
      const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
      ro.observe(box.current);
      return () => ro.disconnect();
    }, [some]);
    const [wide, slim] = labelWidth || [];
    const L = React6.useMemo(() => width && some ? layout(p, width) : null, [width, items, rows, lanes, today, pillMin, wide, slim]);
    if (!some) return null;
    const at = (e) => {
      const r = box.current.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      let best = null, d = REACH;
      for (const q of L.placed) {
        const dq = Math.hypot(Math.max(q.x0 - px, 0, px - q.x1), q.y - py);
        if (dq < d) {
          best = q;
          d = dq;
        }
      }
      return best && best.m;
    };
    const tip = L && over && L.placed.find((q) => q.m === over);
    const tapToOpen = !!onPick && press.current.touch;
    return /* @__PURE__ */ React6.createElement("figure", { className: cx("gs-timeline", className) }, /* @__PURE__ */ React6.createElement("div", { ref: box, className: "gs-timeline-plot" }, L && /* @__PURE__ */ React6.createElement(
      "svg",
      {
        width,
        height: L.height,
        viewBox: `0 0 ${width} ${L.height}`,
        role: "img",
        "aria-label": label,
        style: onPick && tip ? { cursor: "pointer" } : void 0,
        onPointerMove: (e) => {
          if (e.pointerType === "mouse") press.current.touch = false;
          setOver(at(e));
        },
        onPointerDown: (e) => {
          press.current = { touch: e.pointerType === "touch", was: over };
          setOver(at(e));
        },
        onPointerLeave: (e) => {
          if (e.pointerType === "mouse") setOver(null);
        },
        onClick: (e) => {
          const m = onPick && at(e);
          if (m && (!press.current.touch || press.current.was === m)) onPick(m.data);
        }
      },
      /* @__PURE__ */ React6.createElement("rect", { width, height: L.height, fill: "none", pointerEvents: "all" }),
      L.ticks.map((k) => /* @__PURE__ */ React6.createElement("g", { key: k.ms }, /* @__PURE__ */ React6.createElement("line", { className: "gs-timeline-grid", x1: k.x, x2: k.x, y1: L.top, y2: L.bottom }), /* @__PURE__ */ React6.createElement("line", { className: "gs-timeline-tick", x1: k.x, x2: k.x, y1: L.bottom, y2: L.bottom + 6 }), /* @__PURE__ */ React6.createElement("text", { className: "gs-timeline-axis", x: k.x, y: L.bottom + 18, textAnchor: "middle" }, k.text, k.sub && /* @__PURE__ */ React6.createElement("tspan", { x: k.x, dy: "1em" }, k.sub)))),
      L.now != null && /* @__PURE__ */ React6.createElement("g", null, /* @__PURE__ */ React6.createElement("line", { x1: L.now, x2: L.now, y1: L.top, y2: L.bottom, style: { stroke: todayColour }, strokeDasharray: "4,3" }), /* @__PURE__ */ React6.createElement("text", { x: L.now, y: L.top - 6, textAnchor: "middle", fontWeight: 600, style: { fill: todayColour } }, "Today")),
      L.bands.map((b, i) => /* @__PURE__ */ React6.createElement("g", { key: b.row.key }, i > 0 && lanes && /* @__PURE__ */ React6.createElement("line", { className: "gs-timeline-divider", x1: 0, x2: L.right, y1: b.y - L.gap / 2, y2: b.y - L.gap / 2 }), /* @__PURE__ */ React6.createElement("text", { x: L.left - 12, y: b.y + L.lane / 2, dy: "0.35em", textAnchor: "end" }, b.row.label))),
      L.placed.map((q, i) => /* @__PURE__ */ React6.createElement(Mark, { key: i, q, R: L.R, RING: L.RING, small: L.small }))
    ), tip && /* @__PURE__ */ React6.createElement(
      "div",
      {
        className: cx("gs-timeline-tip", tapToOpen && "gs-timeline-tip-open"),
        "aria-hidden": "true",
        onPointerDown: () => {
          press.current.was = tip.m;
        },
        onClick: () => {
          if (tapToOpen && press.current.was === tip.m) onPick(tip.m.data);
        },
        ref: (el) => {
          if (!el) return;
          const off = L.R + L.RING + 4;
          el.style.left = `${Math.max(0, Math.min(width - el.offsetWidth, (tip.x0 + tip.x1) / 2 - el.offsetWidth / 2))}px`;
          el.style.top = `${tip.y < L.height / 2 ? tip.y + off : tip.y - off - el.offsetHeight}px`;
        }
      },
      tip.m.tip,
      tapToOpen && /* @__PURE__ */ React6.createElement("span", { className: "gs-timeline-tip-go" }, "Tap to open")
    )), children && /* @__PURE__ */ React6.createElement("figcaption", { className: "gl-help gs-timeline-key" }, children));
  }
  function Mark({ q: { m, x0, x1, y }, R, RING, small }) {
    if (m.shape === "dot") {
      return /* @__PURE__ */ React6.createElement("g", null, /* @__PURE__ */ React6.createElement("circle", { cx: x0, cy: y, r: R + RING, style: { fill: BG } }), /* @__PURE__ */ React6.createElement("circle", { cx: x0, cy: y, r: m.big ? R + 1 : R, style: { fill: m.hollow ? BG : m.colour, stroke: m.colour }, strokeWidth: 2 }));
    }
    const line = { x1: x0 + R, x2: x1 - R, y1: y, y2: y, strokeLinecap: "round" };
    const size = small ? 8 : 9, room = x1 - x0 - 2 * R, text = m.labels && m.labels.find((s) => room >= s.length * size * 0.62 + 4);
    return /* @__PURE__ */ React6.createElement("g", null, /* @__PURE__ */ React6.createElement("line", { ...line, style: { stroke: BG }, strokeWidth: 2 * (R + RING) }), /* @__PURE__ */ React6.createElement("line", { ...line, style: { stroke: m.colour }, strokeWidth: 2 * R + 2 }), m.hollow && /* @__PURE__ */ React6.createElement("line", { ...line, style: { stroke: BG }, strokeWidth: 2 * R - 2 }), text && /* @__PURE__ */ React6.createElement("text", { x: (x0 + x1) / 2, y, dy: "0.35em", textAnchor: "middle", style: { fontSize: size, fontWeight: 700, fill: m.hollow ? m.colour : BG } }, text));
  }

  // src/sport/Highlight.tsx
  var React7 = __toESM(require_react());
  function youtubeUrl(id) {
    return `https://www.youtube.com/watch?v=${id}`;
  }
  function youtubeThumb(id) {
    return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  }
  function runtime(s) {
    return s == null ? "" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  function PlayIcon() {
    return /* @__PURE__ */ React7.createElement("svg", { className: "gs-play", viewBox: "0 0 10 10", "aria-hidden": "true" }, /* @__PURE__ */ React7.createElement("path", { d: "M2 1l7 4-7 4z" }));
  }
  function HighlightLink({ id, url, thumb, layout: layout2 = "row", overline, title, caption, seconds, accent, tip, onOpen }) {
    const chip = layout2 === "chip";
    return /* @__PURE__ */ React7.createElement("a", { className: `gs-video gs-video-${layout2}`, href: url || youtubeUrl(id), target: "_blank", rel: "noopener", title: tip, onClick: onOpen }, /* @__PURE__ */ React7.createElement("span", { className: "gs-video-thumb" }, /* @__PURE__ */ React7.createElement("img", { src: thumb || youtubeThumb(id), alt: "", loading: "lazy" }), !chip && /* @__PURE__ */ React7.createElement("span", { className: "gs-video-play" }, /* @__PURE__ */ React7.createElement(PlayIcon, null)), !chip && seconds != null && /* @__PURE__ */ React7.createElement("span", { className: "gs-video-len" }, runtime(seconds))), /* @__PURE__ */ React7.createElement("span", { className: cx("gs-video-body", chip && "body-s") }, overline && /* @__PURE__ */ React7.createElement("span", { className: "overline gs-video-overline", style: accent ? { color: accent } : void 0 }, overline), /* @__PURE__ */ React7.createElement("span", { className: layout2 === "row" ? "heading-4" : "label" }, title), caption && /* @__PURE__ */ React7.createElement("span", { className: "gl-help" }, caption)));
  }

  // src/window.ts
  var G = { ...index_exports, ...energy_exports, ...sport_exports };
  var gridline = {
    Icon: G.Icon,
    Button: G.Button,
    IconButton: G.IconButton,
    TextField: G.TextField,
    Select: G.Select,
    Checkbox: G.Checkbox,
    RadioGroup: G.RadioGroup,
    Switch: G.Switch,
    SegmentedControl: G.SegmentedControl,
    Slider: G.Slider,
    Num: G.Num,
    Badge: G.Badge,
    Card: G.Card,
    Stat: G.Stat,
    DataTable: G.DataTable,
    StackTable: G.StackTable,
    StackTh: G.StackTh,
    StackRow: G.StackRow,
    StackCell: G.StackCell,
    StackGroup: G.StackGroup,
    Tooltip: G.Tooltip,
    Callout: G.Callout,
    ProgressBar: G.ProgressBar,
    Tabs: G.Tabs,
    TopBar: G.TopBar,
    SideNav: G.SideNav,
    Breadcrumbs: G.Breadcrumbs,
    Dialog: G.Dialog,
    Toast: G.Toast,
    Spinner: G.Spinner,
    Skeleton: G.Skeleton,
    EmptyState: G.EmptyState,
    HexTile: G.HexTile,
    HexMap: G.HexMap,
    Legend: G.Legend,
    ScaleLegend: G.ScaleLegend,
    GenerationMix: G.GenerationMix,
    MeritOrder: G.MeritOrder,
    TimeSeries: G.TimeSeries,
    Sparkline: G.Sparkline,
    FrequencyGauge: G.FrequencyGauge,
    YieldStrip: G.YieldStrip,
    Pathway: G.Pathway,
    StageRibbon: G.StageRibbon,
    Podium: G.Podium,
    SeasonTimeline: G.SeasonTimeline,
    HighlightLink: G.HighlightLink,
    PlayIcon: G.PlayIcon,
    Wordmark: G.Wordmark,
    Delta: G.Delta,
    /** Icon names available to Icon: the interface set, then the fuels. */
    icons: Object.keys(G.IC),
    addIcons: G.addIcons,
    /** Canonical fuel order: stacks, legends and tables follow it. */
    fuels: G.FUELS,
    fuelLabel: G.FUEL_LABEL,
    /** A fuel as a Legend item. */
    fuelItem: G.fuelItem,
    scales: G.scales,
    hex: { path: G.hexPath, points: G.hexPoints, offsetToPixel: G.offsetToPixel },
    data: { dnoRegions: G.DNO, dnoCells: G.dnoCells, demoCarbon: G.DEMO_CARBON },
    sport: { terrainLabel: G.TERRAIN_LABEL, stageShort: G.stageShort, runtime: G.runtime, youtubeUrl: G.youtubeUrl, youtubeThumb: G.youtubeThumb },
    util: { spTime: G.spTime, format: G.fmt }
  };
  var w = window;
  w.Gridline = w.Gridline || {};
  Object.assign(w.Gridline, gridline);
})();
