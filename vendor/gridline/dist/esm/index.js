import {
  Badge,
  Callout,
  Card,
  DataTable,
  Delta,
  Frag,
  IC,
  Icon,
  Legend,
  Num,
  ProgressBar,
  ScaleLegend,
  Sparkline,
  Stat,
  TONE_ICON,
  Tabs,
  TimeSeries,
  Tooltip,
  addIcons,
  col,
  cx,
  fmt,
  h,
  hexPath,
  hexPoints,
  iconEls,
  niceMax,
  niceStep,
  niceTicks,
  offsetToPixel,
  spTime,
  useEffect,
  useId,
  useOverflow,
  useRef,
  useState
} from "./chunks/chunk-J357NMLD.js";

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
    p.ticks && h("div", { className: "gl-slider-ticks", "aria-hidden": true }, p.ticks.map(function(t, i) {
      return h("span", { key: i }, t);
    }))
  );
}

// src/core/stacktable.ts
import "react";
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
export {
  Badge,
  Breadcrumbs,
  Button,
  Callout,
  Card,
  Checkbox,
  DataTable,
  Delta,
  Dialog,
  EmptyState,
  IC,
  Icon,
  IconButton,
  Legend,
  Num,
  ProgressBar,
  RadioGroup,
  ScaleLegend,
  SegmentedControl,
  Select,
  SideNav,
  Skeleton,
  Slider,
  Sparkline,
  Spinner,
  StackCell,
  StackGroup,
  StackRow,
  StackTable,
  StackTh,
  Stat,
  Switch,
  TONE_ICON,
  Tabs,
  TextField,
  TimeSeries,
  Toast,
  Tooltip,
  TopBar,
  Wordmark,
  addIcons,
  col,
  cx,
  fmt,
  hexPath,
  hexPoints,
  iconEls,
  niceMax,
  niceStep,
  niceTicks,
  offsetToPixel,
  spTime,
  useId
};
