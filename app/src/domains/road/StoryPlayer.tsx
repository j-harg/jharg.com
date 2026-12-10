import {useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode} from "react";
import {track} from "../../lib/analytics";
import {dayLabel, clock, surname, stageShort, stageTip} from "./format";
import {PlayIcon, StageRibbon} from "../../gridline/sport";
import type {Edition} from "./types";

/* The Story tab's chart, playable: a playhead runs through the stages and the chart redraws as it goes.

   Smoothness, and why it's drawn by hand rather than with Observable Plot:
   - One continuous playhead p (1 = after stage 1, 1.5 = halfway to stage 2). Everything is a function of p, drawn
     each animation frame as plain SVG paths; Plot would rebuild the whole chart 60 times a second.
   - Between two stages a line is a cubic curve, flat at each stage. The part drawn so far is cut from that same
     curve (de Casteljau), so a line never changes shape as it grows: the tip just travels along it.
   - Playing eases in and out of every stage, so it settles on each one for a moment and lingers when the yellow
     jersey changes hands.
   - The y axis fits the whole lines so far of the riders in the top 10 at p, and glides there (exponential smoothing):
     it rescales only when the top 10 changes, and a rider dropping out of it sinks out through the bottom.
   - Every rider who was in the top 10 at some point is drawn; those out of it fade. Labels ride at the line tips.
   - React re-renders only the chart each frame: what depends on the stage alone (the jersey cards, the jersey runs)
     is memoised on the whole stage and skipped.
   - prefers-reduced-motion: playing steps from stage to stage with no tweening. */

const MOVE_MS = 650, HOLD_MS = 160, CHANGE_HOLD_MS = 900;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Series = {id: number; name: string; gap: (number | null)[]; rank: (number | null)[]};

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  // before the browser paints, so what's below never shows without the chart and then jumps down
  useLayoutEffect(() => {
    if (!ref.current) return;
    setW(Math.floor(ref.current.getBoundingClientRect().width));
    const ro = new ResizeObserver(([en]) => setW(Math.floor(en.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceStep(span: number) {
  const raw = span / 5, mag = 10 ** Math.floor(Math.log10(raw)), r = raw / mag;
  return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * mag;
}

/** A segment's cubic, flat at both ends, cut at u: the points of the part from its start. */
function cut(x0: number, y0: number, x1: number, y1: number, u: number) {
  const xm = (x0 + x1) / 2;
  const P = [[x0, y0], [xm, y0], [xm, y1], [x1, y1]];
  const L = (a: number[], b: number[]) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  const p01 = L(P[0], P[1]), p12 = L(P[1], P[2]), p23 = L(P[2], P[3]);
  const p012 = L(p01, p12), p123 = L(p12, p23), end = L(p012, p123);
  return {c1: p01, c2: p012, end};
}

export function StoryPlayer({e, raced, between, after}: {e: Edition; raced: number;
  between: (at: number) => ReactNode; after: (at: number) => ReactNode}) {
  const n = e.stages.length;
  const prologue = e.stages[0].label === "Prologue";
  const [p, setP] = useState(raced);
  const [playing, setPlaying] = useState(false);
  const [, setFrame] = useState(0);
  const [hover, setHover] = useState<{x: number; y: number; text: string} | null>(null);
  const [ref, width] = useWidth();
  const pRef = useRef(p);
  pRef.current = p;
  const run = useRef<{mode: "play" | "seek"; from: number; to: number; t0: number; dur: number; hold: number} | null>(null);
  const domain = useRef<number | null>(null);
  const last = useRef(performance.now());
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // every rider who was in the top 10 after some stage raced, with their gap (minutes) and place after each stage
  const {series, maxTop, yellow, change} = useMemo(() => {
    const ids = new Set<number>();
    e.stages.slice(0, raced).forEach((s) => s.standings?.gc?.forEach((r) => { if (r[1] != null && r[1] <= 10) ids.add(r[0]); }));
    const series: Series[] = [...ids].map((id) => ({id, name: e.riders[id].name,
      gap: e.stages.map((s, i) => { const r = i < raced ? s.standings?.gc?.find((x) => x[0] === id) : null; return r && r[2] != null ? r[2] / 60 : null; }),
      rank: e.stages.map((s, i) => (i < raced ? s.standings?.gc?.find((x) => x[0] === id)?.[1] ?? null : null))}));
    // the axis after each stage: the whole line so far of everyone in the top 10 then, so their history stays in view
    const maxTop = e.stages.map((_, i) => Math.max(0.5, ...series.filter((s) => (s.rank[i] ?? 99) <= 10)
      .flatMap((s) => s.gap.slice(0, i + 1).map((g) => g ?? 0))));
    const yellow = e.stages.map((s) => s.standings?.gc?.find((r) => r[1] === 1)?.[0] ?? null);
    // stages where the lead changed hands: playing lingers on them
    const change = yellow.map((v, i) => i > 0 && v != null && yellow[i - 1] != null && v !== yellow[i - 1]);
    return {series, maxTop, yellow, change};
  }, [e, raced]);
  const changed = (k: number) => !!change[k - 1];

  // one animation loop for playing and for gliding to a picked stage
  useEffect(() => {
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(64, now - last.current);
      last.current = now;
      const r = run.current;
      let next = pRef.current;
      if (r?.mode === "seek") {
        const f = r.dur ? Math.min(1, (now - r.t0) / r.dur) : 1;
        next = lerp(r.from, r.to, easeInOut(f));
        if (f >= 1) run.current = null;
      } else if (r?.mode === "play") {
        const k = Math.floor(r.from);
        const el = now - r.t0;
        if (el < r.hold) next = k;
        else {
          const f = reduced ? 1 : Math.min(1, (el - r.hold) / MOVE_MS);
          next = k + easeInOut(f);
          if (f >= 1) {
            if (k + 1 >= raced) { run.current = null; setPlaying(false); next = raced; }
            else run.current = {...r, from: k + 1, t0: now, hold: reduced ? 800 : changed(k + 2) ? CHANGE_HOLD_MS : HOLD_MS};
          }
        }
      }
      // the axis glides toward what the top 10 needs at p
      const k = Math.min(raced, Math.floor(next)), f = next - k;
      const target = 1.1 * (k < raced ? lerp(maxTop[k - 1], maxTop[k], f) : maxTop[raced - 1]);
      domain.current = domain.current == null || reduced ? target : domain.current + (target - domain.current) * (1 - Math.exp(-dt / 160));
      if (next !== pRef.current) { pRef.current = next; setP(next); }
      else if (Math.abs(domain.current - target) > 0.002) setFrame((x) => x + 1); // the axis still settling
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [raced, maxTop, change, reduced]);

  const seek = (to: number) => {
    setPlaying(false);
    run.current = {mode: "seek", from: pRef.current, to, t0: performance.now(), dur: reduced ? 0 : Math.min(1100, 260 + 90 * Math.abs(to - pRef.current)), hold: 0};
  };
  const play = () => {
    if (playing) { run.current = null; setPlaying(false); track("road_story_play", {race: e.id, action: "pause", stage: Math.floor(p)}); return; }
    const start = p >= raced - 1e-6 ? 1 : Math.floor(p);
    if (start === 1 && p !== 1) { setP(1); pRef.current = 1; }
    run.current = {mode: "play", from: start, to: raced, t0: performance.now(), dur: 0, hold: start === 1 ? 500 : 0};
    setPlaying(true);
    track("road_story_play", {race: e.id, action: "play", stage: start});
  };

  const at = Math.max(1, Math.min(raced, Math.floor(p + 1e-6)));
  const mid = useMemo(() => between(at), [at, between]);
  const below = useMemo(() => after(at), [at, after]);

  // geometry
  const H = 400, T = 34, B = 30, L = 40, R = width < 520 ? 104 : 150;
  const W = Math.max(0, width);
  const x = (s: number) => L + ((s - 1) / Math.max(1, n - 1)) * (W - L - R);
  const D = domain.current ?? 1.1 * maxTop[raced - 1];
  const y = (g: number) => T + (g / D) * (H - T - B);
  const k = Math.min(raced, Math.floor(p)), f = p - k;
  const step = niceStep(D);
  const ticks = Array.from({length: Math.floor(D / step) + 1}, (_, i) => i * step);
  const xTicks = (() => { const st = Math.ceil(n / (W < 600 ? 7 : 21)); return Array.from({length: n}, (_, i) => i + 1).filter((v) => (v - 1) % st === 0 || v === n); })();
  const tipX = k < raced ? cut(x(k), 0, x(k + 1), 0, f).end[0] : x(k);

  const lines = series.map((s) => {
    let d = "", tip: number[] | null = null, out = false;
    for (let i = 1; i <= k; i++) {
      const g = s.gap[i - 1];
      if (g == null) { if (d) { out = true; break; } continue; }
      const px = x(i), py = y(g);
      if (!d) d = `M${px},${py}`;
      else { const g0 = s.gap[i - 2]!; const c = cut(x(i - 1), y(g0), px, py, 1); d += `C${c.c1}, ${c.c2}, ${c.end}`; }
      tip = [px, py];
    }
    const gk = s.gap[k - 1], gn = s.gap[k];
    if (!out && d && gk != null && k < raced && f > 0) {
      if (gn != null) { const c = cut(x(k), y(gk), x(k + 1), y(gn), f); d += `C${c.c1} ${c.c2} ${c.end}`; tip = c.end; }
    }
    const abandoned = d !== "" && (out || (k < raced && gk != null && gn == null && f > 0.5));
    // in the top 10 at p, blended across the stage
    const inK = (s.rank[k - 1] ?? 99) <= 10 ? 1 : 0, inN = k < raced ? ((s.rank[k] ?? 99) <= 10 ? 1 : 0) : inK;
    const w = gk == null && gn != null ? f * inN : lerp(inK, inN, f);
    const rankNow = (f < 0.5 ? s.rank[k - 1] : s.rank[k] ?? s.rank[k - 1]) ?? 99;
    const tipGap = tip ? ((tip[1] - T) / (H - T - B)) * D : 0;
    return {s, d, tip, w, rankNow, abandoned, tipGap};
  }).filter((l) => l.d);

  // labels at the tips of the top 10, pushed at least 13px apart
  const labels = lines.filter((l) => l.w > 0.02 && l.tip && !l.abandoned && l.tip[1] <= H - B).sort((a, b) => a.tip![1] - b.tip![1]);
  let floor = -Infinity;
  const placed = labels.map((l) => { const ly = Math.max(l.tip![1], floor + 13); floor = ly; return {l, ly}; });
  const over = (placed.at(-1)?.ly ?? 0) - (H - B + 30);
  if (over > 0) placed.forEach((q) => { q.ly -= over; });

  const cur = e.stages[at - 1];
  const yNow = yellow[at - 1];
  const event = changed(at) && yNow != null && yellow[at - 2] != null
    ? `${surname(e.riders[yNow].name)} takes the ${e.jerseys.gc?.name?.toLowerCase() ?? "lead"} from ${surname(e.riders[yellow[at - 2]!].name)}`
    : at === 1 && yNow != null ? `${surname(e.riders[yNow].name)} leads` : null;

  const onMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (playing || run.current) { setHover(null); return; }
    const box = ev.currentTarget.getBoundingClientRect();
    const mx = ev.clientX - box.left, my = ev.clientY - box.top;
    const st = Math.round(1 + ((mx - L) / (W - L - R)) * (n - 1));
    if (st < 1 || st > k) { setHover(null); return; }
    let best: {d: number; s: Series} | null = null;
    for (const l of lines) {
      const g = l.s.gap[st - 1];
      if (g == null || l.w < 0.02 && (l.s.rank[st - 1] ?? 99) > 10) continue;
      const dd = Math.abs(y(g) - my);
      if (!best || dd < best.d) best = {d: dd, s: l.s};
    }
    if (!best || best.d > 24) { setHover(null); return; }
    const r = best.s.rank[st - 1]!, g = best.s.gap[st - 1]!;
    setHover({x: x(st), y: y(g), text: `${best.s.name} · after stage ${stageShort(st, prologue)}: ${r === 1 ? "leader" : `${r}${["th", "st", "nd", "rd"][r % 10 > 3 || (r % 100 > 10 && r % 100 < 14) ? 0 : r % 10]}, +${clock(g * 60)}`}`});
  };

  return <section className="road-section road-tab-body road-story">
    {/* hidden: the tab says Story, and the ribbon comes first on every tab that has one, so it doesn't move */}
    <h2 className="sr-only">{raced === n ? "How the race unfolded" : "How the race has unfolded so far"}</h2>
    <StageRibbon stages={e.stages} label="Show the race as it stood after a stage" raced={raced} pickToCome={false} title={(x) => stageTip(e, x.n, raced)}
      current={at < raced || playing ? at : null} after={at}
      onPick={(n) => { seek(n); track("road_story_stage", {race: e.id, stage: n}); }} />
    <div className="road-player">
      <button type="button" className="road-play-btn" onClick={play} aria-label={playing ? "Pause" : "Play the race stage by stage"}>
        {playing ? <svg viewBox="0 0 10 10" className="gs-play" aria-hidden="true"><rect x="1.5" y="1" width="2.5" height="8" /><rect x="6" y="1" width="2.5" height="8" /></svg> : <PlayIcon />}
        <span>{playing ? "Pause" : p >= raced - 1e-6 ? "Play" : "Resume"}</span>
      </button>
      <button type="button" className={`gs-ribbon-btn ${at === raced && !playing ? "is-on" : ""}`} aria-pressed={at === raced && !playing}
        onClick={() => seek(raced)}>{raced === n ? "Final" : "Now"}</button>
      <p className="road-player-now" aria-live="polite">
        <b>After {cur.label?.toLowerCase() ?? `stage ${stageShort(at, prologue)}`}</b>
        <span className="muted"> · {dayLabel(cur.date)}{cur.from ? ` · ${cur.from}${cur.to && cur.to !== cur.from ? ` – ${cur.to}` : ""}` : ""}</span>
        {event && <span className="road-player-event"> · {event}</span>}
      </p>
    </div>
      <div ref={ref} className="road-anim">
        {W > 0 && <svg width={W} height={H} role="img" aria-label="Gaps to the leader after each stage, for every rider who was in the top 10"
          onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
          <defs><clipPath id="road-anim-clip"><rect x={L - 4} y={T - 6} width={W - L - R + 8} height={H - T - B + 6} /></clipPath></defs>
          <text x={L - 34} y={T - 20} className="road-anim-axis">↓ Behind the leader (min)</text>
          {ticks.map((t) => <g key={t} transform={`translate(0,${y(t)})`}>
            <line x1={L} x2={W - R} className={t === 0 ? "road-anim-zero" : "road-anim-grid"} />
            <text x={L - 8} dy="0.32em" textAnchor="end" className="road-anim-axis">{Math.round(t * 10) / 10}</text>
          </g>)}
          {xTicks.map((s) => <g key={s} transform={`translate(${x(s)},${H - B})`}>
            <line y1={4} y2={9} className="road-anim-grid" />
            <text y={22} textAnchor="middle" className={`road-anim-axis ${s <= k ? "" : "is-dim"}`}>{stageShort(s, prologue)}</text>
          </g>)}
          {k < n && <line x1={tipX} x2={tipX} y1={T - 6} y2={H - B} className="road-anim-head" />}
          <g clipPath="url(#road-anim-clip)">
            {lines.sort((a, b) => a.w - b.w || b.rankNow - a.rankNow).map((l) => <path key={l.s.id} d={l.d}
              className={`road-anim-line ${l.rankNow === 1 && l.w > 0.5 ? "is-lead" : l.rankNow <= 3 && l.w > 0.5 ? "is-top" : ""}`}
              style={{opacity: 0.12 + 0.88 * l.w}} />)}
            {lines.filter((l) => l.tip && l.w > 0.02).map((l) => l.abandoned
              ? <text key={l.s.id} x={l.tip![0]} y={l.tip![1]} dy="0.35em" textAnchor="middle" className="road-anim-out" style={{opacity: l.w}}>×</text>
              : <circle key={l.s.id} cx={l.tip![0]} cy={l.tip![1]} r={2.5} className={`road-anim-dot ${l.rankNow === 1 ? "is-lead" : ""}`} style={{opacity: l.w}} />)}
          </g>
          {placed.map(({l, ly}) => <g key={l.s.id} style={{opacity: l.w}}>
            {Math.abs(ly - l.tip![1]) > 1 && <line x1={l.tip![0] + 4} x2={l.tip![0] + 6} y1={l.tip![1]} y2={ly} className="road-anim-grid" />}
            <text x={l.tip![0] + 8} y={ly} dy="0.32em" className={`road-anim-label ${l.rankNow === 1 ? "is-lead" : ""}`}>
              {l.rankNow <= 99 ? `${l.rankNow}. ` : ""}{surname(l.s.name)}</text>
          </g>)}
          <text x={W - R + 22} y={H - B + 22} className="road-anim-axis">Stage →</text>
          {hover && <circle cx={hover.x} cy={hover.y} r={4} className="road-anim-hover" />}
        </svg>}
        {hover && <div className="road-anim-tip caption" style={{left: Math.min(hover.x, W - 260), top: hover.y + 12}}>{hover.text}</div>}
      </div>
      <p className="caption muted">Everyone who was in the top 10 after some stage; those out of it now are faint, and sink out of
        the chart as they lose time. × marks an abandon. Press play to watch it unfold, or pick a stage.</p>
      {mid}
      {below}
  </section>;
}
