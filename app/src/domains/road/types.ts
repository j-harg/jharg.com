// Shapes of the files written by road/pipeline/backfill.py (public/road/data/). Keep in step with
// road/pipeline/roadpipe/editions.py.

export type Gender = "men" | "women";
import type {Terrain} from "../../gridline/sport";
export type {Terrain};
/** The standings tables: overall time, points, mountains, youth (best young rider, on time). */
export type Kind = "gc" | "points" | "mountains" | "youth";
/** DNF did not finish, DNS did not start, OTL outside the time limit, DSQ disqualified. */
export type Status = "DNF" | "DNS" | "OTL" | "DSQ";
/** A one-day race's standing: the five Monuments (four for women), or another major classic */
export type Tier = "monument" | "classic";

export interface Jersey { name: string; colour: string }

export interface RoadRider {
  id: string; name: string; nation: string; born: string | null;
  /** index into Edition.teams */
  team: number | null;
  bib: number | null;
}

/** [rider, rank, gap to the winner in seconds, status]. In a team time trial the rank is the team's. */
export type ResultRow = [rider: number, rank: number | null, gap_s: number | null, status: Status | null];
/** [rider, rank, value]: points for points and mountains; the gap to the leader in seconds for gc and youth. */
export type StandingRow = [rider: number, rank: number | null, value: number | null];

export interface Stage {
  n: number;
  /** "Stage 9", "Prologue"; null for a one-day race */
  label: string | null;
  date: string;
  type: Terrain | null;
  from: string | null; to: string | null; km: number | null;
  /** a changed or shortened stage, from Wikipedia's footnote */
  note: string | null;
  winner_time_s: number | null;
  result: ResultRow[];
  /** team time trial only: [team, rank] */
  team_ranks?: [team: number, rank: number][];
  /** the standings after this stage (stage races only). A table can be missing (no points on a team time trial). */
  standings?: Partial<Record<Kind, StandingRow[]>>;
  /** the leader's total time, for the time-based tables */
  leader_time_s?: Partial<Record<"gc" | "youth", number>>;
  /** riders who left on this stage: [rider, status]; status null when they're simply missing from the standings */
  abandons?: [rider: number, status: Status | null][];
  /** tables worked out by the pipeline rather than given by DataRide */
  derived?: Kind[];
}

export interface Edition {
  generated_at: string;
  id: string; race: string; year: number;
  name: string; gender: Gender; class: string; country: string; tier?: Tier;
  start: string; end: string;
  jerseys: Partial<Record<Kind, Jersey>>;
  riders: RoadRider[];
  teams: string[];
  fields: {result: string[]; standing: string[]};
  stages: Stage[];
  sources: {uci: string; dataride: number | null; wikipedia: string | null};
  /** not yet run: dates from the UCI calendar, stages (no results) once Wikipedia has the route */
  upcoming?: boolean;
  /** a stage race started and not finished: the stages raced have results, the rest are planned (no results) */
  under_way?: boolean;
  /** a championship event whose day isn't set yet: start–end are the championships' */
  day_tbc?: boolean;
  venue?: string;
  uk?: UkWatch;
}

export interface Person { id: string; name: string; nation: string; team: string | null }

/** Where to watch in the UK (road/config/broadcast.yaml), for a race to come or under way. likely: the general
 * rule, "check listings"; free: free-to-air coverage too */
export interface UkWatch { where: string; confidence: "confirmed" | "likely" | "unknown"; source?: string; free?: string }

export interface EditionSummary {
  id: string; race: string; name: string; gender: Gender; class: string; country: string;
  start: string; end: string; stages: number; types: (Terrain | null)[];
  winner: Person | null;
  leaders: Partial<Record<Exclude<Kind, "gc">, Person>>;
  jerseys: Partial<Record<Kind, Jersey>>;
  tier?: Tier;
  /** not yet run (no winner yet) */
  upcoming?: boolean;
  /** a stage race under way: no winner yet, but who leads after the stages raced so far */
  under_way?: boolean;
  raced?: number;
  leader?: Person | null;
  /** a championship event whose day isn't set: start–end are the championships' */
  day_tbc?: boolean;
  /** an upcoming race's place, as the UCI calendar gives it (often a street address; the feed's LOCATION) */
  venue?: string;
  uk?: UkWatch;
}

export interface RoadSeason { generated_at: string; year: number; editions: EditionSummary[] }
/** raced: editions with results (fewer than editions while a season is under way, 0 before it starts) */
export interface RoadSeasonIndex { seasons: {year: number; editions: number; raced: number}[] }

// public/road/data/riders/<year>.json: every rider's season (road/pipeline/roadpipe/season.py)
export interface SeasonRace {
  race: string; name: string; gender: Gender; class: string; start: string; end: string; stages: number;
  /** the first stage is a prologue: stage n is raced as "Stage n-1" */
  prologue?: true;
  tier?: Tier;
}
export interface RiderResult {
  /** index into RoadRiders.races */
  race: number;
  /** index into RoadRiders.teams; absent at the championships (national teams) */
  team?: number;
  /** a one-day race's place, or the final overall place in a stage race; null if they didn't finish */
  rank: number | null;
  status?: Status;
  /** the stage they left a stage race in */
  out?: number;
  /** days raced */
  raced: number;
  stage_wins?: number[];
  /** stages after which they led each classification */
  led?: Partial<Record<Kind, number>>;
  /** classifications they won (gc is the race itself) */
  jerseys?: Kind[];
}
export interface SeasonRider {
  id: string; name: string; nation: string; born: string | null; gender: Gender; results: RiderResult[];
}
export interface RoadRiders { generated_at: string; year: number; races: SeasonRace[]; teams: string[]; riders: SeasonRider[] }

// public/road/data/rider/<id>.json: one rider's seasons together, newest first (roadpipe/season.py rider_files)
export interface RiderFileResult extends Omit<RiderResult, "race" | "team"> { race: SeasonRace; team: string | null }
export interface RiderFile {
  id: string; name: string; nation: string; born: string | null; gender: Gender;
  seasons: {year: number; results: RiderFileResult[]}[];
}

// public/road/data/videos/<year>.json: highlights matched by road/pipeline/roadpipe/videos.py
export interface RoadVideo {
  /** YouTube video id */
  id: string;
  /** channel id, a key of RoadVideos.channels */
  channel: string | null;
  kind: "highlights" | "final_km";
  /** length in seconds */
  s: number | null;
}
export interface RoadVideos {
  year: number;
  channels: Record<string, string>;
  /** race -> stage number as the edition counts them ("1" for a one-day race) -> its video */
  races: Record<string, Record<string, RoadVideo>>;
}
