// public/riders/data/ (riders/pipeline/riderpipe/build.py). Keep in step with it.

export type Discipline = "road" | "cx" | "mtb";
export type Level = "elite" | "u23" | "junior";

export interface StageResult {
  n: number; label: string; date: string; rank: number | null; gap_s?: number | null; status?: string | null; url?: string;
  /** a team time trial: the team's place, not a win of the rider's */
  team?: boolean;
}

/** One race: a one-day race or a whole stage race. */
export interface RiderRow {
  d: Discipline;
  /** a cyclocross season takes the year it ends in */
  season: number;
  date: string; end?: string;
  /** mountain bike: the meeting's first day, not always the race's */
  approx?: boolean;
  name: string; place?: string; country?: string; event?: string; class?: string;
  kind: "day" | "stages"; level: Level;
  rank: number | null; status?: string; field?: number;
  /** the stage they left a stage race in */
  out?: number; total?: number;
  team?: string; tier?: "monument" | "classic"; url?: string; key?: string;
  jerseys?: ("points" | "mountains" | "youth")[]; led?: Partial<Record<"gc" | "points" | "mountains" | "youth", number>>;
  stages?: StageResult[];
  /** site: our own race; uci: DataRide's rankings (points scorers only); sheet: an older championship's results sheet */
  src: "site" | "uci" | "sheet";
  honour?: [level: number, label: string]; stage_honour?: [level: number, label: string, n: number];
}

export interface RiderDoc {
  generated_at: string; id: string; name: string; nation: string; born: string; gender: "men" | "women"; since: string | null;
  plan: {season: string; announced: string; source: string;
    races: {id: string; date: string; end: string; name: string; place: string; country: string; unsure: boolean}[]} | null;
  /** newest first */
  results: RiderRow[];
}

export interface RiderIndex { riders: {id: string; name: string; nation: string; gender: "men" | "women"}[] }
