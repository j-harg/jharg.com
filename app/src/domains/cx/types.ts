// Shapes of the files written by cx/pipeline/update.py (public/cx/data/).

export type SeriesKey = "wc" | "sp" | "x2o" | "hg" | "champs" | "nt";
export type Category = "Elite Women" | "Elite Men" | "U23 Women" | "U23 Men" | "Junior Women" | "Junior Men";
export type VideoKind = "highlights" | "full_race" | "live_stream" | "interview";

export interface Race { category: Category; start_utc: string | null; time_source: string | null }

export interface Video {
  video_id: string; url: string; title: string; channel: string; published: string;
  kind: VideoKind; category: Category | "mixed" | "none";
}

/** A rider whose announced calendar includes the race (riders/config/plans.yaml, cx/pipeline/cxpipe/plans.py).
 * Seasons before 2026-27 have none. */
export interface Expected {
  id: string; name: string; short: string; category: Category;
  /** has a page at /road/riders/<id>/ */
  road: boolean;
  /** provisional, or waiting on selection */
  unsure: boolean;
  announced: string; source: string;
}

export interface CxEvent {
  id: string;
  date: string; end_date: string;
  series: SeriesKey; round: number | null;
  name: string; place: string; country: string; tz: string;
  categories_confirmed: boolean;
  races: Race[];
  winners?: Partial<Record<Category, string>>;
  broadcast_uk?: {where: string; confidence: "confirmed" | "likely" | "unknown"; source?: string} | null;
  confirmed: boolean;
  note: string | null;
  results?: {page: string; podiums: Partial<Record<Category, string[]>>; finishers: Partial<Record<Category, number>>} | null;
  videos?: Video[];
  expected?: Expected[];
}

export interface Season {
  generated_at: string;
  season: string;
  display_tz: string;
  series: Record<SeriesKey, {name: string; short: string}>;
  events: CxEvent[];
  /** Where the calendar came from: "uci" for the seasons the daily job ran; past seasons built later
   * (cx/pipeline/backfill.py) have "wikipedia" or, for the older ones, "dataride" (wikipedia[0] is then the article
   * for the third Belgian series). */
  sources: {wikipedia: string[]; calendar?: "uci" | "wikipedia" | "dataride"};
}

/** public/cx/data/seasons.json: the current season first, then past ones, newest first */
export interface SeasonIndex {
  current: string;
  seasons: {season: string; url: string; races: number; first: string | null; last: string | null}[];
}

export interface Rider {
  rank: number | null; name: string; nation: string; team: string | null;
  time: string | null; gap: string | null; status: string | null;
  /** From the official results sheet (World Cup only so far) */
  yob?: number; u23?: boolean;
}

/** One category's race facts, from the official World Cup results sheet (cx/pipeline/cxpipe/wcresults.py). */
export interface RaceDetails {
  start_local: string | null;
  entries?: number; u23_entries?: number | null; nations?: number;
  fastest_lap?: {name: string; nation: string; time: string; kmh: number | null};
  /** e.g. "150m+5x3.2km" */
  config?: string; laps?: number; lap_km?: number | null; start_loop_m?: number; distance_km?: number | null;
  finished?: number; lapped?: number; dnf?: number; dsq?: number; dns?: number;
  weather?: string | null; temp_c?: number | null; avg_kmh?: number | null;
  timing: string; source: string;
}

export interface RaceResults {
  event_id: string; name: string; series: SeriesKey; round: number | null;
  date: string; end_date: string; place: string; country: string;
  source: {name: string; competition: string; competition_id: number; url: string};
  categories: {category: Category; date: string; event_id: number; riders: Rider[]; race?: RaceDetails}[];
  fetched_at: string;
}

// public/cx/data/derived/ (cx/pipeline/cxpipe/derived.py): every stored result, for charts across seasons.

/** One race: an event's category. */
export interface DerivedRace {
  event: string; category: Category; date: string; season: string; series: SeriesKey;
  name: string; place: string; country: string; finishers: number;
  /** the winner's time in seconds, when the source gives one */
  winner_s: number | null;
  details?: Partial<Pick<RaceDetails, "laps" | "lap_km" | "distance_km" | "avg_kmh" | "temp_c" | "weather" | "entries" | "nations">>;
}

/** A rider is name + nation; `id` is a slug of both ("mathieu-van-der-poel-ned"). */
export interface DerivedRider { id: string; name: string; nation: string; yob?: number }

export type ResultStatus = "LAP" | "DNF" | "DNS" | "DSQ";

/** derived/results.json: one entry per finish, stored as a list per field (same length, same order). */
export interface DerivedResults {
  generated_at: string;
  races: DerivedRace[];
  riders: DerivedRider[];
  teams: string[];
  rows: {
    race: number[]; rider: number[]; rank: (number | null)[];
    /** seconds behind the winner; null when lapped, out, or the source's format didn't parse */
    gap_s: (number | null)[]; status: (ResultStatus | null)[];
    /** index into `teams` (World Cup rounds only) */
    team: (number | null)[];
  };
}

/** derived/riders.json: totals and one line per season and category. Same riders, same order as results.json. */
export interface DerivedRiderIndex {
  generated_at: string;
  fields: ["season", "category", "starts", "wins", "podiums", "top10", "best"];
  riders: (DerivedRider & {starts: number; wins: number; podiums: number; top10: number;
    seasons: [string, Category, number, number, number, number, number | null][]})[];
}
