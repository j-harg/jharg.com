import {
  Card,
  cx
} from "../chunks/chunk-WK5YZV7D.js";

// src/sport/terrain.ts
var TERRAIN_LABEL = { flat: "Flat", hilly: "Hilly", "medium-mountain": "Medium mountain", mountain: "Mountain", itt: "Time trial", ttt: "Team time trial" };
function stageShort(n, prologue) {
  return prologue ? n === 1 ? "P" : String(n - 1) : String(n);
}

// src/sport/StageRibbon.tsx
import * as React from "react";
function StageRibbon({ stages, label, current, raced, after, href, onPick, pickToCome = true, title }) {
  var _a;
  const prologue = ((_a = stages[0]) == null ? void 0 : _a.label) === "Prologue";
  const track = React.useRef(null);
  const first = React.useRef(true);
  React.useEffect(() => {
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
  return /* @__PURE__ */ React.createElement("div", { className: "gs-ribbon" }, /* @__PURE__ */ React.createElement("ol", { ref: track, className: "gs-ribbon-track", "aria-label": label, style: { gridTemplateColumns: `repeat(${stages.length}, minmax(28px, 1fr))` } }, stages.map((s) => {
    const cls = cx("gs-ribbon-cell", `gs-t-${s.type || "none"}`, s.n === current && "is-current", after != null && s.n > after && s.n <= raced && "is-after", raced > 0 && s.n > raced && "is-tocome");
    const text = stageShort(s.n, prologue);
    return /* @__PURE__ */ React.createElement("li", { key: s.n }, href ? /* @__PURE__ */ React.createElement("a", { href: href(s.n), className: cls, "aria-current": s.n === current ? "page" : void 0, title: tip(s) }, text) : !onPick ? /* @__PURE__ */ React.createElement("span", { className: cls, title: tip(s) }, text) : /* @__PURE__ */ React.createElement(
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
import * as React2 from "react";
var ORDINAL = ["", "1st", "2nd", "3rd"];
function Podium({ places, label, className }) {
  if (!places.length) return null;
  return /* @__PURE__ */ React2.createElement("ol", { className: cx("gs-podium", className), "aria-label": label || "Podium" }, places.map((p, i) => /* @__PURE__ */ React2.createElement("li", { key: i }, /* @__PURE__ */ React2.createElement(Card, { dense: true, className: `gs-podium-step gs-medal-${p.rank}` }, /* @__PURE__ */ React2.createElement("div", { className: "overline gs-podium-rank" }, ORDINAL[p.rank] || `${p.rank}th`), /* @__PURE__ */ React2.createElement("div", { className: "heading-4" }, p.name), /* @__PURE__ */ React2.createElement("div", { className: "gl-help" }, p.detail)))));
}

// src/sport/SeasonTimeline.tsx
import * as React3 from "react";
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
  const box = React3.useRef(null);
  const [width, setWidth] = React3.useState(0);
  const [over, setOver] = React3.useState(null);
  const press = React3.useRef({ touch: false, was: null });
  const some = items.length > 0;
  React3.useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [some]);
  const [wide, slim] = labelWidth || [];
  const L = React3.useMemo(() => width && some ? layout(p, width) : null, [width, items, rows, lanes, today, pillMin, wide, slim]);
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
  return /* @__PURE__ */ React3.createElement("figure", { className: cx("gs-timeline", className) }, /* @__PURE__ */ React3.createElement("div", { ref: box, className: "gs-timeline-plot" }, L && /* @__PURE__ */ React3.createElement(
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
    /* @__PURE__ */ React3.createElement("rect", { width, height: L.height, fill: "none", pointerEvents: "all" }),
    L.ticks.map((k) => /* @__PURE__ */ React3.createElement("g", { key: k.ms }, /* @__PURE__ */ React3.createElement("line", { className: "gs-timeline-grid", x1: k.x, x2: k.x, y1: L.top, y2: L.bottom }), /* @__PURE__ */ React3.createElement("line", { className: "gs-timeline-tick", x1: k.x, x2: k.x, y1: L.bottom, y2: L.bottom + 6 }), /* @__PURE__ */ React3.createElement("text", { className: "gs-timeline-axis", x: k.x, y: L.bottom + 18, textAnchor: "middle" }, k.text, k.sub && /* @__PURE__ */ React3.createElement("tspan", { x: k.x, dy: "1em" }, k.sub)))),
    L.now != null && /* @__PURE__ */ React3.createElement("g", null, /* @__PURE__ */ React3.createElement("line", { x1: L.now, x2: L.now, y1: L.top, y2: L.bottom, style: { stroke: todayColour }, strokeDasharray: "4,3" }), /* @__PURE__ */ React3.createElement("text", { x: L.now, y: L.top - 6, textAnchor: "middle", fontWeight: 600, style: { fill: todayColour } }, "Today")),
    L.bands.map((b, i) => /* @__PURE__ */ React3.createElement("g", { key: b.row.key }, i > 0 && lanes && /* @__PURE__ */ React3.createElement("line", { className: "gs-timeline-divider", x1: 0, x2: L.right, y1: b.y - L.gap / 2, y2: b.y - L.gap / 2 }), /* @__PURE__ */ React3.createElement("text", { x: L.left - 12, y: b.y + L.lane / 2, dy: "0.35em", textAnchor: "end" }, b.row.label))),
    L.placed.map((q, i) => /* @__PURE__ */ React3.createElement(Mark, { key: i, q, R: L.R, RING: L.RING, small: L.small }))
  ), tip && /* @__PURE__ */ React3.createElement(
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
    tapToOpen && /* @__PURE__ */ React3.createElement("span", { className: "gs-timeline-tip-go" }, "Tap to open")
  )), children && /* @__PURE__ */ React3.createElement("figcaption", { className: "gl-help gs-timeline-key" }, children));
}
function Mark({ q: { m, x0, x1, y }, R, RING, small }) {
  if (m.shape === "dot") {
    return /* @__PURE__ */ React3.createElement("g", null, /* @__PURE__ */ React3.createElement("circle", { cx: x0, cy: y, r: R + RING, style: { fill: BG } }), /* @__PURE__ */ React3.createElement("circle", { cx: x0, cy: y, r: m.big ? R + 1 : R, style: { fill: m.hollow ? BG : m.colour, stroke: m.colour }, strokeWidth: 2 }));
  }
  const line = { x1: x0 + R, x2: x1 - R, y1: y, y2: y, strokeLinecap: "round" };
  const size = small ? 8 : 9, room = x1 - x0 - 2 * R, text = m.labels && m.labels.find((s) => room >= s.length * size * 0.62 + 4);
  return /* @__PURE__ */ React3.createElement("g", null, /* @__PURE__ */ React3.createElement("line", { ...line, style: { stroke: BG }, strokeWidth: 2 * (R + RING) }), /* @__PURE__ */ React3.createElement("line", { ...line, style: { stroke: m.colour }, strokeWidth: 2 * R + 2 }), m.hollow && /* @__PURE__ */ React3.createElement("line", { ...line, style: { stroke: BG }, strokeWidth: 2 * R - 2 }), text && /* @__PURE__ */ React3.createElement("text", { x: (x0 + x1) / 2, y, dy: "0.35em", textAnchor: "middle", style: { fontSize: size, fontWeight: 700, fill: m.hollow ? m.colour : BG } }, text));
}

// src/sport/Highlight.tsx
import * as React4 from "react";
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
  return /* @__PURE__ */ React4.createElement("svg", { className: "gs-play", viewBox: "0 0 10 10", "aria-hidden": "true" }, /* @__PURE__ */ React4.createElement("path", { d: "M2 1l7 4-7 4z" }));
}
function HighlightLink({ id, url, thumb, layout: layout2 = "row", overline, title, caption, seconds, accent, tip, onOpen }) {
  const chip = layout2 === "chip";
  return /* @__PURE__ */ React4.createElement("a", { className: `gs-video gs-video-${layout2}`, href: url || youtubeUrl(id), target: "_blank", rel: "noopener", title: tip, onClick: onOpen }, /* @__PURE__ */ React4.createElement("span", { className: "gs-video-thumb" }, /* @__PURE__ */ React4.createElement("img", { src: thumb || youtubeThumb(id), alt: "", loading: "lazy" }), !chip && /* @__PURE__ */ React4.createElement("span", { className: "gs-video-play" }, /* @__PURE__ */ React4.createElement(PlayIcon, null)), !chip && seconds != null && /* @__PURE__ */ React4.createElement("span", { className: "gs-video-len" }, runtime(seconds))), /* @__PURE__ */ React4.createElement("span", { className: cx("gs-video-body", chip && "body-s") }, overline && /* @__PURE__ */ React4.createElement("span", { className: "overline gs-video-overline", style: accent ? { color: accent } : void 0 }, overline), /* @__PURE__ */ React4.createElement("span", { className: layout2 === "row" ? "heading-4" : "label" }, title), caption && /* @__PURE__ */ React4.createElement("span", { className: "gl-help" }, caption)));
}
export {
  HighlightLink,
  PlayIcon,
  Podium,
  SeasonTimeline,
  StageRibbon,
  TERRAIN_LABEL,
  runtime,
  stageShort,
  youtubeThumb,
  youtubeUrl
};
