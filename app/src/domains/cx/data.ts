import type {Spoilers} from "../../lib/spoilers";
import {useMemo} from "react";
import {useJson, type Loadable} from "../../lib/useJson";
import type {CxEvent, DerivedResults, RaceResults, Season, SeasonIndex} from "./types";

export const SEASON_URL = "/cx/data/events.json";
export const resultsUrl = (id: string) => `/cx/data/results/${encodeURIComponent(id)}.json`;

export const todayIso = () => new Date().toISOString().slice(0, 10);

export interface EventView extends CxEvent {
  done: boolean;
  live: boolean;
  /** spoiler hiding (lib/spoilers.tsx) is on and this race is recent: its winners are left out (hideRecent) */
  hidden?: boolean;
}

/** Spoiler hiding: a race finished in the last few days, or on now, loses its winners until revealed */
export const spoilerKey = (e: {id: string}) => `cx:${e.id}`;
export function hideRecent(events: EventView[], sp: Spoilers): EventView[] {
  return events.map((e) => sp.hidden(spoilerKey(e), e.live ? "now" : e.done ? e.end_date ?? e.date : null)
    ? {...e, hidden: true, winners: undefined} : e);
}

export const SEASONS_URL = "/cx/data/seasons.json";
/** "2025-26" style keys, as in the URL /cx/2025-26/ */
export const SEASON_KEY = /^\d{4}-\d{2}$/;

/** "2025-26" -> "2025–26" */
export const seasonLabel = (key: string) => key.replace("-", "–");

/** The season a race date belongs to. Seasons run from autumn to the end of winter, so July is the cut-over. */
export function seasonOf(isoDate: string): string {
  const y = Number(isoDate.slice(0, 4)), m = Number(isoDate.slice(5, 7));
  const start = m >= 7 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** Where a season's calendar page lives: /cx/ for the current one, /cx/<season>/ for the rest. */
export const seasonPath = (key: string, current: string | null | undefined) => (key === current ? "/cx/" : `/cx/${key}/`);

/**
 * One season's calendar. No key, or the current season's key, loads events.json (so the home page needs
 * nothing else); a past season loads its frozen file once the index has said where it is.
 */
export function useSeason(key?: string) {
  const list = useJson<SeasonIndex>(SEASONS_URL);
  const index = list.status === "ready" ? list.data : null;
  const entry = key ? index?.seasons.find((x) => x.season === key) : undefined;
  const unknown = Boolean(key && index && !entry);
  const url = !key ? SEASON_URL : entry ? entry.url : null;
  const s = useJson<Season>(url);
  const state: Loadable<Season> = unknown ? {status: "error", error: new Error(`No data for the ${seasonLabel(key!)} season`)}
    : key && list.status === "error" ? list : s;
  const events = useMemo<EventView[]>(() => {
    if (state.status !== "ready") return [];
    const today = todayIso();
    return state.data.events.map((e) => ({...e, done: e.end_date < today, live: e.date <= today && e.end_date >= today}));
  }, [state]);
  const season = state.status === "ready" ? state.data : null;
  return {state, season, events, index, past: Boolean(season && index && season.season !== index.current)};
}

export function useResults(id: string | undefined) {
  return useJson<RaceResults>(id ? resultsUrl(id) : null);
}

export const DERIVED_RESULTS_URL = "/cx/data/derived/results.json";

/** One finish, unpacked from derived/results.json's columns. */
export interface Finish {
  race: DerivedResults["races"][number]; rider: DerivedResults["riders"][number];
  rank: number | null; gap_s: number | null; status: DerivedResults["rows"]["status"][number]; team: string | null;
}

/** Every stored result across all seasons, as one list of finishes (about 62,000 rows, ~330 KB gzipped). */
export function useAllResults() {
  const s = useJson<DerivedResults>(DERIVED_RESULTS_URL);
  const finishes = useMemo<Finish[]>(() => {
    if (s.status !== "ready") return [];
    const {races, riders, teams, rows} = s.data;
    return rows.race.map((ri, i) => ({
      race: races[ri], rider: riders[rows.rider[i]], rank: rows.rank[i], gap_s: rows.gap_s[i],
      status: rows.status[i], team: rows.team[i] == null ? null : teams[rows.team[i]!],
    }));
  }, [s]);
  return {state: s, finishes};
}
