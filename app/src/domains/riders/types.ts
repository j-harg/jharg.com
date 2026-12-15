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
  rank: number | null; status?: string; gap_s?: number;
  /** how many finished (cyclocross) */
  field?: number;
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
  generated_at: string; id: string; name: string; nation: string;
  /** a date, or only the year, or not known */
  born: string | null; gender: "men" | "women"; since: string | null;
  /** set for the headline riders, whose pages also have the rankings' races */
  uci_id: number | string | null;
  plan: {season: string; announced: string; source: string;
    races: {id: string; date: string; end: string; name: string; place: string; country: string; unsure: boolean}[]} | null;
  /** newest first */
  results: RiderRow[];
}

/** public/riders/data/everyone.json (riderpipe/everyone.py): a row per rider, most wins first. */
export interface Everyone { fields: string[]; riders: EveryoneRow[] }
export type EveryoneRow = [id: string, name: string, nation: string, born: number | null, women: 0 | 1,
  roadRaces: number, roadWins: number, cxRaces: number, cxWins: number, first: number, last: number,
  /** where their page is: here, or in /road/ for those who've only raced there */
  page: "riders" | "road"];
