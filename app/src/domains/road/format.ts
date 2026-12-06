// terrain names and stage numbers are Gridline sport's
import {stageShort, TERRAIN_LABEL, type Terrain} from "../../gridline/sport";
export {stageShort, TERRAIN_LABEL};

export const CLASS_LABEL: Record<string, string> = {
  "1.UWT": "Men's WorldTour", "2.UWT": "Men's WorldTour", "1.WWT": "Women's WorldTour", "2.WWT": "Women's WorldTour",
  CM: "World Championships", CC: "European Championships",
};

export const TIER_LABEL = {monument: "Monument", classic: "Classic"} as const;

/** "Monument · Men's WorldTour" */
export const raceKind = (e: {class: string; tier?: "monument" | "classic"}) =>
  [e.tier && TIER_LABEL[e.tier], CLASS_LABEL[e.class] ?? e.class].filter(Boolean).join(" · ");

/** 266186 -> "73:56:26", 1307.87 -> "21:47.87", 53 -> "0:53" */
export function clock(s: number): string {
  const whole = Math.floor(s + 1e-6), frac = s - whole;
  const h = Math.floor(whole / 3600), m = Math.floor((whole % 3600) / 60), sec = whole % 60;
  const tail = frac > 0.004 ? (frac.toFixed(2)).slice(1) : "";
  const ss = String(sec).padStart(2, "0") + tail;
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** A gap in a stage result: "s.t." (same time) for 0 behind the winner, "+1:24" otherwise. */
export const stageGap = (s: number | null, rank: number | null) =>
  s == null ? "" : s === 0 ? (rank === 1 ? "" : "s.t.") : `+${clock(s)}`;

export const standGap = (s: number | null) => (s == null ? "" : `+${clock(s)}`);

const D = (iso: string) => new Date(`${iso}T12:00:00Z`);
export const dayLabel = (iso: string) =>
  D(iso).toLocaleDateString("en-GB", {weekday: "short", day: "numeric", month: "short", timeZone: "UTC"});
export const shortDate = (iso: string) => D(iso).toLocaleDateString("en-GB", {day: "numeric", month: "short", timeZone: "UTC"});
export function rangeLabel(start: string, end: string): string {
  if (start === end) return dayLabel(start); // "Sat 7 Mar", as /cx/ dates a race
  const a = D(start), b = D(end);
  return a.getUTCMonth() === b.getUTCMonth()
    ? `${a.getUTCDate()}–${shortDate(end)}`
    : `${shortDate(start)} – ${shortDate(end)}`;
}

/** "Mathieu van der Poel" -> "van der Poel": everything after the first name */
export const surname = (name: string) => name.split(" ").slice(1).join(" ") || name;

export const km = (n: number) => n.toLocaleString("en-GB", {maximumFractionDigits: 1});

/** A stage's short name: "P" for a prologue, else its number as raced ("Stage 1" after a prologue is n = 2). */

/** A stage's tooltip on the stage ribbon: "Stage 5 · Wed 8 Jul · Lannemezan – Pau · Flat · to come" */
export const stageTip = (e: {stages: {n: number; label: string | null; date: string; type: Terrain | null; from: string | null; to: string | null}[]},
  n: number, raced: number) => {
  const s = e.stages[n - 1], prologue = e.stages[0].label === "Prologue";
  return [s.label ?? `Stage ${stageShort(n, prologue)}`, dayLabel(s.date), s.from ? `${s.from}${s.to && s.to !== s.from ? ` – ${s.to}` : ""}` : null,
    s.type ? TERRAIN_LABEL[s.type] : null, n > raced ? "to come" : null].filter(Boolean).join(" · ");
};
