// Shapes of the files written by cx/pipeline/update.py (public/cx/data/).

export type SeriesKey = "wc" | "sp" | "x2o" | "hg" | "champs" | "nt";
export type Category = "Elite Women" | "Elite Men" | "U23 Women" | "U23 Men" | "Junior Women" | "Junior Men";
export type VideoKind = "highlights" | "full_race" | "live_stream" | "interview";

export interface Race { category: Category; start_utc: string | null; time_source: string | null }

export interface Video {
  video_id: string; url: string; title: string; channel: string; published: string;
  kind: VideoKind; category: Category | "mixed" | "none";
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
  broadcast_be?: string[];
  confirmed: boolean;
  note: string | null;
  results?: {page: string; podiums: Partial<Record<Category, string[]>>; finishers: Partial<Record<Category, number>>} | null;
  videos?: Video[];
}

export interface Season {
  generated_at: string;
  season: string;
  display_tz: string;
  series: Record<SeriesKey, {name: string; short: string}>;
  events: CxEvent[];
  sources: {sporza: string; wikipedia: string[]};
}

export interface Rider {
  rank: number | null; name: string; nation: string; team: string | null;
  time: string | null; gap: string | null; status: string | null;
}

export interface RaceResults {
  event_id: string; name: string; series: SeriesKey; round: number | null;
  date: string; end_date: string; place: string; country: string;
  source: {name: string; competition: string; competition_id: number; url: string};
  categories: {category: Category; date: string; event_id: number; riders: Rider[]}[];
  fetched_at: string;
}
