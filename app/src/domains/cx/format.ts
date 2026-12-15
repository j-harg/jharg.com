import type {Category, CxEvent, SeriesKey, VideoKind} from "./types";

export const TZ = "Europe/London";

export const SERIES_ORDER: SeriesKey[] = ["wc", "sp", "x2o", "hg", "champs", "nt"];
/** CSS custom property holding each series' colour (defined in cx.css, per theme). */
export const seriesVar = (s: SeriesKey) => `var(--cx-${s})`;

const noon = (iso: string) => new Date(iso + "T12:00:00Z");
const fmtDay = new Intl.DateTimeFormat("en-GB", {weekday: "short", day: "numeric", month: "short", timeZone: "UTC"});
const fmtLongDay = new Intl.DateTimeFormat("en-GB", {weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC"});
const fmtTime = new Intl.DateTimeFormat("en-GB", {hour: "2-digit", minute: "2-digit", timeZone: TZ});
const fmtMonth = new Intl.DateTimeFormat("en-GB", {month: "long", year: "numeric", timeZone: "UTC"});
const fmtShortDate = new Intl.DateTimeFormat("en-GB", {day: "numeric", month: "short", timeZone: "UTC"});

export const shortDate = (iso: string) => fmtShortDate.format(new Date(iso));
export const monthLabel = (yyyyMm: string) => fmtMonth.format(noon(yyyyMm + "-15"));

export function dayLabel(e: Pick<CxEvent, "date" | "end_date">, long = false) {
  const f = long ? fmtLongDay : fmtDay;
  const a = f.format(noon(e.date));
  return e.end_date === e.date ? a : `${a} – ${f.format(noon(e.end_date))}`;
}

export function raceTime(e: CxEvent, cat: Category) {
  const r = e.races.find((r) => r.category === cat);
  return r?.start_utc ? fmtTime.format(new Date(r.start_utc)) : null;
}

/** The U23 and junior races with known start times, in order: "Junior men 09:00 · U23 men 11:00" */
export function supportTimes(e: CxEvent) {
  return e.races.filter((r) => r.start_utc && !r.category.startsWith("Elite"))
    .sort((a, b) => a.start_utc!.localeCompare(b.start_utc!))
    .map((r) => `${r.category.replace(/ (Wom|M)en$/, (s) => s.toLowerCase())} ${raceTime(e, r.category)}`).join(" · ");
}

/** The organiser's page the start times came from, if they did (cx/pipeline/cxpipe/programmes.py) */
export const timesUrl = (e: CxEvent) =>
  e.races.find((r) => r.category.startsWith("Elite") && r.time_source?.startsWith("https://"))?.time_source ?? null;

export const cancelled = (e: CxEvent) => /^cancell?ed\b/i.test(e.note ?? "");

export function countdown(e: CxEvent, today: string) {
  if (e.date <= today && e.end_date >= today) return "today";
  const days = Math.round((noon(e.date).getTime() - noon(today).getTime()) / 864e5);
  return days === 1 ? "tomorrow" : `in ${days} days`;
}

export const KIND_LABEL: Record<VideoKind, string> = {
  highlights: "Highlights", full_race: "Full race", live_stream: "Race replay", interview: "Interviews",
};

export function catShort(c: string) {
  return ({"Elite Women": "Women", "Elite Men": "Men", "U23 Women": "U23 W", "U23 Men": "U23 M",
    "Junior Women": "Junior W", "Junior Men": "Junior M", mixed: "", none: ""} as Record<string, string>)[c] ?? c;
}

export function channelShort(c: string) {
  return ({"TNT Sports Cycling": "TNT", "Flanders Classics": "FC", "X²O Badkamers Trofee": "X²O",
    "Golazo Group": "Golazo", "British Cycling": "BC"} as Record<string, string>)[c] ?? c;
}

export function groupBy<T, K>(xs: T[], key: (x: T) => K): [K, T[]][] {
  const m = new Map<K, T[]>();
  for (const x of xs) {
    const k = key(x);
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(x);
  }
  return [...m];
}

/** The races that say who was strongest: the international series plus the Worlds and Europeans. The National
 * Trophy (mostly a separate British field) and national championships would only add their own winners. */
export const international = (e: {series: SeriesKey; name: string}) =>
  ["wc", "sp", "x2o", "hg"].includes(e.series) || (e.series === "champs" && /World|European/.test(e.name));
