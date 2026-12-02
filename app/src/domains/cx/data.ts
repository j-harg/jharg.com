import {useMemo} from "react";
import {useJson} from "../../lib/useJson";
import type {CxEvent, RaceResults, Season} from "./types";

export const SEASON_URL = "/cx/data/events.json";
export const resultsUrl = (id: string) => `/cx/data/results/${encodeURIComponent(id)}.json`;

export const todayIso = () => new Date().toISOString().slice(0, 10);

export interface EventView extends CxEvent {
  done: boolean;
  live: boolean;
}

export function useSeason() {
  const s = useJson<Season>(SEASON_URL);
  const events = useMemo<EventView[]>(() => {
    if (s.status !== "ready") return [];
    const today = todayIso();
    return s.data.events.map((e) => ({...e, done: e.end_date < today, live: e.date <= today && e.end_date >= today}));
  }, [s]);
  return {state: s, season: s.status === "ready" ? s.data : null, events};
}

export function useResults(id: string | undefined) {
  return useJson<RaceResults>(id ? resultsUrl(id) : null);
}
